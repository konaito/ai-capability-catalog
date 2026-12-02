// いまの内容と、提出の内容の差分。項目を行の並び（lib/entry.ts の entryLines）にして、行どうしを比べる。
import { diffArrays } from "diff";
import { entryLines, type Entry } from "./entry";

export type DiffLine = { op: "same" | "add" | "del"; text: string };

// current が null なら、全部が足される行になる
export function entryDiff(current: Entry | null, proposed: Entry): DiffLine[] {
  const parts = diffArrays(current ? entryLines(current) : [], entryLines(proposed));
  return parts.flatMap((p) => p.value.map((text): DiffLine => ({ op: p.added ? "add" : p.removed ? "del" : "same", text })));
}
