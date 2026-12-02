import { defineHandler } from "void";
import { guidePage } from "../lib/docs";
import { HTML_HEADERS } from "../lib/http";

// 読み方と、提出の手順（text/html）
export const GET = defineHandler((c) => c.html(guidePage(new URL(c.req.url).origin), 200, HTML_HEADERS));
