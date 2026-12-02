import { defineHandler } from "void";
import { DENIED, isAdmin, reasonFromJson } from "../../../../../lib/admin";
import { errorResponse } from "../../../../../lib/http";
import { removeEntry } from "../../../../../lib/store";

// 取り下げ（JSON）。項目を公開の読み口から外す。履歴は残る。本文は {"reason": "理由"}
export const POST = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  try {
    const reason = await reasonFromJson(c.req.raw);
    const { slug, rev } = await removeEntry((c.req.param("slug") ?? "").toLowerCase(), reason);
    return c.json({ slug, rev, removed: true });
  } catch (e) {
    return errorResponse(c, e);
  }
});
