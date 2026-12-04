---
name: verify-ai-capability-catalog
description: AI能力カタログ（ai-capability-catalog、本番のcan.fybe.jpとai-capability-catalog.fybe-jp.workers.dev）の動きを、利用者と同じHTTPの口で確かめる台本。手元の開発サーバーを起動してbun test、typecheck、字数、scripts/verify.sh（提出、承認、却下、片付け）を通すとき、本番の2ホストを読むだけで確かめるとき、承認した提出が公開に出たかを確かめるときに使う。コードを変えたあと、PRを出す前、マージ後、承認のあとに使う。
---

# verify-ai-capability-catalog

AI能力カタログは、AIがGETで読むHTMLとJSONの口と、匿名の提出（`POST /api/submissions`）、Cloudflare Accessの裏の承認（`/admin`）でできている。利用者が触るのはHTTPの口だけなので、検証はcurlと、見た目の確認にagent-browserを使う。

台本はこのディレクトリの`scripts/`にある。どれもbash 3.2（macOSの`/bin/bash`）で動く。パスはこのcheckoutの根から書く。

```sh
S=.claude/skills/verify-ai-capability-catalog/scripts
```

機能ごとの手順は[features/README.md](features/README.md)にある。

## 本番に書き込まない

- 本番（2つのホスト）に対しては読むだけにする。提出、承認、却下、removeを本番に送らない
- `scripts/verify.sh`は、引数が無いか本番のURLを渡すと、本番に提出と承認を書き込む。本番に向けるのは`VERIFY_READONLY=1`を付けたときだけにする。`$S/prod-readonly.sh`は中で`VERIFY_READONLY=1`を固定している。`VERIFY_READONLY=1`のときverify.shは条件1と7を見たあと`finish`で抜け、POSTの節に入らない（scripts/verify.shの`if [ "$READONLY" = 1 ]`の節）
- `$S/local-checks.sh`は、行き先が`http://127.0.0.1:`か`http://localhost:`でなければ止まる
- `$S/check-approved.sh`が本番に送るのはGETだけ。proposedを読むときだけAccessのサービストークンを使う

## Launch

```sh
$S/launch.sh                    # ポート 5197 から空いているものを使う
VERIFY_PORT=5300 $S/launch.sh   # 始めのポートを変える
```

- `node_modules`が無ければ`bun install --frozen-lockfile`を走らせる
- `.env`が無ければ`DEV_NO_AUTH=1`だけを書いて作る（cleanupが消す）。`.env`があって`DEV_NO_AUTH=1`の行が無ければ、書き換えずに止まる。`DEV_NO_AUTH=1`が無いと、手元の`/admin`が断り、verify.shの承認と却下が通らない
- ポートが埋まっていれば、そのプロセスは止めずに次のポートを試す。viteは`--strictPort`で起動するので、黙って別のポートへずれない
- 開発サーバーは、起動のときに手元のD1（このcheckoutの`.void/`）へマイグレーションを当てる。空のcheckoutでも種の32項目が入る
- readyの条件は、`GET /api/entries`が32件以上を返すこと。ポートが応答するだけではreadyとしない
- 起動したpid、LISTENしているpid、ポート、コミットを`<証拠のディレクトリ>/server.env`に書く。2つのpidが違えば止まる

## Doctor

検証の前と、何かおかしいときに最初に走らせる。GETだけで、何も書き込まない。NGがあれば終了コード1。

```sh
$S/doctor.sh local                                          # launch.sh で起動した手元
$S/doctor.sh https://can.fybe.jp                            # 本番
$S/doctor.sh https://ai-capability-catalog.fybe-jp.workers.dev
```

