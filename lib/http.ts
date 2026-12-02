// 入力の読み取りと、エラーの返し方
import type { CloudContext as Context } from "void";

// 400。入力の形が合わない
export class InputError extends Error {}
// 413。本文が大きすぎる
export class TooLargeError extends Error {}
// 404
export class NotFoundError extends Error {}
// 409。いまの状態と合わない（版が進んだ、もう決まっている、名前が重なる）
export class ConflictError extends Error {}
// 429。回数か、承認待ちの件数の上限
export class LimitError extends Error {
  constructor(
    message: string,
    public retryAfter = 60,
  ) {
    super(message);
  }
}

export function clientIp(c: Context): string {
  return c.req.header("cf-connecting-ip") ?? "unknown";
}

// 本文を大きさの上限つきで読む。Content-Length が無くても、上限を超えたところで読むのをやめる
export async function readBody(req: Request, maxBytes: number): Promise<string> {
  const tooLarge = () => new TooLargeError(`本文は ${maxBytes} バイトまでです`);
  if (Number(req.headers.get("content-length") ?? "0") > maxBytes) throw tooLarge();
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const ch of chunks) {
    all.set(ch, at);
    at += ch.byteLength;
  }
  return new TextDecoder().decode(all);
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new InputError("本文は JSON にしてください");
  }
}

// 公開の API の応答に付ける。どこからでも読めるようにし、使い回させない
export function apiHeaders(c: Context) {
  c.header("Access-Control-Allow-Origin", "*");
  c.header("Cache-Control", "no-store");
}

export function preflight(c: Context, methods: string) {
  c.header("Access-Control-Allow-Origin", "*");
  c.header("Access-Control-Allow-Methods", `${methods}, OPTIONS`);
  c.header("Access-Control-Allow-Headers", "content-type");
  c.header("Access-Control-Max-Age", "86400");
  return c.body(null, 204);
}

export function errorStatus(e: unknown): 400 | 404 | 409 | 413 | 429 | null {
  if (e instanceof InputError) return 400;
  if (e instanceof NotFoundError) return 404;
  if (e instanceof ConflictError) return 409;
  if (e instanceof TooLargeError) return 413;
  if (e instanceof LimitError) return 429;
  return null;
}

// 既知のエラーを JSON の 4xx にする。エラー文に受け取った中身を写さない
export function errorResponse(c: Context, e: unknown) {
  const status = errorStatus(e);
  if (!status) throw e;
  const message = (e as Error).message;
  if (e instanceof LimitError) return c.json({ error: message }, 429, { "Retry-After": String(e.retryAfter) });
  return c.json({ error: message }, status);
}

// 公開の HTML の応答に付けるヘッダー。AI の取得の道具が古い内容を使い回さないようにする
export const HTML_HEADERS = { "Cache-Control": "no-cache" };
// skill.md の応答に付けるヘッダー。どの skill.md も同じにする
export const MD_HEADERS = { "Content-Type": "text/markdown; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache" };
