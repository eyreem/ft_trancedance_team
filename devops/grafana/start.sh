#!/bin/sh
set -eu
if [ "${#GF_SECURITY_ADMIN_PASSWORD}" -lt 16 ] || [ "$GF_SECURITY_ADMIN_PASSWORD" = "$GF_SECURITY_ADMIN_USER" ]; then
  echo "Set GRAFANA_ADMIN_PASSWORD to a unique password of at least 16 characters." >&2
  exit 1
fi
exec /run.sh
