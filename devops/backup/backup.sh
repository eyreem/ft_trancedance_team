#!/bin/sh
set -eu
umask 077

archives=/backups
metrics=/run/bookit-metrics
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

mkdir -p "$metrics"
chmod 700 "$archives"

list_archives() {
  for archive in "$archives"/bookit-????????T??????Z-??????/database.dump; do
    if [ -f "$archive" ] && [ -f "${archive%/*}/success" ]; then
      basename "${archive%/*}"
    fi
  done | LC_ALL=C sort -r
}

refresh_metrics() {
  latest=$(list_archives | head -n 1)
  last_success=0
  if [ -n "$latest" ]; then
    last_success=$(cat "$archives/$latest/success")
  fi
  last_attempt=0
  failed=0
  if [ -f "$metrics/.attempt" ]; then
    read -r last_attempt failed < "$metrics/.attempt"
  elif [ -f "$archives/.attempt" ]; then
    read -r last_attempt failed < "$archives/.attempt"
  fi
  reference=$last_success
  if [ "$reference" -eq 0 ]; then
    if [ ! -s "$archives/.started" ] && [ ! -s "$metrics/.started" ]; then
      date +%s > "$metrics/.started"
      cp "$metrics/.started" "$archives/.started" || log 'Could not persist the initial backup deadline.'
    fi
    if [ -s "$archives/.started" ]; then
      reference=$(cat "$archives/.started")
    else
      reference=$(cat "$metrics/.started")
    fi
  fi

  snapshot=$(mktemp "$metrics/.snapshot.XXXXXX")
  cat > "$snapshot" <<METRICS
# TYPE bookit_backup_last_success_timestamp_seconds gauge
bookit_backup_last_success_timestamp_seconds $last_success
# TYPE bookit_backup_last_attempt_timestamp_seconds gauge
bookit_backup_last_attempt_timestamp_seconds $last_attempt
# TYPE bookit_backup_last_attempt_failed gauge
bookit_backup_last_attempt_failed $failed
# TYPE bookit_backup_deadline_timestamp_seconds gauge
bookit_backup_deadline_timestamp_seconds $((reference + interval + 600))
METRICS
  mv -f "$snapshot" "$metrics/metrics"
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
  attempt=$(mktemp "$1/.attempt.XXXXXX") || return 1
  if ! printf '%s %s\n' "$attempt_time" "$failed" > "$attempt" ||
    ! mv -f "$attempt" "$1/.attempt"; then
    rm -f -- "$attempt"
    return 1
  fi
}

run_locked() (
  flock -x 9
  refresh_metrics
  if [ "$1" = due ]; then
    now=$(date +%s)
    if [ "$last_success" -gt 0 ] && [ "$((now - last_success))" -lt "$interval" ]; then
      exit 0
    fi
    if [ "$failed" -eq 1 ] && [ "$((now - last_attempt))" -lt 60 ]; then
      exit 0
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
  save_attempt "$metrics" || { log 'Could not update the backup attempt metrics.'; exit 1; }
  save_attempt "$archives" || log 'Could not persist the backup attempt state.'
  refresh_metrics
  [ "$failed" -eq 0 ]
) 9>"$archives/.lock"

case "${1:-}" in
  list) list_archives ;;
  once) run_locked once ;;
  schedule)
    (flock -x 9 && refresh_metrics) 9>"$archives/.lock"
    busybox-extras httpd -f -p 9188 -h "$metrics" &
    http_pid=$!
    trap 'kill "$http_pid" 2>/dev/null || true; exit 0' INT TERM
    while kill -0 "$http_pid" 2>/dev/null; do
      run_locked due || true
      sleep 5
    done
    log 'Backup metrics server stopped.'
    exit 1
    ;;
  *) log 'Usage: backup.sh schedule|once|list'; exit 2 ;;
esac
