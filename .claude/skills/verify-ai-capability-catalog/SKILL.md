---
name: verify-ai-capability-catalog
description: AI能力カタログ（ai-capability-catalog、本番 https://can.fybe.jp と https://ai-capability-catalog.fybe-jp.workers.dev）の動きを、利用者と同じ HTTP の口で確かめる台本。手元の開発サーバーを起動して bun test、typecheck、字数、scripts/verify.sh（提出、承認、却下、片付け）を通すとき、本番の2ホストを読むだけで確かめるとき、承認した提出が公開に出たかを確かめるときに使う。コードを変えたあと、PR を出す前、マージ後、承認のあとに使う。
---

# verify-ai-capability-catalog

AI能力カタログは、AI が GET で読む HTML と JSON の口と、匿名の提出（`POST /api/submissions`）、Cloudflare Access の裏の承認（`/admin`）でできている。利用者が触るのは HTTP の口だけなので、検証は curl と、見た目の確認に agent-browser を使う。

台本はこのディレクトリの `scripts/` にある。どれも bash 3.2（macOS の `/bin/bash`）で動く。パスはこの checkout の根から書く。

```sh
S=.claude/skills/verify-ai-capability-catalog/scripts
```

機能ごとの手順は [features/README.md](features/README.md) にある。

## 本番に書き込まない

- 本番（2つのホスト）に対しては読むだけにする。提出、承認、却下、remove を本番に送らない
- `scripts/verify.sh` は、引数が無いか本番の URL を渡すと、本番に提出と承認を書き込む。本番に向けるのは `VERIFY_READONLY=1` を付けたときだけにする。`$S/prod-readonly.sh` は中で `VERIFY_READONLY=1` を固定している。`VERIFY_READONLY=1` のとき verify.sh は条件1と7を見たあと `finish` で抜け、POST の節に入らない（scripts/verify.sh の `if [ "$READONLY" = 1 ]` の節）
- `$S/local-checks.sh` は、行き先が `http://127.0.0.1:` か `http://localhost:` でなければ止まる
- `$S/check-approved.sh` が本番に送るのは GET だけ。proposed を読むときだけ Access のサービストークンを使う

## Launch

```sh
$S/launch.sh                    # ポート 5197 から空いているものを使う
VERIFY_PORT=5300 $S/launch.sh   # 始めのポートを変える
```

- `node_modules` が無ければ `bun install --frozen-lockfile` を走らせる
- `.env` が無ければ `DEV_NO_AUTH=1` だけを書いて作る（cleanup が消す）。`.env` があって `DEV_NO_AUTH=1` の行が無ければ、書き換えずに止まる。`DEV_NO_AUTH=1` が無いと、手元の `/admin` が断り、verify.sh の承認と却下が通らない
- ポートが埋まっていれば、そのプロセスは止めずに次のポートを試す。vite は `--strictPort` で起動するので、黙って別のポートへずれない
- 開発サーバーは、起動のときに手元の D1（この checkout の `.void/`）へマイグレーションを当てる。空の checkout でも種の32項目が入る
- ready の条件は、`GET /api/entries` が32件以上を返すこと。ポートが応答するだけでは ready としない
- 起動した pid、LISTEN している pid、ポート、コミットを `<証拠のディレクトリ>/server.env` に書く。2つの pid が違えば止まる

## Doctor

検証の前と、何かおかしいときに最初に走らせる。GET だけで、何も書き込まない。NG があれば終了コード1。

```sh
$S/doctor.sh local                                          # launch.sh で起動した手元
$S/doctor.sh https://can.fybe.jp                            # 本番
$S/doctor.sh https://ai-capability-catalog.fybe-jp.workers.dev
```

- 手元: 起動した pid が生きている、ポートを LISTEN しているのがその pid、その pid の cwd がこの checkout、起動したときと同じコミット、`.env` に `DEV_NO_AUTH=1`、`GET /admin/api/submissions` が200
- 本番: `dig @1.1.1.1` で A が引ける、既定のリゾルバで届く、資格情報なしの `GET /admin` が 302、401、403 のどれか
- 両方: `GET /` が `200 text/html; charset=UTF-8`、入口の h1 が `AI能力カタログ`、`/api/entries` が32件以上。入口の枚数（`/list/N` へのリンクの数）も出す

## Drive

| 確かめたいこと | コマンド | 通った印 |
| --- | --- | --- |
| 手元の全部（起動から片付けまで） | `$S/run-local.sh` | 終了コード0、`local-checks: 全部通った` |
| 手元の各検査（起動済みのとき） | `$S/local-checks.sh` | `bun test`、`bun run typecheck`、`bun scripts/check-pages.ts`、`scripts/verify.sh <手元>` が全部終了コード0 |
| 本番の2ホストを読むだけ | `$S/prod-readonly.sh [slug]` | 各ホストで doctor と `VERIFY_READONLY=1 scripts/verify.sh` が終了コード0、`/ai/<slug>` の h1 が `/api/entries/<slug>` の `entry.id` と一致、スクリーンショットがある |
| 承認した提出が公開に出たか | `$S/check-approved.sh <id> [保存した提出の JSON]` | 終了コード0、`check-approved: 全部通った` |
| 台本のスクリプトの書き方 | `$S/lint.sh` | 終了コード0 |

判定は文言ではなく、HTTP の状態、content-type、JSON の値（`rev`、`entry`、`status`、`result_rev`）、h1、`href` で見る。公開の HTML に data 属性は無い。h1 は項目の `entry.id` を `esc` したもので、`h1_of`（scripts/lib.sh）が戻してから比べる。

