#!/bin/bash
# verify-ai-capability-catalog の各スクリプトが source する共通部分。単独では走らせない。
# bash 3.2（macOS の /bin/bash）で動かす。変数の直後に全角文字が来るところは ${VAR} と書く。

# この checkout（worktree でもよい）の根
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
# 本体の checkout。worktree でも、git の共通ディレクトリの親が本体になる
MAIN="$(dirname "$(git -C "$REPO" rev-parse --path-format=absolute --git-common-dir)")"
# 証拠の置き場。worktree を消しても残るように、本体の checkout の artifacts/（gitignore 済み）に置く
ARTIFACTS_ROOT="${VERIFY_ARTIFACTS_ROOT:-$MAIN/artifacts}"
WT_NAME="$(basename "$REPO")"
LATEST_FILE="$ARTIFACTS_ROOT/.verify-latest-$WT_NAME"

PROD_HOSTS="https://can.fybe.jp https://ai-capability-catalog.fybe-jp.workers.dev"

# 1回の検証の証拠のディレクトリ。VERIFY_RUN_DIR があればそれを使い、無ければ launch.sh が作った最後のものを使う
run_dir() {
  if [ -n "${VERIFY_RUN_DIR:-}" ]; then
    mkdir -p "$VERIFY_RUN_DIR"
    echo "$VERIFY_RUN_DIR"
  elif [ -f "$LATEST_FILE" ]; then
    cat "$LATEST_FILE"
  else
    local d="$ARTIFACTS_ROOT/verify-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$d"
    echo "$d" > "$LATEST_FILE"
    echo "$d"
  fi
}

new_run_dir() {
  local d="${VERIFY_RUN_DIR:-$ARTIFACTS_ROOT/verify-$(date +%Y%m%d-%H%M%S)}"
  mkdir -p "$d"
  echo "$d" > "$LATEST_FILE"
  echo "$d"
}

# record <名前> <コマンド...>
# コマンドを走らせ、<名前>.cmd（コマンドと時刻）、<名前>.log（stdout と stderr）、summary.tsv（名前、終了コード、秒）に残す。
# 終了コードをそのまま返す。秘密の値をコマンドの引数に入れない（.cmd に残るため）
record() {
  local name="$1"; shift
  local dir; dir="$(run_dir)"
  local start end code
  { echo "# $(date '+%Y-%m-%dT%H:%M:%S%z') cwd=$(pwd)"; printf '%q ' "$@"; echo; } > "$dir/$name.cmd"
  start=$(date +%s)
  "$@" > "$dir/$name.log" 2>&1
  code=$?
  end=$(date +%s)
  printf '%s\t%s\t%ss\n' "$name" "$code" "$((end - start))" >> "$dir/summary.tsv"
  echo "[$name] exit=${code}（$((end - start))s） -> $dir/$name.log"
  return $code
}

is_local_origin() {
  case "$1" in http://127.0.0.1:*|http://localhost:*) return 0 ;; *) return 1 ;; esac
}

# HTML の <h1> の中身を1行で取り出し、esc の5文字を戻す
h1_of() {
  grep -o '<h1>[^<]*</h1>' | head -1 | sed -e 's/^<h1>//' -e 's#</h1>$##' \
    -e 's/&lt;/</g' -e 's/&gt;/>/g' -e 's/&quot;/"/g' -e "s/&#39;/'/g" -e 's/&amp;/\&/g'
}

# 入口（/ と、/ に出ている /list/N）の HTML を全部つなげて返す
index_pages() {
  local origin="$1" first
  first="$(curl -sS "$origin/")"
  echo "$first"
  echo "$first" | grep -oE "href=\"$origin/list/[0-9]+\"" | sed -e 's/^href="//' -e 's/"$//' | sort -u | while read -r u; do
    curl -sS "$u"
  done
}
