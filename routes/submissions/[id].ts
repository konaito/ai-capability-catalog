import { defineHandler } from "void";
import { notFoundPage, statusPage } from "../../lib/html";
import { getSubmissionStatus } from "../../lib/store";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

// 提出の状態（text/html）。提出の中身は出さない
export const GET = defineHandler(async (c) => {
  const origin = new URL(c.req.url).origin;
  const s = await getSubmissionStatus(c.req.param("id") ?? "");
  if (!s) return c.html(notFoundPage(origin, "この id の提出はありません。"), 404, HEADERS);
  return c.html(statusPage(origin, s), 200, HEADERS);
});
