# BookIt DevOps study guide

## What the subject requires

The ft_transcendence v21.2 subject (§IV.7, printed p. 19) assigns 2 points to the Monitoring Major. It calls for Prometheus metric collection, configured exporters and integrations, custom Grafana dashboards, alerting rules and secure Grafana access. The 1-point Minor calls for a health check and status page system with automated backups and disaster recovery procedures. BookIt claims both. Mandatory deployment requirements include containerized one-command startup, HTTPS for external connections to the backend, and a Git-ignored local `.env` with a committed template (§§III.2–III.3, printed pp. 8–9).

## What to study

1. Compose services, private networks, health checks, startup dependencies, and the difference between a named volume and the host backup directory.
2. Caddy HTTPS and the local CA. Caddy routes the app, status page and authenticated Grafana through one entry point.
3. Prometheus scrapes and exporters. Know a gauge, how a histogram gives request count and P95, and how a rule goes from pending to firing and then inactive.
4. Grafana provisioning. A datasource points to Prometheus and two dashboard files define the six panels.
5. PostgreSQL backups. Explain scheduling, the lock, the checksum, and why restore writes into a separate network-disabled volume.

## Follow a request through the stack

Caddy is the HTTPS entry point. It serves React and proxies the API at `/campus-api/*`, Socket.IO at `/socket.io/*`, Grafana at `/grafana/*` and the public status routes at `/status`. The main API, PostgreSQL, Grafana's own listener, Prometheus and all exporters use private Compose endpoints. Only the frontend publishes host ports. Caddy uses its private CA for localhost. Trust its public root certificate for browser and CLI demos.

| Source | Responsibility |
| --- | --- |
| `compose.yaml`, `Makefile`, `frontend/Caddyfile` | Startup and health checks, private networks, volume mounts, HTTPS and routing. |
| `backend/src/monitoring/prometheus-metrics.ts` | Internal port 9464 and one HTTP duration histogram. Health requests are excluded before measurement. |
| `devops/exporters/` | Blackbox HTTP probes and the constrained PostgreSQL metrics account and exporter setup. |
| `devops/prometheus/` | Five scrape targets, two alert rules and the `promtool` tests. |
| `devops/grafana/` | Password validation, datasource provisioning and two dashboard definitions. |
| `devops/status/` | Public static status page and a fixed availability summary. |
| `devops/backup/` | Scheduled and manual backups, verification, retention and isolated restore. |

## Metrics and status

Prometheus scrapes three Blackbox measurements and two metrics endpoints every 15 seconds. Blackbox probes the HTTPS homepage and the backend’s `/health/ready` and `/health/reservations`. The internal HTTPS probe checks Caddy's HTTPS response and the expected React root. It skips certificate chain verification for Caddy's localhost CA. Users and evaluation scripts can verify the certificate against the trusted Caddy root.

`up` reports whether Prometheus could scrape a target. `probe_success` reports whether a Blackbox check passed, and `pg_up` reports PostgreSQL connectivity. The `bookit_metrics` account can connect and read stats via `pg_read_all_stats`. The one-shot `monitoring-db-role` job creates or updates the role in fresh and existing databases.

The status service accepts samples under 45 seconds old and exposes only the service states and a check timestamp. API readiness drives the backend row. A failed reservation read shows Degraded when the core services are available. Missing results show as Unknown. The reservation check makes a read-only query. Use a booking through the application to verify writes.

| Grafana dashboard | Metrics |
| --- | --- |
| **BookIt Application Monitoring** | API readiness, request rate from the histogram count, and P95 estimated from its latency buckets. |
| **BookIt Database Monitoring** | PostgreSQL connectivity, open connections and database size. The exporter’s connection counts as a session. |

Grafana provisions both dashboards in the **BookIt** folder and uses the internal Prometheus datasource. The two dashboard UIDs are stable across deployment updates. Allow two scrapes after generating API traffic before checking rate panels.

## Alert rules and evaluation drill

Prometheus updates alert states every 15 seconds. An active condition starts as Pending, goes Firing after its hold duration and returns to Inactive when the condition clears. In Grafana, go to **Alerting → Alert rules** and expand the **bookit** group under **Data source-managed**. You can also query the internal Prometheus API from the Compose container. The deployment uses those views for alert visibility. [Prometheus alert rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/) · [Grafana datasource alerting](https://grafana.com/docs/grafana/latest/datasources/prometheus/alerting/)

| Rule | Condition and hold |
| --- | --- |
| `BackendUnavailable` | API readiness fails or its measurement is missing for 45 seconds. |
| `PostgreSQLUnavailable` | PostgreSQL connectivity fails or its measurement is missing for 45 seconds. |

Use the isolated environment from the [README evaluation checklist](../README.md#evaluation-checklist). The function below expects the same demo project and private environment file.

```sh
bookit_demo() {
  docker compose --env-file .env.devops-demo -p bookit-devops-demo -f compose.yaml "$@"
}
bookit_demo cp frontend:/data/caddy/pki/authorities/local/root.crt ./.bookit-demo-ca.crt
curl --cacert ./.bookit-demo-ca.crt https://localhost:18443/status/data
bookit_demo exec -T prometheus promtool check config /etc/prometheus/prometheus.yml
bookit_demo exec -T prometheus promtool test rules /etc/prometheus/alerts.test.yml
bookit_demo exec -T prometheus wget -qO- http://localhost:9090/api/v1/targets
bookit_demo stop backend
# After the first failed probe, allow 45 seconds plus a rule evaluation.
bookit_demo exec -T prometheus wget -qO- http://localhost:9090/api/v1/alerts
bookit_demo start backend
# Wait for readiness, a successful scrape and a rule evaluation, then check again.
bookit_demo exec -T prometheus wget -qO- http://localhost:9090/api/v1/alerts
```

Visit `/status` and the Grafana rules view during the outage and after recovery. To demonstrate the PostgreSQL rule, repeat the drill with `bookit_demo stop db` and `bookit_demo start db`. The API rule can also fire because the API depends on PostgreSQL. Wait for readiness to return before starting the backup demonstration.

Create a fixture student, reservation and upload, wait for two automatic archives, then take a manual backup and restore its archive.

```sh
demo="docker compose --env-file .env.devops-demo -p bookit-devops-demo -f compose.yaml"
make -s COMPOSE="$demo" backups
make COMPOSE="$demo" backup
archive=$(make -s COMPOSE="$demo" backups | awk '/^bookit-/{if (!seen++) print}')
test -n "$archive" && make COMPOSE="$demo" restore BACKUP="$archive"
```

Compare fixture IDs and uploaded file contents in the restored cluster as described in the [recovery runbook](disaster-recovery.md#restore-a-selected-archive).

## Backup and restore

The worker uses `pg_dump -Fc` to make a consistent PostgreSQL archive while BookIt is running. It validates the dump with `pg_restore`, writes a SHA-256 checksum, publishes atomically and retains successful snapshots. Use `make backups` to see the archive names and `docker compose logs backup` for success or failure messages.

Restore validates a selected archive, creates a PostgreSQL cluster in an empty, separate recovery volume and restores the database in one transaction. Recovery runs without a network. Uploaded files are stored in PostgreSQL and come back with the archive. The [recovery runbook](disaster-recovery.md) covers verification, retention, cutover and rollback.
