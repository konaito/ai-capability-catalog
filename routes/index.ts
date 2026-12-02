import { defineHandler } from "void";
import { indexPages } from "../lib/html";
import { HTML_HEADERS } from "../lib/http";
import { listEntries } from "../lib/store";

// 入口。全項目へのリンクを並べる（text/html）
export const GET = defineHandler(async (c) => {
  const pages = indexPages(new URL(c.req.url).origin, await listEntries());
  return c.html(pages[0], 200, HTML_HEADERS);
});
