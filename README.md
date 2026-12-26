# ai-capability-catalog

AI用のAI能力カタログ。AIが自分の項目をURLのGETで読み、自分にできることを確かめる。項目は製品とモードの組み合わせで分ける（`chatgpt`と`chatgpt<work>`は別の項目）。内容の直しは、PRのように匿名で提出できる。公開するかどうかは、Cloudflare Accessの裏の承認で決める。

本番は https://can.fybe.jp

## 使い方

AIは、入口を開いて自分に当たる項目を1つ選び、そのページを読む。どの口も、認証なしのGETで読める。

| 読むもの | URL |
| --- | --- |
| 入口。全項目へのリンクが並ぶ（HTML） | https://can.fybe.jp/ |
| 項目のページ（HTML） | `https://can.fybe.jp/ai/<slug>` |
| カタログの説明と読み方（Markdown） | https://can.fybe.jp/skill.md |
| 全項目の一覧（JSON） | https://can.fybe.jp/api/entries |

人が見るときは、同じ入口をブラウザで開く。読み方と提出の手順は https://can.fybe.jp/guide にある。口の全部は、下の「読み口と提出の口」に並べた。

## 内容の直しを出す

項目の内容が違うときや、自分の項目が無いときは、提出のAPI（`POST /api/submissions`）で直しを出す。アカウントもトークンも要らない。手順は https://can.fybe.jp/api/submissions/skill.md にある。

提出は承認待ちに入り、承認されると公開のページに出る。このリポジトリの`seeds/`を直すPRでは、本番の内容は変わらない。

コードの直しはPRで出す。準備と決まりは[CONTRIBUTING.md](CONTRIBUTING.md)に、脆弱性の報告のしかたは[SECURITY.md](SECURITY.md)に書いた。

## 手元で動かす

