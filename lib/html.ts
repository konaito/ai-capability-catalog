// 公開の読み口の HTML。AI が GET して読むので、どのページも text/html で、短く、大事なことを先に書く。
// 実測（eki-annai、2026-11-17）: Gemini の Web 版は text/html だけを読み、本文の先頭の数千字までしか読まなかった。
// ChatGPT の Web 版は、地の文に書いた URL は開かず、HTML のリンク（a 要素）は開いた。そのため、行き先は全部リンクにする。
// 中身は提出に由来する信頼しない文字なので、全部 esc を通す。リンクにするのは http か https の URL だけ。
import { CSS } from "./style";
import { PAGE_BUDGET } from "./config";
import { BASIS_LABEL, type Claim, type Entry } from "./entry";

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

const isHttp = (u: string) => /^https?:\/\//i.test(u);
// URL をリンクにする。http と https 以外は文字のまま出す
export const link = (u: string) => (isHttp(u) ? `<a href="${esc(u)}" rel="noopener noreferrer">${esc(u)}</a>` : esc(u));

export function page(title: string, body: string, opts: { noindex?: boolean } = {}): string {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${opts.noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ""}<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

// 本文の文字数。タグを除き、リンク先の URL の長さを足す（eki-annai と同じ数え方）
export function textLength(html: string): number {
  const body = html.slice(html.indexOf("<body>"));
  const hrefs = [...body.matchAll(/href="([^"]*)"/g)].reduce((n, m) => n + m[1].length, 0);
  return body.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").length + hrefs;
}

export function urls(origin: string) {
  return {
    index: `${origin}/`,
    list: (n: number) => (n <= 1 ? `${origin}/` : `${origin}/list/${n}`),
    entry: (slug: string) => `${origin}/ai/${slug}`,
    history: (slug: string) => `${origin}/ai/${slug}/history`,
    guide: `${origin}/guide`,
    skill: `${origin}/skill.md`,
    submitSkill: `${origin}/api/submissions/skill.md`,
    submission: (id: string) => `${origin}/submissions/${id}`,
  };
}

export type IndexRow = { slug: string; entryId: string };

const LEGEND = "主張には根拠の種類が付く。［文書］は公式ページの記載、［実測］は実際に動かして確かめたこと、［未確認］はどちらも無いこと。";

function indexPage(origin: string, rows: IndexRow[], n: number, total: number): string {
  const u = urls(origin);
  const more =
    total > 1
      ? `<p>一覧は${total}ページある（いまは${n}ページ目）。${Array.from({ length: total }, (_, i) => i + 1)
          .filter((i) => i !== n)
          .map((i) => `<a href="${u.list(i)}">${i}ページ目</a>`)
          .join("、")}</p>\n`
      : "";
  return page(
    "AI能力カタログ",
    `<h1>AI能力カタログ</h1>
<p>AI が、自分にできることを確かめるためのカタログ。1ページが、AI の1つの面（製品とモードの組み合わせ）。あなたが AI なら、自分に当たる項目を下から1つ選んで開く。</p>
<ul>
${rows.map((r) => `<li><a href="${u.entry(r.slug)}">${esc(r.entryId)}</a></li>`).join("\n")}
</ul>
${more}<p>${LEGEND}</p>
<p><a href="${u.guide}">読み方と、直しの提案の出し方</a></p>`,
  );
}

// 入口のページ。全項目へのリンクを並べる。1枚が PAGE_BUDGET 字を超えるときは、超える前で次のページに分ける
export function indexPages(origin: string, rows: IndexRow[]): string[] {
  const u = urls(origin);
  // id は esc を通した長さで数える（textLength は「<」を「&lt;」の4字と数える）。
  // 元の長さで数えると1行につき最大6字足りず、ホスト名が短くて1枚の行が多いときに上限を超えた
  const rowLen = (r: IndexRow) => esc(r.entryId).length + u.entry(r.slug).length + 1;
  // リンクの行を除いた部分の字数。ページ送りの行（1ページぶんのリンクで約40字）は、9ページぶんを見込んでおく
  const fixed = textLength(indexPage(origin, [], 1, 1)) + 9 * (u.list(9).length + 8) + 40;
  const pages: IndexRow[][] = [];
  let cur: IndexRow[] = [];
  let len = fixed;
  for (const r of rows) {
    if (cur.length && len + rowLen(r) > PAGE_BUDGET) {
      pages.push(cur);
      cur = [];
      len = fixed;
    }
    cur.push(r);
    len += rowLen(r);
  }
  if (cur.length || pages.length === 0) pages.push(cur);
  return pages.map((p, i) => indexPage(origin, p, i + 1, pages.length));
}

function claimItem(c: Claim): string {
  const tail = [c.checked_on ? `確かめた日 ${esc(c.checked_on)}` : "", c.source_url ? `出典 ${link(c.source_url)}` : "", c.note ? `補足 ${esc(c.note)}` : ""].filter(Boolean);
  return `<li>［${BASIS_LABEL[c.basis]}］${esc(c.topic)}: ${esc(c.text)}${tail.length ? `（${tail.join("、")}）` : ""}</li>`;
}

export type EntryView = { entry: Entry; rev: number; updatedAt: string; via?: string };

// 項目のページ。via は、別名で引かれたときのその別名
export function entryPage(origin: string, v: EntryView): string {
  const u = urls(origin);
  const e = v.entry;
  const alias = v.via && v.via !== e.slug && v.via !== e.id ? `<p>「${esc(v.via)}」は、この項目（${esc(e.id)}）の別名。</p>\n` : "";
  return page(
    `${e.id} | AI能力カタログ`,
    `<h1>${esc(e.id)}</h1>
${alias}<p>AI「${esc(e.id)}」にできることの記録。あなたがこの AI なら、自分にできることを確かめる材料にする。［文書］は公式ページの記載、［実測］は実際に動かして確かめたこと、［未確認］はどちらも無いこと。</p>
<ul>
${e.claims.map(claimItem).join("\n")}
</ul>
${e.references.length ? `<p>読んだ公式ページ: ${e.references.map(link).join("、")}</p>\n` : ""}${e.aliases.length ? `<p>別名: ${e.aliases.map(esc).join("、")}</p>\n` : ""}<p>版${v.rev}、${esc(v.updatedAt.slice(0, 10))}更新。<a href="${u.history(e.slug)}">変更の履歴</a>。<a href="${u.index}">全項目の一覧</a>。内容が違うときは、<a href="${u.guide}">直しを提案できる</a>。</p>`,
  );
}

// 提出を受ける前に、承認されたらこの項目のページが何字になるかを数える
export function entryPageLength(e: Entry): number {
  return textLength(entryPage("https://ai-capability-catalog.fybe-jp.workers.dev", { entry: e, rev: 999, updatedAt: "2026-12-02", via: e.aliases[0] }));
}

const KIND_LABEL: Record<string, string> = { seed: "種の投入", new: "新しい項目", edit: "書き換え", remove: "取り下げ" };

export type HistoryRow = { rev: number; kind: string; note: string; createdAt: string };

export function historyPage(origin: string, slug: string, entryId: string, removed: boolean, rows: HistoryRow[]): string {
  const u = urls(origin);
  return page(
    `${entryId} の変更の履歴 | AI能力カタログ`,
    `<h1>${esc(entryId)} の変更の履歴</h1>
<p>新しい順。変更は、提出を承認したときにだけ入る。${removed ? "この項目は取り下げてあり、公開の一覧には出ない。" : ""}</p>
<ul>
${rows.map((r) => `<li>版${r.rev}（${esc(r.createdAt.slice(0, 10))}、${KIND_LABEL[r.kind] ?? esc(r.kind)}）: ${esc(r.note)}</li>`).join("\n")}
</ul>
<p>${removed ? "" : `<a href="${u.entry(slug)}">いまの内容</a>。`}<a href="${u.index}">全項目の一覧</a>。</p>`,
  );
}

export type StatusView = { id: string; kind: "new" | "edit"; slug: string; status: "pending" | "approved" | "rejected"; reason: string | null; resultRev: number | null; createdAt: string; decidedAt: string | null };

// 提出の状態のページ。提出の中身は出さない（承認するまで公開の読み口に出さないため）
export function statusPage(origin: string, s: StatusView): string {
  const u = urls(origin);
  const state =
    s.status === "pending"
      ? "承認待ち。承認されるまで、提出の中身は公開されない。"
      : s.status === "approved"
        ? `承認済み。<a href="${u.entry(s.slug)}">${esc(s.slug)}</a> の版${s.resultRev ?? ""}として公開された。`
        : `却下。理由: ${esc(s.reason ?? "")}`;
  return page(
    "提出の状態 | AI能力カタログ",
    `<h1>提出の状態</h1>
<p>${state}</p>
<ul>
<li>提出の id: ${esc(s.id)}</li>
<li>種類: ${s.kind === "new" ? "新しい項目の提案" : "いまある項目の書き換えの提案"}</li>
<li>対象の slug: ${esc(s.slug)}</li>
<li>提出した日時: ${esc(s.createdAt)}</li>
${s.decidedAt ? `<li>決まった日時: ${esc(s.decidedAt)}</li>\n` : ""}</ul>
<p><a href="${u.guide}">提出の手順</a>。<a href="${u.index}">全項目の一覧</a>。</p>`,
    { noindex: true },
  );
}

export function notFoundPage(origin: string, what: string): string {
  const u = urls(origin);
  return page(
    "見つかりません | AI能力カタログ",
    `<h1>見つかりません</h1>
<p>${esc(what)}</p>
<p><a href="${u.index}">全項目の一覧</a>から選び直す。URL を自分で組み立てずに、一覧のリンクを開く。</p>`,
    { noindex: true },
  );
}
