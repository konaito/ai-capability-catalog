#!/bin/bash
# この台本のスクリプトと scripts/verify.sh の、bash 3.2 で落ちる書き方を探す。見つかれば終了コード1。
# macOS の /bin/bash 3.2 は、$VAR の直後に全角文字があると、その文字まで変数名と読み、set -u で unbound variable になる。
# shellcheck はこれを見つけない。直し方は ${VAR} と書くこと。
# 使い方: lint.sh
set -u
. "$(dirname "$0")/lib.sh"

FILES="$(ls "$(dirname "$0")"/*.sh) $REPO/scripts/verify.sh"
# LC_ALL=C で、0x80 以上のバイト（全角文字の先頭）を ASCII の外として拾う
HITS="$(LC_ALL=C grep -nE '\$[A-Za-z_][A-Za-z0-9_]*[^ -~]' $FILES || true)"
for f in $FILES; do /bin/bash -n "$f" || HITS="$HITS
$f: bash -n で構文エラー"; done
if [ -n "$HITS" ]; then
  echo "bash 3.2 で落ちる書き方がある（\$VAR の直後が全角文字。\${VAR} と書く）:"
  echo "$HITS"
  exit 1
fi
echo "lint: 問題なし（$(echo "$FILES" | wc -w | tr -d ' ')ファイル）"
