# BookIt Campus

BookIt is a campus room reservation application. The existing React student and admin frontends run behind Caddy. NestJS serves the API and Socket.IO, and Prisma connects the API to PostgreSQL.

## Start BookIt

Use Docker with Docker Compose v2 and GNU Make. Copy the example environment and edit the copy before the first launch.

```sh
cp -n .env.example .env
# Generate a different value for each password you set.
openssl rand -hex 24
make
```

Set the bootstrap admin email and password for a fresh database. Set `GRAFANA_ADMIN_PASSWORD` and `POSTGRES_EXPORTER_PASSWORD` to separate generated values of at least 16 characters. Set a strong `POSTGRES_PASSWORD` for new deployments and match it in `DATABASE_URL`. An existing PostgreSQL volume retains its original credentials. Keep `.env` private.

| Entry point | Default URL |
| --- | --- |
| BookIt | <https://localhost:4430/> |
| API documentation | <https://localhost:4430/campus-api/api/docs> |
| Public system status | <https://localhost:4430/status> |
| Grafana | <https://localhost:4430/grafana/> |
| Backend liveness | <https://localhost:4430/campus-api/health/live> |
| Backend readiness | <https://localhost:4430/campus-api/health/ready> |

These URLs use the existing Caddy local CA. Trust the CA on the evaluation machine to use HTTPS without browser warnings. The public certificate is available at `/data/caddy/pki/authorities/local/root.crt` in the frontend container. Use `docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt ./bookit-local-ca.crt` to extract it and `curl --cacert ./bookit-local-ca.crt` for CLI requests.

The frontend uses Vite only to build `dist` inside Docker. Caddy serves those files and forwards API and Socket.IO requests. After frontend changes, run `make` to rebuild. When dependencies are installed locally, `npm run build` from `frontend/` also checks TypeScript and builds the frontend.

## Monitoring and alerts

| Component | Role |
| --- | --- |
| Backend | Serves liveness, database readiness and a read-only reservation check. A dedicated internal listener exposes process, HTTP, reservation and WebSocket metrics. |
| PostgreSQL Exporter | Reports reachability, size, connections, commits, rollbacks and deadlocks using `bookit_metrics`, which has database connection and stats permissions. |
| Blackbox Exporter | Probes Caddy HTTPS and three backend endpoints from the Compose network. |
| Prometheus | Scrapes every 15 seconds, evaluates alerts every 15 seconds and retains metrics for up to 15 days or 2 GB. |
| Grafana | Uses the provisioned Prometheus data source and two provisioned dashboards in the **BookIt** folder. |
| Alertmanager | Groups alerts and sends firing and resolved notifications to a private webhook. Read the notifications in the status container logs. |
| Status | Serves a standalone page and a fixed, sanitized availability summary derived from Prometheus. It stays up through backend or database failures while Caddy and the status service are available. |
| Backup | Schedules PostgreSQL dumps and serves backup metrics to Prometheus. |

Sign in with `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD`. Grafana uses those credentials for initial provisioning. Rotate the password through Grafana after the initial launch and update the stored deployment secret. Give ordinary users the Viewer role and reserve Editor and Admin for owners. Anonymous access, public dashboards and public registration are disabled. Grafana cookies require HTTPS.

The two dashboards are **BookIt Application Monitoring** and **BookIt Infrastructure and Reliability**. The provisioning files live in `devops/grafana/`. Prometheus, Alertmanager, both exporters and the metrics listeners have no published ports. Caddy routes the app, status page and authenticated Grafana through the same HTTPS entry point.

The readiness check executes `SELECT 1` through Prisma and returns 503 if the database is unreachable or the 2-second deadline passes. The reservation status samples a read from the booking table. The status page refreshes every 15 seconds. Missing or stale observations display as Unknown. An alive API that fails readiness displays as Degraded.

Rules in `devops/prometheus/alerts.yml` cover API, database and website outages, sustained 5xx rates and P95 latency, and failed, overdue or unreachable backup monitoring. See active alerts and their states from the Docker host.

```sh
docker compose exec -T prometheus wget -qO- http://localhost:9090/api/v1/alerts
docker compose exec -T prometheus promtool test rules /etc/prometheus/alerts.test.yml
docker compose logs -f status
docker compose ps
```

## Backups and recovery

A first backup runs automatically after the database and application are ready. Backups then run every 24 hours and the worker keeps the last seven successful archives. In an isolated demo use a shorter `BACKUP_INTERVAL_SECONDS` and adjust `BACKUP_KEEP` if needed. The host backup directory defaults to `.bookit-backups` and survives `make fclean`. Room uploads are PostgreSQL records and are included in each archive.

```sh
make backup
make backups
make restore BACKUP=<archive-name-from-make-backups>
```

Recovery creates an isolated PostgreSQL cluster in the Compose recovery volume. It accepts one explicit archive and requires an empty destination. For verification, cutover, rollback, retention and RPO/RTO, see [Disaster recovery](docs/disaster-recovery.md).

## Evaluation checklist

Run outage and restore demonstrations on a disposable Compose project with independent ports, volumes and backup directory. The recovery guide gives the commands.

1. Run `make` with the isolated Compose environment. Check container health with `docker compose ps`, then open the homepage and `/status`.
2. Open Grafana in a private browser window and confirm sign-in is required. Sign in and open both dashboards. Allow two scrapes before inspecting rate panels.
3. Log in to BookIt, browse rooms and create a reservation. In Grafana, check request status, latency and the reservation counter. An authenticated WebSocket client using the WebSocket transport changes the connection gauge.
4. Stop the isolated backend and confirm `/status` remains accessible and reports the API outage. Query Prometheus for Pending, then Firing after about a minute. Start the backend and watch the webhook log for the resolved notice.
5. Check two scheduled archive names with `make backups`, then take a manual backup. Verify the backup timestamp in Grafana.
6. Restore the selected archive into the isolated recovery volume and compare users, rooms, reservations and uploaded files with the source fixture.
