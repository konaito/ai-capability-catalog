// 種の32項目を入れるマイグレーション（SQL）を、seeds/ から作る。
// 使い方: bun scripts/build-seed-migration.ts
// 本番に当てたマイグレーションは書き換えない。このスクリプトは、ファイルがもうあれば止まる。
// 種を入れたあとの内容の正本は D1 で、直しは提出と承認で行う。seeds/ を書き換えても本番は変わらない。
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { namesOf } from "../lib/entry";
import { SEED_ENTRIES } from "../seeds/build";

const DIR = "db/migrations";
const TAG = "20261202110000_seed";
const SEEDED_AT = "2026-12-02T00:00:00.000Z";
const NOTE = "種。2026-12-02 に公式ページを読んで作った。実測ではない";

const sqlFile = `${DIR}/${TAG}.sql`;
if (existsSync(sqlFile)) {
  console.error(`${sqlFile} はもうある。当てたマイグレーションは書き換えない`);
  process.exit(1);
}

const q = (s: string) => `'${s.replaceAll("'", "''")}'`;
const names = new Set<string>();
for (const e of SEED_ENTRIES) {
  for (const n of namesOf(e)) {
    if (names.has(n)) {
      console.error(`名前が重なっている: ${n}`);
      process.exit(1);
    }
    names.add(n);
  }
}

const entryRows = SEED_ENTRIES.map((e) => `(${q(e.slug)}, ${q(e.id)}, 1, ${q(JSON.stringify(e))}, ${q(SEEDED_AT)}, ${q(SEEDED_AT)}, NULL)`);
const aliasRows = SEED_ENTRIES.flatMap((e) => namesOf(e).filter((n) => n !== e.slug).map((n) => `(${q(n)}, ${q(e.slug)})`));
const revisionRows = SEED_ENTRIES.map((e) => `(${q(e.slug)}, 1, 'seed', ${q(JSON.stringify(e))}, NULL, ${q(NOTE)}, ${q(SEEDED_AT)})`);

const sql = [
  `INSERT INTO \`entries\` (\`slug\`, \`entry_id\`, \`rev\`, \`content\`, \`created_at\`, \`updated_at\`, \`removed_at\`) VALUES\n${entryRows.join(",\n")};`,
  `INSERT INTO \`aliases\` (\`alias\`, \`slug\`) VALUES\n${aliasRows.join(",\n")};`,
  `INSERT INTO \`revisions\` (\`slug\`, \`rev\`, \`kind\`, \`content\`, \`submission_id\`, \`note\`, \`created_at\`) VALUES\n${revisionRows.join(",\n")};`,
  // 接続元の IP を HMAC にするときの鍵。データベースごとに乱数で作り、リポジトリには値を置かない
  "INSERT INTO `settings` (`key`, `value`) VALUES ('rate_salt', lower(hex(randomblob(32))));",
].join("\n--> statement-breakpoint\n");
writeFileSync(sqlFile, `${sql}\n`);

// drizzle の記録（journal と snapshot）に足す。表の形は変えないので、snapshot は直前のものを写す
const journalFile = `${DIR}/meta/_journal.json`;
const journal = JSON.parse(readFileSync(journalFile, "utf8")) as { entries: { idx: number; version: string; when: number; tag: string; breakpoints: boolean }[] };
const last = journal.entries.at(-1)!;
const snapshot = JSON.parse(readFileSync(`${DIR}/meta/${last.tag.split("_")[0]}_snapshot.json`, "utf8")) as { id: string; prevId: string };
writeFileSync(`${DIR}/meta/${TAG.split("_")[0]}_snapshot.json`, `${JSON.stringify({ ...snapshot, id: randomUUID(), prevId: snapshot.id }, null, 2)}\n`);
journal.entries.push({ idx: last.idx + 1, version: last.version, when: last.when + 1000, tag: TAG, breakpoints: true });
writeFileSync(journalFile, `${JSON.stringify(journal, null, 2)}\n`);

console.log(`${sqlFile}: 項目 ${entryRows.length}件、別名 ${aliasRows.length}件、履歴 ${revisionRows.length}件`);
