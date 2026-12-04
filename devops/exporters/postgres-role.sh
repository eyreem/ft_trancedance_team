#!/bin/sh
set -eu
if [ "${#POSTGRES_EXPORTER_PASSWORD}" -lt 16 ] || [ "$POSTGRES_EXPORTER_PASSWORD" = "$POSTGRES_PASSWORD" ]; then
  echo "Set POSTGRES_EXPORTER_PASSWORD to a unique password of at least 16 characters." >&2
  exit 1
fi

if [ "$POSTGRES_USER" = bookit_metrics ]; then
  echo "POSTGRES_USER must differ from the reserved bookit_metrics role." >&2
  exit 1
fi

export PGPASSWORD="$POSTGRES_PASSWORD" PGCONNECT_TIMEOUT=5
psql -X -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
\getenv metrics_password POSTGRES_EXPORTER_PASSWORD
\getenv app_database POSTGRES_DB
BEGIN;
SELECT 'CREATE ROLE bookit_metrics' WHERE NOT EXISTS (
  SELECT FROM pg_roles WHERE rolname = 'bookit_metrics'
) \gexec
ALTER ROLE bookit_metrics WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'metrics_password';
GRANT CONNECT ON DATABASE :"app_database" TO bookit_metrics;
GRANT pg_read_all_stats TO bookit_metrics;
COMMIT;
SQL
