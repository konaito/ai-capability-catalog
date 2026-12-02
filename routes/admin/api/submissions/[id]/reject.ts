import { defineHandler } from "void";
import { DENIED, isAdmin, reasonFromJson } from "../../../../../lib/admin";
import { errorResponse } from "../../../../../lib/http";
import { reject } from "../../../../../lib/store";

// 却下（JSON）。本文は {"reason": "理由"}
export const POST = defineHandler(async (c) => {
  if (!isAdmin(c)) return c.json(DENIED, 401);
  const id = c.req.param("id") ?? "";
  try {
    const reason = await reasonFromJson(c.req.raw);
    await reject(id, reason);
    return c.json({ id, status: "rejected", reason });
  } catch (e) {
    return errorResponse(c, e);
  }
});