- 手元:起動したpidが生きている、ポートをLISTENしているのがそのpid、そのpidのcwdがこのcheckout、起動したときと同じコミット、`.env`に`DEV_NO_AUTH=1`、`GET /admin/api/submissions`が200
- 本番: `dig @1.1.1.1`でAが引ける、既定のリゾルバで届く、資格情報なしの`GET /admin`が302、401、403のどれか
- 両方: `GET /`が`200 text/html; charset=UTF-8`、入口のh1が`AI能力カタログ`、`/api/entries`が32件以上。入口の枚数（`/list/N`へのリンクの数）も出す

## Drive

| 確かめたいこと | コマンド | 通った印 |
| --- | --- | --- |
| 手元の全部（起動から片付けまで） | `$S/run-local.sh` | 終了コード0、`local-checks: 全部通った` |
| 手元の各検査（起動済みのとき） | `$S/local-checks.sh` | `$S/lint.sh`、`bun test`、`bun run typecheck`、`bun scripts/check-pages.ts`、`scripts/verify.sh <手元>`が全部終了コード0 |
| 本番の2ホストを読むだけ | `$S/prod-readonly.sh [slug]` | 各ホストでdoctorと`VERIFY_READONLY=1 scripts/verify.sh`が終了コード0、`/ai/<slug>`のh1が`/api/entries/<slug>`の`entry.id`と一致、スクリーンショットがある |
| 承認した提出が公開に出たか | `$S/check-approved.sh <id> [保存した提出の JSON]` | 終了コード0、`check-approved: 全部通った` |
| 台本のスクリプトの書き方 | `$S/lint.sh` | 終了コード0 |

判定は文言ではなく、HTTPの状態、content-type、JSONの値（`rev`、`entry`、`status`、`result_rev`）、h1、`href`で見る。公開のHTMLにdata属性は無い。h1は項目の`entry.id`を`esc`したもので、`h1_of`（scripts/lib.sh）が戻してから比べる。

承認のあとの確かめは[features/after-approval.md](features/after-approval.md)にある。承認する前に`/admin/api/submissions/<id>`の応答を保存しておくと、トークン無しで比べられる。

## Evidence

- 置き場は、本体のcheckoutの`artifacts/`（gitignore済み）の下の、1回ごとのディレクトリ。既定は`artifacts/verify-<日時>/`。`VERIFY_RUN_DIR=<絶対パス>`で名指しできる。worktreeで走らせても本体のcheckoutに置くので、worktreeを消しても残る
- `record`（scripts/lib.sh）が、検査ごとに`<名前>.cmd`（コマンドと時刻とcwd）、`<名前>.log`（stdoutとstderr）を書き、`summary.tsv`に名前、終了コード、秒を足す
- 手元: `server.env`、`dev-server.log`、`doctor-local.log`、`lint.log`、`bun-test.log`、`typecheck.log`、`check-pages.log`、`verify-local.log`、`devin-after.log`（verify.shが書き戻したあとのdevin）、`cleanup.txt`
- 本番: `doctor-<can|workersdev>.log`、`verify-readonly-<can|workersdev>.log`、`ai-<slug>-<can|workersdev>.png`、同じページのアクセシビリティツリー（`.snapshot.txt`）、`browser-<can|workersdev>.log`（URL、h1、期待したid）
- 証明の決まり
  - 利用者と同じ口（公開のGET、`POST /api/submissions`、`/admin/api/...`）を通す。テスト用の口やDBの直接の書き換えで代えない
  - 書き込みは、別の読み口で読み戻して確かめる。verify.shは、承認のあと`/ai/<slug>`、履歴、`/api/submissions/<id>`で読み戻す
  - スキップした条件は、スキップと書く。verify.shは手元で`DEV_NO_AUTH=1`のとき条件3を飛ばし、`VERIFY_READONLY=1`のとき条件2から6を飛ばす。それを確かめたとは書かない

## Cleanup

```sh
$S/cleanup.sh
```

