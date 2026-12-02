import { defineHandler } from "void";
import { urls } from "../../../lib/html";
import { apiHeaders } from "../../../lib/http";
import { getSubmissionStatus } from "../../../lib/store";

// 提出の状態（JSON）。提出の中身は返さない
export const GET = defineHandler(async (c) => {
  apiHeaders(c);
  c.header("X-Robots-Tag", "noindex, nofollow");
  const s = await getSubmissionStatus(c.req.param("id") ?? "");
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
    entry_url: s.status === "approved" ? urls(new URL(c.req.url).origin).entry(s.slug) : null,
  });
});
