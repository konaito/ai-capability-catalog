// 接続元の IP ごとの、提出の回数の上限。D1 の rate_counters で数える。
// Cloudflare の Rate Limiting の binding は、別のアプリ（tangle）の本番で 429 を返さないことがあったので使わない。
// 1回の判定は INSERT ... ON CONFLICT DO UPDATE ... RETURNING の1文で、書く行は1つ。
// 窓は1分ごとの固定窓で、窓の境目をまたぐと最大で上限の2倍まで通る。
// 提出者を見分けるためのものではない。IP は HMAC にして数えるだけで、提出（submissions）には何も残さない。
import { rateCounters, settings } from "@schema";
import { db, eq, inArray, lt, sql } from "void/db";

// 古い窓の行を消す割合と、1回に消す行の上限。消すのは2窓より前の行だけで、rate_counters_window の index で探す。
// 1回の判定で書く行は1つなので、平均して 0.02 × 500 = 10 行ずつ消せば、行は増え続けない
const CLEANUP_RATE = 0.02;
const CLEANUP_LIMIT = 500;

// 数える単位。IPv4 はアドレスごと、IPv6 は上位64ビット（/64）ごとにする。
// IPv6 は1つの回線に /64 以上が割り当てられることが多く、アドレスを変えるだけで数え直しにならないようにする
export function clientKey(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const h = head ? head.split(":") : [];
  const t = ip.includes("::") && tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...h, ...Array(Math.max(8 - h.length - t.length, 0)).fill("0"), ...t] : h;
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}

// HMAC の鍵。マイグレーションが D1 の settings に乱数で作る。変わらない値なので、isolate の中で使い回す
let saltCache: string | null = null;
async function salt(): Promise<string> {
  if (saltCache) return saltCache;
  const rows = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "rate_salt")).limit(1);
  if (!rows[0]?.value) throw new Error("settings に rate_salt が無い");
  saltCache = rows[0].value;
  return saltCache;
}

async function ipHash(ip: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(await salt()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(clientKey(ip)));
  return Array.from(new Uint8Array(sig), (x) => x.toString(16).padStart(2, "0")).join("");
}

export type RateResult = { ok: boolean; retryAfter: number; cleanup: Promise<void> | null };

// いまの窓での回数を1つ増やし、上限を超えたかを返す。cleanup は、呼び出し側が waitUntil に渡す
export async function hit(scope: string, ip: string, limit: number): Promise<RateResult> {
  const nowSec = Math.floor(Date.now() / 1000);
  const window = Math.floor(nowSec / 60);
  const key = `${scope}:${await ipHash(ip)}`;
  const rows = await db
    .insert(rateCounters)
    .values({ key, window, n: 1 })
    .onConflictDoUpdate({
      target: rateCounters.key,
      set: {
        n: sql`case when ${rateCounters.window} = excluded.window then ${rateCounters.n} + 1 else 1 end`,
        window: sql`excluded.window`,
      },
    })
    .returning({ n: rateCounters.n });
  const n = rows[0]?.n ?? 1;
  // 断るときも消す。断られ続ける接続元しか来ないときでも、古い行が残らないようにする
  const cleanup =
    Math.random() < CLEANUP_RATE
      ? db
          .delete(rateCounters)
          .where(
            inArray(
              rateCounters.key,
              db
                .select({ key: rateCounters.key })
                .from(rateCounters)
                .where(lt(rateCounters.window, window - 1))
                .limit(CLEANUP_LIMIT),
            ),
          )
          .then(
            () => undefined,
            (e) => console.error("rate_counters の古い行を消せませんでした", e),
          )
      : null;
  return { ok: n <= limit, retryAfter: 60 - (nowSec % 60), cleanup };
}