承認のあとの確かめは [features/after-approval.md](features/after-approval.md) にある。承認する前に `/admin/api/submissions/<id>` の応答を保存しておくと、トークン無しで比べられる。

## Evidence

- 置き場は、本体の checkout の `artifacts/`（gitignore 済み）の下の、1回ごとのディレクトリ。既定は `artifacts/verify-<日時>/`。`VERIFY_RUN_DIR=<絶対パス>` で名指しできる。worktree で走らせても本体の checkout に置くので、worktree を消しても残る
- `record`（scripts/lib.sh）が、検査ごとに `<名前>.cmd`（コマンドと時刻と cwd）、`<名前>.log`（stdout と stderr）を書き、`summary.tsv` に名前、終了コード、秒を足す
- 手元: `server.env`、`dev-server.log`、`doctor-local.log`、`bun-test.log`、`typecheck.log`、`check-pages.log`、`verify-local.log`、`devin-after.log`（verify.sh が書き戻したあとの devin）、`cleanup.txt`
- 本番: `doctor-<can|workersdev>.log`、`verify-readonly-<can|workersdev>.log`、`ai-<slug>-<can|workersdev>.png`、同じページのアクセシビリティツリー（`.snapshot.txt`）、`browser-<can|workersdev>.log`（URL、h1、期待した id）
- 証明の決まり
  - 利用者と同じ口（公開の GET、`POST /api/submissions`、`/admin/api/...`）を通す。テスト用の口や DB の直接の書き換えで代えない
  - 書き込みは、別の読み口で読み戻して確かめる。verify.sh は、承認のあと `/ai/<slug>`、履歴、`/api/submissions/<id>` で読み戻す
  - スキップした条件は、スキップと書く。verify.sh は手元で `DEV_NO_AUTH=1` のとき条件3を飛ばし、`VERIFY_READONLY=1` のとき条件2から6を飛ばす。それを確かめたとは書かない

## Cleanup

```sh
$S/cleanup.sh
```

- `server.env` に書いた pid だけを止める。止める前に、その pid の cwd がこの checkout で、コマンドに vite が入っていることを確かめる。プロセス名やポートで kill しない
- ポートが空くまで最大15秒待ち、結果を `cleanup.txt` に書く
- launch.sh が作った `.env` は、中身が `DEV_NO_AUTH=1` のままなら消す
- agent-browser のセッションを閉じる
- 証拠のディレクトリは消さない。手元の D1（`.void/`）も消さない
- `run-local.sh` は、途中で落ちても終わるときに cleanup.sh を走らせる

## Helpers

| スクリプト | 中身 |
| --- | --- |
| `scripts/run-local.sh` | launch、doctor local、local-checks、cleanup を順に走らせる |
| `scripts/launch.sh` | 手元の開発サーバーを起動し、ready まで待つ |
| `scripts/doctor.sh local\|<本番の URL>` | 検証してよい相手かを GET だけで見る |
| `scripts/local-checks.sh` | 手元の4つの検査を流す。行き先が手元でなければ止まる |
| `scripts/prod-readonly.sh [slug]` | 本番の2ホストを読むだけで確かめ、スクリーンショットを取る |
| `scripts/check-approved.sh <id> [JSON\|-] [行き先]` | 承認した提出が、両ホストの公開に出ているかを見る |
| `scripts/cleanup.sh` | 起動したものと、作った `.env` を片付ける。証拠は残す |
| `scripts/lint.sh` | 台本のスクリプトと `scripts/verify.sh` から、bash 3.2 で落ちる書き方を探す |
| `scripts/lib.sh` | 共通の関数。source して使う |

## Gotchas

- 手元の verify.sh は、最後に回数の上限を確かめる。終わってから約1分は、同じ接続元からの提出が429になる。続けて走らせるときは1分あける。回数は手元の D1 に残るので、開発サーバーを起動し直しても戻らない
- 手元の verify.sh は、devin の内容を書き戻すが、履歴に版が2つ増える。手元の D1 は片付けで消さないので、走らせるたびに増える
- bash 3.2 は、`$VAR` の直後に全角文字があると変数名を読み違え、`set -u` で止まる。`${VAR}` と書く。`$S/lint.sh` が見つける（この台本を作るときに、cleanup.sh と local-checks.sh で実際に踏んだ）
- 独自ドメインを付けた直後などに、手元の既定のリゾルバが `can.fybe.jp` の A を返さないことがあった。doctor が「既定のリゾルバで届かない」と出したら、`dig +short can.fybe.jp @1.1.1.1` を見る。引けていれば、`curl --doh-url https://1.1.1.1/dns-query` か、`resolve = "can.fybe.jp:443:<IP>"` を書いた `.curlrc` を `CURL_HOME` で指して続ける
- `void.config.ts` に `d1_databases` を書くと、開発サーバーと `void db` の CLI が別のローカル DB を使い、`no such table: entries` になる。書かない
- verify.sh の条件1は、種の32項目へのリンクを `/` だけで探す。入口が `/list/N` に分かれると、`/list/2` 以降に回った項目で落ちる。2026-12-04 の本番は33項目で入口は1枚。check-approved.sh は `/list/N` もたどる
- 本番の `prod-readonly.sh` は、2ホストで verify.sh を流すので約2分かかる
- 2つのホストのスクリーンショットは、見える中身が同じなのでバイト単位で同じになることがある（2026-12-04 の gemini-cli で同じだった）。どちらのホストを開いたかは、`browser-<host>.log` の `url=` の行で示す
- 開発サーバーは、Specter の他のペインが同じポートを使っていることがある。launch.sh は埋まったポートを避けるだけで、他のプロセスは止めない
