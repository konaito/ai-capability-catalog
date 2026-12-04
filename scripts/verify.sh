#!/bin/bash
# 終わりの条件6つと、2枚の skill.md（7）を、動いているサイトに curl で確かめる。失敗があれば終了コード1で終わる。
#
# 使い方:
#   scripts/verify.sh                                  # 本番
#   scripts/verify.sh http://127.0.0.1:5197            # 手元（.env に DEV_NO_AUTH=1 があると、条件3は飛ばす）
#   VERIFY_READONLY=1 scripts/verify.sh <origin>       # GET だけで見られる 1 と 7 だけ。提出しないので、何も残さない
#   VERIFY_READONLY=1 VERIFY_SUBMISSION_ID=<id> scripts/verify.sh <origin>   # 加えて、実在の提出の状態が読めることを見る
#
# 承認に使う Access のサービストークンは、環境変数 CF_ACCESS_CLIENT_ID と CF_ACCESS_CLIENT_SECRET から読む。
# 無ければ macOS の Keychain（ai-capability-catalog.access-client-id、ai-capability-catalog.access-client-secret）から読む。
#
# 公開の内容に残すもの: 試しの書き換えは、最後に元の内容へ書き戻す。対象の項目（既定は devin）の履歴に、版が2つ増える。
# 回数の上限の確認は最後に行う。終わったあと1分ほどは、同じ接続元からの提出が 429 になる。
set -u

ORIGIN="${1:-https://can.fybe.jp}"
SLUG="${VERIFY_SLUG:-devin}"
MARK="verify-$(date +%s)-$RANDOM"
FAIL=0
LOCAL=0
case "$ORIGIN" in http://127.0.0.1*|http://localhost*) LOCAL=1 ;; esac
READONLY="${VERIFY_READONLY:-0}"
# skill.md 1枚の字数の上限。正本は lib/config.ts
SKILL_BUDGET="$(sed -n 's/^export const SKILL_BUDGET = \([0-9][0-9]*\);.*/\1/p' "$(dirname "$0")/../lib/config.ts")"
if [ -z "$SKILL_BUDGET" ]; then
  echo "lib/config.ts から SKILL_BUDGET を読めない" >&2
  exit 2
fi

if [ -z "${CF_ACCESS_CLIENT_ID:-}" ] && [ "$LOCAL" = 0 ] && [ "$READONLY" != 1 ]; then
  CF_ACCESS_CLIENT_ID="$(security find-generic-password -a "$USER" -s ai-capability-catalog.access-client-id -w 2>/dev/null || true)"
  CF_ACCESS_CLIENT_SECRET="$(security find-generic-password -a "$USER" -s ai-capability-catalog.access-client-secret -w 2>/dev/null || true)"
