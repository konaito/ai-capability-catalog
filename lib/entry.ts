// 項目のデータ形式と、提出の検証。
// 1項目は「AI の1つの面（製品×モード）」で、主張（claims）の並びを持つ。
// 主張ごとに、根拠の種類（文書／実測／未確認）、出典 URL、確かめた日を持てる。
import { z } from "zod";
import { MAX_ALIASES, MAX_CLAIMS, MAX_REFERENCES } from "./config";

// 根拠の種類。documented=公式ページの記載、measured=実際に動かして確かめた、unverified=どちらも無い
export const BASIS = ["documented", "measured", "unverified"] as const;
export type Basis = (typeof BASIS)[number];
export const BASIS_LABEL: Record<Basis, string> = { documented: "文書", measured: "実測", unverified: "未確認" };

// 固定 URL に使う slug。英小文字と数字をハイフンでつなぐ
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// 表示用の id と別名。chatgpt<work>@desktop のように < > @ . _ - を使える
export const NAME_RE = /^[a-z0-9][a-z0-9<>@._-]*$/;

// 制御文字を含まない1行の文
const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((s) => !/[\u0000-\u001f\u007f]/.test(s), "改行や制御文字は使えません");

const httpUrl = z
  .string()
  .trim()
  .max(300)
  .refine((s) => {
    try {
      const u = new URL(s);
      return (u.protocol === "https:" || u.protocol === "http:") && !/[\s<>"']/.test(s);
    } catch {
      return false;
    }
  }, "http か https の URL にしてください");

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD の形にしてください")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "実在する日付にしてください");

const slug = z.string().max(64).regex(SLUG_RE, "slug は英小文字と数字をハイフンでつないだ形にしてください（例: chatgpt-work）");
const name = z.string().max(64).regex(NAME_RE, "英小文字、数字、< > @ . _ - だけを使えます");

export const claimSchema = z
  .object({
    // 何についての主張か（例: 概要、URL の取得）
    topic: line(40),
    // 主張の本文
    text: line(300),
    basis: z.enum(BASIS),
    // 出典。文書なら公式ページ、実測なら記録を置いた場所
    source_url: httpUrl.optional(),
    // 確かめた日
    checked_on: day.optional(),
    // 条件や測り方などの補足
    note: line(200).optional(),
  })
  .strict();
export type Claim = z.infer<typeof claimSchema>;

export const entrySchema = z
  .object({
    id: name,
    slug,
    aliases: z.array(name).max(MAX_ALIASES).default([]),
    claims: z.array(claimSchema).min(1).max(MAX_CLAIMS),
    // 読んだ公式ページ。主張と1対1に結べないページをここに並べる
    references: z.array(httpUrl).max(MAX_REFERENCES).default([]),
  })
  .strict()
  .superRefine((e, ctx) => {
    if (new Set(e.aliases).size !== e.aliases.length) ctx.addIssue({ code: "custom", path: ["aliases"], message: "同じ別名が2つあります" });
    if (e.aliases.includes(e.slug)) ctx.addIssue({ code: "custom", path: ["aliases"], message: "slug と同じ別名は要りません" });
    e.claims.forEach((c, i) => {
      if (c.basis === "documented") {
        if (!c.checked_on) ctx.addIssue({ code: "custom", path: ["claims", i, "checked_on"], message: "文書を根拠にする主張には、確かめた日が要ります" });
        if (!c.source_url && e.references.length === 0)
          ctx.addIssue({ code: "custom", path: ["claims", i, "source_url"], message: "文書を根拠にする主張には、source_url か references が要ります" });
      }
      if (c.basis === "measured") {
        if (!c.checked_on) ctx.addIssue({ code: "custom", path: ["claims", i, "checked_on"], message: "実測を根拠にする主張には、確かめた日が要ります" });
        if (!c.note) ctx.addIssue({ code: "custom", path: ["claims", i, "note"], message: "実測を根拠にする主張には、条件と測り方を note に書いてください" });
      }
    });
  });
export type Entry = z.infer<typeof entrySchema>;

// 提出の本文。entry は提案する内容の全文で、差分ではない
export const submissionSchema = z
  .object({
    // new=新しい項目、edit=いまある項目の書き換え
    kind: z.enum(["new", "edit"]),
    entry: entrySchema,
    // edit のとき、読んだ版（GET /api/entries/<slug> の rev）
    base_rev: z.number().int().min(1).optional(),
    // 何を、なぜ変えるか
    note: line(300),
  })
  .strict()
  .superRefine((s, ctx) => {
    if (s.kind === "edit" && s.base_rev === undefined)
      ctx.addIssue({ code: "custom", path: ["base_rev"], message: "edit には base_rev（読んだ版）が要ります" });
    if (s.kind === "new" && s.base_rev !== undefined) ctx.addIssue({ code: "custom", path: ["base_rev"], message: "new に base_rev は要りません" });
  });
export type Submission = z.infer<typeof submissionSchema>;

// 検証の失敗を、項目の場所つきの1行ずつにする。受け取った値そのものは写さない
export function issuesText(err: z.ZodError): string {
  return err.issues
    .slice(0, 8)
    .map((i) => `${i.path.join(".") || "(本文)"}: ${i.message}`)
    .join(" / ");
}

// 項目が引ける名前の全部。slug、別名、表示用の id
export function namesOf(e: Entry): string[] {
  return [...new Set([e.slug, e.id, ...e.aliases])];
}

// 主張1つを1行の文にする。公開のページ、差分、字数の検査で同じ形を使う
export function claimLine(c: Claim): string {
  const tail = [c.checked_on ? `確かめた日 ${c.checked_on}` : "", c.source_url ? `出典 ${c.source_url}` : "", c.note ? `補足 ${c.note}` : ""].filter(Boolean);
  return `［${BASIS_LABEL[c.basis]}］${c.topic}: ${c.text}${tail.length ? `（${tail.join("、")}）` : ""}`;
}

// 項目を行の並びにする。差分はこの行どうしを比べる
export function entryLines(e: Entry): string[] {
  return [
    `id: ${e.id}`,
    `slug: ${e.slug}`,
    `別名: ${e.aliases.length ? e.aliases.join("、") : "なし"}`,
    ...e.claims.map(claimLine),
    ...e.references.map((u) => `読んだページ: ${u}`),
  ];
}
