// 種、項目の検証、ページの字数、差分の確認。D1 を使わない部分だけを見る
import { describe, expect, test } from "bun:test";
import { PAGE_BUDGET } from "../lib/config";
import { entryDiff } from "../lib/diff";
import { guidePage, skillMd } from "../lib/docs";
import { entryLines, entrySchema, namesOf, submissionSchema } from "../lib/entry";
import { entryPage, entryPageLength, indexPages, statusPage, textLength } from "../lib/html";
import { SEED_ENTRIES } from "../seeds/build";
import { SEED_ROWS } from "../seeds/table";

const ORIGIN = "https://can.fybe.jp";
// ページを配っているホストの全部。字数は、長いほうの origin でも上限に収まることを見る
const ORIGINS = [ORIGIN, "https://ai-capability-catalog.fybe-jp.workers.dev"];

describe("種", () => {
  test("32項目あり、slug も名前も重ならない", () => {
    expect(SEED_ENTRIES.length).toBe(32);
    expect(new Set(SEED_ENTRIES.map((e) => e.slug)).size).toBe(32);
    const names = SEED_ENTRIES.flatMap(namesOf);
    expect(new Set(names).size).toBe(names.length);
  });

  test("cursor は grok-build@desktop の別名", () => {
    const e = SEED_ENTRIES.find((x) => x.aliases.includes("cursor"));
    expect(e?.slug).toBe("grok-build-desktop");
    expect(e?.id).toBe("grok-build@desktop");
  });

  test("実測の主張は無い。文書の主張には確かめた日と出典がある", () => {
    for (const e of SEED_ENTRIES) {
      for (const c of e.claims) {
        expect(c.basis).not.toBe("measured");
        if (c.basis === "documented") {
          expect(c.checked_on).toBe("2026-12-02");
          expect(Boolean(c.source_url) || e.references.length > 0).toBe(true);
        }
      }
    }
  });

  test("表で「未記載」の項目は、URL の取得が未確認になる", () => {
    for (const row of SEED_ROWS) {
      const e = SEED_ENTRIES.find((x) => x.slug === row.slug)!;
      const fetch = e.claims.find((c) => c.topic === "URL の取得")!;
      expect(fetch.basis).toBe(row.fetch === "未記載" ? "unverified" : "documented");
    }
  });
});

describe("ページの字数", () => {
  test(`種の項目のページは、どれも ${PAGE_BUDGET} 字以内`, () => {
    for (const e of SEED_ENTRIES) expect(entryPageLength(e)).toBeLessThanOrEqual(PAGE_BUDGET);
  });

  test.each(ORIGINS)("入口は1枚に収まり、32項目の全部へ絶対 URL のリンクがある（%s）", (origin) => {
    const pages = indexPages(
      origin,
      SEED_ENTRIES.map((e) => ({ slug: e.slug, entryId: e.id })),
    );
    expect(pages.length).toBe(1);
    expect(textLength(pages[0])).toBeLessThanOrEqual(PAGE_BUDGET);
    for (const e of SEED_ENTRIES) expect(pages[0]).toContain(`href="${origin}/ai/${e.slug}"`);
  });

  test.each(ORIGINS)("項目が増えたら入口を分け、どのページも上限に収まり、全項目が載る（%s）", (origin) => {
    const rows = Array.from({ length: 200 }, (_, i) => ({ slug: `some-agent-surface-${i}`, entryId: `some-agent<surface-${i}>` }));
    const pages = indexPages(origin, rows);
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) expect(textLength(p)).toBeLessThanOrEqual(PAGE_BUDGET);
    for (const r of rows) expect(pages.filter((p) => p.includes(`href="${origin}/ai/${r.slug}"`)).length).toBe(1);
    expect(pages[0]).toContain(`href="${origin}/list/2"`);
  });

  test.each(ORIGINS)("手順のページも上限に収まる（%s）", (origin) => {
    expect(textLength(guidePage(origin))).toBeLessThanOrEqual(PAGE_BUDGET);
    expect(skillMd(origin)).toContain(`${origin}/api/submissions`);
  });

  test("ページの中の絶対 URL は、渡した origin だけを向く", () => {
    const other = ORIGINS[1];
    const rows = SEED_ENTRIES.map((e) => ({ slug: e.slug, entryId: e.id }));
    for (const text of [...indexPages(ORIGIN, rows), guidePage(ORIGIN), skillMd(ORIGIN)]) expect(text).not.toContain(other);
  });
});

