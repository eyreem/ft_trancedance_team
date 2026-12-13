# BookIt final DevOps necessity audit

This audit starts from the uncommitted cleanup on `devops/simplify-monitoring` at `b7ed0c7`. The [first cleanup report](DEVOPS_SIMPLIFICATION_REPORT.md) records the original 14-service architecture and its change history. The scope here is the final pass from that already simplified working tree.

## The points BookIt claims

The local [ft_transcendence v21.2 subject](/home/youssef/Downloads/en.subject.pdf) (§IV.7, printed p. 19) gives the monitoring Major 2 points for Prometheus collection, exporters and integrations, custom Grafana dashboards, alerting rules and secure Grafana access. BookIt uses a private API histogram, two exporters, two custom dashboards, two Prometheus rules and authenticated Grafana behind Caddy HTTPS. The subject specifies alert rules and leaves threshold and delivery choices to the project. Grafana displays the two rules evaluated by Prometheus. [Grafana Prometheus alerting](https://grafana.com/docs/grafana/latest/datasources/prometheus/alerting/)

The 1-point Minor requires health checks, a status page, automated backups and disaster recovery procedures. BookIt provides container startup checks, a public status page that can outlive a backend outage, scheduled verified archives, and a tested restore to a separate network-disabled PostgreSQL volume. Sections III.2–III.3 also require containerized one-command startup, HTTPS for external backend access and a private Git-ignored `.env` with a template.

**Claim before and after** · DevOps 3 → 3 points and overall 23 → 23 points, across the same selected modules. The evaluator validates the claims. The README’s User Activity Analytics row remains a custom-module candidate.

## Services and their necessity

| Compose service | Why it remains |
| --- | --- |
| `db` | Required for the application. PostgreSQL stores users, bookings, files and Prisma migration state. Its volume persists data, and its health check gates clients. |
| `backend` | Required for the application. It runs migrations, seeds and administrator bootstrap, then serves API and Socket.IO. Its readiness gate ensures the backup worker starts against an initialized app database. |
| `frontend` | Required for the application and HTTPS. Caddy serves the compiled React frontend and proxies the API, WebSocket, status and Grafana routes. It is the only service with published ports. |
| `prometheus` | Explicitly required for the Major. Scrapes and stores metrics, evaluates the two rules, and supplies the status service and Grafana. |
| `grafana` | Explicitly required for the Major. Provides secure access to the two provisioned dashboards and the Prometheus rules. |
| `blackbox` | Exporter required by the selected design. Provides website, readiness and reservation-read results for the Minor status page. Readiness also drives the Major application dashboard and backend rule. |
| `postgres-exporter` | Exporter required by the selected design. Supplies actual PostgreSQL connectivity, open connections and size through a restricted login. Connectivity drives the status page, database dashboard and database rule. |
| `monitoring-db-role` | One-shot dependency for a restricted exporter login. It waits for PostgreSQL, applies the role and grants transactionally, and works with both new and existing data volumes. |
| `status` | Required by the Minor. Serves the existing public page independently of the API. It requests a fixed internal Prometheus query and returns only availability and a check timestamp. |
| `backup` | Required by the Minor. The PostgreSQL image supplies the dump tools. A shell worker makes scheduled dumps with locking, validation, retention and retry, and also runs manual backups. |
| `recovery` | On-demand service under the `recovery` profile. Required by the Minor to validate and restore a selectable archive into a separate empty volume. The archive mount is read-only and the service has no network. |

## Scrapes, stored metrics and dashboard panels

| Scrape target | Retained signal | Consumer |
| --- | --- | --- |
| Backend `/metrics` on port 9464 | One `bookit_http_request_duration_seconds` histogram for completed non-health HTTP responses | Application request rate and P95 |
| PostgreSQL exporter on port 9187 | `pg_up`, `pg_stat_database_numbackends`, `pg_database_size_bytes` | Status page, database dashboard and database alert |
| Blackbox → Caddy HTTPS homepage | `probe_success`, service `website` | Frontend row on the status page |
| Blackbox → API `/health/ready` | `probe_success`, service `backend-ready` | API row, application dashboard and backend alert |
| Blackbox → API `/health/reservations` | `probe_success`, service `reservations` | Reservation-read row on the status page |

| Dashboard | Panel | Metric and purpose |
| --- | --- | --- |
| Application Monitoring | Backend availability | `probe_success` for readiness shows whether the API and its database dependency can serve requests. |
| Application Monitoring | HTTP requests per second | The `rate` of `bookit_http_request_duration_seconds_count` measures completed HTTP responses from the same histogram used for latency. |
| Application Monitoring | P95 response latency | `histogram_quantile` estimates the 95th percentile from `bookit_http_request_duration_seconds_bucket`. |
| Database Monitoring | PostgreSQL availability | `pg_up` verifies the exporter can genuinely connect to PostgreSQL. |
| Database Monitoring | Database connections | `pg_stat_database_numbackends` reports open connections per non-template database. |
| Database Monitoring | Database size | `pg_database_size_bytes` reports bytes per non-template database. |

The exporter binaries expose their own built-in metrics at private endpoints. Prometheus filters their scraped samples to the four signals listed above. The status page checks sample age to distinguish a stale feed from a current result.

| Other stored metric | Why it is present |
| --- | --- |
| `bookit_http_request_duration_seconds_sum` | Part of the standard histogram emitted by the client library, alongside its buckets and count. |
| `up` | Prometheus-generated result of the scrape itself. |
| `scrape_duration_seconds` | Prometheus-generated elapsed duration of the scrape. |
| `scrape_samples_scraped` | Prometheus-generated count of samples returned by the target. |
| `scrape_samples_post_metric_relabeling` | Prometheus-generated count of samples kept after filtering. |
| `scrape_series_added` | Prometheus-generated count of new series in that scrape. |
| `ALERTS` and `ALERTS_FOR_STATE` | Prometheus alert-state series for active rules and their hold state. |

| Rule | When it fires | Why it remains |
| --- | --- | --- |
| `BackendUnavailable` | API readiness has failed or its series has been missing for 45 seconds. | Detects an API process outage or loss of API readiness. |
| `PostgreSQLUnavailable` | PostgreSQL connectivity has failed or its series has been missing for 45 seconds. | Identifies the datastore outage even when the API readiness alert also fires. |

## Files, dependencies, configuration and environment

| Item | Why it remains |
| --- | --- |
| `compose.yaml` and `Makefile` | Compose assembles the stack. `make` is the required one-command entrypoint with readiness waiting. `status` shows health including the exited role job, `clean` stops the stack while keeping volumes, and `backup`, `backups` and `restore` cover the reliability demonstration. The `.env` recipe creates a mode-0600 local template. |
| `frontend/Dockerfile`, `frontend/Caddyfile`, `backend/Dockerfile` and the build ignores | Build the existing app without sending local credentials or dependency directories into the context. Caddy supplies HTTPS, the redirect and proxy routes. The backend has the normal Prisma startup sequence. |
| `backend/src/monitoring/prometheus-metrics.ts`, the existing startup and middleware wiring, and `prom-client` | Minimal private HTTP integration. Express records response duration without labels and Prometheus reuses its histogram for both panels. Listener shutdown follows the app. The metrics package implements registry, histogram and exposition. |
| `devops/exporters/blackbox.yml` | Two probe types validate the HTTPS frontend and expected API health responses. The HTTPS probe is internal and uses Caddy’s existing local certificate setup. |
| `devops/exporters/postgres-exporter.yml`, `postgres-role.sh` and the PostgreSQL exporter flags | The pinned exporter always reads its config on startup. The minimal valid file avoids a config-read warning and has no extra authentication modules. Compose supplies a single connection via the restricted role. Flags disable legacy extra metrics, server settings and unneeded WAL and user-table collectors. Prometheus filters the remaining output. [Pinned exporter entrypoint](https://github.com/prometheus-community/postgres_exporter/blob/v0.19.0/cmd/postgres_exporter/main.go) |
| `devops/prometheus/{prometheus,alerts,alerts.test}.yml` | Defines the private scrapes, limits stored exporter series, sets the evaluation cadence and tests failure, missing data and recovery. Retention is bounded by time and size to protect disk availability. |
| `devops/grafana/start.sh`, two provisioning YAML files and two dashboard JSON files | Validates initial Grafana credentials and provisions the datasource, the rule view and both dashboards. Provisioning removes the retired BookIt Alertmanager datasource on upgrade and keeps the two dashboard UIDs. |
| `devops/status/{Dockerfile,server.mjs,index.html,status.js,status.css}` | Builds and runs the existing status page as a non-root user. The browser polls its sanitized endpoint. Server-side freshness checking and a short shared snapshot prevent stale state and repeated private queries from public polling. The existing security response headers are retained. |
| `devops/backup/{backup,restore}.sh` | Backup uses the PostgreSQL image’s native tools, a lock and a bounded failure retry. Validation, SHA-256, atomic publication, private file permissions, retention and the empty-volume restore guard protect recoverable data. The worker check is local. |
| Default and `monitoring` networks | The application network carries database traffic, private backup traffic and the Caddy service with published ports. The internal monitoring network connects raw telemetry, Grafana and status. Recovery uses `network_mode: none`. |
| Volumes and mounts | `db_data` stores app data, `caddy_data` preserves the local CA, `grafana_data` preserves users and settings, `prometheus_data` preserves sample history within retention and `recovery_data` isolates restored data. The dedicated host archive bind survives container cleanup. Config and recovery mounts are read-only. |
| Health checks, dependencies and restart policy | Database SQL readiness gates app startup and role setup. The exporter waits for the role. API readiness gates the scheduler. HTTPS, status, exporter, Grafana and Prometheus checks confirm their listeners start. The backup check verifies the scheduler process and its writable archive directory. |

| Environment source | Consumed values and why |
| --- | --- |
| `.env.example` and private `.env` | `HTTP_PORT` and `HTTPS_PORT` control host access. `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD` and `DATABASE_URL` configure the application database. `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` bootstrap sign-in on fresh data. `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD` and `POSTGRES_EXPORTER_PASSWORD` secure monitoring. `PORT` covers direct backend runs. |
| `devops/env/backend.env` | Passes database URL, bootstrap settings, `NODE_ENV`, `SESSION_TTL_DAYS`, `SESSION_COOKIE_SECURE`, `TRUST_PROXY_HOPS`, and login, IP and public API rate-limit variables to maintain existing application behavior and security. `SWAGGER_SERVER_URL` is the existing API docs override. `PORT`, `METRICS_PORT` and `FRONTEND_ORIGIN` wire the private API, metrics, HTTPS origin checks and WebSockets. |
| `devops/env/{db,frontend,monitoring-db-role,postgres-exporter}.env` | Compose passes the database credentials and `HTTPS_PORT` where consumed. The role job receives `POSTGRES_EXPORTER_PASSWORD`. The exporter receives `DATA_SOURCE_URI`, `DATA_SOURCE_USER` and `DATA_SOURCE_PASS` and connects using the scoped role. |
| `devops/env/grafana.env` | `GF_SERVER_*` fixes HTTPS subpath routing. `GF_SECURITY_*`, `GF_AUTH_ANONYMOUS_ENABLED`, `GF_PUBLIC_DASHBOARDS_ENABLED` and `GF_USERS_*` protect access. The pinned Grafana image supplies the Viewer role and SQLite transaction retry defaults. `GF_METRICS_ENABLED` keeps the unused Grafana metrics endpoint disabled. `GF_PLUGINS_*` and `GF_ANALYTICS_*` keep plugin downloads, telemetry and update checks outside the private evaluation deployment. |
| `devops/env/backup.env` and Make | `BACKUP_INTERVAL_SECONDS` sets the automation schedule and the short demo interval. `BACKUP_KEEP` bounds disk use without pruning failed archives. `BOOKIT_BACKUP_DIR` isolates the host archive directory per project. `BACKUP` selects an explicit restore archive. `COMPOSE` lets the same Make targets select the isolated project. |

## Removed in this pass

- `devops/backup/Dockerfile`, its `busybox-extras` package, the backup HTTP listener and its monitoring-network attachment. The worker now uses the same PostgreSQL image as the database and recovery job.
- Backup telemetry for the last success, failed attempt and deadline. Archive timestamps, backup logs and retry state remain on the backup side.
- The independent backend-liveness scrape. The existing liveness endpoint remains part of the API. API readiness drives the existing backend status row, and the reservation-read row remains independent.
- Six panels: HTTP 5xx error rate, backend CPU, backend resident memory, last successful backup, transaction activity and deadlocks. The database connection panel now shows one series per database for open connections.
- `HighHTTP5xxRate`, `HighAPILatency`, `BackupFailed` and `BackupOverdue` and their tests. API traffic and latency stay visible on the application dashboard, and backup failures stay visible in the worker log and manual command status.
- Backend default process/runtime collectors, the separate HTTP request counter and the method, route and status metric labels. Prometheus drops unused PostgreSQL and Blackbox samples, and PostgreSQL Exporter stops collecting legacy default metrics.
- `make backend`, `make db`, `make ps`, `make logs`, `make seed`, `make fclean` and `make re`. The first five duplicated Compose or existing app startup operations. The last two were volume-deletion shortcuts. The application still runs its seed script at startup.
- Unused `SESSION_SECRET` template and Compose pass-through entries. Session authentication uses the existing stored session tokens. Existing private credential files were outside the patch.
- The status service’s custom logging override from the old webhook, the explicit Prometheus 10-second default scrape timeout, and Grafana’s explicit Viewer default and custom SQLite retry count. The pinned Grafana image supplies Viewer and five transaction retries.

The first pass deleted eight additional files documented in the [first cleanup inventory](DEVOPS_SIMPLIFICATION_REPORT.md#file-inventory). No volume definitions were removed in this audit.

| Component | Before this pass | Final |
| --- | ---: | ---: |
| Default Compose services, including the role job | 10 | 10 |
| All Compose services, including profiled recovery | 11 | 11 |
| Long-running services | 9 | 9 |
| Exporters | 2 | 2 |
| Scrape jobs | 4 | 3 |
| Scrape targets | 7 | 5 |
| Grafana dashboards | 2 | 2 |
| Grafana panels | 12 | 6 |
| Alert rules | 6 | 2 |
| Compose image builds | 4 | 3 |
| Public Make targets | 13 | 6 |

## Verification and baseline findings

The audit used the new Compose project `bookit-necessity-93ftay`, loopback HTTP/HTTPS ports 18983/14983, a private environment file with generated credentials, separate named volumes, and a dedicated test archive directory. The preceding uncommitted cleanup and its recorded runtime results were the comparison baseline. No existing deployment volumes, credentials or application data were used in the drill. The isolated containers were stopped after verification and all five test volumes were preserved.

| Check | Result | Evidence |
| --- | --- | --- |
| Compose validation, builds and initial startup | PASS | `docker compose config --quiet` passed. Frontend, backend and status images built. `make` reached readiness for the nine long-running services and the DB role job completed successfully. |
| Make and private environment | PASS | A fresh Make setup created a mode-0600 `.env` and stopped for configuration. Checked `status`, scheduled and manual backups, archive listing and restore on the isolated project. The `clean` command was inspected by dry run. |
| Database setup and HTTPS | PASS | Three Prisma migrations applied, administrator sign-in succeeded, and the HTTP redirect and HTTPS app and status endpoints worked with the isolated Caddy CA. |
| Exporter access and network boundaries | PASS | Only Caddy published ports, the monitoring bridge was internal, and Caddy refused raw metrics and internal status endpoints. The PostgreSQL metrics role had `pg_read_all_stats` and lacked access to select from the app’s `User` table or write to `Booking`. |
| Prometheus and rule unit tests | PASS | Five scrape targets were healthy, including after the final restart. `promtool` passed configuration and rule cases for pending hold, firing on failure or missing data, and recovery. Stored series matched the table in this audit. |
| Grafana and live metrics | PASS | Anonymous dashboard and datasource proxy access returned 401. Sign-in returned a secure cookie. Datasource health succeeded. Both dashboard UIDs loaded, their six panel queries returned finite live values, and generated HTTP traffic increased the histogram count by at least 36. Both rules appeared in authenticated Grafana. |
| Grafana provisioning over existing data | PASS | The same isolated Grafana volume and login showed six panels per dashboard from the previous JSON, then three per dashboard after applying the final files. Dashboard UIDs stayed the same. |
| Availability alerts and status | PASS | Stopping the backend moved its rule through pending and firing. Stopping PostgreSQL separately fired the database rule. Public status stayed available. Restarting each service cleared the rule and returned status to operational. |
| Automated and manual backups | PASS | Observed two scheduled archives. A forced failure with PostgreSQL stopped returned an error and kept the prior archive list intact. After recovery, `make backup` published a new validated archive. |
| Data persistence through restart | PASS | Owned fixture IDs, booking state and PDF digest persisted after a full project stop and start. |
| Isolated recovery | PASS | The restored archive contained 10 users, 12 rooms and 11 reservations. The isolated database matched the fixture student, room and confirmed reservation IDs, PDF byte count and SHA-256. Restore refused a corrupt archive and a populated recovery volume. The existing Alpine locale warning did not prevent recovery. |
| Application regression | PASS | Registration, approval, login and permissions, room management, bookings, cancellation, quotas, concurrent booking protection, WebSockets, notifications, activity, analytics, uploads/downloads, API keys, revocation, rate limits and Swagger. Compiled policy checks covered time boundaries and capacity. |
| Import/export and language checks | PASS | Valid CSV and JSON imports, both exports, and invalid-batch atomicity. English, French and Arabic switching and RTL passed in Chromium, Firefox and Linux WebKit in the tested UI flows. |
| Build and lint | PASS | Backend lint, frontend TypeScript/Vite build, backend build and relevant shell/Node syntax checks succeeded. |
| Exported JSON room re-import | FAIL | The same application behavior as the preceding baseline. Some exported fields are rejected by the import validator, returning HTTP 400. |
| API liveness with PostgreSQL stopped | FAIL | The existing database-backed global rate limiter returns HTTP 500 on the liveness route. The status page correctly reports the API unavailable in this scenario. This was also observed on the original baseline. |
| Full cross-browser feature matrix and evaluator scoring | NOT TESTED | The browser checks were scoped to the tested flows. The Intra evaluation and scoring were outside the isolated runtime checks. |

The final pass caught one backup integration regression during testing. A script bind-mounted from Git is not executable, so `make backup` now invokes it through `sh`, as the scheduled container does. This preserves the shared script and keeps the repository file mode unchanged.

## Evaluation walkthrough

Study Compose lifecycle and storage, Caddy HTTPS routing, Prometheus scrapes, gauges, histograms and alert timing, Grafana provisioning, and PostgreSQL dump and restore. The [study guide](DEVOPS_STUDY_GUIDE.md#what-to-study) maps those concepts to the relevant files.

1. Create the private demo environment with distinct ports, a fresh Compose project name and a dedicated archive directory. Set `BACKUP_INTERVAL_SECONDS=60` for the demonstration. Run `make` against that project and show the service health and role setup.
2. Open BookIt over HTTPS using its Caddy CA and show the operational status page. Sign into Grafana and open both dashboards. Generate API requests and allow two scrapes to show the count rate and P95.
3. Expand **Alerting → Alert rules → Data source-managed → bookit**. Stop the disposable backend. Show public status and the pending and firing rule, then start the backend and show recovery.
4. Show two automatically published archives with `make backups`, then take a manual archive. Restore one archive with `make restore BACKUP=ARCHIVE_NAME` in the isolated project and compare fixture rows and the uploaded file hash in the recovered cluster.

Use the exact shell commands in the [study guide](DEVOPS_STUDY_GUIDE.md#alert-rules-and-evaluation-drill) and the [recovery runbook](disaster-recovery.md#restore-a-selected-archive).
