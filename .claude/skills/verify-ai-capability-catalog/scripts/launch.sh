#!/bin/bash
# 手元の開発サーバーを、この checkout で起動する。ready（/api/entries が32件以上を返す）まで待つ。
# 使い方: launch.sh            # ポート 5197 から空いているものを使う
#         VERIFY_PORT=5300 launch.sh
# 起動した pid とポートは、証拠のディレクトリの server.env に書く。止めるのは cleanup.sh。
set -u
. "$(dirname "$0")/lib.sh"

RUN="$(new_run_dir)"
echo "証拠のディレクトリ: $RUN"
cd "$REPO" || exit 2

if [ -f "$RUN/server.env" ]; then
  . "$RUN/server.env"
  if kill -0 "${LISTEN_PID:-0}" 2>/dev/null; then
    echo "この証拠のディレクトリの開発サーバー（pid ${LISTEN_PID}、${ORIGIN}）がまだ動いている。cleanup.sh で止めてから起動する" >&2
    exit 2
  fi
fi

if [ ! -x node_modules/.bin/vite ]; then
  record install bun install --frozen-lockfile || exit 2
fi

# .env に DEV_NO_AUTH=1 が要る（手元の /admin の認証を飛ばし、verify.sh の承認と却下を通す）。
# 無ければ作り、cleanup.sh で消す。あれば中身を変えない
ENV_CREATED=0
if [ ! -f .env ]; then
  echo 'DEV_NO_AUTH=1' > .env
  ENV_CREATED=1
  echo ".env が無かったので、検証用に DEV_NO_AUTH=1 だけを書いて作った（cleanup.sh が消す）"
elif ! grep -qx 'DEV_NO_AUTH=1' .env; then
  echo ".env に DEV_NO_AUTH=1 の行が無い。手で足してから起動する（このスクリプトは既存の .env を書き換えない）" >&2
  exit 2
fi
# 起動の前に、片付けに要る値だけ先に書く。vite が起動直後に落ちても、cleanup.sh が作った .env を消せるようにする
{ echo "REPO=$REPO"; echo "ENV_CREATED=$ENV_CREATED"; } > "$RUN/server.env"

PORT="${VERIFY_PORT:-5197}"
for _ in $(seq 1 20); do
  if [ -z "$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)" ]; then break; fi
  echo "ポート ${PORT} は別のプロセスが使っている。止めずに次のポートを試す"
  PORT=$((PORT + 1))
done
ORIGIN="http://127.0.0.1:$PORT"

# --strictPort で、ポートが埋まっていたら黙って別のポートへずれずに落ちる
nohup ./node_modules/.bin/vite --port "$PORT" --strictPort > "$RUN/dev-server.log" 2>&1 &
PID=$!
echo "起動した: pid ${PID}、${ORIGIN}"

READY=0
for i in $(seq 1 90); do
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "開発サーバーが落ちた。$RUN/dev-server.log を見る" >&2
    tail -20 "$RUN/dev-server.log" >&2
    exit 1
  fi
  N="$(curl -sS "$ORIGIN/api/entries" 2>/dev/null | jq '.entries | length' 2>/dev/null || true)"
  if [ -n "$N" ] && [ "$N" -ge 32 ]; then READY=1; break; fi
  sleep 1
done
LISTEN_PID="$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1)"
{
  echo "PORT=$PORT"
  echo "ORIGIN=$ORIGIN"
  echo "PID=$PID"
  echo "LISTEN_PID=${LISTEN_PID:-}"
  echo "REPO=$REPO"
  echo "ENV_CREATED=$ENV_CREATED"
  echo "GIT_HEAD=$(git rev-parse HEAD)"
  echo "STARTED_AT=$(date '+%Y-%m-%dT%H:%M:%S%z')"
} > "$RUN/server.env"

if [ "$READY" != 1 ]; then
  echo "90秒待っても /api/entries が32件を返さない。cleanup.sh で止める" >&2
  exit 1
fi
if [ "$LISTEN_PID" != "$PID" ]; then
  echo "ポート ${PORT} を LISTEN している pid（${LISTEN_PID}）が、起動した pid（${PID}）と違う。cleanup.sh で止めて調べる" >&2
  exit 1
fi
echo "ready: /api/entries が ${N}件（${i}秒）。$RUN/server.env に書いた"
echo "ORIGIN=$ORIGIN"
