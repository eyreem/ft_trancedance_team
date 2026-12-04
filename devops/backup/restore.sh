#!/bin/sh
set -eu
umask 077

if [ "$#" -ne 1 ] || ! printf '%s\n' "$1" | grep -Eq '^bookit-[0-9]{8}T[0-9]{6}Z-[a-zA-Z0-9]{6}$'; then
  echo 'Choose one archive from make backups and pass BACKUP=<archive> to make restore.' >&2
  exit 2
fi

archive="/backups/$1"
data=/recovery/pgdata
if [ -n "$(ls -A /recovery)" ]; then
  echo 'Recovery volume is not empty. Use a fresh recovery volume.' >&2
  exit 1
fi
if [ ! -f "$archive/success" ]; then
  echo 'Selected backup is missing or was not published successfully.' >&2
  exit 1
fi
if ! (cd "$archive" && sha256sum -c SHA256SUMS && pg_restore --file=/dev/null database.dump); then
  echo 'Backup validation failed.' >&2
  exit 1
fi

work=$(mktemp -d)
cleanup() {
  su-exec postgres pg_ctl -D "$data" -m fast -w stop >/dev/null 2>&1 || true
  rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

printf '%s\n' "$POSTGRES_PASSWORD" > "$work/password"
chown postgres:postgres "$work" "$work/password"
mkdir "$data"
chown postgres:postgres "$data"
su-exec postgres initdb -D "$data" --username="$POSTGRES_USER" \
  --pwfile="$work/password" --auth=scram-sha-256 >/dev/null
rm -f "$work/password"
su-exec postgres pg_ctl -D "$data" -o "-c listen_addresses='' -k $work" -w start >/dev/null

export PGHOST="$work" PGUSER="$POSTGRES_USER" PGPASSWORD="$POSTGRES_PASSWORD"
createdb --maintenance-db=template1 -- "$POSTGRES_DB"
pg_restore --no-owner --no-privileges --single-transaction --exit-on-error \
  --dbname="$POSTGRES_DB" "$archive/database.dump"
psql -X -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
SELECT (SELECT count(*) FROM "User") AS users,
       (SELECT count(*) FROM "Room") AS rooms,
       (SELECT count(*) FROM "Booking") AS reservations,
       (SELECT count(*) FROM "RoomFile") AS uploaded_files;
SQL
echo 'Restore finished. The recovered PostgreSQL cluster is in recovery_data at /pgdata.'
