// 種の項目で、公開のページが1枚 PAGE_BUDGET 字以内に収まっているかを数える。超えたページがあれば終了コード1で止まる。
// 使い方: bun scripts/check-pages.ts
import { PAGE_BUDGET } from "../lib/config";
import { guidePage } from "../lib/docs";
import { entryPageLength, indexPages, textLength } from "../lib/html";
import { SEED_ENTRIES } from "../seeds/build";

// ページを配っているホストの全部。短いほうだけで数えると、長いほうで配るページを数え不足にする
const origins = ["https://can.fybe.jp", "https://ai-capability-catalog.fybe-jp.workers.dev"];
let over = 0;
const report = (name: string, n: number) => {
  if (n > PAGE_BUDGET) over++;
  console.log(`${n > PAGE_BUDGET ? "超過" : "  ok"} ${String(n).padStart(5)} ${name}`);
};
for (const origin of origins) {
  indexPages(origin, SEED_ENTRIES.map((e) => ({ slug: e.slug, entryId: e.id }))).forEach((p, i) => report(`${origin}${i === 0 ? "/" : `/list/${i + 1}`}`, textLength(p)));
  report(`${origin}/guide`, textLength(guidePage(origin)));
}
// 項目のページは、entryPageLength が長いほうの origin で数える
for (const e of SEED_ENTRIES) report(`/ai/${e.slug}`, entryPageLength(e));
if (over) {
  console.error(`上限（${PAGE_BUDGET} 字）を超えたページが ${over}件ある`);
  process.exit(1);
}
