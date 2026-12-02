import { defineHandler } from "void";
import { skillMd } from "../lib/docs";

// 読み方と、提出の手順（Markdown）。長い text/plain を読める AI 向け
export const GET = defineHandler((c) =>
  c.text(skillMd(new URL(c.req.url).origin), 200, { "Content-Type": "text/markdown; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache" }),
);
