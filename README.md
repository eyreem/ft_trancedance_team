*This project has been created as part of the 42 curriculum by memahamo, yofouzi, aschalh, hlamhans.*

# BookIt Campus

## Description

BookIt is a web application for reserving study rooms and meeting rooms on a campus. Students find a free hour and book it; administrators manage rooms, accounts and reservations. Several people can use it at the same time and see changes live.

Key features:

- Account registration with administrator approval; Student, Moderator and Administrator roles.
- Room catalog with search, filters, sorting and pagination.
- Hourly booking (study room 4 hours, meeting room 1 hour) with daily and weekly limits that the administrator can change.
- Live updates and notifications over Socket.IO.
- Admin dashboard with statistics, date ranges and report export.
- Room photo and PDF upload, CSV/JSON import and export.
- Secured public API with API keys, rate limiting and Swagger documentation.
- English, French and Arabic (right-to-left), several color themes, desktop and mobile layouts.
- Privacy Policy and Terms of Service pages.
- Monitoring, status page, scheduled backups and a recovery procedure.

## Instructions

### Prerequisites and start

Use Docker with Docker Compose v2 and GNU Make. Create a private root `.env` from the example and edit it before the first launch. Compose uses the files in `devops/env/` to pass each service the settings it needs.

```sh
(umask 077; cp -n .env.example .env)
openssl rand -hex 24   # run once for each password you need
# edit .env: fill every empty value and put the database password in DATABASE_URL
make
```

`.env.example` contains no passwords. If `.env` is missing, `make` creates it and stops so you can fill it. Set `INITIAL_ADMIN_EMAIL` and an `INITIAL_ADMIN_PASSWORD` of at least 8 characters for a fresh database. Set `GRAFANA_ADMIN_PASSWORD` and `POSTGRES_EXPORTER_PASSWORD` to separate generated values of at least 16 characters. Set a strong `POSTGRES_PASSWORD` and use the same value in `DATABASE_URL`. An existing PostgreSQL volume keeps its original credentials. Keep `.env` private.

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

## Team Information

| Member | 42 login | Role | Responsibilities |
| --- | --- | --- | --- |
| Meryem Mahamou | memahamo | Project Manager, developer | Planning and coordination; administration frontend, shared components and styles; database and platform logic (shared with aschalh). |
| Youssef Fouzi | yofouzi | Product Owner, developer | Product priorities; student, public and authentication frontend; monitoring and backups. |
| Assia Chalh | aschalh | Technical Lead, developer | Architecture decisions; authentication, permissions, public API and notifications; database and platform logic (shared with memahamo). |
| Hamza Lamhansal | hlamhans | Developer | Realtime, analytics and file upload services. |

## Project Management

- Work was split by area (administration frontend, student frontend, authentication and API, bookings and realtime).
- During the project, the database, rooms and booking part was reassigned to memahamo and aschalh, who maintain it now.
- Each area was developed on its own Git branch and merged into `main` through GitHub pull requests.
- Commit history shows the contributions of every member.

## Technical Stack

| Part | Technology | Why |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Bootstrap 5 | Reusable components, type checking, responsive grid with right-to-left support. |
| Backend | NestJS, TypeScript | Clear modules, guards for permissions, input validation and generated API documentation. |
| Realtime | Socket.IO | Reconnection handling and server push over the same HTTPS entry point. |
| Database | PostgreSQL | Bookings need relations, transactions and constraints so that two users cannot take the same slot. |
| ORM | Prisma | Typed queries and versioned migrations. |
| Security | bcrypt, server sessions in HttpOnly cookies | Passwords are salted and hashed; sessions can be revoked. |
| Deployment | Docker Compose, Caddy | One command starts everything; Caddy serves HTTPS. |
| Monitoring | Prometheus, Alertmanager, Grafana | Metrics, alerts and dashboards. |

## Database Schema

The schema is in [backend/prisma/schema.prisma](backend/prisma/schema.prisma) and its migrations in [backend/migrations](backend/migrations).

```mermaid
erDiagram
    User ||--o{ Session : has
    User |o--o{ ApiKey : creates
    User |o--o{ Booking : makes
    User ||--o{ Notification : receives
    Room ||--o{ Booking : receives
    ApiKey |o--o{ Booking : creates
```

| Table | Key fields (type) | Purpose |
| --- | --- | --- |
| User | id (uuid), email (unique text), passwordHash (text), role (enum), status (enum) | Accounts and permissions. |
| Session | id (uuid), userId (FK), tokenHash (unique text), expiresAt (timestamp) | Logged-in sessions. |
| ApiKey | id (uuid), userId (FK), keyHash (unique text), scopes (text[]), revokedAt (timestamp) | Public API access. |
| Room | id (uuid), name (text), type (enum), capacity (int), availableHours (int[]), image / pdf (bytes) | Bookable rooms and their files. |
| Booking | id (uuid), userId (FK), roomId (FK), startsAt / endsAt (timestamptz), status (enum) | Reservations and their history. |
| Notification | id (uuid), userId (FK), type (text), data (json), isRead (boolean) | Messages for each user. |
| BookingLimits | id (int, single row), daily (int), weekly (int) | Booking limits set by the administrator. |
| RateLimitBucket | key (text), startedAt (timestamp), count (int) | Request rate limiting. |

## Features List

