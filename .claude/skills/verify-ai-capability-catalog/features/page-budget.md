# ページの字数

AI の取得の道具は本文の先頭の数千字しか読まないことがあるので、公開のページは1枚3,500字、`skill.md` は1枚2,000字に収める。字数は、タグを除いた文字数にリンク先の URL の長さを足して数える。URL の長さはホスト名で変わるので、長いほうのホスト（workers.dev）で数える。

## Sub-features

- `budget-index` は、入口（`/` と `/list/N`）が両ホストで3,500字以内
- `budget-guide` は、`/guide` が両ホストで3,500字以内
- `budget-entry` は、種の各項目の `/ai/<slug>` が3,500字以内
- `budget-skill` は、2枚の `skill.md` が両ホストで2,000字以内
- `budget-submit` は、承認されると3,500字を超える提出が400で断られる

## How to get to it (user POV)

- 各ページを GET すると、本文が途中で切れずに読める
- 提出者が長すぎる項目を出すと、400が返る

## Driving it with curl and agent-browser

Preconditions:

- `bun install --frozen-lockfile` が済んでいる。開発サーバーは要らない

- **種のページを数える。** `bun scripts/check-pages.ts` を走らせる。どの行も `  ok` で始まり、終了コード0。`超過` の行があれば終了コード1
- **テスト。** `bun test` を走らせる。終了コード0
- **まとめて。** `$S/local-checks.sh` の `check-pages.log` と `bun-test.log` を見る
- **動いているサイトの skill.md。** `VERIFY_READONLY=1 scripts/verify.sh <origin>` の条件7に、各 `skill.md` の字数が出る
- **証拠。** `check-pages.log` を残す

## Gotchas

- check-pages.ts が数えるのは種の項目（`seeds/`）だけ。本番で承認された項目の字数は数えない。承認された項目は、提出のときに `lib/store.ts` が上限を確かめる
- 公開のページを足したら、check-pages.ts と `test/catalog.test.ts` の両方で数える（CLAUDE.md の決まり）
- ホスト名を足すときは、check-pages.ts の `origins` と `lib/html.ts` の `entryPageLength` の両方に入れる
