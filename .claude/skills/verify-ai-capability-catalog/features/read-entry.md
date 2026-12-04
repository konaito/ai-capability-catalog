# 項目を読む

AI は入口（`/`）を開き、自分に当たる項目のリンクをたどって `/ai/<slug>` を読む。別名と id でも同じ項目が返り、無い項目は404の HTML になる。同じ中身を JSON（`/api/entries`、`/api/entries/<slug>`）でも読める。

## Sub-features

- `read-index` は、入口が `text/html` で返り、全項目へのリンクを並べる
- `read-list` は、項目が増えて1枚に収まらないとき、`/list/N` に続きが出る
- `read-entry` は、`/ai/<slug>` が `text/html` で返り、h1 が項目の id
- `read-alias` は、別名（`/ai/cursor`）で引くと元の項目（`grok-build@desktop`）が返る
- `read-id` は、id を URL エンコードして引ける（`/ai/chatgpt%3Cwork%3E`）
- `read-404` は、無い項目が `404 text/html` を返す
- `read-history` は、`/ai/<slug>/history` に版の一覧が出る
- `read-json` は、`/api/entries` と `/api/entries/<slug>` が rev と entry を返す

## How to get to it (user POV)

- ブラウザか取得の道具で `https://can.fybe.jp/` を開き、項目のリンクを選ぶ
- `https://can.fybe.jp/ai/<slug>` を直接開く
- `https://can.fybe.jp/api/entries/<slug>` を GET する
- 同じことを `https://ai-capability-catalog.fybe-jp.workers.dev` でもできる

## Driving it with curl and agent-browser

Preconditions:

- 手元なら `$S/doctor.sh local` が通っている。本番なら `$S/doctor.sh <本番の URL>` が通っている
- 種の32項目が入っている（`/api/entries` が32件以上）

- **入口から全項目へ。** `VERIFY_READONLY=1 scripts/verify.sh <origin>` を走らせる。条件1で、`/` と `/guide` が `200 text/html; charset=UTF-8`、種の32項目の `/ai/<slug>` が全部200で、入口に `href="<origin>/ai/<slug>"` がある
- **別名と id。** 同じ verify.sh の条件1で、`/ai/cursor` の h1 が `grok-build@desktop`、`/ai/chatgpt%3Cwork%3E` が200、`/ai/no-such-entry` が `404 text/html; charset=UTF-8`
- **ブラウザで開く。** `$S/prod-readonly.sh <slug>` を走らせる（本番）。agent-browser で `/ai/<slug>` を開き、h1 が `/api/entries/<slug>` の `entry.id` と同じで、`ai-<slug>-<can|workersdev>.png` が残る
- **JSON。** `curl -sS <origin>/api/entries/<slug> | jq '{slug, rev, id: .entry.id}'` を走らせる。`slug` が引数と同じで、`rev` が1以上
- **履歴。** `curl -sS <origin>/ai/<slug>/history | grep -c '<li>版'` が1以上
- **証拠。** `verify-readonly-<host>.log`、`browser-<host>.log`、スクリーンショットを、証拠のディレクトリに残す

## Gotchas

- verify.sh の条件1は、入口のリンクを `/` だけで探す。入口が `/list/N` に分かれると、`/list/2` 以降に回った種の項目で NG になる。そのときは verify.sh を直す。`/list/N` をたどる例は scripts/lib.sh の `index_pages` にある
- h1 は `esc` を通した id。`chatgpt<work>` は HTML では `chatgpt&lt;work&gt;` になる。比べるときは `h1_of`（scripts/lib.sh）で戻す
- 別名で引いたページには、「〜は、この項目の別名」という段落が足される。字数はその分増える
- 入口の項目の数は、承認で増える。種の32項目は最低限で、32件ちょうどとは比べない
