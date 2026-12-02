import { defineHandler } from "void";
import { DENIED, isAdmin, reasonFromForm } from "../../../../lib/admin";
import { messagePage } from "../../../../lib/admin-html";
import { errorStatus } from "../../../../lib/http";
import { reject } from "../../../../lib/store";

// 却下（画面のフォームからの POST）。理由が要る
export const POST = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  const id = c.req.param("id") ?? "";
  try {
    await reject(id, await reasonFromForm(c.req.raw));
    return c.redirect(`/admin/submissions/${id}`, 303);
  } catch (e) {
    const status = errorStatus(e);
    if (!status) throw e;
    return c.html(messagePage("却下できません", (e as Error).message), status);
  }
});
