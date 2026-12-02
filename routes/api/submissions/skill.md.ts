import { defineHandler } from "void";
import { submitSkillMd } from "../../../lib/docs";
import { MD_HEADERS } from "../../../lib/http";

// 提出の手順（Markdown）。提出の口（POST /api/submissions）の下に置く。D1 も回数の表も触らない。
// 静的な区切り（skill.md）は [id].ts より先に当たる。提出の id は s_ と16進32桁なので、この名前と重ならない
export const GET = defineHandler((c) => c.text(submitSkillMd(new URL(c.req.url).origin), 200, MD_HEADERS));
