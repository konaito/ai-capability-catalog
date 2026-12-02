// 項目の読み出し、提出、承認、却下、取り下げ。
// 公開の内容（entries）を変えるのは approve と removeEntry だけで、どちらも Access の裏のルートからしか呼ばない。
// 読みは毎回 D1 から読む。isolate の中に使い回しを置かないので、承認した内容は次の GET から出る。
import { aliases, entries, revisions, submissions } from "@schema";
import { and, count, db, desc, eq, inArray, isNull, ne } from "void/db";
import { MAX_HISTORY_ROWS, MAX_LIST_ROWS, MAX_PENDING, PAGE_BUDGET } from "./config";
import { entrySchema, namesOf, type Entry, type Submission } from "./entry";
import { entryPageLength } from "./html";
import { ConflictError, InputError, LimitError, NotFoundError } from "./http";

const now = () => new Date().toISOString();

function randomId(prefix: string): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return prefix + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

function parseEntry(json: string): Entry {
  return entrySchema.parse(JSON.parse(json));
}

export type EntryRow = { slug: string; entryId: string; rev: number; entry: Entry; updatedAt: string };

// 公開中の項目の一覧（slug の順）。入口のページと /api/entries が使う
export async function listEntries(): Promise<{ slug: string; entryId: string; rev: number; updatedAt: string }[]> {
  return db
    .select({ slug: entries.slug, entryId: entries.entryId, rev: entries.rev, updatedAt: entries.updatedAt })
    .from(entries)
    .where(isNull(entries.removedAt))
    .orderBy(entries.slug)
    .limit(MAX_LIST_ROWS);
}

// 名前（slug、別名、表示用の id）から公開中の項目を引く。主キーで1行ずつ読む
export async function findEntry(name: string): Promise<EntryRow | null> {
  if (!name || name.length > 64) return null;
  let rows = await db.select().from(entries).where(eq(entries.slug, name)).limit(1);
  if (!rows[0]) {
    const a = await db.select({ slug: aliases.slug }).from(aliases).where(eq(aliases.alias, name)).limit(1);
    if (!a[0]) return null;
    rows = await db.select().from(entries).where(eq(entries.slug, a[0].slug)).limit(1);
  }
  const r = rows[0];
  if (!r || r.removedAt) return null;
  return { slug: r.slug, entryId: r.entryId, rev: r.rev, entry: parseEntry(r.content), updatedAt: r.updatedAt };
}

export type History = { slug: string; entryId: string; removed: boolean; rows: { rev: number; kind: string; note: string; createdAt: string }[] };

// 変更の履歴（新しい順）。取り下げた項目の履歴も読める。内容の列は読まない
export async function getHistory(slug: string): Promise<History | null> {
  if (!slug || slug.length > 64) return null;
  const e = await db.select({ slug: entries.slug, entryId: entries.entryId, removedAt: entries.removedAt }).from(entries).where(eq(entries.slug, slug)).limit(1);
  if (!e[0]) return null;
  const rows = await db
    .select({ rev: revisions.rev, kind: revisions.kind, note: revisions.note, createdAt: revisions.createdAt })
    .from(revisions)
    .where(eq(revisions.slug, slug))
    .orderBy(desc(revisions.rev))
    .limit(MAX_HISTORY_ROWS);
  return { slug: e[0].slug, entryId: e[0].entryId, removed: !!e[0].removedAt, rows };
}

// 提案の名前（slug、別名、id）が、ほかの項目の名前と重なっていないかを確かめる。重なった名前を返す
async function nameCollisions(e: Entry): Promise<string[]> {
  const names = namesOf(e);
  const others = names.filter((n) => n !== e.slug);
  const [asSlug, asAlias] = await Promise.all([
    // 別名や id が、ほかの項目の slug と同じ
    others.length ? db.select({ name: entries.slug }).from(entries).where(inArray(entries.slug, others)).limit(others.length) : [],
    // slug、別名、id が、ほかの項目の別名や id と同じ
    db
      .select({ name: aliases.alias })
      .from(aliases)
      .where(and(inArray(aliases.alias, names), ne(aliases.slug, e.slug)))
      .limit(names.length),
  ]);
  return [...new Set([...asSlug, ...asAlias].map((r) => r.name))];
}

type EntryState = { rev: number; removed: boolean } | null;

