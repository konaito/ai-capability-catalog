import { defineHandler } from "void";
import { DENIED, isAdmin } from "../../../../../lib/admin";
import { entryDiff } from "../../../../../lib/diff";
import { getSubmission } from "../../../../../lib/store";

// 提出の中身と、いまの内容との差分（JSON）
export const GET = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  const s = await getSubmission(c.req.param("id") ?? "");
  if (!s) return c.json({ error: "この id の提出はありません" }, 404);
  return c.json({
    id: s.id,
    kind: s.kind,
    slug: s.slug,
    status: s.status,
    reason: s.reason,
    result_rev: s.resultRev,
    created_at: s.createdAt,
    decided_at: s.decidedAt,
    note: s.note,
    base_rev: s.baseRev,
    current_rev: s.current?.rev ?? null,
    // 承認できない理由。承認できるなら null
    blocked: s.blocked,
    proposed: s.proposed,
    current: s.current?.entry ?? null,
    // いまの内容との差分。op は same（変わらない）、add（足す）、del（消す）
    diff: entryDiff(s.current?.entry ?? null, s.proposed),
  });
});
