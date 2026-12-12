# BookIt DevOps study guide

## Follow a request through the stack

Caddy still listens on the existing HTTP and HTTPS ports. It serves the React app and sends `/campus-api/*` to NestJS. It also sends `/grafana/*` to Grafana and the status page routes to a small Node service. The status service can respond even if NestJS has exited. The services use Compose DNS names such as `backend` and `prometheus` to find each other. The monitoring network is internal, with no host port mappings for Prometheus, Alertmanager, exporters or metric listeners.

| File or directory | What to read there |
| --- | --- |
| `compose.yaml` | Containers, networks, volumes, start dependencies and Docker health checks |
| `frontend/Caddyfile` | The routes that are available over HTTPS |
| `backend/src/monitoring/prometheus-metrics.ts` | Express middleware, the Prometheus registry and the dedicated listener on port 9464 |
| `backend/src/health/health.controller.ts` | Process liveness, a real PostgreSQL readiness query and a read-only reservation probe |
| `devops/exporters/` | PostgreSQL role grants, Blackbox probe definitions and the Docker Stats exporter |
| `devops/prometheus/` | Scrape targets, the application and systems rule groups, and rule tests |
| `devops/grafana/` | Prometheus and Alertmanager data sources, the dashboard provider and six dashboard definitions |
| `devops/alertmanager/alertmanager.yml` | Alert grouping and where to send firing and resolved notifications |
| `devops/status/` | The public page, fixed Prometheus query and private webhook receiver |
| `devops/backup/` | Backup scheduler, retention, verification and isolated restore |

## What gets measured

A Prometheus scrape is an HTTP request to a service's metrics endpoint. It stores each numeric observation with its timestamp and labels. `up` measures whether the scrape itself succeeded. `pg_up` measures whether the exporter connected to PostgreSQL. `probe_success` measures whether Blackbox received the expected result from its target. An exporter can return a valid scrape reporting a failed dependency.

The PostgreSQL exporter logs in as `bookit_metrics`. A one-shot Compose job creates or updates this role for both old and new databases and grants permission to connect and read PostgreSQL stats. Blackbox receives the real target URL through Prometheus relabeling. It checks the HTTPS page for the React root, then probes the backend's liveness, readiness and reservation reads. The local HTTPS Blackbox probe skips certificate chain verification because Caddy uses a private CA for localhost. Browser access to the same HTTPS deployment uses Caddy's trusted CA.

**Host metrics.** Node Exporter runs as an unprivileged user with a read-only container filesystem and zero added capabilities. The enabled collectors read `/proc/stat`, `/proc/meminfo`, `/proc/loadavg` and `/proc/diskstats`. The filesystem collector reads PID 1’s mount table and measures the corresponding mounts through the read-only host root bind. It excludes transient system and container mounts. The network collector reads `/proc/1/net/dev` in procfs mode so traffic comes from the host network namespace. The default exclusions omit loopback and veth endpoints. Restart the exporter after adding host mounts so the root bind reflects the updated mount tree. Linux hosts that hide these PID 1 files must grant access to the specific views or adapt the host collector configuration.

**Container metrics.** The alternative to cAdvisor calls Docker’s container list and one-shot Stats API. It filters by the actual Compose project, collects long-lived services, and emits only the project, service, container name and short container ID as identity labels. A stopped container can still show as stopped while Docker retains it. Last seen records the last scrape where the container was running. The one-shot database role and `docker compose run` jobs are excluded. Inspect supplies the explicit memory cap because Docker’s stats limit can default to total host memory on uncapped containers. Memory usage is the cgroup’s total charge, including cache. Block I/O reflects device bytes attributed by the kernel and may differ from application-level file reads and writes served by cache.

**Rootless compatibility.** cAdvisor can run with Docker on some Linux hosts. A non-privileged cAdvisor trial against a rootless cgroup v2 daemon using the `vfs` storage driver could start its HTTP server but failed to discover container storage metadata and attach to the containers. cAdvisor also needs access to cross-container cgroups, which can be restricted on shared machines. The Docker Stats approach uses the daemon already responsible for each container. It avoids privileged mode and host PID, host network and cgroup mounts. On rootless Docker, accounting and resource limits depend on cgroup v2 and systemd delegation. Some hosts delegate memory and pids but withhold CPU or I/O control. Docker can omit missing counters, especially block I/O. A blank panel or series is expected when a host withholds data, and alerts use only reported metrics. Rootless verification here used a local Linux daemon. Check the controllers and dashboard series on the 1337 evaluation machine.