async function entryState(slug: string): Promise<EntryState> {
  const rows = await db.select({ rev: entries.rev, removedAt: entries.removedAt }).from(entries).where(eq(entries.slug, slug)).limit(1);
  return rows[0] ? { rev: rows[0].rev, removed: !!rows[0].removedAt } : null;
}

// 提出が、いまの公開の内容に当てられるかを確かめる。提出を受けるときと、承認するときの両方で使う
async function checkApplicable(kind: "new" | "edit", entry: Entry, baseRev: number | null): Promise<EntryState> {
  const state = await entryState(entry.slug);
  if (kind === "new") {
    if (state && !state.removed) throw new ConflictError(`slug ${entry.slug} の項目はもうあります。書き換えるなら kind を edit にしてください`);
  } else {
    if (!state || state.removed) throw new ConflictError(`slug ${entry.slug} の項目はありません。新しく作るなら kind を new にしてください`);
    if (baseRev !== state.rev) throw new ConflictError(`項目はいま版${state.rev}です（base_rev は ${baseRev}）。いまの内容を読み直して、出し直してください`);
  }
  const hit = await nameCollisions(entry);
  if (hit.length) throw new ConflictError(`ほかの項目の名前と重なっています: ${hit.join("、")}`);
  return state;
}

// 提出を受ける。pending で入れ、状態を読むための id を返す。提出者を見分ける値は何も保存しない
export async function createSubmission(input: Submission): Promise<{ id: string }> {
  const length = entryPageLength(input.entry);
  if (length > PAGE_BUDGET) throw new InputError(`この内容だと項目のページが ${length} 字になります。${PAGE_BUDGET} 字までにしてください（主張を減らすか、短くする）`);
  await checkApplicable(input.kind, input.entry, input.base_rev ?? null);

  const [{ n }] = await db.select({ n: count() }).from(submissions).where(eq(submissions.status, "pending"));
  if (n >= MAX_PENDING) throw new LimitError("承認待ちの提出が上限に達しています。時間をおいてください", 3600);

  const id = randomId("s_");
  await db.insert(submissions).values({
    id,
    kind: input.kind,
    slug: input.entry.slug,
    baseRev: input.base_rev ?? null,
    content: JSON.stringify(input.entry),
    note: input.note,
    status: "pending",
    reason: null,
    resultRev: null,
    createdAt: now(),
    decidedAt: null,
  });
  return { id };
}

export type SubmissionStatus = {
  id: string;
  kind: "new" | "edit";
  slug: string;
  status: "pending" | "approved" | "rejected";
  reason: string | null;
  resultRev: number | null;
  createdAt: string;
  decidedAt: string | null;
};

// 提出の状態。中身（content と note）は返さない。公開の GET から読めるのは、ここで返す列だけ
export async function getSubmissionStatus(id: string): Promise<SubmissionStatus | null> {
  if (!/^s_[0-9a-f]{32}$/.test(id)) return null;
  const rows = await db
    .select({
      id: submissions.id,
      kind: submissions.kind,
      slug: submissions.slug,
      status: submissions.status,
      reason: submissions.reason,
      resultRev: submissions.resultRev,
      createdAt: submissions.createdAt,
      decidedAt: submissions.decidedAt,
    })
    .from(submissions)
    .where(eq(submissions.id, id))
    .limit(1);
  return rows[0] ?? null;
}

// ここから下は、Access の裏のルートだけが呼ぶ

export type PendingRow = { id: string; kind: "new" | "edit"; slug: string; note: string; createdAt: string };

// 承認待ちの一覧（古い順）
export async function listPending(): Promise<PendingRow[]> {
  return db
    .select({ id: submissions.id, kind: submissions.kind, slug: submissions.slug, note: submissions.note, createdAt: submissions.createdAt })
    .from(submissions)
    .where(eq(submissions.status, "pending"))
    .orderBy(submissions.createdAt)
    .limit(MAX_PENDING);
}

export type SubmissionDetail = SubmissionStatus & {
  note: string;
  baseRev: number | null;
  proposed: Entry;
  // いまの公開の内容。無いか、取り下げ済みなら null
  current: { rev: number; entry: Entry } | null;
  // 承認できない理由。無ければ null
  blocked: string | null;
};

