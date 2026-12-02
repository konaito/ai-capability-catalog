import { defineHandler } from "void";
import { indexPages, notFoundPage } from "../../lib/html";
import { HTML_HEADERS } from "../../lib/http";
import { listEntries } from "../../lib/store";

// 入口の2ページ目から先。項目が増えて1枚に収まらなくなったときにだけできる
export const GET = defineHandler(async (c) => {
  const origin = new URL(c.req.url).origin;
  const n = Number(c.req.param("n"));
  const pages = indexPages(origin, await listEntries());
  if (!Number.isInteger(n) || n < 2 || n > pages.length) return c.html(notFoundPage(origin, "このページはありません。"), 404, HTML_HEADERS);
  return c.html(pages[n - 1], 200, HTML_HEADERS);
});