fi
AUTH=()
if [ -n "${CF_ACCESS_CLIENT_ID:-}" ]; then
  AUTH=(-H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET")
elif [ "$LOCAL" = 0 ] && [ "$READONLY" != 1 ]; then
  echo "Access のサービストークンが無い。CF_ACCESS_CLIENT_ID と CF_ACCESS_CLIENT_SECRET を渡すか、Keychain に入れる" >&2
  exit 2
fi

ok() { echo "  ok   $1"; }
ng() { echo "  NG   $1"; FAIL=$((FAIL + 1)); }
check() { if [ "$2" = "$3" ]; then ok "${1}（${2}）"; else ng "${1}（期待 ${3}、実際 ${2}）"; fi; }
head_of() { curl -sS -o /dev/null -w '%{http_code} %{content_type}' "$1"; }
post() { curl -sS -X POST "$ORIGIN$1" -H 'content-type: application/json' "${@:3}" -d "$2"; }
admin_post() { curl -sS -X POST "$ORIGIN$1" -H 'content-type: application/json' ${AUTH[@]+"${AUTH[@]}"} -d "$2"; }
count() { curl -sS "$1" | grep -c -- "$2" || true; }
# 入口の2ページ目から先（/list/N）の URL。項目が1枚に収まらないときだけ、/ にリンクが出る。/ はほかの全ページへのリンクを出す
list_urls() { curl -sS "$ORIGIN/" | grep -oE "href=\"$ORIGIN/list/[0-9]+\"" | sed -e 's/^href="//' -e 's/"$//' | sort -u || true; }
# 入口（/ と、/ に出ている /list/N）の HTML を全部つなげて返す
index_pages() {
  local u
  curl -sS "$ORIGIN/"
  for u in $(list_urls); do curl -sS "$u"; done
}
finish() {
  echo
  if [ "$FAIL" = 0 ]; then echo "全部通った"; exit 0; fi
  echo "失敗が ${FAIL}件ある"
  exit 1
}
# 標準入力の Markdown から、ほかの skill.md への絶対 URL を取り出す。行末に書いてあるものを、一字も変えずに返す
skill_links() { grep -oE 'https?://[^[:space:]]+/skill\.md$' || true; }
# 標準入力の本文にある絶対 URL のうち、行き先が $ORIGIN でないものの数
foreign_urls() { grep -oE 'https?://[^[:space:]/]+' | grep -cvxF -- "$ORIGIN" || true; }
# 2枚の skill.md でそろえる応答のヘッダ
md_headers() { curl -sS -o /dev/null -D - "$1" | tr -d '\r' | grep -iE '^(content-type|access-control-allow-origin|cache-control|x-robots-tag):' | tr 'A-Z' 'a-z' | sort | tr '\n' ' '; }

echo "対象: ${ORIGIN}（試しの印: ${MARK}、書き換える項目: ${SLUG}）"

echo "## 1. 入口と項目の固定 URL が 200 と text/html で返る。32項目と別名 cursor が引ける"
check "GET /" "$(head_of "$ORIGIN/")" "200 text/html; charset=UTF-8"
check "GET /guide" "$(head_of "$ORIGIN/guide")" "200 text/html; charset=UTF-8"
SLUGS="$(curl -sS "$ORIGIN/api/entries" | jq -r '.entries[].slug')"
check "/api/entries の項目の数が32以上" "$([ "$(echo "$SLUGS" | grep -c .)" -ge 32 ] && echo yes || echo no)" "yes"
LISTS="$(list_urls)"
echo "       入口の枚数: $(($(echo "$LISTS" | grep -c . || true) + 1))（/ と、/ に出ている /list/N）"
for u in $LISTS; do
  check "GET ${u#"$ORIGIN"}" "$(head_of "$u")" "200 text/html; charset=UTF-8"
done
INDEX="$(index_pages)"
BAD=0
for s in chatgpt chatgpt-work chatgpt-work-desktop codex codex-cloud chatgpt-dots claude claude-desktop claude-code claude-code-web claude-chrome claude-m365 \
  grok grok-bot grok-build grok-build-desktop muse muse-code gemini gemini-task antigravity dia hermes opencode m365-copilot m365-copilot-cowork \
  github-copilot perplexity-computer perplexity-comet manus openclaw devin; do
  r="$(head_of "$ORIGIN/ai/$s")"
  if [ "$r" != "200 text/html; charset=UTF-8" ]; then echo "       /ai/$s -> $r"; BAD=$((BAD + 1)); fi
  if ! echo "$INDEX" | grep -q "href=\"$ORIGIN/ai/$s\""; then echo "       入口（/ と /list/N）に /ai/$s へのリンクが無い"; BAD=$((BAD + 1)); fi
done
check "種の32項目が全部 200 text/html で、入口からリンクされている（外れた数）" "$BAD" "0"
check "GET /ai/cursor（別名）" "$(head_of "$ORIGIN/ai/cursor")" "200 text/html; charset=UTF-8"
check "/ai/cursor の中身が grok-build@desktop" "$(count "$ORIGIN/ai/cursor" '<h1>grok-build@desktop</h1>')" "1"
check "GET /ai/chatgpt%3Cwork%3E（id を URL エンコード）" "$(head_of "$ORIGIN/ai/chatgpt%3Cwork%3E")" "200 text/html; charset=UTF-8"
check "GET /ai/no-such-entry" "$(head_of "$ORIGIN/ai/no-such-entry")" "404 text/html; charset=UTF-8"

echo "## 7. skill.md は2枚とも 200 と text/markdown で返り、書いてあるリンクをそのまま開ける。1枚は ${SKILL_BUDGET} 字まで"
MD="200 text/markdown; charset=utf-8"
check "GET /skill.md" "$(head_of "$ORIGIN/skill.md")" "$MD"
ROOT_MD="$(curl -sS "$ORIGIN/skill.md")"
SUBMIT_LINK="$(echo "$ROOT_MD" | skill_links)"
echo "       ルートの skill.md に書いてあるリンク: $SUBMIT_LINK"
check "ルートの skill.md に書いてある、ほかの skill.md へのリンクの数" "$(echo "$SUBMIT_LINK" | grep -c . || true)" "1"
check "そのリンクを一字も変えずに GET" "$(head_of "$SUBMIT_LINK")" "$MD"
SUBMIT_MD="$(curl -sS "$SUBMIT_LINK")"
check "開いた先が提出の skill.md（frontmatter の name）" "$(echo "$SUBMIT_MD" | grep -c '^name: ai-capability-catalog-submit$' || true)" "1"
check "提出の skill.md は、最初の節より前で、POST を送れない道具への案内を書く" "$(echo "$SUBMIT_MD" | sed '/^## /q' | grep -c 'POST を送れない道具（URL を GET するだけの道具）からは提出できない。そのときは、利用者に直したい内容を伝える' || true)" "1"
check "提出の skill.md に、curl の例がある" "$(echo "$SUBMIT_MD" | grep -c "^curl -X POST $ORIGIN/api/submissions " || true)" "1"
check "ルートの skill.md に、curl の例が無い" "$(echo "$ROOT_MD" | grep -c 'curl -X POST' || true)" "0"
BACK_LINK="$(echo "$SUBMIT_MD" | skill_links)"
echo "       提出の skill.md に書いてある、戻りのリンク: $BACK_LINK"
check "戻りのリンクを一字も変えずに GET" "$(head_of "$BACK_LINK")" "$MD"
check "戻った先がルートの skill.md" "$([ -n "$BACK_LINK" ] && [ "$(curl -sS "$BACK_LINK")" = "$ROOT_MD" ] && echo same || echo differ)" "same"
check "2枚の応答のヘッダが同じ" "$(md_headers "$SUBMIT_LINK")" "$(md_headers "$ORIGIN/skill.md")"
for u in "$ORIGIN/skill.md" "$SUBMIT_LINK"; do
  N="$(curl -sS "$u" | jq -Rs length)"
  echo "       ${u}: ${N} 字、$(curl -sS "$u" | wc -c | tr -d ' ') バイト"
  check "${u} が1字以上、${SKILL_BUDGET} 字以内" "$([ "${N:-0}" -ge 1 ] && [ "${N:-0}" -le "$SKILL_BUDGET" ] && echo yes || echo no)" "yes"
done
check "2枚の skill.md の絶対 URL のうち、行き先が別のホストのものの数" "$(printf '%s\n%s\n' "$ROOT_MD" "$SUBMIT_MD" | foreign_urls)" "0"
check "でたらめな id の提出の状態は 404 の JSON のまま" "$(head_of "$ORIGIN/api/submissions/s_00000000000000000000000000000000")" "404 application/json"

if [ "$READONLY" = 1 ]; then
  if [ -n "${VERIFY_SUBMISSION_ID:-}" ]; then
    check "実在の提出の状態（JSON）" "$(head_of "$ORIGIN/api/submissions/$VERIFY_SUBMISSION_ID")" "200 application/json"
    check "その状態の id" "$(curl -sS "$ORIGIN/api/submissions/$VERIFY_SUBMISSION_ID" | jq -r .id)" "$VERIFY_SUBMISSION_ID"
  fi
  echo "  --   VERIFY_READONLY=1 なので、提出の要る 2 から 6 は確かめていない"
  finish
fi

echo "## 2. 匿名で提出を POST できる。その中身は承認まで公開の GET に出ない"
CUR="$(curl -sS "$ORIGIN/api/entries/$SLUG")"
REV="$(echo "$CUR" | jq -r .rev)"
ORIGINAL="$(echo "$CUR" | jq -c .entry)"
EDITED="$(echo "$ORIGINAL" | jq -c --arg m "$MARK" '.claims += [{"topic":"確認用","text":("検証スクリプトが足した主張 " + $m),"basis":"unverified"}]')"
RES="$(post /api/submissions "$(jq -nc --argjson e "$EDITED" --argjson r "$REV" --arg m "$MARK" '{kind:"edit",base_rev:$r,note:("検証 " + $m + " 主張を1つ足す"),entry:$e}')")"
echo "       $RES"
SID="$(echo "$RES" | jq -r .id)"
check "提出の応答の status" "$(echo "$RES" | jq -r .status)" "pending"
check "承認前の /ai/$SLUG に印が出ない" "$(count "$ORIGIN/ai/$SLUG" "$MARK")" "0"
check "承認前の /api/entries/$SLUG に印が出ない" "$(count "$ORIGIN/api/entries/$SLUG" "$MARK")" "0"
check "承認前の提出の状態（JSON）に印が出ない" "$(count "$ORIGIN/api/submissions/$SID" "$MARK")" "0"
check "承認前の提出の状態（HTML）に印が出ない" "$(count "$ORIGIN/submissions/$SID" "$MARK")" "0"
check "提出の状態" "$(curl -sS "$ORIGIN/api/submissions/$SID" | jq -r .status)" "pending"

echo "## 3. Access の資格情報なしで承認を呼ぶと拒否される"
NOAUTH_LIST="$(curl -sS -o /dev/null -w '%{http_code}' "$ORIGIN/admin/api/submissions")"
if [ "$LOCAL" = 1 ] && [ "$NOAUTH_LIST" = 200 ]; then
  echo "  --   手元は DEV_NO_AUTH=1 で認証を飛ばしているので、この条件は確かめていない"
else
  NOAUTH="$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$ORIGIN/admin/api/submissions/$SID/approve")"
  NOAUTH_UI="$(curl -sS -o /dev/null -w '%{http_code}' "$ORIGIN/admin")"
  echo "       POST /admin/api/submissions/<id>/approve -> ${NOAUTH}、GET /admin/api/submissions -> ${NOAUTH_LIST}、GET /admin -> $NOAUTH_UI"
  for code in "$NOAUTH" "$NOAUTH_LIST" "$NOAUTH_UI"; do
    case "$code" in 302|401|403) ok "資格情報なしは通らない（${code}）" ;; *) ng "資格情報なしで $code が返った" ;; esac
  done
  check "資格情報なしの承認のあとも、提出は承認待ちのまま" "$(curl -sS "$ORIGIN/api/submissions/$SID" | jq -r .status)" "pending"
  check "資格情報なしの承認のあとも、公開に印が出ない" "$(count "$ORIGIN/ai/$SLUG" "$MARK")" "0"
