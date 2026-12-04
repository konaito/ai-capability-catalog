# 承認したあとの確かめ

承認する人が本番で提出を承認したあと、その中身が2つのホストの公開に出たかを、読むだけで確かめる。見るのは、`/api/entries/<slug>`のrevとentryが提出のproposedと同じこと、`/ai/<slug>`が200でh1がidであること、入口からリンクされていること、履歴に版があること。

## Sub-features

- `approved-status`は、公開の`/api/submissions/<id>`が`approved`で、`result_rev`がある
- `approved-json`は、`/api/entries/<slug>`の`rev`が`result_rev`と同じで、`entry`が`proposed`と同じ（キー順をそろえて比べる）
- `approved-page`は、`/ai/<slug>`が`200 text/html; charset=UTF-8`で、h1が`proposed.id`
- `approved-linked`は、入口（`/`と、`/`に出ている`/list/N`）に`/ai/<slug>`へのリンクがある
- `approved-history`は、`/ai/<slug>/history`に`版<result_rev>（`の行がある
- `approved-superseded`は、項目がその後さらに進んでいたらNGにせず「後の版で上書き済み」と出す

## How to get to it (user POV)

- 承認する人が`/admin`の画面か`POST /admin/api/submissions/<id>/approve`で承認する（この台本は承認しない）
- 提出者が`/api/submissions/<id>`で状態を読み、`entry_url`を開く
- AIが入口から項目を開く

## Driving it with curl and agent-browser

Preconditions:

- 承認は済んでいる。承認する前に、`/admin/api/submissions/<id>`の応答をJSONのファイルに保存してある。保存していなければ、KeychainにAccessのサービストークン（`ai-capability-catalog.access-client-id`、`ai-capability-catalog.access-client-secret`）がある
- `$S/doctor.sh https://can.fybe.jp`とworkers.devのdoctorが通っている

- **後の版で上書き済み。** 承認のあとに同じ項目へ別の承認が入っていると、`--   後の版で上書き済み`と出て、revとentryは比べず、履歴に版があることだけを見る。手元では、verify.shの最初の提出（片付けの承認で上書きされる）を`$S/check-approved.sh <id> - <手元の ORIGIN>`に渡すとこの分岐を通る
- **保存したJSONで比べる。** `$S/check-approved.sh <id> <保存した JSON>`を走らせる。2つのホストで、提出の状態、rev、entry、`/ai/<slug>`、h1、入口のリンク、履歴が全部okで、`check-approved: 全部通った`、終了コード0
- **トークンでproposedを読む。** `$S/check-approved.sh <id>`を走らせる。`proposed の出どころ: GET https://can.fybe.jp/admin/api/submissions/<id>`と出て、続きは上と同じ。承認したあとも、このGETはproposedを返す（2026-12-04にchatgpt-workの提出で確かめた）
- **見た目。** `$S/prod-readonly.sh <slug>`を走らせ、`ai-<slug>-can.png`と`ai-<slug>-workersdev.png`を見る
- **証拠。** `$S/check-approved.sh ... 2>&1 | tee <証拠のディレクトリ>/check-approved-<slug>.log`で残す。保存したJSONも同じディレクトリに置く

2026-12-04に承認したgemini-cli（新しい項目、版1）は、次のコマンドで確かめた。

```sh
$S/check-approved.sh s_2c9d7d0db4047f44b5868fde6286d5fd artifacts/review-2026-12-04/s_2c9d7d0db4047f44b5868fde6286d5fd.json
```

## Gotchas

- トークンの値をコマンドの引数やログに出さない。check-approved.shはKeychainか環境変数から読み、表示しない
- 承認前に保存したJSONは`result_rev`がnull。期待する版は、公開の`/api/submissions/<id>`の`result_rev`から取る
- 同じ項目に後から別の承認が入ると、entryはproposedと違ってくる。そのときは「後の版で上書き済み」と出て、履歴に版があることだけを見る
- 書き換えの承認で別名が減ると、別名のURLが404になる。別名を使う入口があるときは、`/ai/<別名>`も`curl -sS -o /dev/null -w '%{http_code}'`で見る
- 入口が`/list/N`に分かれていても、check-approved.shは`/`に出ている`/list/N`を全部たどる