| Feature | Description | Members |
| --- | --- | --- |
| Authentication and accounts | Registration, login, approval, suspension, roles | aschalh (API), yofouzi and memahamo (screens) |
| Room management | Create, edit, disable, delete, available hours | memahamo, aschalh |
| Booking | Availability, reservation, cancellation, limits | yofouzi (student), memahamo, aschalh |
| Live updates and notifications | Changes appear without reloading | hlamhans (realtime), aschalh (notifications), yofouzi and memahamo (screens) |
| Dashboard and activity | Statistics, charts, date range, export | hlamhans (API), memahamo (screens), yofouzi (student activity) |
| Files, import and export | Room photo and PDF, CSV and JSON | hlamhans (files), memahamo and aschalh (import and export) |
| Public API | Keys, scopes, rate limit, documentation, demo page | aschalh, memahamo (demo and key screens) |
| Languages, themes, responsive design | EN, FR, AR, right-to-left | memahamo, yofouzi |
| Legal pages | Privacy Policy and Terms of Service | yofouzi, memahamo |
| Monitoring and recovery | Metrics, alerts, status page, backups | yofouzi |

## Modules

Major = 2 points, Minor = 1 point.

| Module | Type | Pts | Why we chose it and how it works | Members |
| --- | --- | --- | --- | --- |
| Frontend and backend frameworks | Major | 2 | A maintainable base: React and NestJS. | all |
| Realtime features | Major | 2 | Availability must stay current: Socket.IO broadcasts changes and handles reconnection. | hlamhans |
| Public API | Major | 2 | Lets other tools use room data: API key, rate limit, Swagger, GET/POST/PUT/DELETE under `/api/public`. | aschalh |
| Advanced permissions | Major | 2 | A campus needs roles: user management, role guards and views per role. | aschalh, memahamo |
| Advanced analytics dashboard | Major | 2 | Shows how rooms are used: interactive daily bar chart, status pie chart, room utilization, live refresh, date range, CSV/JSON export. | hlamhans, memahamo |
| ORM | Minor | 1 | Prisma for typed access and migrations. | aschalh, memahamo |
| Notification system | Minor | 1 | Users are told about creations, updates and deletions that concern them. | aschalh, yofouzi, memahamo |
| Advanced search | Minor | 1 | Text search, type and capacity filters, sorting, pagination. | yofouzi, memahamo, aschalh |
| Custom design system | Minor | 1 | Shared colors, type and spacing scale, icons, and more than 10 components in `frontend/src/components`. | memahamo |
| Multiple languages | Minor | 1 | English, French, Arabic with a language switcher. | memahamo, yofouzi |
| Right-to-left languages | Minor | 1 | The whole layout is mirrored for Arabic. | memahamo, yofouzi |
| Additional browsers | Minor | 1 | See Browser support below. | memahamo |
| Data import and export | Minor | 1 | CSV and JSON, validation before import, bulk import. | memahamo, aschalh |
| User activity analytics | Minor | 1 | Per-user activity and insights. | hlamhans, memahamo, yofouzi |
| File upload and management | Minor | 1 | PNG, JPEG and PDF, checked in browser and server, protected access, preview, progress, delete. | hlamhans, memahamo |
| Monitoring with Prometheus and Grafana | Major | 2 | Operate the application: exporters, dashboards, alert rules, authenticated Grafana. | yofouzi |
| Health checks, status page and backups | Minor | 1 | Detect failures and recover data: health endpoints, status page, scheduled backups, restore procedure. | yofouzi |

**Total: 6 Major (12) + 11 Minor (11) = 23 points** (14 required).

### Browser support

Chrome is the reference browser. The main journeys (public pages, administrator pages, room creation with photo, CSV import, student booking, Arabic mobile layout) were run automatically in Firefox 159 and WebKit 27 (the engine of Safari) on Linux.

Known limitations:

- The local HTTPS certificate must be accepted or trusted in each browser.
- The date picker and file chooser use each browser's own appearance, and their language follows the browser settings.
- WebKit was tested on Linux, not in Safari on macOS.
- WebKit reports requests interrupted by a full page navigation as "access control checks" errors.

## Individual Contributions

- **memahamo:** administration pages and layout, shared components and design scale, themes and Arabic layout, admin translations, moderator role, room available hours, permanent room deletion, booking limits, public API demo page; current maintenance of the database (schema, migrations, seed) and platform logic with aschalh.
- **yofouzi:** public, authentication and student pages, student API integration, routing, monitoring, status page, backups and disaster recovery.
- **aschalh:** NestJS setup, registration, login and sessions, account approval and suspension, roles, admin user management, notifications, public API, keys, rate limiting, OpenAPI documentation, security hardening; current maintenance of the database and platform logic with memahamo.
- **hlamhans:** Socket.IO and live updates, campus and user analytics, private room files; also wrote the first version of the rooms and booking models, since taken over by memahamo and aschalh.

Challenges and how they were solved:

- Two users booking the same slot: database constraints and transactions.
- Keeping screens current: the server announces changes over Socket.IO and the page reloads its data.
- Browser console messages on expected errors: the web client receives the real status in an `X-BookIt-Status` header (see [API contract](docs/API_CONTRACT.md)).

## Resources

- [React](https://react.dev/), [React Router](https://reactrouter.com/), [Bootstrap](https://getbootstrap.com/docs/5.3/)
- [NestJS](https://docs.nestjs.com/), [Prisma](https://www.prisma.io/docs), [PostgreSQL](https://www.postgresql.org/docs/)
- [Socket.IO](https://socket.io/docs/v4/), [Caddy](https://caddyserver.com/docs/), [Docker Compose](https://docs.docker.com/compose/)
- [Prometheus](https://prometheus.io/docs/), [Grafana](https://grafana.com/docs/)
- [MDN Web Docs](https://developer.mozilla.org/), [OWASP Cheat Sheets](https://cheatsheetseries.owasp.org/)
- Project documents: [API contract](docs/API_CONTRACT.md), [DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md), [Disaster recovery](docs/disaster-recovery.md), [Student guide](frontend/src/assets/rooms/student-guide.pdf)
