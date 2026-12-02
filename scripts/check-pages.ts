// 種の項目で、公開のページが1枚 PAGE_BUDGET 字以内に、skill.md が1枚 SKILL_BUDGET 字以内に収まっているかを数える。
// 超えたものがあれば終了コード1で止まる。
// 使い方: bun scripts/check-pages.ts
import { PAGE_BUDGET, SKILL_BUDGET } from "../lib/config";
import { guidePage, skillLength, skillMd, submitSkillMd } from "../lib/docs";
import { entryPageLength, indexPages, textLength } from "../lib/html";
import { SEED_ENTRIES } from "../seeds/build";

// ページを配っているホストの全部。短いほうだけで数えると、長いほうで配るページを数え不足にする
const origins = ["https://can.fybe.jp", "https://ai-capability-catalog.fybe-jp.workers.dev"];
let over = 0;
const report = (name: string, n: number, budget = PAGE_BUDGET) => {
  if (n > budget) over++;
  console.log(`${n > budget ? "超過" : "  ok"} ${String(n).padStart(5)} ${name}`);
};
for (const origin of origins) {
  indexPages(origin, SEED_ENTRIES.map((e) => ({ slug: e.slug, entryId: e.id }))).forEach((p, i) => report(`${origin}${i === 0 ? "/" : `/list/${i + 1}`}`, textLength(p)));
  report(`${origin}/guide`, textLength(guidePage(origin)));
  report(`${origin}/skill.md（上限 ${SKILL_BUDGET}）`, skillLength(skillMd(origin)), SKILL_BUDGET);
  report(`${origin}/api/submissions/skill.md（上限 ${SKILL_BUDGET}）`, skillLength(submitSkillMd(origin)), SKILL_BUDGET);
}
// 項目のページは、entryPageLength が長いほうの origin で数える
for (const e of SEED_ENTRIES) report(`/ai/${e.slug}`, entryPageLength(e));
if (over) {
  console.error(`上限（ページは ${PAGE_BUDGET} 字、skill.md は ${SKILL_BUDGET} 字）を超えたものが ${over}件ある`);
  process.exit(1);
}
