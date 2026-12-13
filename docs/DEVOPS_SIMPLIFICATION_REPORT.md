# BookIt DevOps simplification report

This report records the first cleanup and its verification. See the [final necessity audit](DEVOPS_NECESSITY_AUDIT.md) for the current configuration, counts and repeated checks.

## Scope and official requirements

The baseline was clean `main` at `b7ed0c7be02579ee115d7929b3c8fa325a714804`. The cleanup is an uncommitted working tree on `devops/simplify-monitoring`. The subject source was the local 32-page [ft_transcendence v21.2 subject](/home/youssef/Downloads/en.subject.pdf), SHA-256 `dcd49c503bba655a1838f1dec73ad7a0146b04e8814ac44f1e91e059a0ae748e`. The current Intra peer-evaluation scale was unavailable.

| Subject requirement | BookIt implementation |
| --- | --- |
| §III.2, printed p. 8. Web application with frontend, backend and database, deployed in containers with one command. | React and Caddy, NestJS and PostgreSQL run with Compose through `make`. |
| §III.3, printed p. 9. Git-ignored local `.env`, committed `.env.example`, external backend access over HTTPS. Internal backend connections can use plaintext. | Compose passes only relevant settings to each service. Caddy terminates HTTPS and proxies the API and Socket.IO. |
| §IV.7, printed p. 19. Monitoring Major, 2 points. Set up Prometheus to collect metrics, configure exporters and integrations, make custom Grafana dashboards, set up alert rules and secure access to Grafana. | Prometheus collects HTTP and process metrics, PostgreSQL metrics, Blackbox probe results and backup metrics. Grafana provisions two custom dashboards and uses authenticated HTTPS. Prometheus evaluates and exposes six rules through the internal API and Grafana rules view. |
| §IV.7, printed p. 19. Minor, 1 point. Provide health checks and a status page with automated backups and disaster recovery procedures. | Docker health checks, liveness, readiness and reservation probes, standalone public status, an automatic backup schedule, and checksummed restoration into a separate network-disabled PostgreSQL volume. |

The subject leaves exporter choices, alert notification delivery and dashboard count to the project. Prometheus evaluates alert state independently of notification delivery. [Prometheus alerting rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)

### Selected modules

| Subject section | Major modules, 2 points each | Minor modules, 1 point each | Claimed subtotal before → after |
| --- | --- | --- | ---: |
| IV.1 Web | Frontend and backend frameworks, real-time features, secured public API | ORM, notifications, advanced search, custom design system, file uploads and management | 11 → 11 |
| IV.2 Accessibility and internationalization | | Multiple languages, right-to-left languages, additional browsers | 3 → 3 |
| IV.3 User management | Advanced permissions | | 2 → 2 |
| IV.7 DevOps | Prometheus and Grafana monitoring | Health checks, status, automated backups and disaster recovery | 3 → 3 |
| IV.8 Data and analytics | Advanced analytics dashboard | Data export and import | 3 → 3 |
| IV.10 Modules of choice | | User activity analytics candidate | 1 → 1 |
| **README claim** | **6 majors** | **11 minors** | **23 → 23** |

BookIt’s evaluation handoff gives an 18-point conservative estimate before the cleanup. It reserves points for complete notifications, full i18n, additional browsers, data transfer and the custom activity claim. The cleanup changes only DevOps, with the same 3 points in that estimate. The subject requires 14 validated points and caps bonus points at 5. User activity analytics requires separate custom-module justification and evaluator acceptance.

## Architecture and service counts

The original stack used Caddy to serve the React build and proxy NestJS, Socket.IO, Grafana and the independent status service. Prometheus collected application, database, website and backend probes, backup, host, Docker and monitoring component metrics. Grafana provisioned six dashboards and two datasources. Alertmanager grouped notifications and sent them to the status service’s private logging webhook. The backup worker and the profiled offline restore service handled application recovery.

The simplified stack keeps the same Caddy, application, database, status and recovery paths. Prometheus collects seven targets. Grafana reads one provisioned datasource and two dashboards. The six rule states are visible in Grafana and in Prometheus inside Compose. Alert delivery to a webhook and operator log is retired. PostgreSQL access retains a dedicated monitoring login with `CONNECT` and `pg_read_all_stats`. The backend and database ports, telemetry endpoints and alert APIs are private. Caddy is the only service with published ports.

| Count | Before | After |
| --- | ---: | ---: |
| Compose definitions, with the recovery profile | 14 | 11 |
| Default-profile services, including the one-shot DB role job | 13 | 10 |
| Long-running default services | 12 | 9 |
| Standalone exporters | 4 | 2 |
| Grafana datasources | 2 | 1 |
| Grafana dashboards | 6 | 2 |
| Prometheus scrape jobs | 9 | 4 |
| Prometheus scrape targets | 12 | 7 |
| Alerting rules | 15 | 6 |

### Removed services

| Service | Reason |
| --- | --- |
| `node-exporter` | Supplied host dashboards and host-resource alerts. The module calls for configured exporters, and BookIt retains database and HTTP probes. Backend CPU and RSS come from the backend itself. Removal also eliminates host root and proc filesystem mounts. |
| `container-exporter` | Supplied Docker resource dashboards and alerts. Application, status, backup and PostgreSQL have independent measurements. Removal eliminates access to the Docker daemon socket. |
| `alertmanager` | Delivered only to BookIt’s private log webhook and exposed its corresponding Grafana datasource. Prometheus still evaluates pending and firing states and Grafana displays them. |

### Final Compose services

