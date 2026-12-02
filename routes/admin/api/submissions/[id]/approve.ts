import { defineHandler } from "void";
import { DENIED, isAdmin } from "../../../../../lib/admin";
import { urls } from "../../../../../lib/html";
import { errorResponse } from "../../../../../lib/http";
import { approve } from "../../../../../lib/store";

// 承認（JSON）。提出の内容を公開し、履歴に1行足す
export const POST = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  const id = c.req.param("id") ?? "";
  try {
    const { slug, rev } = await approve(id);
    return c.json({ id, status: "approved", slug, rev, url: urls(new URL(c.req.url).origin).entry(slug) });
  } catch (e) {
    return errorResponse(c, e);
  }
});
