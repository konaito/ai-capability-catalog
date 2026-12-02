import { defineHandler } from "void";
import { historyPage, notFoundPage } from "../../../lib/html";
import { HTML_HEADERS } from "../../../lib/http";
import { getHistory } from "../../../lib/store";

// 項目の変更の履歴（text/html）。取り下げた項目の履歴も読める
export const GET = defineHandler(async (c) => {
  const origin = new URL(c.req.url).origin;
  const h = await getHistory((c.req.param("slug") ?? "").toLowerCase());
  if (!h) return c.html(notFoundPage(origin, "この slug の項目はありません。履歴は slug で引きます。"), 404, HTML_HEADERS);
  return c.html(historyPage(origin, h.slug, h.entryId, h.removed, h.rows), 200, HTML_HEADERS);
});