`make` selects the daemon’s local Unix socket using the active context. `BOOKIT_DOCKER_SOCKET` overrides selection, including for a direct rootless `docker compose up`. The isolated exporter uses a read-only bind and a fixed metrics endpoint with no generic Docker proxy. Socket permissions are independent of the mount’s read-only flag. A compromise of the exporter could control the daemon, which has host-level authority for rootful Docker and user-level authority for rootless Docker. Choose a user-owned daemon on shared hosts. Host metrics inherently describe the entire Linux Docker host, while container metrics are restricted to the current project. The stack assumes a local Linux Docker daemon with the required proc views.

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

## Navigate Grafana

| Dashboard | Key readings |
| --- | --- |
| BookIt Application Monitoring | HTTP requests and codes, 5xx ratio, average and P95 latency, backend CPU and memory, event loop lag, bookings and WebSockets. |
| BookIt Database Monitoring | Connections and active queries, database sizes, commit and rollback rates, deadlocks, shared buffer hits and sessions waiting on locks. |
| BookIt Docker Container Monitoring | Choose services to compare container state, last observed running time, CPU cores used, memory and explicit caps, network and block I/O. |
| BookIt Host System Monitoring | Compare host usage with the container readings. Check uptime, load, CPU, RAM and swap, disk space by mount, and throughput by disk and network interface. |
| BookIt Availability and Reliability | Check current health, five-minute rolling availability, probe duration, backup timestamp, result, age and deadline. History averages the samples Prometheus collected. |
| BookIt Alerting Overview | Check the rule evaluations and Alertmanager scrape first. Then inspect pending and firing counts and the affected services. Historical counts come from the stored `ALERTS` series. |

Grafana loads these dashboards by file into the **BookIt** folder. The dashboard UIDs for Application Monitoring and the former combined infrastructure view are reused for existing links. Prometheus supplies metric queries and a read-only rules view in **Alerting → Alert rules**. The **BookIt Alertmanager** data source supplies the Alertmanager selector for notification resources, including alert groups and silences. Grafana can manage silences according to the signed-in user’s permissions. Prometheus Alertmanager configuration such as routing and contact points is file-managed where the API only supports reading it.

## What happens during an outage

Prometheus evaluates rules every 15 seconds. A rule whose expression matches enters Pending. When it stays true for the rule's `for` duration, it becomes Firing and Alertmanager delivers it to the status service's private webhook. That webhook writes one structured log entry per notification. On recovery the expression clears and Alertmanager sends a resolved event. The HTTP error and latency rules require at least 30 responses in their five-minute window to reduce noise on a quiet deployment.

| Systems rule | Condition and hold |
| --- | --- |
| `HighHostCPU` | Five-minute average non-idle CPU time exceeds 85% for 10 minutes. |
| `HighHostMemory` | Linux MemAvailable falls below 10% of total RAM for 10 minutes. |
| `LowHostDiskSpace` | A writable monitored filesystem has under 10% available for 10 minutes. |
| `HighContainerCPU` | A running container with reported stats averages over 0.9 CPU cores over five minutes for 10 minutes. |
| `ContainerMemoryNearLimit` | Cgroup memory usage exceeds 90% of the explicit cap for 5 minutes. |
| `NodeExporterUnavailable` and `ContainerExporterUnavailable` | The corresponding scrape is failing or absent for 1 minute. |

All seven rules are warning severity. Prometheus writes `ALERTS{alertstate="pending"}` or `ALERTS{alertstate="firing"}` for active instances. The dashboard displays zero active alerts only when self-scraping and both rule groups are reporting recent evaluations. Resolved webhook events are visible in status logs. The dashboard’s historical series records observed pending and firing counts within Prometheus retention.

The status service queries four Blackbox results and PostgreSQL connectivity. It accepts samples up to 45 seconds old and publishes only service states and the check time. For example the backend shows Degraded when its process answers but readiness fails. When a target has no usable measurement it shows Unknown. The reservation check queries its table and can detect read failures and missing schema. Its scope is a read-only operation and reservation write behavior is verified separately through the normal application.

## How a backup becomes recoverable

`backup.sh` is both the scheduler and the manual backup command. `pg_dump -Fc` creates a consistent custom-format archive while the application can continue writing. The worker decodes the complete archive with `pg_restore`, records a checksum and publishes it atomically. A failure leaves the previous successful snapshot intact. The worker exposes the last successful timestamp, latest attempt state and overdue deadline for Grafana and alerts.

`restore.sh` validates an explicitly chosen archive, initializes a fresh PostgreSQL cluster and restores the database in one transaction. Its container has no network and a separate destination volume, so it cannot connect to the active database through Compose. Uploaded file content is stored in the room file table and comes back with the same archive. See the [recovery runbook](disaster-recovery.md) for a full drill.
