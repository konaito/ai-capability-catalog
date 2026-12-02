import { defineHandler } from "void";
import { DENIED, isAdmin } from "../../lib/admin";
import { pendingPage } from "../../lib/admin-html";
import { listPending } from "../../lib/store";

// 承認待ちの一覧（人向けの画面）
export const GET = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  return c.html(pendingPage(await listPending()));
});
