# 提出から承認、却下まで

提出者は `POST /api/submissions` に、新しい項目か書き換えのJSONを匿名で送る。提出は承認待ちに入り、承認されるまで公開のどの口にも中身が出ない。承認すると版が1つ進んで公開と履歴に出る。却下すると公開に出ず、提出の状態の口で理由を読める。この機能の書き込みは手元でだけ確かめる。

## Sub-features

- `submit-edit` は、書き換えを `base_rev` つきで提出でき、応答の status が `pending`
- `submit-hidden` は、承認前の中身が `/ai/<slug>`、`/api/entries/<slug>`、提出の状態（JSON と HTML）に出ない
- `submit-noauth` は、Access の資格情報なしの承認が断られる（本番の形。手元の `DEV_NO_AUTH=1` では飛ばす）
- `submit-approve` は、承認で公開に出て、履歴に版が残り、もう一度の承認が409
- `submit-reject` は、却下した新しい項目が404のままで、入口と `/api/entries` に出ず、状態の口に理由が出る
- `submit-restore` は、試しの書き換えを元へ書き戻し、内容が試す前と同じになる
- `submit-limits` は、20,000バイトの本文が413、続けた提出で429が出る

## How to get to it (user POV)

- 提出者: `curl -X POST <origin>/api/submissions -H 'content-type: application/json' -d '<JSON>'`。手順の全文は `<origin>/api/submissions/skill.md`
- 提出者: `<origin>/api/submissions/<id>` と `<origin>/submissions/<id>` で状態を読む
- 承認する人: `<origin>/admin` の画面か、`POST <origin>/admin/api/submissions/<id>/approve` と `/reject`

## Driving it with curl and agent-browser

Preconditions:

- `$S/launch.sh` で起動し、`$S/doctor.sh local` が通っている（`.env` に `DEV_NO_AUTH=1`、`GET /admin/api/submissions` が200）
- 手元の verify.sh を前に走らせてから1分以上たっている
- devin の項目がある

- **全部を1回で。** `$S/run-local.sh` を走らせる。起動、doctor、`local-checks.sh`、片付けまで進み、終了コード0と `local-checks: 全部通った` が出る
- **起動済みのとき。** `$S/local-checks.sh` を走らせる。`verify-local.log` に条件1、7、2、3、4、6、片付け、5 の順で ok が並び、最後に `全部通った` が出る。条件3は `--   手元は DEV_NO_AUTH=1 で認証を飛ばしているので、この条件は確かめていない` と出る
- **読み戻し。** `devin-after.log`（`GET /api/entries/devin`）の `rev` が、走らせる前より2つ進み、`entry` は走らせる前と同じ。verify.sh の「片付け後の内容が、試す前と同じ」が ok
- **証拠。** `verify-local.log`、`devin-after.log`、`summary.tsv` を、証拠のディレクトリに残す

## Gotchas

- 本番に対して verify.sh を `VERIFY_READONLY=1` なしで走らせない。本番に提出と承認を書き込み、devin の履歴に版が2つ増える
- 条件3（資格情報なしは断られる）は、手元の `DEV_NO_AUTH=1` では確かめられない。本番の形は `$S/doctor.sh <本番の URL>` の「資格情報なしの GET /admin は通らない」で、GET だけ見る。承認の POST が断られることは、本番では確かめない
- 回数の上限の確認のあと約1分は、同じ接続元の提出が429になる。続けて走らせると条件2で落ちる
- `.env` に `DEV_NO_AUTH=1` が無いと、承認が401で落ちる。launch.sh は既存の `.env` を書き換えないので、手で足す
- 承認待ちが50件を超えると、提出が429になる。手元の D1 に承認待ちが溜まっていないかは `curl -sS <origin>/admin/api/submissions | jq '.pending | length'` で見る
