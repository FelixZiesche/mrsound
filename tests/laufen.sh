#!/usr/bin/env bash
# Führt alle Tests in einem unsichtbaren Chrome aus. Aufruf: bash tests/laufen.sh
set -euo pipefail
cd "$(dirname "$0")/.."
port=${PORT:-8791}
profil=$(mktemp -d)
python3 -m http.server "$port" --bind 127.0.0.1 >/dev/null 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; rm -rf "$profil"' EXIT
for _ in $(seq 50); do
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then break; fi
  sleep 0.1
done
kill -0 "$server" 2>/dev/null || { echo "Port $port ist belegt, bitte PORT=... setzen"; exit 2; }
# Chrome bricht selten ab, bevor die Tests beginnen. Nur dann wird neu gestartet, nie bei einem Testfehler.
for _ in 1 2 3 4 5; do
  seite=$(google-chrome --headless --disable-gpu --no-first-run --user-data-dir="$profil" \
    --virtual-time-budget=20000 --dump-dom "http://127.0.0.1:$port/tests/index.html" 2>/dev/null)
  grep -q 'ERGEBNIS [0-9]' <<<"$seite" && break
done
sed -n '/<pre>/,/<\/pre>/p' <<<"$seite" | sed 's/<[^>]*>//g'
grep -q 'ERGEBNIS [0-9]* Tests, 0 Fehler' <<<"$seite"
