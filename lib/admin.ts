// /admin の下のルートの入口。middleware/01.access.ts が Access の JWT を確かめた要求だけを通す。
// middleware の範囲（ACCESS_PROTECTED_PATHS）から /admin を外しても、ここで断るので、承認の口が認証なしで開くことはない。
import type { CloudContext as Context } from "void";
import { MAX_REASON_CHARS } from "./config";
import { InputError, parseJson, readBody } from "./http";

export function isAdmin(c: Context): boolean {
  return !!c.get("accessCaller");
}

export const DENIED = { error: "Cloudflare Access の認証が要ります" } as const;

function checkReason(v: unknown): string {
  const reason = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim() : "";
  if (!reason) throw new InputError("理由（reason）を書いてください");
  if (reason.length > MAX_REASON_CHARS) throw new InputError(`理由は ${MAX_REASON_CHARS} 字までです`);
  return reason;
}

// 理由を JSON（{"reason": "..."}）から読む
export async function reasonFromJson(req: Request): Promise<string> {
  const body = parseJson(await readBody(req, 4096));
  return checkReason((body as { reason?: unknown } | null)?.reason);
}

// 理由を画面のフォームから読む
export async function reasonFromForm(req: Request): Promise<string> {
  return checkReason(new URLSearchParams(await readBody(req, 4096)).get("reason"));
}