| Service | Purpose |
| --- | --- |
| `db` | PostgreSQL 16, persistent application records and stored files. |
| `backend` | NestJS API, Socket.IO, health checks and internal metrics. Applies Prisma migrations, seeds and bootstraps the administrator. |
| `frontend` | Builds React and serves it through Caddy HTTPS. Proxies the application, Socket.IO, status and Grafana. |
| `prometheus` | Collects and stores metrics with 15-second scrapes and rule evaluations. |
| `grafana` | Authenticated dashboards and rules view using a provisioned Prometheus datasource. |
| `status` | Independent public page and sanitized availability summary. |
| `blackbox` | HTTPS homepage, API liveness, API readiness and reservation-read probes. |
| `monitoring-db-role` | One-shot setup of the restricted PostgreSQL exporter role. |
| `postgres-exporter` | PostgreSQL connectivity and statistics. |
| `backup` | Scheduled and manual backups, validation, retention and private backup metrics. |
| `recovery` | On-demand restore from a read-only archive into a separate volume with networking disabled. |

Grafana retains its data volume and updates the existing `BookIt` provisioning folder. Its two dashboard UIDs remain `bookit-application` and `bookit-database`. Provisioning explicitly removes the old `BookIt Alertmanager` datasource and uses Grafana’s standard file-provider removal for dashboards whose JSON files are gone. [Grafana provisioning](https://grafana.com/docs/grafana/latest/administration/provisioning/)

## Dashboards, metrics and alert rules

| Dashboard | Panels |
| --- | --- |
| **BookIt Application Monitoring** | Backend readiness, requests per second, 5xx ratio, P95 response latency, backend CPU and backend resident memory. |
| **BookIt Database Monitoring** | PostgreSQL availability, active and total connections, data size, commit and rollback rates, deadlocks and last successful backup. |

The four removed dashboards are Availability and Reliability, Alerting Overview, Host System Monitoring and Docker Container Monitoring. Their retained operational views are on the status page, the two dashboards and Grafana’s Prometheus rules view.

Removed application and backup metrics are `bookit_reservations_created_total`, `bookit_websocket_connections` and `bookit_backup_last_attempt_timestamp_seconds`. Backup retry state still records the attempt timestamp internally. The Docker Stats exporter also defined `bookit_container_memory_limit_bytes`, which was absent in the isolated baseline because its containers had no explicit memory cap. The appendix lists the series names recorded under the five retired scrape jobs. Those lists include Prometheus’s per-target scrape statistics and any process and runtime metrics shared with retained jobs. The four Blackbox probe targets remain.

Removed rules are `WebsiteUnavailable`, `MonitoringTargetUnavailable`, `HighHostCPU`, `HighHostMemory`, `LowHostDiskSpace`, `HighContainerCPU`, `ContainerMemoryNearLimit`, `NodeExporterUnavailable` and `ContainerExporterUnavailable`. Website health remains on the status page. The retained rules are `BackendUnavailable`, `PostgreSQLUnavailable`, `HighHTTP5xxRate`, `HighAPILatency`, `BackupFailed` and `BackupOverdue`. Backend, database and backup deadline rules now also handle missing measurements.

## File inventory

| Change | Files |
| --- | --- |
| Compose and startup | `compose.yaml`, `Makefile`, `.env.example` |
| Backend instrumentation | `backend/src/monitoring/prometheus-metrics.ts`, `backend/src/bookings/bookings.service.ts`, `backend/src/realtime/realtime.gateway.ts` |
| Prometheus and tests | `devops/prometheus/prometheus.yml`, `devops/prometheus/alerts.yml`, `devops/prometheus/alerts.test.yml` |
| Grafana | `devops/grafana/provisioning/datasources/prometheus.yml`, `devops/grafana/dashboards/bookit-application.json`, `devops/grafana/dashboards/bookit-database.json` |
| Status and backup telemetry | `devops/status/server.mjs`, `devops/backup/backup.sh` |
| Documentation | `README.md`, `docs/DEVOPS_STUDY_GUIDE.md`, `docs/disaster-recovery.md`, this report, and the local [evaluation handoff](/home/youssef/Desktop/BOOKIT_EVALUATION_HANDOFF.md) |
| Deleted | `devops/alertmanager/alertmanager.yml`, `devops/env/container-exporter.env`, `devops/exporters/docker-stats.mjs`, `devops/prometheus/systems-alerts.yml`, `devops/grafana/dashboards/bookit-alerting.json`, `devops/grafana/dashboards/bookit-containers.json`, `devops/grafana/dashboards/bookit-host.json`, `devops/grafana/dashboards/bookit-infrastructure.json` |

The backend diff removes the two metric definitions and their call sites. The Compose database initialization, migrations, application routes, application and monitoring credentials, health checks for retained services, Caddy config, upload storage, backup scheduling and recovery implementation were preserved. Package manifests and lockfiles needed no changes.

## Verification

Both copies used private fixture credentials, project-specific Docker networks and volumes and separate backup directories. Docker Engine 29.7.2 and Compose v5.4.0 ran the baseline at loopback ports 18981/14981 under `bookit-baseline-batbk7` and the cleanup at 18982/14982 under `bookit-simplified-batbk7`. Each HTTPS check used that project’s Caddy CA. Browser verification used isolated Playwright contexts, including a temporary WebKit dependency bundle outside the repository. The existing deployment, volumes, files and credentials were outside the test projects. Both verification projects were stopped after testing, with their isolated volumes and backup directories preserved.

| Area | Result | Evidence |
| --- | --- | --- |
| Compose, Caddy, backend and frontend builds | PASS | Compose config and Caddy validator succeeded. One-command builds completed TypeScript/Vite and Prisma/Nest. All nine long-running cleanup containers became healthy. The database role job exited 0. |
| Make targets and restart persistence | PASS | Ran `all`, `db`, `backend`, `ps`, `status`, `seed`, `logs`, `backup`, `backups` and `restore` with the isolated project. Reviewed `clean`, `fclean` and `re` with dry-run only. The same application IDs, booking state and PDF digest persisted across a full stop and start, and all seven targets recovered. |
| Database setup and application administrator | PASS | Three Prisma migrations applied, `db:status` reported the schema current, and the bootstrapped administrator signed in successfully. |
| HTTPS and private services | PASS | HTTP redirected to HTTPS, the homepage and API succeeded with the Caddy CA, and Caddy returned 404 for metrics and internal health routes. Docker inspection showed only frontend host ports. PostgreSQL checks confirmed the exporter has stats permissions and no `SELECT` on `User` or `INSERT` on `Booking`. |
| Prometheus and rule tests | PASS | Seven targets sustained successful scrapes. `promtool check config` and `promtool test rules` passed. The tests cover present and missing outage measurements, HTTP thresholds and backup failures/deadlines. A backup scrape initially preceded worker startup and became healthy on a later scrape. |
| Grafana and every dashboard panel | PASS | Anonymous dashboard API request returned 401, sign-in returned a secure cookie, and datasource health succeeded. Both dashboards loaded, all 12 panels rendered and every PromQL expression returned live finite data. Generated traffic increased the tracked request count from 4 to 41. The Grafana rules group displayed all six rules. |
| Existing Grafana volume | PASS | The isolated baseline had six dashboards and two datasources. Applying final provisioning to the same Grafana volume preserved sign-in and produced the two intended dashboards and one datasource. |
| Controlled failures and recovery | PASS | Stopping the isolated backend produced Pending and Firing states and an Unavailable API on the public status page. Starting it cleared the alert. The database stop made PostgreSQLUnavailable fire and the database/status check fail, then database recovery cleared both connectivity alerts. A failed scheduled backup also fired during the database outage and the manual backup cleared it. |
| Registration, approval, login and roles | PASS | Student signup, pending denial, administrator approval, student login, moderator room management and administrator-only users, analytics and API-key restrictions. |
| Rooms, reservations, policies and concurrency | PASS | Room search, creation and update, booking and cancellation, quota denial, and simultaneous booking requests returned 201 and 409. Compiled policy checks covered campus-week boundaries, full-hour alignment, midnight limits, daily and weekly quotas, late cancellation, and study seat versus meeting room capacity. |
| Real-time, notifications and activity | PASS | An authenticated Socket.IO WebSocket received availability changes on booking and cancellation, followed by the expected availability responses. The student saw booking notifications, marked them read, and got personal analytics and booking history. |
| Analytics and public API | PASS | Campus analytics and CSV/JSON reports, all five public room operations, Swagger, missing key rejection, scope enforcement, key revocation and HTTP 429 at the isolated key limit. |
| Uploads and downloads | PASS | Authenticated JPEG and PDF uploads and downloads, anonymous refusal, image deletion and byte-exact PDF download. |
| Language switching and browser smoke | PASS | English, French and Arabic switching and RTL in Chromium, Firefox and Linux WebKit. Chromium also opened the student catalog and activity screens with an authenticated fixture. The tested browser flows logged no JavaScript exceptions or console warnings. |
| Standalone status page | PASS | HTTPS page and summary stayed reachable without the API. Website, backend, database and reservation state recovered after the isolated faults. |
| Backup and recovery | PASS | Two automated archives and a manual archive. Restore validated the checksum and recovered 7 users, 8 rooms and 9 reservations in a network-disabled volume. The test verified the exact fixture IDs, confirmed booking state and the 884-byte PDF’s SHA-256. A repeated restore refused the populated recovery volume. |
| Existing runtime checks and lint | PASS | Backend `npm run lint` ran with zero errors or warnings. Frontend exposes a build script. The only tracked automated suite at HEAD was the Prometheus rule suite. |
| Supported import and export paths | PASS | CSV and clean JSON imports succeeded. Both exports worked and an invalid batch left the valid row unapplied. |
| Exported JSON room re-import | FAIL | A room freshly exported as JSON was rejected at HTTP 400 on both versions. The exporter emits fields that the existing importer does not accept. |
| Full additional-browser claim and campus evaluation | NOT TESTED | Browser checks were scoped smoke tests. The full feature matrix and Safari on macOS were outside the available environment. The evaluator awards module points. |

### Baseline findings and limitations

- The original Blackbox liveness probe used `/health/live`, which returned 404 even though the Prometheus scrape was healthy. The final probe uses the existing `/health` route and returned probe success during normal operation.
- When PostgreSQL is down, the existing global request rate limiter returns HTTP 500 even for `/health` on both versions. This accounts for the API showing Unavailable in the database outage. API rate limiting was outside the cleanup.
- The existing JSON round-trip defect remains in the application transfer service.
- The existing Alpine recovery image emitted a locale warning during the restore drill. The checksum, restored data and reinspection succeeded. The repository’s pinned `prom-client` also emitted a deprecation warning at install and was retained to avoid a dependency migration.
- The alert channel is authenticated Grafana and internal Prometheus. A Prometheus outage also removes visibility into its rules, and the deployment has no external notification delivery.
- Backups default to local host storage, with no point-in-time recovery. The recovery runbook describes the off-host copy needed for host-loss recovery and documents the default 24-hour backup interval.
- A GitHub credential embedded in the existing Git remote appeared during remote inspection. Revoke and rotate the exposed credential outside this worktree.
- The maintained evaluation handoff is Markdown. The separately exported defense-guide PDF in Downloads predates the cleanup.

## Starting and demonstrating it during evaluation

1. From the repository root, run `(umask 077; cp -n .env.example .env)`. Fill the private environment values, including the matching PostgreSQL password in `DATABASE_URL`, unique Grafana and PostgreSQL exporter passwords, the session secret and the initial administrator credentials. Run `make`.
2. Open the printed HTTPS URL. Export Caddy’s public root with `docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt ./bookit-local-ca.crt` and trust it in the evaluation browser. Use `curl --cacert ./bookit-local-ca.crt` for CLI verification.
3. Visit `/status` and check liveness, readiness and reservations. Sign into `/grafana/` and open **BookIt Application Monitoring** and **BookIt Database Monitoring** in **BookIt**. Browse and book in the app, then allow two 15-second scrapes.
4. For an outage and recovery rehearsal, use the separate project, ports and archive directory from the [README evaluation checklist](../README.md#evaluation-checklist). Follow the exact commands in the [DevOps study guide](DEVOPS_STUDY_GUIDE.md#alert-rules-and-evaluation-drill) to run `promtool`, list targets, stop and start the isolated backend and observe `BackendUnavailable` under **Alerting → Alert rules → Data source-managed → bookit**.
5. In that isolated project, use `make backups` and `make backup` with the same Compose override, select the archive and run `make restore BACKUP=…` against the separate recovery volume. Compare the fixture rows and upload hash using the [disaster recovery runbook](disaster-recovery.md#restore-a-selected-archive).

## Appendix · Series recorded in retired scrape jobs

The lists below are the names observed in the isolated baseline. Host and container collectors can emit additional series depending on the runtime, filesystem, hardware and configured limits. Each list is scoped to the retired scrape job, so common names such as `up` remain present for retained jobs.

<details>
<summary><code>node-exporter</code> · 155 observed series names</summary>

```text
go_gc_duration_seconds
go_gc_duration_seconds_count
go_gc_duration_seconds_sum
go_gc_gogc_percent
go_gc_gomemlimit_bytes
go_goroutines
go_info
go_memstats_alloc_bytes
go_memstats_alloc_bytes_total
go_memstats_buck_hash_sys_bytes
go_memstats_frees_total
go_memstats_gc_sys_bytes
go_memstats_heap_alloc_bytes
go_memstats_heap_idle_bytes
go_memstats_heap_inuse_bytes
go_memstats_heap_objects
go_memstats_heap_released_bytes
go_memstats_heap_sys_bytes
go_memstats_last_gc_time_seconds
go_memstats_mallocs_total
go_memstats_mcache_inuse_bytes
go_memstats_mcache_sys_bytes
go_memstats_mspan_inuse_bytes
go_memstats_mspan_sys_bytes
go_memstats_next_gc_bytes
go_memstats_other_sys_bytes
go_memstats_stack_inuse_bytes
go_memstats_stack_sys_bytes
go_memstats_sys_bytes
go_sched_gomaxprocs_threads
go_threads
node_boot_time_seconds
node_context_switches_total
node_cpu_guest_seconds_total
node_cpu_seconds_total
node_disk_discard_time_seconds_total
node_disk_discarded_sectors_total
node_disk_discards_completed_total
node_disk_discards_merged_total
node_disk_flush_requests_time_seconds_total
node_disk_flush_requests_total
node_disk_info
node_disk_io_now
node_disk_io_time_seconds_total
node_disk_io_time_weighted_seconds_total
node_disk_read_bytes_total
node_disk_read_time_seconds_total
node_disk_reads_completed_total
node_disk_reads_merged_total
node_disk_write_time_seconds_total
node_disk_writes_completed_total
node_disk_writes_merged_total
node_disk_written_bytes_total
node_exporter_build_info
node_filesystem_avail_bytes
node_filesystem_device_error
node_filesystem_files
node_filesystem_files_free
node_filesystem_free_bytes
node_filesystem_mount_info
node_filesystem_purgeable_bytes
node_filesystem_readonly
node_filesystem_size_bytes
node_forks_total
node_intr_total
node_load1
node_load15
node_load5
node_memory_Active_anon_bytes
node_memory_Active_bytes
node_memory_Active_file_bytes
node_memory_AnonHugePages_bytes
node_memory_AnonPages_bytes
node_memory_Bounce_bytes
node_memory_Buffers_bytes
node_memory_Cached_bytes
node_memory_CmaFree_bytes
node_memory_CmaTotal_bytes
node_memory_CommitLimit_bytes
node_memory_Committed_AS_bytes
node_memory_DirectMap1G_bytes
node_memory_DirectMap2M_bytes
node_memory_DirectMap4k_bytes
node_memory_Dirty_bytes
node_memory_HardwareCorrupted_bytes
node_memory_HugePages_Free
node_memory_HugePages_Rsvd
node_memory_HugePages_Surp
node_memory_HugePages_Total
node_memory_Hugepagesize_bytes
node_memory_Inactive_anon_bytes
node_memory_Inactive_bytes
node_memory_Inactive_file_bytes
node_memory_KernelStack_bytes
node_memory_Mapped_bytes
node_memory_MemAvailable_bytes
node_memory_MemFree_bytes
node_memory_MemTotal_bytes
node_memory_Mlocked_bytes
node_memory_NFS_Unstable_bytes
node_memory_PageTables_bytes
node_memory_Percpu_bytes
node_memory_SReclaimable_bytes
node_memory_SUnreclaim_bytes
node_memory_ShmemHugePages_bytes
node_memory_ShmemPmdMapped_bytes
node_memory_Shmem_bytes
node_memory_Slab_bytes
node_memory_SwapCached_bytes
node_memory_SwapFree_bytes
node_memory_SwapTotal_bytes
node_memory_Unevictable_bytes
node_memory_VmallocChunk_bytes
node_memory_VmallocTotal_bytes
node_memory_VmallocUsed_bytes
node_memory_WritebackTmp_bytes
node_memory_Writeback_bytes
node_memory_Zswap_bytes
node_network_receive_bytes_total
node_network_receive_compressed_total
node_network_receive_drop_total
node_network_receive_errs_total
node_network_receive_fifo_total
node_network_receive_frame_total
node_network_receive_multicast_total
node_network_receive_packets_total
node_network_transmit_bytes_total
node_network_transmit_carrier_total
node_network_transmit_colls_total
node_network_transmit_compressed_total
node_network_transmit_drop_total
node_network_transmit_errs_total
node_network_transmit_fifo_total
node_network_transmit_packets_total
node_procs_blocked
node_procs_running
node_scrape_collector_duration_seconds
node_scrape_collector_success
process_cpu_seconds_total
process_max_fds
process_network_receive_bytes_total
process_network_transmit_bytes_total
process_open_fds
process_resident_memory_bytes
process_start_time_seconds
process_virtual_memory_bytes
process_virtual_memory_max_bytes
promhttp_metric_handler_errors_total
promhttp_metric_handler_requests_in_flight
promhttp_metric_handler_requests_total
scrape_duration_seconds
scrape_samples_post_metric_relabeling
scrape_samples_scraped
scrape_series_added
up
```

</details>

<details>
<summary><code>container-exporter</code> · 14 observed series names</summary>

```text
bookit_container_cpu_usage_seconds_total
bookit_container_io_read_bytes_total
bookit_container_io_write_bytes_total
bookit_container_last_seen_timestamp_seconds
bookit_container_memory_usage_bytes
bookit_container_network_receive_bytes_total
bookit_container_network_transmit_bytes_total
bookit_container_running
bookit_container_stats_available
scrape_duration_seconds
scrape_samples_post_metric_relabeling
scrape_samples_scraped
scrape_series_added
up
```

</details>

<details>
<summary><code>alertmanager</code> · 117 observed series names</summary>

```text
alertmanager_alerts
alertmanager_alerts_invalid_total
alertmanager_alerts_per_alert_limit
alertmanager_alerts_received_total
alertmanager_build_info
alertmanager_cluster_enabled
alertmanager_config_hash
alertmanager_config_last_reload_success_timestamp_seconds
alertmanager_config_last_reload_successful
alertmanager_dispatcher_aggregation_group_limit_reached_total
alertmanager_dispatcher_aggregation_groups
alertmanager_dispatcher_alert_processing_duration_seconds_count
alertmanager_dispatcher_alert_processing_duration_seconds_sum
alertmanager_http_concurrency_limit_exceeded_total
alertmanager_http_request_duration_seconds_bucket
alertmanager_http_request_duration_seconds_count
alertmanager_http_request_duration_seconds_sum
alertmanager_http_requests_in_flight
alertmanager_http_response_size_bytes_bucket
alertmanager_http_response_size_bytes_count
alertmanager_http_response_size_bytes_sum
alertmanager_inhibition_rules
alertmanager_integrations
alertmanager_marked_alerts
alertmanager_nflog_gc_duration_seconds_count
alertmanager_nflog_gc_duration_seconds_sum
alertmanager_nflog_gossip_messages_propagated_total
alertmanager_nflog_maintenance_errors_total
alertmanager_nflog_maintenance_total
alertmanager_nflog_queries_total
alertmanager_nflog_query_duration_seconds_bucket
alertmanager_nflog_query_duration_seconds_count
alertmanager_nflog_query_duration_seconds_sum
alertmanager_nflog_query_errors_total
alertmanager_nflog_snapshot_duration_seconds_count
alertmanager_nflog_snapshot_duration_seconds_sum
alertmanager_nflog_snapshot_size_bytes
alertmanager_notification_latency_seconds_bucket
alertmanager_notification_latency_seconds_count
alertmanager_notification_latency_seconds_sum
alertmanager_notification_requests_failed_total
alertmanager_notification_requests_total
alertmanager_notifications_failed_total
alertmanager_notifications_total
alertmanager_receivers
alertmanager_silences
alertmanager_silences_gc_duration_seconds_count
alertmanager_silences_gc_duration_seconds_sum
alertmanager_silences_gc_errors_total
alertmanager_silences_gossip_messages_propagated_total
alertmanager_silences_maintenance_errors_total
alertmanager_silences_maintenance_total
alertmanager_silences_matcher_compile_errors_total
alertmanager_silences_matcher_index_size
alertmanager_silences_queries_total
alertmanager_silences_query_duration_seconds_bucket
alertmanager_silences_query_duration_seconds_count
alertmanager_silences_query_duration_seconds_sum
alertmanager_silences_query_errors_total
alertmanager_silences_query_silences_scanned_total
alertmanager_silences_query_silences_skipped_total
alertmanager_silences_snapshot_duration_seconds_count
alertmanager_silences_snapshot_duration_seconds_sum
alertmanager_silences_snapshot_size_bytes
alertmanager_silences_state_size
alertmanager_silences_version_index_size
go_gc_duration_seconds
go_gc_duration_seconds_count
go_gc_duration_seconds_sum
go_gc_gogc_percent
go_gc_gomemlimit_bytes
go_goroutines
go_info
go_memstats_alloc_bytes
go_memstats_alloc_bytes_total
go_memstats_buck_hash_sys_bytes
go_memstats_frees_total
go_memstats_gc_sys_bytes
go_memstats_heap_alloc_bytes
go_memstats_heap_idle_bytes
go_memstats_heap_inuse_bytes
go_memstats_heap_objects
go_memstats_heap_released_bytes
go_memstats_heap_sys_bytes
go_memstats_last_gc_time_seconds
go_memstats_mallocs_total
go_memstats_mcache_inuse_bytes
go_memstats_mcache_sys_bytes
go_memstats_mspan_inuse_bytes
go_memstats_mspan_sys_bytes
go_memstats_next_gc_bytes
go_memstats_other_sys_bytes
go_memstats_stack_inuse_bytes
go_memstats_stack_sys_bytes
go_memstats_sys_bytes
go_sched_gomaxprocs_threads
go_threads
net_conntrack_dialer_conn_attempted_total
net_conntrack_dialer_conn_closed_total
net_conntrack_dialer_conn_established_total
net_conntrack_dialer_conn_failed_total
process_cpu_seconds_total
process_max_fds
process_network_receive_bytes_total
process_network_transmit_bytes_total
process_open_fds
process_resident_memory_bytes
process_start_time_seconds
process_virtual_memory_bytes
process_virtual_memory_max_bytes
promhttp_metric_handler_requests_in_flight
promhttp_metric_handler_requests_total
scrape_duration_seconds
scrape_samples_post_metric_relabeling
scrape_samples_scraped
scrape_series_added
up
```

</details>

<details>
<summary><code>blackbox</code> · 55 observed series names</summary>

```text
blackbox_exporter_build_info
blackbox_exporter_config_last_reload_success_timestamp_seconds
blackbox_exporter_config_last_reload_successful
blackbox_module_unknown_total
go_gc_duration_seconds
go_gc_duration_seconds_count
go_gc_duration_seconds_sum
go_gc_gogc_percent
go_gc_gomemlimit_bytes
go_goroutines
go_info
go_memstats_alloc_bytes
go_memstats_alloc_bytes_total
go_memstats_buck_hash_sys_bytes
go_memstats_frees_total
go_memstats_gc_sys_bytes
go_memstats_heap_alloc_bytes
go_memstats_heap_idle_bytes
go_memstats_heap_inuse_bytes
go_memstats_heap_objects
go_memstats_heap_released_bytes
go_memstats_heap_sys_bytes
go_memstats_last_gc_time_seconds
go_memstats_mallocs_total
go_memstats_mcache_inuse_bytes
go_memstats_mcache_sys_bytes
go_memstats_mspan_inuse_bytes
go_memstats_mspan_sys_bytes
go_memstats_next_gc_bytes
go_memstats_other_sys_bytes
go_memstats_stack_inuse_bytes
go_memstats_stack_sys_bytes
go_memstats_sys_bytes
go_sched_gomaxprocs_threads
go_threads
net_conntrack_dialer_conn_attempted_total
net_conntrack_dialer_conn_closed_total
net_conntrack_dialer_conn_established_total
net_conntrack_dialer_conn_failed_total
process_cpu_seconds_total
process_max_fds
process_network_receive_bytes_total
process_network_transmit_bytes_total
process_open_fds
process_resident_memory_bytes
process_start_time_seconds
process_virtual_memory_bytes
process_virtual_memory_max_bytes
promhttp_metric_handler_requests_in_flight
promhttp_metric_handler_requests_total
scrape_duration_seconds
scrape_samples_post_metric_relabeling
scrape_samples_scraped
scrape_series_added
up
```

</details>

<details>
<summary><code>prometheus</code> · 295 observed series names</summary>

```text
go_gc_cycles_automatic_gc_cycles_total
go_gc_cycles_forced_gc_cycles_total
go_gc_cycles_total_gc_cycles_total
go_gc_duration_seconds
go_gc_duration_seconds_count
go_gc_duration_seconds_sum
go_gc_gogc_percent
go_gc_gomemlimit_bytes
go_gc_heap_allocs_by_size_bytes_bucket
go_gc_heap_allocs_by_size_bytes_count
go_gc_heap_allocs_by_size_bytes_sum
go_gc_heap_allocs_bytes_total
go_gc_heap_allocs_objects_total
go_gc_heap_frees_by_size_bytes_bucket
go_gc_heap_frees_by_size_bytes_count
go_gc_heap_frees_by_size_bytes_sum
go_gc_heap_frees_bytes_total
go_gc_heap_frees_objects_total
go_gc_heap_goal_bytes
go_gc_heap_live_bytes
go_gc_heap_objects_objects
go_gc_heap_tiny_allocs_objects_total
go_gc_limiter_last_enabled_gc_cycle
go_gc_pauses_seconds_bucket
go_gc_pauses_seconds_count
go_gc_pauses_seconds_sum
go_gc_scan_globals_bytes
go_gc_scan_heap_bytes
go_gc_scan_stack_bytes
go_gc_scan_total_bytes
go_gc_stack_starting_size_bytes
go_goroutines
go_info
go_memstats_alloc_bytes
go_memstats_alloc_bytes_total
go_memstats_buck_hash_sys_bytes
go_memstats_frees_total
go_memstats_gc_sys_bytes
go_memstats_heap_alloc_bytes
go_memstats_heap_idle_bytes
go_memstats_heap_inuse_bytes
go_memstats_heap_objects
go_memstats_heap_released_bytes
go_memstats_heap_sys_bytes
go_memstats_last_gc_time_seconds
go_memstats_mallocs_total
go_memstats_mcache_inuse_bytes
go_memstats_mcache_sys_bytes
go_memstats_mspan_inuse_bytes
go_memstats_mspan_sys_bytes
go_memstats_next_gc_bytes
go_memstats_other_sys_bytes
go_memstats_stack_inuse_bytes
go_memstats_stack_sys_bytes
go_memstats_sys_bytes
go_sched_gomaxprocs_threads
go_sched_goroutines_goroutines
go_sched_latencies_seconds_bucket
go_sched_latencies_seconds_count
go_sched_latencies_seconds_sum
go_sched_pauses_stopping_gc_seconds_bucket
go_sched_pauses_stopping_gc_seconds_count
go_sched_pauses_stopping_gc_seconds_sum
go_sched_pauses_stopping_other_seconds_bucket
go_sched_pauses_stopping_other_seconds_count
go_sched_pauses_stopping_other_seconds_sum
go_sched_pauses_total_gc_seconds_bucket
go_sched_pauses_total_gc_seconds_count
go_sched_pauses_total_gc_seconds_sum
go_sched_pauses_total_other_seconds_bucket
go_sched_pauses_total_other_seconds_count
go_sched_pauses_total_other_seconds_sum
go_sync_mutex_wait_total_seconds_total
go_threads
net_conntrack_dialer_conn_attempted_total
net_conntrack_dialer_conn_closed_total
net_conntrack_dialer_conn_established_total
net_conntrack_dialer_conn_failed_total
net_conntrack_listener_conn_accepted_total
net_conntrack_listener_conn_closed_total
process_cpu_seconds_total
process_max_fds
process_network_receive_bytes_total
process_network_transmit_bytes_total
process_open_fds
process_resident_memory_bytes
process_start_time_seconds
process_virtual_memory_bytes
process_virtual_memory_max_bytes
prometheus_api_notification_active_subscribers
prometheus_api_notification_updates_dropped_total
prometheus_api_notification_updates_sent_total
prometheus_build_info
prometheus_config_last_reload_success_timestamp_seconds
prometheus_config_last_reload_successful
prometheus_engine_queries
prometheus_engine_queries_concurrent_max
prometheus_engine_query_duration_seconds
prometheus_engine_query_duration_seconds_count
prometheus_engine_query_duration_seconds_sum
prometheus_engine_query_log_enabled
prometheus_engine_query_log_failures_total
prometheus_engine_query_samples_total
prometheus_http_request_duration_seconds_bucket
prometheus_http_request_duration_seconds_count
prometheus_http_request_duration_seconds_sum
prometheus_http_requests_total
prometheus_http_response_size_bytes_bucket
prometheus_http_response_size_bytes_count
prometheus_http_response_size_bytes_sum
prometheus_notifications_alertmanagers_discovered
prometheus_notifications_dropped_total
prometheus_notifications_errors_total
prometheus_notifications_queue_capacity
prometheus_notifications_queue_length
prometheus_notifications_sent_total
prometheus_ready
prometheus_remote_read_handler_queries
prometheus_remote_storage_exemplars_in_total
prometheus_remote_storage_highest_timestamp_in_seconds
prometheus_remote_storage_histograms_in_total
prometheus_remote_storage_samples_in_total
prometheus_remote_storage_string_interner_zero_reference_releases_total
prometheus_rule_evaluation_duration_seconds
prometheus_rule_evaluation_duration_seconds_count
prometheus_rule_evaluation_duration_seconds_sum
prometheus_rule_evaluation_failures_total
prometheus_rule_evaluations_total
prometheus_rule_group_duration_seconds
prometheus_rule_group_duration_seconds_count
prometheus_rule_group_duration_seconds_sum
prometheus_rule_group_interval_seconds
prometheus_rule_group_iterations_missed_total
prometheus_rule_group_iterations_total
prometheus_rule_group_last_duration_seconds
prometheus_rule_group_last_evaluation_samples
prometheus_rule_group_last_evaluation_timestamp_seconds
prometheus_rule_group_last_restore_duration_seconds
prometheus_rule_group_last_rule_duration_sum_seconds
prometheus_rule_group_rules
prometheus_sd_azure_cache_hit_total
prometheus_sd_azure_failures_total
prometheus_sd_consul_rpc_duration_seconds
prometheus_sd_consul_rpc_duration_seconds_count
prometheus_sd_consul_rpc_duration_seconds_sum
prometheus_sd_consul_rpc_failures_total
prometheus_sd_discovered_targets
prometheus_sd_dns_lookup_failures_total
prometheus_sd_dns_lookups_total
prometheus_sd_failed_configs
prometheus_sd_file_read_errors_total
prometheus_sd_file_scan_duration_seconds
prometheus_sd_file_scan_duration_seconds_count
prometheus_sd_file_scan_duration_seconds_sum
prometheus_sd_file_watcher_errors_total
prometheus_sd_http_failures_total
prometheus_sd_kubernetes_events_total
prometheus_sd_kubernetes_failures_total
prometheus_sd_kuma_fetch_duration_seconds
prometheus_sd_kuma_fetch_duration_seconds_count
prometheus_sd_kuma_fetch_duration_seconds_sum
prometheus_sd_kuma_fetch_failures_total
prometheus_sd_kuma_fetch_skipped_updates_total
prometheus_sd_linode_failures_total
prometheus_sd_nomad_failures_total
prometheus_sd_received_updates_total
prometheus_sd_updates_delayed_total
prometheus_sd_updates_total
prometheus_target_interval_length_seconds
prometheus_target_interval_length_seconds_count
prometheus_target_interval_length_seconds_sum
prometheus_target_metadata_cache_bytes
prometheus_target_metadata_cache_entries
prometheus_target_scrape_pool_exceeded_label_limits_total
prometheus_target_scrape_pool_exceeded_target_limit_total
prometheus_target_scrape_pool_reloads_failed_total
prometheus_target_scrape_pool_reloads_total
prometheus_target_scrape_pool_symboltable_items
prometheus_target_scrape_pool_sync_total
prometheus_target_scrape_pool_target_limit
prometheus_target_scrape_pool_targets
prometheus_target_scrape_pools_failed_total
prometheus_target_scrape_pools_total
prometheus_target_scrapes_cache_flush_forced_total
prometheus_target_scrapes_exceeded_body_size_limit_total
prometheus_target_scrapes_exceeded_native_histogram_bucket_limit_total
prometheus_target_scrapes_exceeded_sample_limit_total
prometheus_target_scrapes_exemplar_out_of_order_total
prometheus_target_scrapes_sample_duplicate_timestamp_total
prometheus_target_scrapes_sample_out_of_bounds_total
prometheus_target_scrapes_sample_out_of_order_total
prometheus_target_sync_failed_total
prometheus_target_sync_length_seconds
prometheus_target_sync_length_seconds_count
prometheus_target_sync_length_seconds_sum
prometheus_template_text_expansion_failures_total
prometheus_template_text_expansions_total
prometheus_treecache_watcher_goroutines
prometheus_treecache_zookeeper_failures_total
prometheus_tsdb_blocks_loaded
prometheus_tsdb_checkpoint_creations_failed_total
prometheus_tsdb_checkpoint_creations_total
prometheus_tsdb_checkpoint_deletions_failed_total
prometheus_tsdb_checkpoint_deletions_total
prometheus_tsdb_clean_start
prometheus_tsdb_compaction_chunk_range_seconds_bucket
prometheus_tsdb_compaction_chunk_range_seconds_count
prometheus_tsdb_compaction_chunk_range_seconds_sum
prometheus_tsdb_compaction_chunk_samples_bucket
prometheus_tsdb_compaction_chunk_samples_count
prometheus_tsdb_compaction_chunk_samples_sum
prometheus_tsdb_compaction_chunk_size_bytes_bucket
prometheus_tsdb_compaction_chunk_size_bytes_count
prometheus_tsdb_compaction_chunk_size_bytes_sum
prometheus_tsdb_compaction_duration_seconds_bucket
prometheus_tsdb_compaction_duration_seconds_count
prometheus_tsdb_compaction_duration_seconds_sum
prometheus_tsdb_compaction_populating_block
prometheus_tsdb_compactions_failed_total
prometheus_tsdb_compactions_skipped_total
prometheus_tsdb_compactions_total
prometheus_tsdb_compactions_triggered_total
prometheus_tsdb_data_replay_duration_seconds
prometheus_tsdb_exemplar_exemplars_appended_total
prometheus_tsdb_exemplar_exemplars_in_storage
prometheus_tsdb_exemplar_last_exemplars_timestamp_seconds
prometheus_tsdb_exemplar_max_exemplars
prometheus_tsdb_exemplar_out_of_order_exemplars_total
prometheus_tsdb_exemplar_series_with_exemplars_in_storage
prometheus_tsdb_head_active_appenders
prometheus_tsdb_head_chunks
prometheus_tsdb_head_chunks_created_total
prometheus_tsdb_head_chunks_removed_total
prometheus_tsdb_head_chunks_storage_size_bytes
prometheus_tsdb_head_gc_duration_seconds_count
prometheus_tsdb_head_gc_duration_seconds_sum
prometheus_tsdb_head_max_time
prometheus_tsdb_head_max_time_seconds
prometheus_tsdb_head_min_time
prometheus_tsdb_head_min_time_seconds
prometheus_tsdb_head_out_of_order_samples_appended_total
prometheus_tsdb_head_samples_appended_total
prometheus_tsdb_head_series
prometheus_tsdb_head_series_created_total
prometheus_tsdb_head_series_not_found_total
prometheus_tsdb_head_series_removed_total
prometheus_tsdb_head_truncations_failed_total
prometheus_tsdb_head_truncations_total
prometheus_tsdb_isolation_high_watermark
prometheus_tsdb_isolation_low_watermark
prometheus_tsdb_lowest_timestamp
prometheus_tsdb_lowest_timestamp_seconds
prometheus_tsdb_mmap_chunk_corruptions_total
prometheus_tsdb_mmap_chunks_total
prometheus_tsdb_out_of_bound_samples_total
prometheus_tsdb_out_of_order_samples_total
prometheus_tsdb_reloads_failures_total
prometheus_tsdb_reloads_total
prometheus_tsdb_retention_limit_bytes
prometheus_tsdb_retention_limit_seconds
prometheus_tsdb_size_retentions_total
prometheus_tsdb_snapshot_replay_error_total
prometheus_tsdb_storage_blocks_bytes
prometheus_tsdb_symbol_table_size_bytes
prometheus_tsdb_time_retentions_total
prometheus_tsdb_tombstone_cleanup_seconds_bucket
prometheus_tsdb_tombstone_cleanup_seconds_count
prometheus_tsdb_tombstone_cleanup_seconds_sum
prometheus_tsdb_too_old_samples_total
prometheus_tsdb_vertical_compactions_total
prometheus_tsdb_wal_completed_pages_total
prometheus_tsdb_wal_corruptions_total
prometheus_tsdb_wal_fsync_duration_seconds
prometheus_tsdb_wal_fsync_duration_seconds_count
prometheus_tsdb_wal_fsync_duration_seconds_sum
prometheus_tsdb_wal_page_flushes_total
prometheus_tsdb_wal_record_bytes_saved_total
prometheus_tsdb_wal_record_part_writes_total
prometheus_tsdb_wal_record_parts_bytes_written_total
prometheus_tsdb_wal_segment_current
prometheus_tsdb_wal_storage_size_bytes
prometheus_tsdb_wal_truncate_duration_seconds_count
prometheus_tsdb_wal_truncate_duration_seconds_sum
prometheus_tsdb_wal_truncations_failed_total
prometheus_tsdb_wal_truncations_total
prometheus_tsdb_wal_writes_failed_total
prometheus_web_federation_errors_total
prometheus_web_federation_warnings_total
promhttp_metric_handler_requests_in_flight
promhttp_metric_handler_requests_total
scrape_duration_seconds
scrape_samples_post_metric_relabeling
scrape_samples_scraped
scrape_series_added
up
```

</details>

The final retention period still applies to historical samples already stored in an existing Prometheus volume.
