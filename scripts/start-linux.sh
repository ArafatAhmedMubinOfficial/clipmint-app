#!/usr/bin/env bash
# Run Clipmint locally on Linux / ChromeOS (Linux container). Serves ../web on http://localhost:8080
cd "$(dirname "$0")/../web" || exit 1
PORT=8080
( sleep 1; xdg-open "http://localhost:$PORT/index.html" >/dev/null 2>&1 || true ) &
if command -v python3 >/dev/null 2>&1; then exec python3 -m http.server $PORT --bind 127.0.0.1
elif command -v npx >/dev/null 2>&1; then exec npx --yes http-server -p $PORT -a 127.0.0.1 -c-1
else echo "Install python3 or Node.js, then run this again."; fi