fi

echo "## 4. 資格情報つきで承認すると公開の GET に出て、履歴が残る"
check "承認待ちの一覧に、この提出がある" "$(curl -sS ${AUTH[@]+"${AUTH[@]}"} "$ORIGIN/admin/api/submissions" | jq -r --arg id "$SID" '[.pending[] | select(.id == $id)] | length')" "1"
check "差分に、足す行として印が出る" "$(curl -sS ${AUTH[@]+"${AUTH[@]}"} "$ORIGIN/admin/api/submissions/$SID" | jq -r --arg m "$MARK" '[.diff[] | select(.op == "add" and (.text | contains($m)))] | length')" "1"
RES="$(admin_post "/admin/api/submissions/$SID/approve" '{}')"
echo "       $RES"
check "承認の応答の status" "$(echo "$RES" | jq -r .status)" "approved"
check "承認後の /ai/$SLUG に印が出る" "$(count "$ORIGIN/ai/$SLUG" "$MARK")" "1"
check "履歴に、この提出の版が出る" "$(count "$ORIGIN/ai/$SLUG/history" "検証 $MARK 主張を1つ足す")" "1"
check "提出の状態" "$(curl -sS "$ORIGIN/api/submissions/$SID" | jq -r '.status + " rev=" + (.result_rev|tostring)')" "approved rev=$((REV + 1))"
check "同じ提出をもう一度承認すると 409" "$(curl -sS -o /dev/null -w '%{http_code}' -X POST ${AUTH[@]+"${AUTH[@]}"} "$ORIGIN/admin/api/submissions/$SID/approve")" "409"

