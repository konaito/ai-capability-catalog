#!/bin/bash
# launch.sh で起動した開発サーバーと、検証用に作った .env を片付ける。証拠のディレクトリは消さない。
# 止めるのは server.env に書いた pid だけ。プロセス名やポートで kill しない。
# 使い方: cleanup.sh
set -u
. "$(dirname "$0")/lib.sh"

RUN="$(run_dir)"
LOG="$RUN/cleanup.txt"
{
  echo "# cleanup $(date '+%Y-%m-%dT%H:%M:%S%z')"
  if [ -f "$RUN/server.env" ]; then
    . "$RUN/server.env"
    for p in $(printf '%s\n%s\n' "${LISTEN_PID:-}" "${PID:-}" | grep . | sort -u); do
      if ! kill -0 "$p" 2>/dev/null; then echo "pid $p はもう動いていない"; continue; fi
      CWD="$(lsof -a -p "$p" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')"
      CMD="$(ps -o command= -p "$p")"
      if [ "$CWD" = "$REPO" ] && echo "$CMD" | grep -q 'vite'; then
        kill "$p" && echo "pid $p を止めた（${CMD}）"
      else
        echo "pid $p は起動したものと違う（cwd=${CWD}、${CMD}）。止めない"
      fi
    done
    [ -z "${PORT:-}" ] && echo "server.env に PORT が無い（起動の前に止まった）"
    for _ in $(seq 1 15); do
      [ -z "${PORT:-}" ] && break
      [ -z "$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)" ] && break
      sleep 1
    done
    if [ -z "${PORT:-}" ]; then
      :
    elif [ -z "$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)" ]; then
      echo "ポート ${PORT} は空いた"
    else
      echo "ポート ${PORT} がまだ使われている: $(lsof -nP -iTCP:"$PORT" -sTCP:LISTEN | tail -n +2)"
    fi
    if [ "${ENV_CREATED:-0}" = 1 ] && [ -f "$REPO/.env" ]; then
      if [ "$(cat "$REPO/.env")" = "DEV_NO_AUTH=1" ]; then
        rm "$REPO/.env" && echo "launch.sh が作った .env を消した"
      else
        echo "launch.sh が作った .env の中身が変わっているので消さない"
      fi
    fi
  else
    echo "server.env が無い。止める開発サーバーは無い"
  fi
  if [ -f "$RUN/agent-browser.session" ]; then
    agent-browser --session "$(cat "$RUN/agent-browser.session")" close > /dev/null 2>&1 || true
    echo "agent-browser のセッション $(cat "$RUN/agent-browser.session") を閉じた"
  fi
  # 「最後の証拠のディレクトリ」の指し先だけ消す。証拠は残す
  [ "$(cat "$LATEST_FILE" 2>/dev/null)" = "$RUN" ] && rm -f "$LATEST_FILE"
  echo "証拠は残した: ${RUN}（$(find "$RUN" -type f | wc -l | tr -d ' ')ファイル）"
} 2>&1 | tee "$LOG"
