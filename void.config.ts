import { defineConfig } from "void/config";

// AI用のAI能力カタログ。本番は https://ai-capability-catalog.fybe-jp.workers.dev だけ。
// - 読み（/、/ai/<slug>、/guide、/skill.md、/api/entries）と提出（POST /api/submissions）は認証なし
// - 承認と却下（/admin の下の全部）は Cloudflare Access のアプリ ai-capability-catalog-admin の裏に置く。
//   middleware/01.access.ts が JWT を確かめ直すので、Access を通らない URL（版ごとのプレビュー）から /admin を呼んでも断る
export default defineConfig({
  inference: { appType: "void" },
  worker: {
    compatibility_date: "2026-11-01",
    // 秘密ではない。AUD は Access アプリの値。
    // ACCESS_PROTECTED_PATHS は Access の裏に置くパスの頭（カンマ区切り）。変えるときは、Access アプリの destinations も同じにそろえる
    vars: {
      CF_ACCESS_TEAM_DOMAIN: "https://fybejp.cloudflareaccess.com",
      CF_ACCESS_AUD: "593cf6c999bde4e1dae59a66b893725b3c3c175c2378c131d5f3e1127682fd2f",
      ACCESS_PROTECTED_PATHS: "/admin",
    },
  },
  cloudflare: {
    name: "ai-capability-catalog",
    account_id: "9b67e2ec0e2cf3359289e1fc860d3777",
    workers_dev: true,
    // Void は新しい版を本番に流す前の確認（/__void/ready）を、版ごとのプレビュー URL で行う。
    // 切ると 0% で並べる予備の経路になり、CI から間に合わずに止まることがあった（eki-annai、2026-11-17）
    preview_urls: true,
    observability: { enabled: true },
  },
  routing: {
    alwaysUseHttps: true,
    headers: { "/*": ["X-Content-Type-Options: nosniff"] },
  },
});
