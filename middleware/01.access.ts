// Cloudflare Access の裏に置く範囲（void.config.ts の ACCESS_PROTECTED_PATHS）への要求を確かめる。
// 通った要求にだけ accessCaller を付ける。/admin の下のルートは lib/admin.ts で accessCaller を確かめるので、
// ここを通らずにルートに届いた要求は、ルートの側でも断る。
import { defineMiddleware } from "void";
import { guard, isProtected, type AccessEnv, type Caller } from "../lib/access";

declare module "void" {
  interface CloudContextVariables {
    accessCaller?: Caller;
  }
}

export default defineMiddleware(async (c, next) => {
  const env = c.env as unknown as AccessEnv;
  if (!isProtected(c.req.path, env)) return next();
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex, nofollow");
  const r = await guard(c.req.raw, env);
  if (!r.ok) return c.json({ error: r.message }, r.status);
  c.set("accessCaller", r.caller);
  return next();
});
