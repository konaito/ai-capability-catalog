// Access の JWT の確認。版ごとのプレビュー URL は Access を通らないので、Worker の側の確認だけで断れることを見る
import { beforeAll, describe, expect, test } from "bun:test";
import { exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { guard, isProtected, type AccessEnv } from "../lib/access";

const TEAM = "https://team.example.com";
const AUD = "aud-of-this-app";
const env: AccessEnv = { CF_ACCESS_TEAM_DOMAIN: TEAM, CF_ACCESS_AUD: AUD, ACCESS_PROTECTED_PATHS: "/admin" };
const URL_ = "https://catalog.example.com/admin/api/submissions/s_x/approve";

let getKey: JWTVerifyGetKey;
let sign: (claims: Record<string, unknown>, opts?: { iss?: string; aud?: string; exp?: string }) => Promise<string>;
let signOther: typeof sign;

beforeAll(async () => {
  const make = async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const s: typeof sign = (claims, o = {}) =>
      new SignJWT(claims)
        .setProtectedHeader({ alg: "RS256", kid: "k1" })
        .setIssuer(o.iss ?? TEAM)
        .setAudience(o.aud ?? AUD)
        .setIssuedAt()
        .setExpirationTime(o.exp ?? "5m")
        .sign(privateKey);
    return { publicKey, sign: s };
  };
  const a = await make();
  const b = await make();
  sign = a.sign;
  signOther = b.sign;
  const jwk = await exportJWK(a.publicKey);
  getKey = async () => (await import("jose")).importJWK({ ...jwk, alg: "RS256" }, "RS256") as ReturnType<JWTVerifyGetKey>;
});

const req = (headers: Record<string, string> = {}, method = "POST") => new Request(URL_, { method, headers });

describe("守る範囲", () => {
  test("/admin と、その下だけが当たる", () => {
    for (const p of ["/admin", "/admin/", "/admin/api/submissions", "/admin/submissions/x/approve"]) expect(isProtected(p, env)).toBe(true);
    for (const p of ["/", "/ai/claude", "/api/submissions", "/api/submissions/skill.md", "/skill.md", "/administrator", "/guide"]) expect(isProtected(p, env)).toBe(false);
  });

  test("範囲は設定で足せる", () => {
    const e = { ...env, ACCESS_PROTECTED_PATHS: "/admin, /api/submissions" };
    expect(isProtected("/api/submissions", e)).toBe(true);
    // 提出の口を Access の裏に置くと、その下の skill.md も裏に入る
    expect(isProtected("/api/submissions/skill.md", e)).toBe(true);
    expect(isProtected("/skill.md", e)).toBe(false);
    expect(isProtected("/api/entries", e)).toBe(false);
  });
});

describe("JWT の確認", () => {
  test("ヘッダーが無ければ 401", async () => {
    expect(await guard(req(), env, getKey)).toMatchObject({ ok: false, status: 401 });
  });

  test("でたらめな値、別の鍵、別の aud、別の iss、期限切れは 403", async () => {
    const bad = [
      "abc",
      await signOther({ email: "a@example.com" }),
      await sign({ email: "a@example.com" }, { aud: "other-app" }),
      await sign({ email: "a@example.com" }, { iss: "https://other.example.com" }),
      await sign({ email: "a@example.com" }, { exp: "-1m" }),
      await sign({}),
    ];
    for (const t of bad) expect(await guard(req({ "cf-access-jwt-assertion": t }), env, getKey)).toMatchObject({ ok: false, status: 403 });
  });

  test("人のログインと、サービストークンは通る", async () => {
    expect(await guard(req({ "cf-access-jwt-assertion": await sign({ email: "a@example.com" }) }), env, getKey)).toEqual({ ok: true, caller: { kind: "user" } });
    expect(await guard(req({ "cf-access-jwt-assertion": await sign({ common_name: "abc.access" }) }), env, getKey)).toEqual({ ok: true, caller: { kind: "service" } });
  });

  test("別のサイトからの書き込みは 403、読みは通る", async () => {
    const t = await sign({ email: "a@example.com" });
    expect(await guard(req({ "cf-access-jwt-assertion": t, origin: "https://evil.example.com" }), env, getKey)).toMatchObject({ ok: false, status: 403 });
    expect(await guard(req({ "cf-access-jwt-assertion": t, "sec-fetch-site": "cross-site" }), env, getKey)).toMatchObject({ ok: false, status: 403 });
    expect(await guard(req({ "cf-access-jwt-assertion": t, origin: "https://catalog.example.com", "sec-fetch-site": "same-origin" }), env, getKey)).toMatchObject({ ok: true });
    expect(await guard(req({ "cf-access-jwt-assertion": t, origin: "https://evil.example.com" }, "GET"), env, getKey)).toMatchObject({ ok: true });
  });

  test("AUD の設定が無ければ、正しい JWT でも通さない", async () => {
    const t = await sign({ email: "a@example.com" });
    expect(await guard(req({ "cf-access-jwt-assertion": t }), { ...env, CF_ACCESS_AUD: "" }, getKey)).toMatchObject({ ok: false, status: 403 });
  });

  test("DEV_NO_AUTH は localhost でだけ効く", async () => {
    const dev = { ...env, DEV_NO_AUTH: "1" };
    expect(await guard(req(), dev, getKey)).toMatchObject({ ok: false, status: 401 });
    expect(await guard(new Request("http://127.0.0.1:5197/admin"), dev, getKey)).toMatchObject({ ok: true });
  });
});
