import { defineHandler } from "void";
import { DENIED, isAdmin } from "../../../../lib/admin";
import { detailPage, messagePage } from "../../../../lib/admin-html";
import { entryDiff } from "../../../../lib/diff";
import { getSubmission } from "../../../../lib/store";

// 提出の中身と、いまの内容との差分（人向けの画面）。GET は何も変えない
export const GET = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  const s = await getSubmission(c.req.param("id") ?? "");
  if (!s) return c.html(messagePage("見つかりません", "この id の提出はありません。"), 404);
  return c.html(detailPage(s, entryDiff(s.current?.entry ?? null, s.proposed)));
});
