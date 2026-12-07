#!/usr/bin/env bash
# Spins up a throwaway Postgres, applies migrations on top of Supabase stubs, runs tests/db/*.sql
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb | sort -V | tail -1)")}"
DIR="$(mktemp -d)"; PORT="${PGPORT:-54329}"
chown postgres "$DIR" 2>/dev/null || true
RUN() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
RUN "$PGBIN/initdb -D $DIR/data -A trust >/dev/null"
RUN "$PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log -w start >/dev/null"
trap 'RUN "$PGBIN/pg_ctl -D $DIR/data -m immediate stop >/dev/null" || true; rm -rf "$DIR"' EXIT
PSQL="psql -h $DIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q -t -A -o /dev/null"
RUN "$PSQL -d postgres -c 'create database diet'"
RUN "$PSQL -d diet -f $ROOT/scripts/supabase-stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do echo "apply $(basename "$f")"; RUN "$PSQL -d diet -f $f"; done
for f in "$ROOT"/tests/db/*.sql; do echo "test  $(basename "$f")"; RUN "$PSQL -d diet -f $f"; done
echo "ALL DB TESTS PASSED"