export async function getSubmission(id: string): Promise<SubmissionDetail | null> {
  if (!/^s_[0-9a-f]{32}$/.test(id)) return null;
  const rows = await db.select().from(submissions).where(eq(submissions.id, id)).limit(1);
  const s = rows[0];
  if (!s) return null;
  const proposed = parseEntry(s.content);
  const cur = await db.select().from(entries).where(eq(entries.slug, s.slug)).limit(1);
  const current = cur[0] && !cur[0].removedAt ? { rev: cur[0].rev, entry: parseEntry(cur[0].content) } : null;
  let blocked: string | null = null;
  if (s.status === "pending") {
    try {
      await checkApplicable(s.kind, proposed, s.baseRev);
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
      blocked = e.message;
    }
  }
  return {
    id: s.id,
    kind: s.kind,
    slug: s.slug,
    status: s.status,
    reason: s.reason,
    resultRev: s.resultRev,
    createdAt: s.createdAt,
    decidedAt: s.decidedAt,
    note: s.note,
    baseRev: s.baseRev,
    proposed,
    current,
    blocked,
  };
}

function aliasRows(e: Entry) {
  return namesOf(e)
    .filter((n) => n !== e.slug)
    .map((alias) => ({ alias, slug: e.slug }));
}

// 承認。提出の内容を公開の内容にし、履歴に1行足す。提出のあとに項目が変わっていたら、上書きせずに断る
export async function approve(id: string): Promise<{ slug: string; rev: number }> {
  const rows = await db.select().from(submissions).where(eq(submissions.id, id)).limit(1);
  const s = rows[0];
  if (!s) throw new NotFoundError("提出が見つかりません");
  if (s.status !== "pending") throw new ConflictError(`この提出はもう決まっています（${s.status}）`);
  const entry = parseEntry(s.content);
  const state = await checkApplicable(s.kind, entry, s.baseRev);
  const rev = (state?.rev ?? 0) + 1;
  const at = now();
  const content = JSON.stringify(entry);
  const names = aliasRows(entry);

  // 1つのトランザクションで当てる。同じ版を2回作ろうとすると revisions の主キーで失敗し、全部が取り消される
  await db.batch([
    db.insert(revisions).values({ slug: entry.slug, rev, kind: s.kind, content, submissionId: s.id, note: s.note, createdAt: at }),
    state
      ? db.update(entries).set({ entryId: entry.id, rev, content, updatedAt: at, removedAt: null }).where(and(eq(entries.slug, entry.slug), eq(entries.rev, state.rev)))
      : db.insert(entries).values({ slug: entry.slug, entryId: entry.id, rev, content, createdAt: at, updatedAt: at, removedAt: null }),
    db.delete(aliases).where(eq(aliases.slug, entry.slug)),
    ...(names.length ? [db.insert(aliases).values(names)] : []),
    db.update(submissions).set({ status: "approved", resultRev: rev, decidedAt: at }).where(and(eq(submissions.id, id), eq(submissions.status, "pending"))),
  ]);
  return { slug: entry.slug, rev };
}

// 却下。理由を残す。公開の内容は変えない
export async function reject(id: string, reason: string): Promise<void> {
  const rows = await db.select({ status: submissions.status }).from(submissions).where(eq(submissions.id, id)).limit(1);
  if (!rows[0]) throw new NotFoundError("提出が見つかりません");
  if (rows[0].status !== "pending") throw new ConflictError(`この提出はもう決まっています（${rows[0].status}）`);
  await db
    .update(submissions)
    .set({ status: "rejected", reason, decidedAt: now() })
    .where(and(eq(submissions.id, id), eq(submissions.status, "pending")));
}

// 取り下げ。項目を公開の読み口から外し、履歴に1行足す。別名は空け、履歴は残す
export async function removeEntry(slug: string, reason: string): Promise<{ slug: string; rev: number }> {
  const state = await entryState(slug);
  if (!state || state.removed) throw new NotFoundError(`slug ${slug} の公開中の項目はありません`);
  const rev = state.rev + 1;
  const at = now();
  await db.batch([
    db.insert(revisions).values({ slug, rev, kind: "remove", content: null, submissionId: null, note: reason, createdAt: at }),
    db.update(entries).set({ rev, updatedAt: at, removedAt: at }).where(and(eq(entries.slug, slug), eq(entries.rev, state.rev))),
    db.delete(aliases).where(eq(aliases.slug, slug)),
  ]);
  return { slug, rev };
}
