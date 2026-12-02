// Cloudflare Access の JWT（Cf-Access-Jwt-Assertion）を確かめる。
// 誰を通すかは Access のポリシーが正本で、Worker には許可リストを持たない。Worker は、要求が Access を通ってきたことを確かめ直す。
// 版ごとのプレビュー URL は Access を通らないので、ここで断るのが唯一の門になる。ヘッダーが無い要求は必ず断る。
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";

export type AccessEnv = {
  CF_ACCESS_TEAM_DOMAIN: string;
  CF_ACCESS_AUD: string;
  // Access の裏に置くパスの頭（カンマ区切り）。void.config.ts の worker.vars
  ACCESS_PROTECTED_PATHS: string;
  // 手元の vite dev だけで使う。.env に書く。.env は本番に送られない
  DEV_NO_AUTH?: string;
};

// user は人のログイン、service はサービストークン
export type Caller = { kind: "user" } | { kind: "service" };

export type GuardResult = { ok: true; caller: Caller } | { ok: false; status: 401 | 403; message: string };

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
let jwksTeam = "";
function keysFor(teamDomain: string): JWTVerifyGetKey {
  if (!jwks || jwksTeam !== teamDomain) {
    jwks = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    jwksTeam = teamDomain;
  }
  return jwks;
}

export function protectedPrefixes(env: AccessEnv): string[] {
  return (env.ACCESS_PROTECTED_PATHS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.startsWith("/") && s.length > 1);
}

// パスが、Access の裏に置く範囲に入るか。/admin は /admin と /admin/... に当たり、/administrator には当たらない
export function isProtected(path: string, env: AccessEnv): boolean {
  return protectedPrefixes(env).some((p) => path === p || path.startsWith(`${p}/`));
}

// email があれば人、common_name（サービストークンの Client ID）だけならサービストークン
function callerOf(payload: JWTPayload): Caller | null {
  if (typeof payload.email === "string" && payload.email) return { kind: "user" };
  const cn = (payload as { common_name?: unknown }).common_name;
  return typeof cn === "string" && cn ? { kind: "service" } : null;
}

// 守る範囲への要求を確かめる。getKey はテストで差し替える
export async function guard(req: Request, env: AccessEnv, getKey?: JWTVerifyGetKey): Promise<GuardResult> {
  const url = new URL(req.url);
  if (env.DEV_NO_AUTH === "1" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return { ok: true, caller: { kind: "user" } };

  if (!env.CF_ACCESS_TEAM_DOMAIN || !env.CF_ACCESS_AUD) return { ok: false, status: 403, message: "Access の設定が無い" };
  const token = req.headers.get("cf-access-jwt-assertion");
  if (!token) return { ok: false, status: 401, message: "Cloudflare Access の認証が要ります" };

  let caller: Caller | null;
  try {
    const { payload } = await jwtVerify(token, getKey ?? keysFor(env.CF_ACCESS_TEAM_DOMAIN), { issuer: env.CF_ACCESS_TEAM_DOMAIN, audience: env.CF_ACCESS_AUD });
    caller = callerOf(payload);
  } catch (e) {
    console.warn(`access jwt rejected: ${e}`);
    return { ok: false, status: 403, message: "Cloudflare Access の認証を確かめられません" };
  }
  if (!caller) return { ok: false, status: 403, message: "Cloudflare Access の認証を確かめられません" };

  // 書き込みは、ほかのサイトのページから踏ませた要求を断る。承認者が提出の出典のリンクを開いた先から、承認を送らせないため
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin) return { ok: false, status: 403, message: "別のサイトからの書き込みは受けません" };
    const site = req.headers.get("sec-fetch-site");
    if (site && site !== "same-origin" && site !== "none") return { ok: false, status: 403, message: "別のサイトからの書き込みは受けません" };
  }
  return { ok: true, caller };
}