- `server.env`に書いたpidだけを止める。止める前に、そのpidのcwdがこのcheckoutで、コマンドにviteが入っていることを確かめる。プロセス名やポートでkillしない
- ポートが空くまで最大15秒待ち、結果を`cleanup.txt`に書く
- launch.shが作った`.env`は、中身が`DEV_NO_AUTH=1`のままなら消す
- agent-browserのセッションを閉じる
- 証拠のディレクトリは消さない。手元のD1（`.void/`）も消さない
- `run-local.sh`は、途中で落ちても終わるときにcleanup.shを走らせる

## Helpers

| スクリプト | 中身 |
| --- | --- |
| `scripts/run-local.sh` | launch、doctor local、local-checks、cleanupを順に走らせる |
| `scripts/launch.sh` | 手元の開発サーバーを起動し、readyまで待つ |
| `scripts/doctor.sh local\|<本番の URL>` | 検証してよい相手かをGETだけで見る |
| `scripts/local-checks.sh` | 手元の5つの検査（lint.shを含む）を流す。行き先が手元でなければ止まる |
| `scripts/prod-readonly.sh [slug]` | 本番の2ホストを読むだけで確かめ、スクリーンショットを取る |
| `scripts/check-approved.sh <id> [JSON\|-] [行き先]` | 承認した提出が、両ホストの公開に出ているかを見る |
| `scripts/cleanup.sh` | 起動したものと、作った`.env`を片付ける。証拠は残す |
| `scripts/lint.sh` | 台本のスクリプトと`scripts/verify.sh`から、bash 3.2で落ちる書き方を探す |
| `scripts/lib.sh` | 共通の関数。sourceして使う |

## Gotchas

- 手元のverify.shは、最後に回数の上限を確かめる。終わってから約1分は、同じ接続元からの提出が429になる。続けて走らせるときは1分あける。回数は手元のD1に残るので、開発サーバーを起動し直しても戻らない
- 手元のverify.shは、devinの内容を書き戻すが、履歴に版が2つ増える。手元のD1は片付けで消さないので、走らせるたびに増える
- bash 3.2は、`$VAR`の直後に全角文字があると変数名を読み違え、`set -u`で止まる。`${VAR}`と書く。`$S/lint.sh`が見つける（この台本を作るときに、cleanup.shとlocal-checks.shで実際に踏んだ）
- 独自ドメインを付けた直後などに、手元の既定のリゾルバが`can.fybe.jp`のAを返さないことがあった。doctorが「既定のリゾルバで届かない」と出したら、`dig +short can.fybe.jp @1.1.1.1`を見る。引けていれば、`curl --doh-url https://1.1.1.1/dns-query`か、`resolve = "can.fybe.jp:443:<IP>"`を書いた`.curlrc`を`CURL_HOME`で指して続ける
- `void.config.ts`に`d1_databases`を書くと、開発サーバーと`void db`のCLIが別のローカルDBを使い、`no such table: entries`になる。書かない
- verify.shの条件1は、種の32項目へのリンクを、`/`と、`/`に出ている`/list/N`の全部で探す。`/list/N`が`200 text/html; charset=UTF-8`で返ることも見る。入口のリンクのURLの長さはホスト名で変わるので、同じ項目数でも2つのホストで入口の枚数が違うことがある。2026-12-04（53項目）は、workers.devが`/`と`/list/2`の2枚、can.fybe.jpが1枚だった。本番のverify.shは、workers.devで`/list/N`をたどる分岐を通り、`verify-readonly-workersdev.log`に`GET /list/2`の行が出る。can.fybe.jpでは、項目が増えるまでこの分岐を通らない。手元では、種より前に並ぶslugの項目を足して分かれた入口を確かめた（2026-12-04）
- 本番の`prod-readonly.sh`は、2ホストでverify.shを流すので約2分かかる
- 2つのホストのスクリーンショットは、見える中身が同じなのでバイト単位で同じになることがある（2026-12-04のgemini-cliで同じだった）。どちらのホストを開いたかは、`browser-<host>.log`の`url=`の行で示す
- 開発サーバーは、Specterの他のペインが同じポートを使っていることがある。launch.shは埋まったポートを避けるだけで、他のプロセスは止めない
