import { defineHandler } from "void";
import { entryPage, notFoundPage } from "../../../lib/html";
import { HTML_HEADERS } from "../../../lib/http";
import { findEntry } from "../../../lib/store";

// 項目の固定 URL（text/html）。slug のほか、別名と表示用の id（URL エンコードしたもの）でも同じ内容を返す
export const GET = defineHandler(async (c) => {
  const origin = new URL(c.req.url).origin;
  const name = (c.req.param("slug") ?? "").toLowerCase();
  const row = await findEntry(name);
  if (!row) return c.html(notFoundPage(origin, "この名前の項目はありません。取り下げた項目も、ここに来ます。"), 404, HTML_HEADERS);
  return c.html(entryPage(origin, { entry: row.entry, rev: row.rev, updatedAt: row.updatedAt, via: name }), 200, HTML_HEADERS);
});
