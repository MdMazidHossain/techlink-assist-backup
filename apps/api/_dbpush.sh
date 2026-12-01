#!/bin/bash
cd /home/vcube/TechlinkAssist/apps/api

mask() { sed 's#://\([^:/]*\):[^@]*@#://\1:****@#g'; }

if [ -z "$DATABASE_URL" ]; then
  for f in .env prisma/.env ../../.env ../.env; do
    if [ -f "$f" ] && grep -q '^DATABASE_URL=' "$f"; then
      echo "Found DATABASE_URL in: $f"
      export DATABASE_URL="$(grep -m1 '^DATABASE_URL=' "$f" | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
      break
    fi
  done
fi

if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL not found in any .env file"
  exit 2
fi

echo "Original: $(echo "$DATABASE_URL" | mask)"

# Host name "postgres" only works inside Docker. Find the published port on this machine.
case "$DATABASE_URL" in
  *@postgres:*)
    if ! command -v docker >/dev/null 2>&1; then
      echo "docker command not found inside WSL. Turn on Docker Desktop -> Settings -> Resources -> WSL integration for Ubuntu-26.04."
      exit 3
    fi
    C="$(docker ps --format '{{.Names}}' 2>/dev/null | grep -i postgres | head -n1)"
    if [ -z "$C" ]; then
      echo "No running postgres container found. Containers that exist:"
      docker ps -a --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}' 2>&1
      echo ""
      echo "Start the database container first, then run this again."
      exit 3
    fi
    echo "Postgres container: $C"
    P="$(docker port "$C" 5432/tcp 2>/dev/null | head -n1 | sed 's/.*://')"
    if [ -z "$P" ]; then
      echo "Container $C does not publish port 5432 to this machine. docker ps output:"
      docker ps --format 'table {{.Names}}\t{{.Ports}}' 2>&1
      exit 4
    fi
    export DATABASE_URL="$(echo "$DATABASE_URL" | sed "s#@postgres:[0-9]*#@localhost:$P#")"
    echo "Using for this run only: $(echo "$DATABASE_URL" | mask)"
    ;;
esac

npx prisma db push