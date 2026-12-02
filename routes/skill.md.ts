import { defineHandler } from "void";
import { skillMd } from "../lib/docs";
import { MD_HEADERS } from "../lib/http";

// カタログの説明、読み方、ほかの skill.md への絶対 URL（Markdown）。text/markdown を読める AI 向け
export const GET = defineHandler((c) => c.text(skillMd(new URL(c.req.url).origin), 200, MD_HEADERS));
