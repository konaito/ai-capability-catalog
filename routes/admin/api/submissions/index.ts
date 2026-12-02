import { defineHandler } from "void";
import { DENIED, isAdmin } from "../../../../lib/admin";
import { listPending } from "../../../../lib/store";

// 承認待ちの一覧（JSON）。サービストークンで呼ぶ
export const GET = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  const rows = await listPending();
  return c.json({ pending: rows.map((r) => ({ id: r.id, kind: r.kind, slug: r.slug, note: r.note, created_at: r.createdAt })) });
});
