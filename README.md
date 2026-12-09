# BookIt Campus

BookIt is a campus room reservation application. The existing React student and admin frontends run behind Caddy. NestJS serves the API and Socket.IO, and Prisma connects the API to PostgreSQL.

## Start BookIt

Use Docker with Docker Compose v2 and GNU Make. Create a private root `.env` from the example and edit it before the first launch. Compose uses the files in `devops/env/` to pass each service the settings it needs.

```sh
(umask 077; cp -n .env.example .env)
# Generate a different value for each password you set.
openssl rand -hex 24
make
```

Set the initial admin email and password for a fresh database. Set `GRAFANA_ADMIN_PASSWORD` and `POSTGRES_EXPORTER_PASSWORD` to separate generated values of at least 16 characters. Set a strong `POSTGRES_PASSWORD` for new deployments and match it in `DATABASE_URL`. An existing PostgreSQL volume retains its original credentials. Keep `.env` private.

| Entry point | Default URL |
| --- | --- |
| BookIt | <https://localhost:4430/> |
| API documentation | <https://localhost:4430/campus-api/api/docs> |
| Public system status | <https://localhost:4430/status> |
| Grafana | <https://localhost:4430/grafana/> |
| Backend liveness | <https://localhost:4430/campus-api/health/live> |
| Backend readiness | <https://localhost:4430/campus-api/health/ready> |

Open the HTTPS URL printed by `make` after the deployment is healthy. The Compose backend and database are reachable through the Compose networks.

These URLs use the existing Caddy local CA. Trust the CA on the evaluation machine to use HTTPS without browser warnings. The public certificate is available at `/data/caddy/pki/authorities/local/root.crt` in the frontend container. Use `docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt ./bookit-local-ca.crt` to extract it and `curl --cacert ./bookit-local-ca.crt` for CLI requests.

The frontend uses Vite only to build `dist` inside Docker. Caddy serves those files and forwards API and Socket.IO requests. After frontend changes, run `make` to rebuild. When dependencies are installed locally, `npm run build` from `frontend/` also checks TypeScript and builds the frontend.

## Monitoring and alerts

| Component | Role |
| --- | --- |
| Backend | Serves liveness, database readiness and a read-only reservation check. A dedicated internal listener exposes process, HTTP, reservation and WebSocket metrics. |
| PostgreSQL Exporter | Reports reachability, size, connections, commits, rollbacks and deadlocks using `bookit_metrics`, which has database connection and stats permissions. |
| Blackbox Exporter | Probes Caddy HTTPS and three backend endpoints from the Compose network. |
| Node Exporter | Reads Linux host CPU, memory, swap, load, uptime, filesystem, disk and network metrics through read-only mounts. |
| Container exporter | Reads Docker Stats for the current BookIt Compose project, including CPU, memory, configured limits, network, block I/O and container state. |
| Prometheus | Scrapes every 15 seconds, evaluates alerts every 15 seconds and retains metrics for up to 15 days or 2 GB. |
| Grafana | Uses provisioned Prometheus and Alertmanager data sources and six dashboards in the **BookIt** folder. |
| Alertmanager | Groups alerts and sends firing and resolved notifications to a private webhook. Read the notifications in the status container logs. |
| Status | Serves a standalone page and a fixed, sanitized availability summary derived from Prometheus. It stays up through backend or database failures while Caddy and the status service are available. |
| Backup | Schedules PostgreSQL dumps and serves backup metrics to Prometheus. |

Sign in with `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD`. Grafana uses those credentials for initial provisioning. Rotate the password through Grafana after the initial launch and update the stored deployment secret. Give ordinary users the Viewer role and reserve Editor and Admin for owners. Anonymous access, public dashboards and public registration are disabled. Grafana cookies require HTTPS.

| Dashboard | What to inspect |
| --- | --- |
| BookIt Application Monitoring | API volume, HTTP codes, 5xx ratio, request latency, backend CPU, memory and event loop lag, reservations and WebSocket connections. |
| BookIt Database Monitoring | PostgreSQL reachability, active and total connections, database size, transactions, deadlocks, shared-buffer cache hit ratio and lock waits. |
| BookIt Docker Container Monitoring | Running state, last seen, CPU, memory, explicit memory limits, network and block I/O. Filter by Compose service. |
| BookIt Host System Monitoring | Linux host uptime, CPU, RAM, swap, load, disk capacity, disk I/O and interface traffic. |
| BookIt Availability and Reliability | Website, liveness, readiness, database and reservation checks, probe duration, availability history and backup outcome, age and deadline. |
| BookIt Alerting Overview | Pending and firing alert instances, severity counts, affected services, observed alert activity and Alertmanager reachability. |

