import { defineHandler } from "void";
import { DENIED, isAdmin } from "../../../../lib/admin";
import { messagePage } from "../../../../lib/admin-html";
import { errorStatus } from "../../../../lib/http";
import { approve } from "../../../../lib/store";

// 承認（画面のボタンからの POST）
export const POST = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  const id = c.req.param("id") ?? "";
  try {
    await approve(id);
    return c.redirect(`/admin/submissions/${id}`, 303);
  } catch (e) {
    const status = errorStatus(e);
    if (!status) throw e;
    return c.html(messagePage("承認できません", (e as Error).message), status);
  }
});
