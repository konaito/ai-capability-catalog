// AI能力カタログのテーブル。内容の正本はこの D1。
// 公開の読み口に出るのは entries（取り下げていない行）だけで、提出（submissions）の中身は承認するまで出さない。
import { index, integer, primaryKey, sqliteTable, text } from "void/schema-d1";

// 公開中の項目。1行が1項目の、いまの内容
export const entries = sqliteTable("entries", {
  // 固定 URL（/ai/<slug>）に使う名前
  slug: text("slug").primaryKey(),
  // 表示用の id（chatgpt<work> など）。content の id と同じ値
  entryId: text("entry_id").notNull(),
  // いまの版。承認のたびに1つ増える
  rev: integer("rev").notNull(),
  // lib/entry.ts の Entry を JSON にしたもの
  content: text("content").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  // 取り下げた日時。入っている行は公開の読み口に出さない。履歴（revisions）は残す
  removedAt: text("removed_at"),
});

// 別名から slug を引く。表示用の id（slug と違うとき）もここに入れる
export const aliases = sqliteTable(
  "aliases",
  {
    alias: text("alias").primaryKey(),
    slug: text("slug").notNull(),
  },
  (t) => [index("aliases_slug").on(t.slug)],
);

// 変更の履歴。承認、取り下げ、種の投入のたびに1行足す。消さない
export const revisions = sqliteTable(
  "revisions",
  {
    slug: text("slug").notNull(),
    rev: integer("rev").notNull(),
    kind: text("kind", { enum: ["seed", "new", "edit", "remove"] }).notNull(),
    // その版の内容（Entry の JSON）。取り下げの版は null
    content: text("content"),
    // もとになった提出。種と取り下げは null
    submissionId: text("submission_id"),
    // 何を、なぜ変えたか。提出の note か、取り下げの理由
    note: text("note").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.slug, t.rev] })],
);

// 提出。匿名で受け、提出者を見分ける値は何も持たない。pending で入り、承認か却下で決まる
export const submissions = sqliteTable(
  "submissions",
  {
    // 推測できない乱数。提出の状態を読む URL に使う
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["new", "edit"] }).notNull(),
    slug: text("slug").notNull(),
    // 提出者が読んだ版。edit では必須。承認のときにいまの版と違えば、上書きせずに断る
    baseRev: integer("base_rev"),
    // 提案する内容の全文（Entry の JSON）
    content: text("content").notNull(),
    // 何を、なぜ変えるか
    note: text("note").notNull(),
    status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull(),
    // 却下の理由
    reason: text("reason"),
    // 承認でできた版
    resultRev: integer("result_rev"),
    createdAt: text("created_at").notNull(),
    decidedAt: text("decided_at"),
  },
  (t) => [index("submissions_status_created_at").on(t.status, t.createdAt)],
);

// 接続元ごとの提出の回数。key は「範囲:接続元の IP の HMAC-SHA256」、window は1分ごとの通し番号（Unix 時刻 / 60）。
// IP そのものは保存しない。古い window の行は lib/rate.ts がときどき消す
export const rateCounters = sqliteTable(
  "rate_counters",
  {
    key: text("key").primaryKey(),
    window: integer("window").notNull(),
    n: integer("n").notNull(),
  },
  (t) => [index("rate_counters_window").on(t.window)],
);

// 設定の値。rate_salt（IP の HMAC の鍵）をマイグレーションで乱数から作って入れる。リポジトリには値を置かない
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
