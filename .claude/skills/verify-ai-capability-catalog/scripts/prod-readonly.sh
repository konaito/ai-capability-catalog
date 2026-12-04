#!/bin/bash
# 本番の2つのホストを読むだけで確かめる。提出、承認、却下、remove はしない。
# 各ホストで doctor.sh、VERIFY_READONLY=1 scripts/verify.sh、/ai/<slug> のスクリーンショット（agent-browser）を取る。
# 使い方: prod-readonly.sh [slug]          # slug の既定は devin
#         VERIFY_SUBMISSION_ID=<id> prod-readonly.sh gemini-cli   # 実在の提出の状態も読む
set -u
. "$(dirname "$0")/lib.sh"

SLUG="${1:-devin}"
# VERIFY_READONLY=1 のとき、scripts/verify.sh は条件1と7（GET だけ）を見たあと finish で抜け、POST の節に入らない
export VERIFY_READONLY=1
RUN="$(run_dir)"
echo "証拠のディレクトリ: $RUN"
cd "$REPO" || exit 2
SESSION="verify-aicc-$$"
echo "$SESSION" > "$RUN/agent-browser.session"

FAILED=""
for ORIGIN in $PROD_HOSTS; do
  case "$ORIGIN" in *workers.dev) TAG=workersdev ;; *) TAG=can ;; esac
  record "doctor-$TAG" "$(dirname "$0")/doctor.sh" "$ORIGIN" || FAILED="$FAILED doctor-$TAG"
  record "verify-readonly-$TAG" env VERIFY_READONLY=1 scripts/verify.sh "$ORIGIN" || FAILED="$FAILED verify-readonly-$TAG"

  # /ai/<slug> を本物のブラウザで開く。判定は h1 が /api/entries/<slug> の entry.id と一致すること
  WANT="$(curl -sS "$ORIGIN/api/entries/$SLUG" | jq -r .entry.id)"
  agent-browser --session "$SESSION" open "$ORIGIN/ai/$SLUG" > "$RUN/browser-$TAG.log" 2>&1
  GOT="$(agent-browser --session "$SESSION" get text h1 2>>"$RUN/browser-$TAG.log")"
  URL="$(agent-browser --session "$SESSION" get url 2>>"$RUN/browser-$TAG.log")"
  agent-browser --session "$SESSION" screenshot "$RUN/ai-$SLUG-$TAG.png" >> "$RUN/browser-$TAG.log" 2>&1
  agent-browser --session "$SESSION" snapshot > "$RUN/ai-$SLUG-$TAG.snapshot.txt" 2>>"$RUN/browser-$TAG.log"
  printf 'url=%s\nh1=%s\nwant=%s\n' "$URL" "$GOT" "$WANT" >> "$RUN/browser-$TAG.log"
  if [ -n "$WANT" ] && [ "$GOT" = "$WANT" ] && [ -s "$RUN/ai-$SLUG-$TAG.png" ]; then
    echo "[browser-$TAG] ok: ${URL} の h1 が ${WANT}、$RUN/ai-$SLUG-$TAG.png"
    printf 'browser-%s\t0\t-\n' "$TAG" >> "$RUN/summary.tsv"
  else
    echo "[browser-$TAG] NG: h1=${GOT} want=${WANT}（$RUN/browser-$TAG.log）"
    printf 'browser-%s\t1\t-\n' "$TAG" >> "$RUN/summary.tsv"
    FAILED="$FAILED browser-$TAG"
  fi
done
agent-browser --session "$SESSION" close > /dev/null 2>&1 || true

echo
if [ -z "$FAILED" ]; then echo "prod-readonly: 全部通った（${RUN}）"; exit 0; fi
echo "prod-readonly: 落ちたもの:${FAILED}（$RUN の各 .log を見る）"
exit 1
