# BookIt DevOps study guide

## Follow a request through the stack

Caddy still listens on the existing HTTP and HTTPS ports. It serves the React app and sends `/campus-api/*` to NestJS. It also sends `/grafana/*` to Grafana and the status page routes to a small Node service. The status service can respond even if NestJS has exited. The services use Compose DNS names such as `backend` and `prometheus` to find each other. The monitoring network is internal, with no host port mappings for Prometheus, Alertmanager, exporters or metric listeners.

| File or directory | What to read there |
| --- | --- |
| `compose.yaml` | Containers, networks, volumes, start dependencies and Docker health checks |
| `frontend/Caddyfile` | The routes that are available over HTTPS |
| `backend/src/monitoring/metrics.ts` | Express middleware, the Prometheus registry and the dedicated listener on port 9464 |
| `backend/src/ready.controller.ts` | Process liveness, a real PostgreSQL readiness query and a read-only reservation probe |
| `devops/exporters/` | PostgreSQL role grants and Blackbox HTTP probe definitions |
| `devops/prometheus/` | Scrape targets, scrape frequency and alert rules |
| `devops/grafana/` | The data source, dashboard provider and both dashboard definitions |
| `devops/alertmanager/alertmanager.yml` | Alert grouping and where to send firing and resolved notifications |
| `devops/status/` | The public page, fixed Prometheus query and private webhook receiver |
| `devops/backup/` | Backup scheduler, retention, verification and isolated restore |

## What gets measured

A Prometheus scrape is an HTTP request to a service's metrics endpoint. It stores each numeric observation with its timestamp and labels. `up` measures whether the scrape itself succeeded. `pg_up` measures whether the exporter connected to PostgreSQL. `probe_success` measures whether Blackbox received the expected result from its target. An exporter can return a valid scrape reporting a failed dependency.

The PostgreSQL exporter logs in as `bookit_metrics`. A one-shot Compose job creates or updates this role for both old and new databases and grants permission to connect and read PostgreSQL stats. Blackbox receives the real target URL through Prometheus relabeling. It checks the HTTPS page for the React root, then probes the backend's liveness, readiness and reservation reads. The local HTTPS Blackbox probe skips certificate chain verification because Caddy uses a private CA for localhost. Browser access to the same HTTPS deployment uses Caddy's trusted CA.

`prom-client` measures CPU time, resident memory and event loop lag. On each completed Express response, middleware increments a request counter and observes the duration in a histogram. Labels use the registered Express path template, HTTP method and numeric status. For example requests to `/rooms/some-id` use the route template instead of the ID. Unknown routes share a label. The booking service increments the successful reservation counter after its database transaction commits. The socket gauge counts authenticated sessions using the WebSocket transport, including sessions that upgrade from polling.

## Read a few PromQL expressions

| Expression | Meaning |
| --- | --- |
| `up{job="backend"}` | Whether Prometheus can scrape the backend metric listener |
| `probe_success{service="backend-ready"}` | Whether the HTTP readiness check passes |
| `sum(rate(bookit_http_requests_total[2m]))` | Estimated requests per second over the past two minutes |
| `sum(rate(bookit_http_request_duration_seconds_sum[5m])) / sum(rate(bookit_http_request_duration_seconds_count[5m]))` | Average request duration in seconds |
| `histogram_quantile(0.95, sum by (le) (rate(bookit_http_request_duration_seconds_bucket[5m])))` | Estimated latency under which 95% of requests finished |
| `increase(bookit_reservations_created_total[5m])` | Reservation requests committed in the last five minutes |
| `time() > bookit_backup_deadline_timestamp_seconds` | Whether the current time has passed the backup's deadline |

Counters increase until a process restarts. `rate` and `increase` account for resets and interpolate at window boundaries. A gauge can rise or fall freely, like the current number of active WebSockets. Histogram buckets count requests that finished at or below each duration bound. In the P95 expression the `le` label keeps those bounds separate. Dashboard API rates and latency exclude the health checks. Rate panels need at least two scrapes and may be empty before the first traffic.

## What happens during an outage

Prometheus evaluates rules every 15 seconds. A rule whose expression matches enters Pending. When it stays true for the rule's `for` duration, it becomes Firing and Alertmanager delivers it to the status service's private webhook. That webhook writes one structured log entry per notification. On recovery the expression clears and Alertmanager sends a resolved event. The HTTP error and latency rules require at least 30 responses in their five-minute window to reduce noise on a quiet deployment.

The status service queries four Blackbox results and PostgreSQL connectivity. It accepts samples up to 45 seconds old and publishes only service states and the check time. For example the backend shows Degraded when its process answers but readiness fails. When a target has no usable measurement it shows Unknown. The reservation check queries its table and can detect read failures and missing schema. Its scope is a read-only operation and reservation write behavior is verified separately through the normal application.

## How a backup becomes recoverable

`backup.sh` is both the scheduler and the manual backup command. `pg_dump -Fc` creates a consistent custom-format archive while the application can continue writing. The worker decodes the complete archive with `pg_restore`, records a checksum and publishes it atomically. A failure leaves the previous successful snapshot intact. The worker exposes the last successful timestamp, latest attempt state and overdue deadline for Grafana and alerts.

`restore.sh` validates an explicitly chosen archive, initializes a fresh PostgreSQL cluster and restores the database in one transaction. Its container has no network and a separate destination volume, so it cannot connect to the active database through Compose. Uploaded file content is stored in the room file table and comes back with the same archive. See the [recovery runbook](disaster-recovery.md) for a full drill.
