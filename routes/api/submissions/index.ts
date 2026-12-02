import { defineHandler } from "void";
import { MAX_BODY_BYTES, SUBMITS_PER_MINUTE } from "../../../lib/config";
import { issuesText, submissionSchema } from "../../../lib/entry";
import { urls } from "../../../lib/html";
import { apiHeaders, clientIp, errorResponse, InputError, LimitError, parseJson, preflight, readBody, TooLargeError } from "../../../lib/http";
import { hit } from "../../../lib/rate";
import { createSubmission } from "../../../lib/store";

// 提出（JSON）。匿名で受け、承認待ちに入れる。公開の内容は、承認するまで変わらない。
// 断る順は、本文の大きさ、回数、本文の形、承認待ちの件数。回数は、形の合わない提出も数える
export const POST = defineHandler(async (c) => {
  apiHeaders(c);
  try {
    if (Number(c.req.header("content-length") ?? "0") > MAX_BODY_BYTES) throw new TooLargeError(`本文は ${MAX_BODY_BYTES} バイトまでです`);
    const rate = await hit("submit", clientIp(c), SUBMITS_PER_MINUTE);
    if (rate.cleanup) c.executionCtx.waitUntil(rate.cleanup);
    if (!rate.ok) throw new LimitError(`提出は、同じ接続元から1分に ${SUBMITS_PER_MINUTE} 回までです。時間をおいてください`, rate.retryAfter);

    const parsed = submissionSchema.safeParse(parseJson(await readBody(c.req.raw, MAX_BODY_BYTES)));
    if (!parsed.success) throw new InputError(issuesText(parsed.error));
    const { id } = await createSubmission(parsed.data);
    const origin = new URL(c.req.url).origin;
    return c.json(
      { id, status: "pending", status_url: `${origin}/api/submissions/${id}`, status_page: urls(origin).submission(id), note: "承認されるまで、提出の中身は公開されません" },
      201,
    );
  } catch (e) {
    return errorResponse(c, e);
  }
});

export const OPTIONS = defineHandler((c) => preflight(c, "POST"));
