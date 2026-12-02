import { defineHandler } from "void";
import { urls } from "../../../lib/html";
import { apiHeaders } from "../../../lib/http";
import { listEntries } from "../../../lib/store";

// 公開中の項目の一覧（JSON）
export const GET = defineHandler(async (c) => {
  apiHeaders(c);
  const u = urls(new URL(c.req.url).origin);
  const rows = await listEntries();
  return c.json({ entries: rows.map((r) => ({ id: r.entryId, slug: r.slug, rev: r.rev, updated_at: r.updatedAt, url: u.entry(r.slug) })) });
});
