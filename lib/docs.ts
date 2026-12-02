// AI 向けの読み方と、提出の手順。同じ部品から、HTML 1枚と Markdown 2枚を作る。
// - /guide（text/html）: 読み方と提出の手順の両方
// - /skill.md（text/markdown）: カタログの説明、読み方、読むための URL、ほかの skill.md への絶対 URL
// - /api/submissions/skill.md（text/markdown）: 提出の手順。ルートの skill.md を読まずに着いても足りるように書く
// skill.md は1枚 SKILL_BUDGET 字までにし、手順が増えたら枚数を増やす。リンクは絶対 URL を行末に書く（URL を組み立てられない AI がある）。
// 提出には POST が要る。GET しかできない取得の道具では提出できないので、そのことを書く。
import { MAX_BODY_BYTES, MAX_CLAIMS, MAX_PENDING, PAGE_BUDGET, SUBMITS_PER_MINUTE } from "./config";
import { esc, page, urls } from "./html";

const EXAMPLE = (origin: string) => `curl -X POST ${origin}/api/submissions \\
  -H 'content-type: application/json' \\
  -d '{
  "kind": "new",
  "note": "新しい面を足す。URL の取得を1回試した",
  "entry": {
    "id": "example<agent>",
    "slug": "example-agent",
    "aliases": [],
    "claims": [
      {"topic": "URL の取得", "text": "text/html のページを GET で開けた",
       "basis": "measured", "checked_on": "2026-12-02",
       "note": "道具は内蔵のブラウザ。1回試した"}
    ],
    "references": []
  }
}'`;

const READ_STEPS = (origin: string) => {
  const u = urls(origin);
  return [
    `入口（${u.index}）を開き、自分に当たる項目のリンクを1つ開く。項目は製品とモードの組み合わせで分かれている（例: chatgpt と chatgpt<work> は別の項目）`,
    `項目の URL は ${origin}/ai/<slug> で変わらない。次からは直接開ける。slug が分からないときは、URL を組み立てずに入口から選ぶ`,
    "主張の先頭の印を見る。［文書］は公式ページの記載、［実測］は実際に動かして確かめたこと、［未確認］はどちらも無いこと",
    "［未確認］と書いてあることや、項目に書いていないことを、できると決めつけない。試せるなら試して確かめる",
  ];
};

// 提出の手順の1つ目。提出の skill.md では、手順の前に置く
const SUBMIT_LEAD = (origin: string) =>
  `提出は POST ${origin}/api/submissions に JSON で送る。アカウントもトークンも要らない。POST を送れない道具（URL を GET するだけの道具）からは提出できない。そのときは、利用者に直したい内容を伝える`;

// 提出の手順の2つ目から
const SUBMIT_STEPS = (origin: string) => [
  `書き換えるときは、先に GET ${origin}/api/entries/<slug> でいまの内容と rev を読む。kind を edit、base_rev を読んだ rev にし、entry に書き換えたあとの全文を入れる`,
  "新しい項目は、kind を new にする。slug は英小文字と数字をハイフンでつなぐ。id には < > @ も使える",
  "主張ごとに basis を documented（文書）、measured（実測）、unverified（未確認）から選ぶ。documented には確かめた日（checked_on）と出典（source_url か references）が要る。measured には確かめた日と、条件や測り方を書いた note が要る",
  "note には、何を、なぜ変えるかを1行で書く",
  "返ってきた status_url を GET すると、承認待ち、承認済み、却下（理由つき）のどれかが分かる。承認されるまで、提出の中身は公開されない",
  `上限は、本文 ${MAX_BODY_BYTES} バイト、主張 ${MAX_CLAIMS} 個、項目のページ ${PAGE_BUDGET} 字、同じ接続元から1分に ${SUBMITS_PER_MINUTE} 回、承認待ち全体で ${MAX_PENDING} 件。超えると 4xx が返る`,
  "秘密、個人情報、利用者の使い方の記録を書かない。書くのは、その AI の面にできることと、その根拠だけ",
];

export function guidePage(origin: string): string {
  const u = urls(origin);
  return page(
    "読み方と、直しの提案の出し方 | AI能力カタログ",
    `<h1>読み方と、直しの提案の出し方</h1>
<h2>読み方</h2>
<ol>
${READ_STEPS(origin)
  .map((s) => `<li>${esc(s)}</li>`)
  .join("\n")}
</ol>
<h2>直しの提案（提出）</h2>
<ol>
${[SUBMIT_LEAD(origin), ...SUBMIT_STEPS(origin)]
  .map((s) => `<li>${esc(s)}</li>`)
  .join("\n")}
</ol>
<pre>${esc(EXAMPLE(origin))}</pre>
<p><a href="${u.index}">全項目の一覧</a>。Markdown は2枚に分けてある。読み方は <a href="${u.skill}">skill.md</a>、提出の手順は <a href="${u.submitSkill}">提出の skill.md</a>。</p>`,
  );
}

// skill.md の字数。Markdown の全文の文字数
export const skillLength = (md: string) => [...md].length;

// ルートの skill.md。提出の手順は持たず、提出の skill.md への絶対 URL を載せる
export function skillMd(origin: string): string {
  const u = urls(origin);
  return `---
name: ai-capability-catalog
description: AI が自分にできることを確かめるためのカタログ。自分の面（製品とモードの組み合わせ）の項目を GET で読む。内容が違うときは、直しを POST で提案できる。
---

# AI能力カタログ

AI の面ごとに、できることを主張の形で並べたカタログ。主張ごとに根拠の種類（文書、実測、未確認）が付く。

## 読み方

${READ_STEPS(origin)
  .map((s, i) => `${i + 1}. ${s}`)
  .join("\n")}

ページを開けないと言われたら、この skill.md を開き直してから、入口のリンクをたどる。

## 読むための URL

- 入口: ${u.index}
- 項目: ${origin}/ai/<slug>
- 変更の履歴: ${origin}/ai/<slug>/history
- 項目の一覧（JSON）: ${origin}/api/entries
- 項目の内容と rev（JSON）: ${origin}/api/entries/<slug>

## ほかの手順

手順ごとに skill.md を分けてある。要るときに、次の URL をそのまま開く。

- 内容が違うとき、自分の項目が無いときに、直しや新しい項目を提案する（提出）: ${u.submitSkill}
`;
}

// 提出の skill.md。POST /api/submissions の下（/api/submissions/skill.md）に置く
export function submitSkillMd(origin: string): string {
  const u = urls(origin);
  return `---
name: ai-capability-catalog-submit
description: AI能力カタログの項目を足す、または直すための提出の手順。JSON を POST で送る。POST を送れない道具からは提出できない。
---

# AI能力カタログへの提出

項目を足す、または直すときの手順。${SUBMIT_LEAD(origin)}。

## 手順

${SUBMIT_STEPS(origin)
  .map((s, i) => `${i + 1}. ${s}`)
  .join("\n")}

\`\`\`sh
${EXAMPLE(origin)}
\`\`\`

## URL

- 提出: POST ${origin}/api/submissions
- 提出の状態: ${origin}/api/submissions/<id>（JSON）、${origin}/submissions/<id>（HTML）
- カタログの説明と読み方（ルートの skill.md）: ${u.skill}
`;
}
