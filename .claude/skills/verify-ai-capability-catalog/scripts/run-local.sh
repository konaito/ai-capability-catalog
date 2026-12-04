#!/bin/bash
# 手元の検証を1回で通す: launch.sh → doctor.sh local → local-checks.sh → cleanup.sh。
# 途中で落ちても、終わるときに必ず cleanup.sh を走らせる。証拠のディレクトリは残る。
# 使い方: run-local.sh
#         VERIFY_RUN_DIR=/path/to/artifacts/verify-xxx run-local.sh   # 証拠の置き場を名指しする
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/lib.sh"

RUN="$(new_run_dir)"
export VERIFY_RUN_DIR="$RUN"
trap '"$HERE/cleanup.sh"' EXIT

CODE=0
"$HERE/launch.sh" || exit 1
record doctor-local "$HERE/doctor.sh" local || { cat "$RUN/doctor-local.log"; exit 1; }
"$HERE/local-checks.sh" || CODE=1
echo
echo "summary（名前、終了コード、秒）:"
cat "$RUN/summary.tsv"
exit $CODE
