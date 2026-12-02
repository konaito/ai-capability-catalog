// 種の表（seeds/table.ts）を、項目のデータ形式（lib/entry.ts の Entry）にする。
// 種の根拠は公式ページの記載（文書）だけで、実測は付けない。公式ページで確認できていないものは「未確認」にする。
import { entrySchema, type Claim, type Entry } from "../lib/entry";
import { SEED_CHECKED_ON, SEED_ROWS, type Fetch, type SeedRow } from "./table";

const FETCH_CLAIM: Record<Fetch, { text: string; basis: Claim["basis"] }> = {
  記載あり: { text: "URL やページを開く道具の記載が、公式ページにある", basis: "documented" },
  検索のみ: { text: "公式ページにあるのは検索の記載だけ。URL を開く道具の記載は確認できていない", basis: "documented" },
  端末あり: { text: "手元か VM の端末を持つと、公式ページに書いてある", basis: "documented" },
  未記載: { text: "URL を取りに来る道具は、公式ページで確認できていない", basis: "unverified" },
};

function seedEntry(row: SeedRow): Entry {
  // 読んだページが1つなら、その URL を主張の出典にする。2つ以上なら、どの主張がどのページかを決めずに references に並べる
  const single = row.pages.length === 1 ? row.pages[0] : undefined;
  const cite = (c: Claim): Claim => (c.basis === "documented" && single ? { ...c, source_url: single } : c);
  const about: Claim = row.aboutUnverified
    ? { topic: "概要", text: row.about, basis: "unverified", checked_on: SEED_CHECKED_ON, note: row.aboutUnverified }
    : { topic: "概要", text: row.about, basis: "documented", checked_on: SEED_CHECKED_ON };
  const fetch: Claim = { topic: "URL の取得", ...FETCH_CLAIM[row.fetch], checked_on: SEED_CHECKED_ON };
  const claims = [cite(about), cite(fetch)];
  // どの主張の出典にもならなかったページは、読んだページとして残す
  const cited = claims.some((c) => c.source_url);
  return entrySchema.parse({ id: row.id, slug: row.slug, aliases: row.aliases ?? [], claims, references: cited ? [] : row.pages });
}

export const SEED_ENTRIES: Entry[] = SEED_ROWS.map(seedEntry);
