# 2枚の skill.md

AI は `/skill.md` でカタログの説明と読み方を読み、そこに書いてある絶対 URL から提出の `skill.md`（`/api/submissions/skill.md`）へ進む。提出の `skill.md` からは、ルートへ戻るリンクがある。どちらも `text/markdown` で、1枚2,000字まで。

## Sub-features

- `skill-root` は、`/skill.md` が `200 text/markdown; charset=utf-8` で返り、curl の例を持たない
- `skill-link` は、ルートに書いてある提出の `skill.md` の URL を一字も変えずに開ける
- `skill-submit` は、提出の `skill.md` の frontmatter の name が `ai-capability-catalog-submit` で、最初の節より前に POST を送れない道具への案内があり、curl の例がある
- `skill-back` は、提出の `skill.md` の戻りのリンクを開くとルートと同じ中身が返る
- `skill-headers` は、2枚の応答のヘッダ（content-type、CORS、cache-control、x-robots-tag）が同じ
- `skill-budget` は、2枚とも1字以上2,000字以内で、別のホストへの絶対 URL が無い

## How to get to it (user POV)

- `https://can.fybe.jp/skill.md` を GET する
- ルートに書いてある URL（`<origin>/api/submissions/skill.md`）を GET する
- 同じことを workers.dev のホストでもできる

## Driving it with curl and agent-browser

Preconditions:

- 相手の doctor が通っている

- **2枚をたどる。** `VERIFY_READONLY=1 scripts/verify.sh <origin>` を走らせる。条件7の行が全部 ok で、`ルートの skill.md に書いてあるリンク:` と `提出の skill.md に書いてある、戻りのリンク:` に、相手のホストの URL が出る
- **字数。** 同じログの `<URL>: <N> 字、<M> バイト` の N が2,000以下
- **両ホスト。** `$S/prod-readonly.sh` を走らせる。`verify-readonly-can.log` と `verify-readonly-workersdev.log` の両方で条件7が ok
- **手元。** `$S/local-checks.sh` の `verify-local.log` でも条件7を見る
- **証拠。** `verify-readonly-<host>.log` か `verify-local.log` を残す

## Gotchas

- 字数は Markdown の全文の文字数で数える（`jq -Rs length`）。バイト数ではない
- URL の長さはホスト名で変わる。workers.dev のほうが長いので、片方だけ見て収まったと書かない
- リンクは行末の絶対 URL として取り出す（verify.sh の `skill_links`）。行末に別の文字を足すと取り出せなくなる
- 字数の上限の正本は `lib/config.ts` の `SKILL_BUDGET`。verify.sh はそこから読む
