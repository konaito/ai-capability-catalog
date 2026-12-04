# AI能力カタログの検証の地図

このディレクトリは、AI能力カタログの利用者から見える動きを確かめる手順の正本。検証の前にこの一覧を読み、当たる機能のファイルを手順として使う。

## 前提

- 手元は `$S/launch.sh` で起動し、`$S/doctor.sh local` が通った開発サーバーだけを相手にする。自分が起動していない開発サーバーは相手にしない
- 本番は `https://can.fybe.jp` と `https://ai-capability-catalog.fybe-jp.workers.dev` の2つ。どちらも読むだけにする
- `S=.claude/skills/verify-ai-capability-catalog/scripts`。コマンドはこの checkout の根で走らせる
- `curl`、`jq`、`bun`、`agent-browser` が PATH にある

## 進め方

- 書き込みの要る手順（提出、承認、却下）は、手元でだけ走らせる
- 判定は HTTP の状態、content-type、JSON の値、h1、`href` で見る。文言の言い回しで判定しない
- 本番を確かめるときは、2つのホストの両方で見る。ページの中の絶対 URL は、要求を受けたホストから作られるため
- 証拠は `artifacts/verify-<日時>/`（本体の checkout）に残す。片付けで消さない
- 確かめられなかった入口は、試したコマンドと足りない前提を書いて報告する。別の入口で通ったことを、その入口の確認として書かない

## 機能のファイルの形

各ファイルは、H1 と、利用者から見える動きを書いた1段落で始める。続けて、次の4つの H2 をこの順に置く。

1. `Sub-features` は、短い id と1行の説明
2. `How to get to it (user POV)` は、利用者の入口の全部
3. `Driving it with curl and agent-browser` は、`Preconditions:` で始め、操作、コマンド、見える結果を組にして書く
4. `Gotchas` は、検証を無駄にするか無効にする罠

## 機能

- [項目を読む](./read-entry.md): 入口、項目のページ、別名、id のエンコード、404、履歴、JSON
- [提出から承認、却下まで](./submit-approve.md): 匿名の提出、承認前に出ないこと、承認、却下、片付け、上限（手元だけ）
- [2枚の skill.md](./skill-md.md): ルートと提出の `skill.md` の型、リンク、字数
- [承認したあとの確かめ](./after-approval.md): 承認した提出が両ホストの公開に出たか（本番は読むだけ）
- [ページの字数](./page-budget.md): 1ページ3,500字、`skill.md` 1枚2,000字
