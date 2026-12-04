#!/bin/bash
# 承認した提出が、2つのホストの公開に出ているかを読むだけで確かめる。承認そのものはしない。
# 使い方:
#   check-approved.sh <提出の id> <承認前に保存した提出の JSON>     # JSON は /admin/api/submissions/<id> の応答（proposed を持つ）
#   check-approved.sh <提出の id>                                   # proposed を本番の /admin/api/submissions/<id> から GET で読む
#   check-approved.sh <提出の id> - http://127.0.0.1:5197           # 3つ目で行き先を変える（既定は本番の2ホスト）
# 2つ目を省くときは、Access のサービストークンを Keychain（ai-capability-catalog.access-client-id、
# ai-capability-catalog.access-client-secret）か環境変数 CF_ACCESS_CLIENT_ID、CF_ACCESS_CLIENT_SECRET から読む。値は表示しない。
#
# 見ること（ホストごと）:
#   1. 公開の /api/submissions/<id> が approved で、result_rev がある
#   2. /api/entries/<slug> の rev が result_rev と同じで、entry が proposed と同じ（jq -S でキー順をそろえて比べる）
#      rev が result_rev より進んでいたら NG にせず「後の版で上書き済み」と出し、履歴に版 result_rev があることを見る
#   3. /ai/<slug> が 200 text/html で、h1 が proposed.id
#   4. 入口（/ と、/ に出ている /list/N）に /ai/<slug> へのリンクがある
#   5. /ai/<slug>/history に版 result_rev がある
set -u
. "$(dirname "$0")/lib.sh"

SID="${1:?提出の id を渡す}"
SAVED="${2:--}"
ORIGINS="${3:-$PROD_HOSTS}"
FAIL=0
ok() { echo "  ok   $1"; }
ng() { echo "  NG   $1"; FAIL=$((FAIL + 1)); }
check() { if [ "$2" = "$3" ]; then ok "${1}（${2}）"; else ng "${1}（期待 ${3}、実際 ${2}）"; fi; }

FIRST="${ORIGINS%% *}"
if [ "$SAVED" != "-" ]; then
  SUB="$(cat "$SAVED")"
  echo "proposed の出どころ: 保存した JSON $SAVED"
else
  if [ -z "${CF_ACCESS_CLIENT_ID:-}" ] && ! is_local_origin "$FIRST"; then
    CF_ACCESS_CLIENT_ID="$(security find-generic-password -a "$USER" -s ai-capability-catalog.access-client-id -w 2>/dev/null || true)"
    CF_ACCESS_CLIENT_SECRET="$(security find-generic-password -a "$USER" -s ai-capability-catalog.access-client-secret -w 2>/dev/null || true)"
  fi
  AUTH=()
  [ -n "${CF_ACCESS_CLIENT_ID:-}" ] && AUTH=(-H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET")
  # GET だけ。承認や却下の口（POST）は呼ばない
  SUB="$(curl -sS ${AUTH[@]+"${AUTH[@]}"} "$FIRST/admin/api/submissions/$SID")"
  echo "proposed の出どころ: GET $FIRST/admin/api/submissions/$SID"
fi
PROPOSED="$(echo "$SUB" | jq -S -c '.proposed // empty' 2>/dev/null)"
if [ -z "$PROPOSED" ]; then echo "提出の JSON に proposed が無い: $(echo "$SUB" | head -c 200)" >&2; exit 2; fi
check "提出の JSON の id が引数の id" "$(echo "$SUB" | jq -r .id)" "$SID"
SLUG="$(echo "$PROPOSED" | jq -r .slug)"
WANT_ID="$(echo "$PROPOSED" | jq -r .id)"
echo "対象: 提出 ${SID}、項目 ${SLUG}（id ${WANT_ID}）"

for ORIGIN in $ORIGINS; do
  echo "## $ORIGIN"
  ST="$(curl -sS "$ORIGIN/api/submissions/$SID")"
  check "提出の状態" "$(echo "$ST" | jq -r .status)" "approved"
  RREV="$(echo "$ST" | jq -r '.result_rev // empty')"
  check "result_rev がある" "$([ -n "$RREV" ] && echo yes || echo no)" "yes"
  check "提出の状態の slug" "$(echo "$ST" | jq -r .slug)" "$SLUG"

  CUR="$(curl -sS "$ORIGIN/api/entries/$SLUG")"
  REV="$(echo "$CUR" | jq -r '.rev // empty')"
  if [ -n "$RREV" ] && [ -n "$REV" ] && [ "$REV" -gt "$RREV" ]; then
    echo "  --   後の版で上書き済み: いまの rev は ${REV}、この提出の版は ${RREV}。entry と proposed は比べない"
  else
    check "/api/entries/$SLUG の rev が result_rev と同じ" "$REV" "$RREV"
    check "/api/entries/$SLUG の entry が proposed と同じ" "$([ "$(echo "$CUR" | jq -S -c .entry)" = "$PROPOSED" ] && echo same || echo differ)" "same"
  fi

  check "GET /ai/$SLUG" "$(curl -sS -o /dev/null -w '%{http_code} %{content_type}' "$ORIGIN/ai/$SLUG")" "200 text/html; charset=UTF-8"
  check "/ai/$SLUG の h1 が proposed.id" "$(curl -sS "$ORIGIN/ai/$SLUG" | h1_of)" "$WANT_ID"
  check "入口（/ と /list/N）に /ai/$SLUG へのリンクがある" "$(index_pages "$ORIGIN" | grep -c "href=\"$ORIGIN/ai/$SLUG\"" || true)" "1"
  check "/ai/$SLUG/history に版 ${RREV} がある" "$(curl -sS "$ORIGIN/ai/$SLUG/history" | grep -c "<li>版${RREV}（" || true)" "1"
done

echo
if [ "$FAIL" = 0 ]; then echo "check-approved: 全部通った"; exit 0; fi
echo "check-approved: NG が ${FAIL}件"
exit 1
