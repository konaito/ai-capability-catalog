// 承認の画面（人向け）。Cloudflare Access の裏の /admin だけで出す。
// 提出の中身は信頼しない文字なので、全部 esc を通す。提出の中の URL はリンクにしない（開いた先から操作されないように）。
import { MAX_REASON_CHARS } from "./config";
import type { DiffLine } from "./diff";
import { esc, page } from "./html";
import type { PendingRow, SubmissionDetail } from "./store";

const KIND = { new: "新しい項目", edit: "書き換え" } as const;
const MARK = { same: "", add: "＋", del: "－" } as const;

export function pendingPage(rows: PendingRow[]): string {
  return page(
    "承認待ち | AI能力カタログ",
    `<h1>承認待ちの提出（${rows.length}件）</h1>
${
  rows.length
    ? `<ul class="rows">
${rows
  .map(
    (r) =>
      `<li><a href="/admin/submissions/${esc(r.id)}">${esc(r.slug)}</a>（${KIND[r.kind]}、${esc(r.createdAt.slice(0, 16).replace("T", " "))} UTC）<br><span class="small">${esc(r.note)}</span></li>`,
  )
  .join("\n")}
</ul>`
    : "<p>承認待ちの提出はない。</p>"
}
<p class="small">提出の中身は、ほかの人や AI が書いた信頼しない文。承認すると、AI が読む公開のページに出る。<a href="/">公開の一覧</a></p>`,
    { noindex: true },
  );
}

export function detailPage(s: SubmissionDetail, diff: DiffLine[]): string {
  const state = s.status === "pending" ? "承認待ち" : s.status === "approved" ? `承認済み（版${s.resultRev ?? ""}）` : `却下（理由: ${s.reason ?? ""}）`;
  const forms =
    s.status !== "pending"
      ? ""
      : `${
          s.blocked
            ? `<p class="warn">このままでは承認できない。${esc(s.blocked)}</p>`
            : `<form method="post" action="/admin/submissions/${esc(s.id)}/approve"><button class="primary" type="submit">この内容で公開する</button></form>`
        }
<form method="post" action="/admin/submissions/${esc(s.id)}/reject">
<label for="reason">却下の理由（提出の状態のページに出る）</label>
<textarea id="reason" name="reason" required maxlength="${MAX_REASON_CHARS}"></textarea>
<button type="submit">却下する</button>
</form>`;
  return page(
    `${s.slug} への提出 | AI能力カタログ`,
    `<h1>${esc(s.slug)} への提出（${KIND[s.kind]}）</h1>
<p>${esc(state)}。提出 ${esc(s.createdAt.slice(0, 16).replace("T", " "))} UTC。${s.current ? `いまの公開は版${s.current.rev}` : "いま公開中の項目は無い"}${s.kind === "edit" ? `、提出者が読んだのは版${s.baseRev ?? "?"}` : ""}。</p>
<h2>提出者の説明</h2>
<p>${esc(s.note)}</p>
<h2>いまの内容との差分</h2>
<ul class="diff">
${diff.map((d) => `<li class="${d.op}"><span class="mark">${MARK[d.op]}</span>${esc(d.text)}</li>`).join("\n")}
</ul>
${forms}
<p class="small"><a href="/admin">承認待ちの一覧</a></p>`,
    { noindex: true },
  );
}

export function messagePage(title: string, message: string): string {
  return page(`${title} | AI能力カタログ`, `<h1>${esc(title)}</h1>\n<p>${esc(message)}</p>\n<p><a href="/admin">承認待ちの一覧</a></p>`, { noindex: true });
}