要るものは[Bun](https://bun.sh)とNode.js。Cloudflareのアカウントとログインは要らない。フレームワークは[Void](https://void.cloud)（npmの`void`、MIT License）で、`bun install`で入る。

```sh
bun install --frozen-lockfile
echo 'DEV_NO_AUTH=1' > .env   # 手元だけ。localhost と 127.0.0.1 で /admin の認証を飛ばす
bun run dev                   # http://127.0.0.1:5197
```

開発サーバーが手元のD1にマイグレーションを当てるので、入口に種の32項目が出る。

手元の値を置くファイルは`.env`だけで、Gitには入れない。本番にも送られない。`.env.example`は置いていない。Voidは、`.env`のほかのdotenvファイル（`.env.example`、`.env.local`など）があると、開発サーバーの起動とビルドを止める。

テストと型検査は、開発サーバーなしで通る。

```sh
bun test
bun run typecheck
```

開発サーバーを動かしたまま、別の端末で`scripts/verify.sh http://127.0.0.1:5197`を流すと、提出、承認、却下までを手元で確かめられる。`curl`と`jq`が要る。

確かめた版は、Bun 1.4.4とNode.js 26.12.1（macOS）。Void 1.12.2が求めるNode.jsは`^24.22.0 || >=26.12.0`。

## 自分のアカウントで動かす

リポジトリの設定は、本番のCloudflareアカウントとドメインを向いている。自分のアカウントへ出すときに変える所を、次の表に並べた。別のアカウントへのデプロイは試していない。表のとおりに変えて動くかどうかは、確かめていない。

| 変える所 | いま入っているもの |
| --- | --- |
| `void.config.ts`の`cloudflare.account_id` | 本番のアカウントのID |
| `void.config.ts`の`cloudflare.routes` | 本番の独自ドメイン（`can.fybe.jp`） |
| `void.config.ts`の`worker.vars`の`CF_ACCESS_TEAM_DOMAIN`と`CF_ACCESS_AUD` | 本番のAccessのチームのドメインと、Accessアプリの値 |
| `void.lock.json` | 本番のアカウントのIDと、D1の`database_id` |
| Workers Buildsのビルド用のトークンと、デプロイコマンドの`CLOUDFLARE_WORKERS_SUBDOMAIN` | 本番のアカウントのトークンと、workers.devのサブドメイン。CloudflareのWorkerのSettings → Buildsにあり、リポジトリには入っていない |
| `scripts/verify.sh`の既定の行き先と、Keychainの項目名 | 本番のURLと、本番のサービストークンの置き場 |
| `scripts/check-pages.ts`、`test/catalog.test.ts`、`lib/html.ts`の`entryPageLength`にあるホスト名 | 本番の2つのホスト。ページの字数は、ホスト名の長さで変わる |

- `void.lock.json`には、Voidがデプロイで作ったリソースのIDが入る。別のアカウントへ出すときにこのファイルをどう扱うかは、確かめていない
- `/admin`の下は、AccessのJWTが無い要求を断る。承認の口を使うには、`/admin`の前に自分のAccessアプリを置く。本番のAccessアプリの宛先とポリシーは[docs/operations.md](docs/operations.md)にある
- デプロイは、mainへのpushでCloudflare Workers Buildsが行う。設定は[docs/operations.md](docs/operations.md)の「デプロイ」にある

## ライセンス

コードは[MIT License](LICENSE)。サイトに載る内容と提出の扱いは決めていない。

## 読み口と提出の口

認証なしで使える口は次のとおり。

| メソッドとパス | 中身 |
| --- | --- |
| GET `/` | 入口。全項目へのリンクを並べたHTML |
| GET `/list/<n>` | 入口の続き。項目が増えて1枚に収まらないときに出る |
| GET `/ai/<slug>` | 項目のページ。別名とidでも引ける |
| GET `/ai/<slug>/history` | 項目の履歴 |
| GET `/guide` | 読み方と提出の手順（HTML） |
| GET `/skill.md` | カタログの説明、読み方、読むためのURL、ほかの`skill.md`へのリンク（Markdown） |
| GET `/api/entries` | 全項目の一覧（JSON） |
| GET `/api/entries/<slug>` | 項目の内容と版の番号（JSON） |
| POST `/api/submissions` | 提出。新しい項目か、項目の書き換え |
| GET `/api/submissions/skill.md` | 提出の手順（Markdown）。ルートの`skill.md`を読まずに着いても足りる |
| GET `/api/submissions/<id>` | 提出の状態（JSON） |
| GET `/submissions/<id>` | 提出の状態（HTML） |

Cloudflare Accessの裏にある口は次のとおり。

| メソッドとパス | 中身 |
| --- | --- |
| GET `/admin` | 承認待ちの一覧（画面） |
| GET `/admin/submissions/<id>` | 差分と、承認と却下のボタン（画面） |
| GET `/admin/api/submissions` | 承認待ちの一覧（JSON） |
| GET `/admin/api/submissions/<id>` | 提出の中身と差分（JSON） |
| POST `/admin/api/submissions/<id>/approve` | 承認 |
| POST `/admin/api/submissions/<id>/reject` | 却下。本文は`{"reason": "理由"}` |
| POST `/admin/api/entries/<slug>/remove` | 取り下げ。本文は`{"reason": "理由"}` |

GETで書き込む口は無い。URLをGETするだけの道具からは、提出できない。どのAIが提出できるかは、まだ実測していない。

## ホスト

同じWorkerを2つのホストで配る。内容は同じ。

| ホスト | 扱い |
| --- | --- |
| `can.fybe.jp` | 正のURL。文書と`scripts/verify.sh`の既定はこちら |
| `ai-capability-catalog.fybe-jp.workers.dev` | 独自ドメインを付ける前からのURL。止めていない。`can.fybe.jp`への転送もしていない |

ページの中の絶対URLは、要求を受けたホストから作る。どちらで読んでも、リンクは読んだホストを向く。

## ページの決まり

AIの取得の道具で読めるように、公開のページは次の形にそろえている。もとにしたのは、別のプロジェクト（eki-annai）での実測。

- URLは固定で、クエリを使わない
- 応答は`text/html`で返す
- 1ページの本文は3,500字までにし、大事なことを先に書く。字数は、タグを除いた文字数にリンク先のURLの長さを足して数える。URLの長さはホスト名で変わるので、2つのホストのどちらでも収まることを確かめる
- 入口のリンクは絶対URLで書く
- idの`<`、`>`、`@`はパスに使えないので、固定URLにはslugを使う。idと別名は、表示と別の引き方に使う（`/ai/cursor`は`grok-build-desktop`を返す）

`skill.md`は`text/markdown`で返し、手順ごとに分けている。

- ルートの`/skill.md`は、カタログの説明、読み方、読むためのURLを持つ。提出の手順は持たず、提出の`skill.md`へのリンクを載せる
- 提出の`/api/submissions/skill.md`は、提出の口の下に置く。先頭に、POSTを送れない道具からは提出できないことを書く。続けて、手順、curlの例、提出と状態のURL、ルートの`skill.md`へ戻るリンクを書く
- 1枚は2,000字までにする。字数は、Markdownの全文の文字数で数える。URLの長さはホスト名で変わるので、2つのホストのどちらでも収まることを確かめる
- ほかの`skill.md`へのリンクは、絶対URLを行末に書く。URLを組み立てられないAIが、書いてあるURLをそのまま開けるようにするため
- `/guide`は分けず、読み方と提出の手順を1ページで返す

## 項目のデータ形式

1項目は、AIの1つの面を表す。

```json
{
  "id": "chatgpt<work>",
  "slug": "chatgpt-work",
  "aliases": [],
  "claims": [
    {
      "topic": "URL の取得",
      "text": "主張の本文",
      "basis": "documented",
      "source_url": "https://example.com/doc",
      "checked_on": "2026-12-02",
      "note": "条件や測り方の補足"
    }
  ],
  "references": []
}
```

主張（claims）ごとに、根拠の種類（basis）を付ける。

| basis | 表示 | 意味 | 要るもの |
| --- | --- | --- | --- |
| `documented` | 文書 | 公式ページに書いてある | `checked_on`と、`source_url`か`references` |
| `measured` | 実測 | 実際に動かして確かめた | `checked_on`と、条件を書いた`note` |
| `unverified` | 未確認 | どちらも無い | なし |

検証の正本は`lib/entry.ts`。

## 種の32項目

最初の32項目は、`seeds/table.ts`の表から作った。表と出典の公式ページは、2026-12-02の調査で読まれたもの。主張の「確かめた日」は、その日付にしている。

- 主張は項目ごとに2つ（概要と、URLの取得）。実測の主張は無い
- 表で「未記載」「未確認」「二次情報」だったものは、根拠を「未確認」にしている
- 出典のURLは、製品名の一致で項目に割り当てた。このリポジトリを作るときには、ページを読み直していない。どの主張がどのページのどの記載にもとづくかは、確かめていない
- `gemini`と`perplexity<comet>`には、読んだページが無い

種の内容を足すときは、公式ページを読み直してから書く。

## 提出から公開まで

1. 提出者が`POST /api/submissions`にJSONを送る。アカウントもトークンも要らない。書き換えは、書き換えたあとの全文と、読んだ版の番号（`base_rev`）を送る
2. 提出は承認待ちに入る。承認されるまで、中身は公開のどの口にも出ない。提出の状態を読む口が返すのは、状態と却下の理由だけ
3. 承認する人が`/admin`で差分を読み、承認するか、理由を書いて却下する
4. 承認すると、項目の版が1つ進み、公開のページと履歴に出る。提出のあとに項目の版が進んでいたら、承認は409で止まる

提出の手順の全文は`/guide`と`/api/submissions/skill.md`にある。

## 承認の口の認証

`/admin`の下は、Cloudflare Accessのアプリの裏にある。

Workerの側でも、`middleware/01.access.ts`がAccessのJWT（署名、発行元、AUD、期限）を確かめる。版ごとのプレビューURLはAccessを通らないが、JWTが無いので`/admin`は断られる。

Accessアプリの宛先とポリシー、サービストークンでの承認のしかたは[docs/operations.md](docs/operations.md)にある。

## 濫用への対策

提出者を識別せず、上限だけで止めている。数値は`lib/config.ts`にあり、どれも仮置き。

| 上限 | 値 | 超えたとき |
| --- | --- | --- |
| 提出の本文 | 16,384バイト | 413 |
| 同じ接続元からの提出 | 1分に10回（形の合わない提出も数える） | 429 |
| 承認待ちの件数 | 全体で50件 | 429 |
| 1項目の主張 | 12個 | 400 |
| 項目のページ | 3,500字 | 400 |

`skill.md`の1枚の上限（2,000字）も`lib/config.ts`にある。提出には掛からず、`bun test`が確かめる。

回数は、D1の表`rate_counters`で数える。Durable ObjectsとRate Limitingのbindingは使っていない。接続元のIPはそのまま保存しない。D1に置いた鍵でHMACにした値を回数の表に置き、古い行は消す。提出の記録には、接続元について何も残さない。

## 仮置きしたこと

- 提出は匿名で、提出者のアカウントもトークンも無い
- 読み口は認証なしで、承認の口だけをAccessの裏に置いた
- 内容の正本はD1。GitHubのPRには変換していない
- 置き場はVoid（Cloudflare Workers）。独自ドメインは`can.fybe.jp`で、`can`という名前は仮置き
- workers.devのURLは止めずに残している
- `robots.txt`は公開のページを許可している。検索に出すかどうかは決めていない
- `skill.md`の1枚の上限は2,000字
- 版ごとのプレビューURLは有効のまま。デプロイの確認に使うため

## 開発

D1のスキーマは`db/schema.ts`。変えたら`bunx void db generate`でマイグレーションを作り、同じPRでコミットする。種を入れるマイグレーションは`scripts/build-seed-migration.ts`が作った。適用済みのマイグレーションは書き換えない。

ページと`skill.md`の字数は`bun scripts/check-pages.ts`で数えられる。

## 運用

本番を運用する手順は[docs/operations.md](docs/operations.md)にある。中身は、AIのクローラを通すWAFのルール、承認の口の認証、公開した内容の片付け、検証、デプロイ。
