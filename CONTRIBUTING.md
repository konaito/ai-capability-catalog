# 直しの出し方

直すものが、サイトに載る内容か、コードかで、出す先が違う。

## サイトに載る内容の直し

項目の内容の直しと、新しい項目は、提出のAPIで出す。GitHubのPRでは出さない。

- 出す先は`POST https://can.fybe.jp/api/submissions`。アカウントもトークンも要らない
- 手順は https://can.fybe.jp/api/submissions/skill.md にある
- 提出は承認待ちに入り、承認されると公開のページと履歴に出る

`seeds/`を直すPRは、本番の内容を変えない。種は2本目のマイグレーション`db/migrations/20261202110000_seed.sql`で本番に入れてある。適用済みのマイグレーションは書き換えない決まりなので、種を直しても本番には届かない。

## コードの直し

コードの直しはPRで出す。

### 準備

[README.md](README.md)の「手元で動かす」のとおりに動かす。

### PRを出す前に通すもの

```sh
bun test
bun run typecheck
scripts/verify.sh http://127.0.0.1:5197   # 開発サーバーを動かしたまま、別の端末で流す
```

- 公開のページや`skill.md`を変えたら、`bun scripts/check-pages.ts`で字数も確かめる
- `scripts/verify.sh`が確かめる中身は、[docs/operations.md](docs/operations.md)の「検証」にある
- PRには、`bun run typecheck`、`bun test`、`bun run build`を走らせるCI（`.github/workflows/ci.yml`）が掛かる
- PRのテンプレートの「cloudflare-do-safety」の欄は、メンテナ用。空のままでよい

### 決まり

- 公開の内容を変えるのは、`lib/store.ts`の`approve`と`removeEntry`だけにする。提出を受ける口から`entries`を書き換えない
- GETで書き込む口を作らない
- 公開のページは`text/html`、固定URL、クエリなし、1ページ3,500字までにする。理由は[README.md](README.md)の「ページの決まり」にある
- 提出に由来する文字は、HTMLに出す前に必ず`esc`を通す
- 人の利用状況（契約のプラン、使った跡）、メールアドレス、秘密の値を、リポジトリにもサイトにも入れない
- 種の内容を足すときは、公式ページを読み直してから書く。実測していないことに`measured`を付けない
- 適用済みのマイグレーション（`db/migrations/`）は書き換えない。D1のスキーマ（`db/schema.ts`）を変えたら、`bunx void db generate`でマイグレーションを作り、同じPRでコミットする

## 脆弱性の報告

公開のissueやPRには書かず、[SECURITY.md](SECURITY.md)の手順で報告する。

## ライセンス

コードは[MIT License](LICENSE)。サイトに載る内容と提出の扱いは決めていない。