In Grafana, open **Alerting → Alert rules** and expand the **Prometheus** rule groups. Edit these rules in the repository. The **BookIt Alertmanager** selector on Grafana’s Alerting pages gives access to alert groups and silences. Prometheus evaluates the rules, and Alertmanager continues delivering firing and resolved events to the private status webhook. The dashboard history shows sampled pending and firing states from Prometheus `ALERTS`.

Prometheus, Alertmanager, the exporters and the metrics listeners have no published ports. Caddy routes the public status summary and authenticated Grafana through the existing HTTPS entry point. The status summary contains only public availability checks.

The readiness check executes `SELECT 1` through Prisma and returns 503 if the database is unreachable or the 2-second deadline passes. The reservation status samples a read from the booking table. The status page refreshes every 15 seconds. Missing or stale observations display as Unknown. An alive API that fails readiness displays as Degraded.

The existing alert rules cover service failures, API errors and latency, and backup failures and deadlines. Additional warnings cover host CPU above 85%, available host RAM or writable disk space below 10%, container CPU above 0.9 cores, and container memory above 90% of its explicit cap. The resource holds are ten minutes, except container memory at five minutes. Each new exporter alerts after one minute without a healthy scrape.

```sh
docker compose exec -T prometheus wget -qO- http://localhost:9090/api/v1/alerts
docker compose exec -T prometheus promtool test rules /etc/prometheus/alerts.test.yml
docker compose logs -f status
docker compose ps -a
```

### Linux and rootless Docker

`make` discovers the local socket from the active Docker context or `DOCKER_HOST`. When running Compose directly with a rootless daemon, set `BOOKIT_DOCKER_SOCKET` to its Unix socket, typically `$XDG_RUNTIME_DIR/docker.sock`. Only the internal container exporter mounts that socket. It reads the Engine API using fixed requests and only exports containers labeled for this Compose project. Socket access grants authority over that daemon, so treat the exporter as trusted code.

The Docker Stats API avoids cAdvisor’s dependence on broad host cgroup and Docker storage mounts. Rootless container resource coverage depends on cgroup v2, systemd delegation and the Engine’s reported fields. Missing CPU, memory, network or block I/O samples appear as gaps. Memory limits appear only for containers with an explicit cap and working memory accounting. Node Exporter uses the host’s proc files and PID 1’s network and mount views. Host metrics describe the whole Linux machine, including other workloads. See [the DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md) for the compatibility details.

## Backups and recovery

A first backup runs automatically after the database and application are ready. Backups then run every 24 hours and the worker keeps the last seven successful archives. In an isolated demo use a shorter `BACKUP_INTERVAL_SECONDS` and adjust `BACKUP_KEEP` if needed. The host backup directory defaults to `.bookit-backups` and survives `make fclean`. The command removes the selected project's Docker volumes, including any restored database in the recovery volume. Room uploads are PostgreSQL records and are included in each archive.

```sh
make backup
make backups
make restore BACKUP=<archive-name-from-make-backups>
```

Recovery creates an isolated PostgreSQL cluster in the Compose recovery volume. It accepts one explicit archive and requires an empty destination. Verify the restored data before considering any cutover. For verification, cutover, rollback, retention and RPO/RTO, see [Disaster recovery](docs/disaster-recovery.md). The [DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md) explains configuration and queries.

## Evaluation checklist

Run outage and restore demonstrations on a disposable Compose project with independent ports, volumes and backup directory.

1. Run `make` with the isolated Compose environment. Check `docker compose ps -a` and open the homepage and `/status`.
2. Open Grafana in a private browser window and confirm sign-in is required. Sign in, open the six dashboards in the **BookIt** folder, then check **Alerting → Alert rules**. Allow two scrapes before inspecting rate panels.
3. Log in to BookIt, browse rooms and create a reservation. In Grafana, check request status, latency and the reservation counter. An authenticated WebSocket client using the WebSocket transport changes the connection gauge.
4. Stop the isolated backend and confirm `/status` reports the outage. Watch **BookIt Alerting Overview** for Pending, then Firing. Start the backend and watch the status logs for the resolved notice. Repeat with either exporter to demonstrate its one-minute scrape alert.
5. Check two scheduled archive names with `make backups`, then take a manual backup. Verify the backup timestamp in Grafana.
6. Restore the selected archive into the isolated recovery volume and compare users, rooms, reservations and uploaded files with the source fixture.