echo "## 6. 却下した提出は公開の GET に出ず、提出の状態を読む口で却下と理由が読める"
NEWSLUG="$MARK"
RES="$(post /api/submissions "$(jq -nc --arg s "$NEWSLUG" '{kind:"new",note:"検証。却下される新しい項目",entry:{id:$s,slug:$s,aliases:[],claims:[{topic:"確認用",text:("却下される提出 " + $s),basis:"unverified"}],references:[]}}')")"
echo "       $RES"
RID="$(echo "$RES" | jq -r .id)"
REASON="検証のための提出なので却下する（${MARK}）"
RES="$(admin_post "/admin/api/submissions/$RID/reject" "$(jq -nc --arg r "$REASON" '{reason:$r}')")"
echo "       $RES"
check "却下の応答の status" "$(echo "$RES" | jq -r .status)" "rejected"
check "却下した項目の固定 URL は 404" "$(curl -sS -o /dev/null -w '%{http_code}' "$ORIGIN/ai/$NEWSLUG")" "404"
check "入口（/ と /list/N）に、却下した項目が出ない" "$(index_pages | grep -c -- "$NEWSLUG" || true)" "0"
check "/api/entries に、却下した項目が出ない" "$(count "$ORIGIN/api/entries" "$NEWSLUG")" "0"
check "提出の状態（JSON）に却下と理由が出る" "$(curl -sS "$ORIGIN/api/submissions/$RID" | jq -r '.status + ": " + .reason')" "rejected: $REASON"
check "提出の状態（HTML）に理由が出る" "$(count "$ORIGIN/submissions/$RID" "$REASON")" "1"

