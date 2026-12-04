#!/bin/bash
# 「この相手を検証してよいか」を GET だけで確かめる。何も書き込まない。NG があれば終了コード1。
# 使い方: doctor.sh local                       # launch.sh で起動した手元の開発サーバー
#         doctor.sh https://can.fybe.jp         # 本番（ai-capability-catalog.fybe-jp.workers.dev も可）
set -u
. "$(dirname "$0")/lib.sh"

FAIL=0
ok() { echo "  ok   $1"; }
ng() { echo "  NG   $1"; FAIL=$((FAIL + 1)); }
check() { if [ "$2" = "$3" ]; then ok "${1}（${2}）"; else ng "${1}（期待 ${3}、実際 ${2}）"; fi; }
head_of() { curl -sS -o /dev/null -w '%{http_code} %{content_type}' "$1"; }

TARGET="${1:-local}"
if [ "$TARGET" = local ]; then
  RUN="$(run_dir)"
  if [ ! -f "$RUN/server.env" ]; then echo "$RUN/server.env が無い。launch.sh を先に走らせる" >&2; exit 2; fi
  . "$RUN/server.env"
  echo "対象: 手元 ${ORIGIN}（pid ${LISTEN_PID}、証拠 ${RUN}）"
  check "起動した pid が生きている" "$(kill -0 "$LISTEN_PID" 2>/dev/null && echo yes || echo no)" "yes"
  check "ポート ${PORT} を LISTEN しているのが起動した pid" "$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1)" "$LISTEN_PID"
  check "その pid の作業ディレクトリがこの checkout" "$(lsof -a -p "$LISTEN_PID" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')" "$REPO"
  check "起動したときと同じコミット" "$(git -C "$REPO" rev-parse HEAD)" "$GIT_HEAD"
  check ".env に DEV_NO_AUTH=1" "$(grep -cx 'DEV_NO_AUTH=1' "$REPO/.env" 2>/dev/null || echo 0)" "1"
  check "GET /admin/api/submissions（DEV_NO_AUTH が効いている）" "$(curl -sS -o /dev/null -w '%{http_code}' "$ORIGIN/admin/api/submissions")" "200"
else
  ORIGIN="$TARGET"
  is_local_origin "$ORIGIN" && { echo "手元は doctor.sh local で見る" >&2; exit 2; }
  HOST="${ORIGIN#https://}"
  echo "対象: 本番 ${ORIGIN}"
  A="$(dig +short "$HOST" A @1.1.1.1 | head -1)"
  check "1.1.1.1 で A レコードが引ける" "$([ -n "$A" ] && echo yes || echo no)" "yes"
  if ! curl -sS -o /dev/null "$ORIGIN/" 2>/dev/null; then
    ng "既定のリゾルバで ${HOST} に届かない。1.1.1.1 で引けているなら DNS の負のキャッシュを疑う（SKILL.md の Gotchas）"
  fi
  NOAUTH="$(curl -sS -o /dev/null -w '%{http_code}' "$ORIGIN/admin")"
  case "$NOAUTH" in 302|401|403) ok "資格情報なしの GET /admin は通らない（${NOAUTH}）" ;; *) ng "資格情報なしの GET /admin が ${NOAUTH}" ;; esac
fi

check "GET /" "$(head_of "$ORIGIN/")" "200 text/html; charset=UTF-8"
check "入口の h1" "$(curl -sS "$ORIGIN/" | h1_of)" "AI能力カタログ"
N="$(curl -sS "$ORIGIN/api/entries" | jq '.entries | length' 2>/dev/null || echo 0)"
check "/api/entries が32件以上（${N}件）" "$([ "${N:-0}" -ge 32 ] && echo yes || echo no)" "yes"
PAGES="$(curl -sS "$ORIGIN/" | grep -oE "href=\"$ORIGIN/list/[0-9]+\"" | sort -u | grep -c . || true)"
echo "       入口の枚数: $((PAGES + 1))（/list/N へのリンク ${PAGES}本）"

echo
if [ "$FAIL" = 0 ]; then echo "doctor: 検証してよい"; exit 0; fi
echo "doctor: NG が ${FAIL}件。この相手は検証しない"
exit 1
