import { defineHandler } from "void";

// AI の取得は止めない。承認の口（/admin）と、提出の状態のページは索引に出さない
export const GET = defineHandler((c) =>
  c.text("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /submissions/\n", 200, { "Content-Type": "text/plain; charset=utf-8" }),
);