echo "## 片付け。試しの書き換えを、元の内容へ書き戻す"
RES="$(post /api/submissions "$(jq -nc --argjson e "$ORIGINAL" --argjson r "$((REV + 1))" --arg m "$MARK" '{kind:"edit",base_rev:$r,note:("検証 " + $m + " の片付け。足した主張を消す"),entry:$e}')")"
BID="$(echo "$RES" | jq -r .id)"
RES="$(admin_post "/admin/api/submissions/$BID/approve" '{}')"
echo "       $RES"
check "片付け後の /ai/$SLUG に印が出ない" "$(count "$ORIGIN/ai/$SLUG" "$MARK")" "0"
check "片付け後の内容が、試す前と同じ" "$([ "$(curl -sS "$ORIGIN/api/entries/$SLUG" | jq -c .entry)" = "$ORIGINAL" ] && echo same || echo differ)" "same"
check "承認待ちに、この検証の提出が残っていない" "$(curl -sS ${AUTH[@]+"${AUTH[@]}"} "$ORIGIN/admin/api/submissions" | jq -r --arg m "$MARK" '[.pending[] | select(.note | contains($m))] | length')" "0"

echo "## 5. 大きすぎる本文と、回数の上限を超えた提出が、どちらも 4xx で返る"
BIG="$(head -c 20000 /dev/zero | tr '\0' 'a')"
check "20,000 バイトの本文（上限は 16,384）" "$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$ORIGIN/api/submissions" -H 'content-type: application/json' -d "{\"note\":\"$BIG\"}")" "413"
CODES=""
for _ in $(seq 1 25); do
  CODES="$CODES $(curl -sS -o /dev/null -w '%{http_code}' -X POST "$ORIGIN/api/submissions" -H 'content-type: application/json' -d '{}')"
done
echo "       形の合わない本文 {} を25回続けて送った応答:$CODES"
check "429 が1回以上返る" "$(echo "$CODES" | grep -q 429 && echo yes || echo no)" "yes"
check "400 と 429 のほかは返らない" "$(echo "$CODES" | tr ' ' '\n' | grep -v -e '^$' -e '^400$' -e '^429$' | wc -l | tr -d ' ')" "0"

finish
