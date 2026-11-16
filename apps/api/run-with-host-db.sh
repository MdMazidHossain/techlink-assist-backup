#!/bin/bash
HOST=$(ip route show default | awk '{print $3}' | head -1)
if [ "$1" = "--print-host" ]; then echo "$HOST"; exit 0; fi
cd "$(dirname "$0")"
URL=$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")
if [ -z "$URL" ]; then echo "DATABASE_URL not found in .env"; exit 1; fi
export DATABASE_URL=$(echo "$URL" | sed -E "s#@(localhost|127\.0\.0\.1)([:/])#@${HOST}\2#")
exec "$@"