describe("項目の検証", () => {
  const base = { id: "example<agent>", slug: "example-agent", aliases: [], references: [] };
  const claim = { topic: "URL の取得", text: "開けた", basis: "unverified" as const };

  test("通る形", () => {
    expect(entrySchema.safeParse({ ...base, claims: [claim] }).success).toBe(true);
  });

  test("slug に < > @ や大文字は使えない", () => {
    for (const slug of ["chatgpt<work>", "a@b", "Claude", "a--b", "-a", ""]) expect(entrySchema.safeParse({ ...base, slug, claims: [claim] }).success).toBe(false);
  });

  test("文書には確かめた日と出典が、実測には確かめた日と条件が要る", () => {
    const doc = { ...claim, basis: "documented" as const };
    expect(entrySchema.safeParse({ ...base, claims: [doc] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, claims: [{ ...doc, checked_on: "2026-12-02" }] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, claims: [{ ...doc, checked_on: "2026-12-02", source_url: "https://example.com/a" }] }).success).toBe(true);
    expect(entrySchema.safeParse({ ...base, references: ["https://example.com/a"], claims: [{ ...doc, checked_on: "2026-12-02" }] }).success).toBe(true);
    const measured = { ...claim, basis: "measured" as const, checked_on: "2026-12-02" };
    expect(entrySchema.safeParse({ ...base, claims: [measured] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, claims: [{ ...measured, note: "1回試した" }] }).success).toBe(true);
  });

  test("http と https のほかの URL、改行、知らない項目は断る", () => {
    expect(entrySchema.safeParse({ ...base, claims: [{ ...claim, source_url: "javascript:alert(1)" }] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, references: ["ftp://example.com/"], claims: [claim] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, claims: [{ ...claim, text: "a\nb" }] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, claims: [claim], extra: 1 }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, claims: [] }).success).toBe(false);
  });

  test("edit には base_rev が要り、new には要らない", () => {
    const entry = { ...base, claims: [claim] };
    expect(submissionSchema.safeParse({ kind: "edit", note: "直す", entry }).success).toBe(false);
    expect(submissionSchema.safeParse({ kind: "edit", base_rev: 1, note: "直す", entry }).success).toBe(true);
    expect(submissionSchema.safeParse({ kind: "new", base_rev: 1, note: "足す", entry }).success).toBe(false);
    expect(submissionSchema.safeParse({ kind: "new", note: "足す", entry }).success).toBe(true);
    expect(submissionSchema.safeParse({ kind: "new", note: "", entry }).success).toBe(false);
  });

  test("主張を上限まで長く書くと、ページの上限を超える（提出の段で断れる）", () => {
    const long = { topic: "あ".repeat(40), text: "あ".repeat(300), basis: "unverified" as const, note: "あ".repeat(200) };
    const e = entrySchema.parse({ ...base, claims: Array(12).fill(long) });
    expect(entryPageLength(e)).toBeGreaterThan(PAGE_BUDGET);
  });
});

describe("出力", () => {
  test("提出に由来する文字はエスケープし、http と https だけをリンクにする", () => {
    const e = entrySchema.parse({
      id: "x<script>",
      slug: "x-script",
      aliases: [],
      references: ["https://example.com/?a=1&b=2"],
      claims: [{ topic: "<b>t</b>", text: '"><img src=x onerror=1>', basis: "unverified", note: "<i>" }],
    });
    const html = entryPage(ORIGIN, { entry: e, rev: 1, updatedAt: "2026-12-02T00:00:00.000Z" });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>t</b>");
    expect(html).toContain('href="https://example.com/?a=1&amp;b=2"');
  });

  test("提出の状態のページに出すのは、状態と理由だけ", () => {
    const html = statusPage(ORIGIN, { id: "s_x", kind: "new", slug: "a", status: "rejected", reason: "<b>理由</b>", resultRev: null, createdAt: "2026-12-02T00:00:00.000Z", decidedAt: null });
    expect(html).toContain("&lt;b&gt;理由&lt;/b&gt;");
    expect(html).toContain('name="robots" content="noindex');
  });

  test("差分は、足す行と消す行を分ける", () => {
    const cur = SEED_ENTRIES[0];
    const next = { ...cur, claims: [...cur.claims.slice(0, 1), { topic: "確認用", text: "足した", basis: "unverified" as const }] };
    const d = entryDiff(cur, next);
    expect(d.filter((x) => x.op === "add").map((x) => x.text)).toEqual(["［未確認］確認用: 足した"]);
    expect(d.filter((x) => x.op === "del").length).toBe(1);
    expect(entryDiff(null, cur).every((x) => x.op === "add")).toBe(true);
    expect(entryDiff(null, cur).length).toBe(entryLines(cur).length);
  });
});
