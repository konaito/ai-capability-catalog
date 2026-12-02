# ai-capability-catalog

AI用のAI能力カタログ。AIが自分の項目をURLのGETで読み、自分にできることを確かめる。項目は製品とモードの組み合わせで分ける（`chatgpt`と`chatgpt<work>`は別の項目）。内容の直しは、PRのように匿名で提出できる。公開するかどうかは、Cloudflare Accessの裏の承認で決める。

本番は https://can.fybe.jp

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

fybe.jpのゾーンは、AIのクローラ（ClaudeBot、GPTBot、PerplexityBotなど）のUser-Agentを403で断る。`can.fybe.jp`だけ、WAFのskipルールでこの遮断を外している。workers.devには、この遮断が掛からない。

- ルールの置き場は、ゾーンの`http_request_firewall_custom`の段のルールセット（ID `d87fcd6ff72e4cf3b74f43d2abea1b86`）
- 式は`http.host eq "can.fybe.jp"`で、外すのは`http_request_sbfm`の段だけ
- ゾーン全体の設定（`cf bot-management get`）は変えていない。ほかのサブドメインは、今までどおり403を返す
- 学習用のクローラ（GPTBot、ClaudeBot、CCBot）も通る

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

`/admin`の下は、Cloudflare Accessのアプリ`ai-capability-catalog-admin`の裏にある。アプリの宛先（destinations）は、`ai-capability-catalog.fybe-jp.workers.dev/admin`と`can.fybe.jp/admin`の2つ。通すのは、ポリシー`ai-capability-catalog-owner`（人のログイン）と`ai-capability-catalog-admin-service`（サービストークン）の2本。

Workerの側でも、`middleware/01.access.ts`がAccessのJWT（署名、発行元、AUD、期限）を確かめる。版ごとのプレビューURLはAccessを通らないが、JWTが無いので`/admin`は断られる。

Accessの裏に置くパスを変えるときは、`void.config.ts`の`ACCESS_PROTECTED_PATHS`と、Accessアプリのdestinationsを同じにそろえる。destinationsには、2つのホストの両方を書く。提出の口もAccessの裏に置くなら、両方に`/api/submissions`を足す。`/api/submissions`をAccessの裏に置くと、その下の`skill.md`もAIから読めなくなる。

ホストを足すときは、新しいAccessアプリを作らず、このアプリのdestinationsに足す。アプリを分けるとAUDが変わり、Workerの検証（`CF_ACCESS_AUD`）を通らなくなる。

コマンドから承認するときは、サービストークンをヘッダーで渡す。値はmacOSのKeychainにある。

| Keychainの項目名 | 中身 |
| --- | --- |
| `ai-capability-catalog.access-client-id` | Client ID |
| `ai-capability-catalog.access-client-secret` | Client Secret |

```sh
ID=$(security find-generic-password -a "$USER" -s ai-capability-catalog.access-client-id -w)
SECRET=$(security find-generic-password -a "$USER" -s ai-capability-catalog.access-client-secret -w)
B=https://can.fybe.jp

# 承認待ちの一覧
curl -sS -H "CF-Access-Client-Id: $ID" -H "CF-Access-Client-Secret: $SECRET" $B/admin/api/submissions

# 承認
curl -sS -X POST -H "CF-Access-Client-Id: $ID" -H "CF-Access-Client-Secret: $SECRET" \
  $B/admin/api/submissions/<id>/approve

# 却下
curl -sS -X POST -H "CF-Access-Client-Id: $ID" -H "CF-Access-Client-Secret: $SECRET" \
  -H 'content-type: application/json' -d '{"reason": "理由"}' \
  $B/admin/api/submissions/<id>/reject
```

## 公開した内容を片付ける

- 書き換えを戻すときは、元の内容を書き換えとして提出し、承認する。履歴には版が2つ残る
- 項目ごと公開から外すときは、`POST /admin/api/entries/<slug>/remove`を呼ぶ。固定URLは404になり、履歴は残る
- 取り下げは匿名の提出では受けない。`/admin`の口だけで行う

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

```sh
bun install
echo 'DEV_NO_AUTH=1' > .env   # 手元だけ。localhost と 127.0.0.1 で /admin の認証を飛ばす
bun run dev                   # http://127.0.0.1:5197
bun test
bun run typecheck
```

D1のスキーマは`db/schema.ts`。変えたら`bunx void db generate`でマイグレーションを作り、同じPRでコミットする。種を入れるマイグレーションは`scripts/build-seed-migration.ts`が作った。適用済みのマイグレーションは書き換えない。

ページと`skill.md`の字数は`bun scripts/check-pages.ts`で数えられる。

## 検証

`scripts/verify.sh`が、動いているサイトにcurlで次を確かめる。引数が無ければ本番を見る。

1. 入口と項目の固定URLが200と`text/html`で返る。32項目と別名`cursor`が引ける
2. 匿名で提出できる。中身は承認まで公開に出ない
3. Accessの資格情報なしで承認を呼ぶと断られる
4. 資格情報つきで承認すると公開に出て、履歴が残る
5. 大きすぎる本文と、回数の上限を超えた提出が4xxで返る
6. 却下した提出は公開に出ず、状態と理由を読める
7. 2枚の`skill.md`が200と`text/markdown`で返る。書いてあるリンクをそのまま開ける。2枚とも2,000字に収まる

試しの書き換えは、最後に元の内容へ書き戻す。対象の項目（既定は`devin`）の履歴に、版が2つ増える。

```sh
scripts/verify.sh                          # 本番
scripts/verify.sh http://127.0.0.1:5197    # 手元。DEV_NO_AUTH=1 のときは 3 を飛ばす
VERIFY_READONLY=1 scripts/verify.sh https://ai-capability-catalog.fybe-jp.workers.dev   # 1 と 7 だけ。提出しない
```

`VERIFY_READONLY=1`のときは、Accessのサービストークンが要らない。`VERIFY_SUBMISSION_ID=<id>`を足すと、その提出の状態を読めることも確かめる。

## デプロイ

本番へのデプロイは、mainへのマージで`.github/workflows/void-deploy.yml`が行う。手元の`void deploy`は使わない。未適用のD1マイグレーションは、デプロイのときに当たる。

PRを出す前に`cloudflare-do-safety`スキルを実行し、結果をPR本文に書く。
