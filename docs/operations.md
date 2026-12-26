# 運用の手順

本番（ https://can.fybe.jp ）を運用する人のための手順。カタログの全体の説明は[README.md](../README.md)にある。

アプリの名前、ルールセットのID、Keychainの項目名は、本番のものを書いている。秘密の値は書いていない。

## AIのクローラを通すWAFのルール

fybe.jpのゾーンは、AIのクローラ（ClaudeBot、GPTBot、PerplexityBotなど）のUser-Agentを403で断る。`can.fybe.jp`だけ、WAFのskipルールでこの遮断を外している。workers.devには、この遮断が掛からない。

- ルールの置き場は、ゾーンの`http_request_firewall_custom`の段のルールセット（ID `d87fcd6ff72e4cf3b74f43d2abea1b86`）
- 式は`http.host eq "can.fybe.jp"`で、外すのは`http_request_sbfm`の段だけ
- ゾーン全体の設定（`cf bot-management get`）は変えていない。ほかのサブドメインは、今までどおり403を返す
- 学習用のクローラ（GPTBot、ClaudeBot、CCBot）も通る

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

本番へのデプロイは、mainへのマージでCloudflare Workers Buildsが行う。手元の`void deploy`は使わない。未適用のD1マイグレーションは、デプロイのときに当たる。

設定は、CloudflareのWorker「ai-capability-catalog」のSettings → Buildsにある。

- GitHubは`konaito/ai-capability-catalog`、本番は`main`、ルートは`/`。プレビュービルドは無効で、PRのブランチはビルドしない
- ビルドコマンドは`bun install --frozen-lockfile && bun run typecheck && bun test`
- デプロイコマンドは`CLOUDFLARE_WORKERS_SUBDOMAIN=fybe-jp bash scripts/deploy-workers-builds.sh`。Voidが既知の3種類の失敗で止まったときだけ、150秒あけて2回までやり直す
- 認証には、Workers Buildsに登録したビルド用のトークンを使う。値はリポジトリに書かない
- 結果は`cf builds list --worker <WorkerのID>`で確かめる。失敗したら`cf builds logs <ビルドのUUID>`で原因を調べる

PRを出す前に`cloudflare-do-safety`スキルを実行し、結果をPR本文に書く。
