# ai-capability-catalog

AI用のAI能力カタログ。全体の説明はREADME.md、本番を運用する手順はdocs/operations.md、PRを出す人向けの決まりはCONTRIBUTING.mdにある。

- PR を出す前に `cloudflare-do-safety` スキルを実行し、結果を PR 本文の「cloudflare-do-safety」欄に書く
- 本番デプロイは main への push で Cloudflare Workers Builds が行う。設定は docs/operations.md の「デプロイ」にある
- 手元の`void deploy`は使わない
- `.github/workflows/void-deploy.yml` などのデプロイ用 workflow は足し直さない。足すと Workers Builds と二重にデプロイされる
- 公開の内容を変えるのは、`lib/store.ts`の`approve`と`removeEntry`だけにする。提出を受ける口から`entries`を書き換えない
- GETで書き込む口を作らない
- 公開のページは`text/html`、固定URL、クエリなし、1ページ3,500字までにする。足したら`bun test`と`bun scripts/check-pages.ts`で字数を確かめる
- 提出に由来する文字は、HTMLに出す前に必ず`esc`を通す
- 本人の利用状況（契約のプラン、使った跡）、メールアドレス、秘密の値を、リポジトリにもサイトにも入れない
- 種の内容を足すときは、公式ページを読み直してから書く。実測していないことに`measured`を付けない
- 適用済みのマイグレーション（`db/migrations/`）は書き換えない
- 変えたあとは、`bun test`、`bun run typecheck`、手元の`scripts/verify.sh http://127.0.0.1:5197`を通す。マージ後は本番で`scripts/verify.sh`を流す
