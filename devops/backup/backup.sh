#!/bin/sh
set -eu
umask 077

archives=/backups
interval=${BACKUP_INTERVAL_SECONDS:-86400}
keep=${BACKUP_KEEP:-7}
export PGHOST=db PGCONNECT_TIMEOUT=5 PGPASSWORD="$POSTGRES_PASSWORD"

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >&2; }

positive_integer() {
  case "$1" in
    ''|*[!0-9]*|0*) return 1 ;;
  esac
  [ "$1" -le 31536000 ]
}

if ! positive_integer "$interval" || ! positive_integer "$keep"; then
  log 'BACKUP_INTERVAL_SECONDS and BACKUP_KEEP must be positive integers.'
  exit 1
fi

chmod 700 "$archives"

list_archives() {
  for archive in "$archives"/bookit-????????T??????Z-??????/database.dump; do
    if [ -f "$archive" ] && [ -f "${archive%/*}/success" ]; then
      basename "${archive%/*}"
    fi
  done | LC_ALL=C sort -r
}

write_backup() (
  staging=$(mktemp -d "$archives/.partial.XXXXXX") || exit 1
  trap 'rm -rf -- "$staging"' EXIT
  trap 'exit 1' HUP INT TERM
  archive="bookit-$(date -u +%Y%m%dT%H%M%SZ)-${staging##*.}"
  log "Creating $archive"
  timeout 1800 pg_dump --no-password -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
    --lock-wait-timeout=10s --format=custom --file="$staging/database.dump" || exit 1
  timeout 1800 pg_restore --file=/dev/null "$staging/database.dump" || exit 1
  (cd "$staging" && sha256sum database.dump > SHA256SUMS) || exit 1
  date +%s > "$staging/success" || exit 1
  mv -T -- "$staging" "$archives/$archive" || exit 1
  log "Validated and published $archive"
)

prune() {
  list_archives | tail -n "+$((keep + 1))" | while IFS= read -r archive; do
    rm -rf -- "$archives/$archive" || log "Could not prune $archive"
  done
}

save_attempt() {
  attempt=$(mktemp "$archives/.attempt.XXXXXX") || return 1
  if ! printf '%s %s\n' "$attempt_time" "$failed" > "$attempt" ||
    ! mv -f "$attempt" "$archives/.attempt"; then
    rm -f -- "$attempt"
    return 1
  fi
}

run_locked() (
  flock -x 9 || exit 1
  if [ "$1" = due ]; then
    now=$(date +%s)
    latest=$(list_archives | head -n 1)
    if [ -n "$latest" ]; then
      last_success=$(cat "$archives/$latest/success")
      [ "$((now - last_success))" -ge "$interval" ] || exit 0
    fi
    if [ -f "$archives/.attempt" ]; then
      read -r last_attempt failed < "$archives/.attempt"
      if [ "$failed" -eq 1 ] && [ "$((now - last_attempt))" -lt 60 ]; then
        exit 0
      fi
    fi
  fi

  if write_backup; then
    failed=0
    prune
  else
    failed=1
    log 'Backup failed. Previous successful archives were kept.'
  fi
  attempt_time=$(date +%s)
  save_attempt || log 'Could not persist the backup attempt state.'
  [ "$failed" -eq 0 ]
) 9>"$archives/.lock"

case "${1:-}" in
  list) list_archives ;;
  once) run_locked once ;;
  schedule)
    trap 'exit 0' INT TERM
    while :; do
      run_locked due || true
      sleep 5
    done
    ;;
  *) log 'Usage: backup.sh schedule|once|list'; exit 2 ;;
esac
