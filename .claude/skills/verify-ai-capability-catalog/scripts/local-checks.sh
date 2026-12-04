#!/bin/bash
# 手元の検証を全部流す: 台本の lint.sh、bun test、bun run typecheck、bun scripts/check-pages.ts、scripts/verify.sh <手元>。
# 行き先は launch.sh が書いた server.env の ORIGIN だけ。127.0.0.1 か localhost でなければ走らせない
# （scripts/verify.sh は、引数が無いか本番を渡すと本番に提出と承認を書き込む）。
# 使い方: local-checks.sh
set -u
. "$(dirname "$0")/lib.sh"

RUN="$(run_dir)"
if [ ! -f "$RUN/server.env" ]; then echo "$RUN/server.env が無い。launch.sh を先に走らせる" >&2; exit 2; fi
. "$RUN/server.env"
if ! is_local_origin "$ORIGIN"; then
  echo "行き先 ${ORIGIN} が手元ではないので止める。本番は prod-readonly.sh で読むだけにする" >&2
  exit 2
fi
cd "$REPO" || exit 2

FAILED=""
record lint "$(dirname "$0")/lint.sh" || FAILED="$FAILED lint"
record bun-test bun test || FAILED="$FAILED bun-test"
record typecheck bun run typecheck || FAILED="$FAILED typecheck"
record check-pages bun scripts/check-pages.ts || FAILED="$FAILED check-pages"
record verify-local scripts/verify.sh "$ORIGIN" || FAILED="$FAILED verify-local"
# verify.sh が書き戻したあとの devin の版と内容（試しの書き換えが2版ぶん履歴に残る）
record devin-after curl -sS "$ORIGIN/api/entries/devin"

echo
grep -E '^(  NG|全部通った|失敗が)' "$RUN/verify-local.log" || true
if [ -z "$FAILED" ]; then echo "local-checks: 全部通った（${RUN}）"; exit 0; fi
echo "local-checks: 落ちたもの:${FAILED}（$RUN の各 .log を見る）"
exit 1
