// 上限と既定値。数値はどれも仮置き（README の「仮置きしたこと」を参照）。

// 1ページの本文（タグを除いた文字数に、リンク先の URL の長さを足した数）の上限。
// 実測（eki-annai、2026-11-17）: Gemini の 3.5 Flash-Lite は text/html の先頭 4,000〜6,000 字の間までしか読まなかった
export const PAGE_BUDGET = 3500;
// skill.md 1枚の字数の上限。Markdown の全文（frontmatter と URL を含む）の文字数で数える。
// 1枚を小さく保ち、手順ごとに分けて、ルートの skill.md から絶対 URL でたどる。scripts/verify.sh もこの行を読む
export const SKILL_BUDGET = 2000;

// 提出の本文の大きさ（バイト）
export const MAX_BODY_BYTES = 16 * 1024;
// 同じ接続元から1分に受ける提出の回数。検証で落ちた提出も数える
export const SUBMITS_PER_MINUTE = 10;
// 承認待ちの提出がこの件数に達したら、新しい提出を断る
export const MAX_PENDING = 50;

// 1項目の中身の上限
export const MAX_CLAIMS = 12;
export const MAX_ALIASES = 8;
export const MAX_REFERENCES = 8;

// 一覧で読む行の上限。公開の読み口が1回に読む D1 の行を、この数で止める
export const MAX_LIST_ROWS = 500;
// 履歴のページに出す版の数（新しい順）
export const MAX_HISTORY_ROWS = 30;
// 却下の理由と、取り下げの理由の長さ
export const MAX_REASON_CHARS = 300;
