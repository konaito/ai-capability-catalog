import { defineHandler } from "void";
import { urls } from "../../../lib/html";
import { apiHeaders } from "../../../lib/http";
import { findEntry } from "../../../lib/store";

// 項目のいまの内容と版（JSON）。書き換えを提出するときは、ここで読んだ rev を base_rev に入れる
export const GET = defineHandler(async (c) => {
  apiHeaders(c);
  const row = await findEntry((c.req.param("slug") ?? "").toLowerCase());
  if (!row) return c.json({ error: "この名前の項目はありません" }, 404);
  return c.json({ slug: row.slug, rev: row.rev, updated_at: row.updatedAt, url: urls(new URL(c.req.url).origin).entry(row.slug), entry: row.entry });
});
