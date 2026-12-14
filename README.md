*This project has been created as part of the 42 curriculum by memahamo, yofouzi, aschalh, hlamhans.*

# BookIt Campus

## Description

BookIt is a web application for reserving study rooms and meeting rooms on a campus. Approved students check availability and reserve a time slot. Administrators manage rooms, accounts and reservations. Several people can use it at the same time and see changes live.

### Key features

- Account registration with administrator approval; Student, Moderator and Administrator roles.
- Room catalog with search, filters, sorting and pagination.
- Weekly availability in the Africa/Casablanca time zone, with one-hour meeting-room bookings and four-hour study-room bookings. Administrators set daily and weekly booking counts per student and room type.
- Live updates and notifications over Socket.IO.
- Admin dashboard with statistics, date ranges and report export.
- Room photo and PDF upload, CSV/JSON import and export.
- Secured public API with API keys, rate limiting and Swagger documentation.
- English, French and Arabic (right-to-left), several color themes, desktop and mobile layouts.
- Privacy Policy and Terms of Service pages.
- Monitoring, status page, scheduled backups and a recovery procedure.

## Instructions

### Prerequisites

- Git, a running Docker Engine or Docker Desktop, Docker Compose v2 with `up --wait` support, and GNU Make. Check availability with `docker info`, `docker compose version`, and `make --version`.
- A current version of Google Chrome for evaluation and an available host port. The default is `4430`.
- Docker builds the frontend and backend with Node.js 22.23.4 and runs PostgreSQL 16. OpenSSL is optional for generating passwords locally.

### Start BookIt

1. Obtain a checkout of the repository and enter its root, where `Makefile` and `compose.yaml` are located.
2. Create a private root `.env`.

   ```sh
   (umask 077; cp -n .env.example .env)
   ```

3. Edit `.env`. Set `POSTGRES_PASSWORD` and replace `PASSWORD` in `DATABASE_URL` with the same value. URL-encode special characters in the URL. Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` for a fresh database. The initial administrator password must have at least 8 characters. Give `GRAFANA_ADMIN_PASSWORD` and `POSTGRES_EXPORTER_PASSWORD` separate passwords of at least 16 characters. Run `openssl rand -hex 24` once for each password you want to generate. Change `HTTPS_PORT` if the default is already in use. Keep `.env` private. An existing PostgreSQL volume retains its initialized credentials.
4. Run `make`. Compose builds the application images, starts the services and waits for health checks. At startup, the backend applies Prisma migrations, runs the seed and bootstraps the initial administrator on a fresh deployment. If `.env` is missing, `make` creates it and pauses startup so you can fill it in.

### Open and use BookIt

| Entry point | Default URL |
| --- | --- |
| BookIt | <https://localhost:4430/> |
| API documentation | <https://localhost:4430/campus-api/api/docs> |
| Public system status | <https://localhost:4430/status> |
| Grafana | <https://localhost:4430/grafana/> |
| Backend liveness | <https://localhost:4430/campus-api/health> |
| Backend readiness | <https://localhost:4430/campus-api/health/ready> |

Open the HTTPS URL printed by `make` after the deployment is healthy. Sign in with the initial administrator, make a room available, register a student in a separate browser session, and approve the student under **Admin → Users**. As the approved student, choose a free slot from the room calendar, confirm the reservation and check **My Bookings**. Only one host port is published: `HTTPS_PORT` (4430 by default). The Compose backend and database are reachable through the Compose networks.

These URLs use the existing Caddy local CA. Trust the CA on the evaluation machine to use HTTPS without browser warnings. The public certificate is available at `/data/caddy/pki/authorities/local/root.crt` in the frontend container. Use `docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt ./bookit-local-ca.crt` to extract it and `curl --cacert ./bookit-local-ca.crt` for CLI requests.

The frontend uses Vite only to build `dist` inside Docker. Caddy serves those files and forwards API and Socket.IO requests. After frontend changes, run `make` to rebuild. When dependencies are installed locally, `npm run build` from `frontend/` also checks TypeScript and builds the frontend.

### Day-to-day commands

| Command | Purpose |
| --- | --- |
| `make ps` / `make status` | Show active services or all Compose containers. |
| `make logs` | Follow backend logs. |
| `make clean` | Stop and remove the Compose containers while preserving named volumes. |
| `make fclean` / `make re` | Delete the Compose volumes, including the application database and recovery data. `make re` then rebuilds the project. |

## Monitoring and alerts

Prometheus scrapes five targets every 15 seconds. The backend exports one HTTP duration histogram. PostgreSQL Exporter supplies connection status, open connections and database size. Blackbox Exporter checks the HTTPS homepage, API readiness and reservation reads. The public status page uses those three probe results plus PostgreSQL connectivity. It stays reachable during an API outage and shows missing or stale measurements as Unknown.

Grafana automatically provisions the Prometheus datasource and two dashboards in the **BookIt** folder.

| Dashboard | Panels |
| --- | --- |
| BookIt Application Monitoring | API readiness, HTTP requests per second and P95 response latency. |
| BookIt Database Monitoring | PostgreSQL connectivity, open connections and database size. |

Sign in with `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD` after first startup. Rotate the initial password in Grafana and update the stored deployment secret. Use Viewer accounts for routine access. Grafana requires authentication over Caddy HTTPS and uses secure cookies. Prometheus, the exporters and the private metrics listeners have no published host ports.

Prometheus evaluates two rules every 15 seconds. API readiness and PostgreSQL connectivity each alert after 45 seconds of failure or missing measurements. In Grafana, go to **Alerting → Alert rules** and expand **Data source-managed → bookit** to see their states.

```sh
docker compose exec -T prometheus promtool check config /etc/prometheus/prometheus.yml
docker compose exec -T prometheus wget -qO- http://localhost:9090/api/v1/alerts
```

## Backups and recovery

A first backup runs automatically after the database and application are ready. Backups then run every 24 hours and the worker keeps the last seven successful archives. In an isolated demo use a shorter `BACKUP_INTERVAL_SECONDS` and adjust `BACKUP_KEEP` if needed. The host backup directory defaults to `.bookit-backups`. Use `make backups` or `docker compose logs backup` to check backup activity. `make clean` stops and removes the Compose containers and keeps the volumes and backup archives. Room uploads are PostgreSQL records and are included in each archive.

```sh
make backup
make backups
make restore BACKUP=ARCHIVE_NAME_FROM_MAKE_BACKUPS
```

Recovery creates an isolated PostgreSQL cluster in the Compose recovery volume. It accepts one explicit archive and requires an empty destination. Verify the restored data before considering any cutover. For verification, cutover, rollback and retention, see [Disaster recovery](docs/disaster-recovery.md). See the [DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md) for configuration and queries.

## Evaluation checklist

Use a disposable Compose project for the outage and recovery drill. Create a separate private environment file with new credentials, an unused HTTPS port such as `HTTPS_PORT=18443`, and a dedicated `BOOKIT_BACKUP_DIR=./.bookit-backups-devops-demo`. Set `BACKUP_INTERVAL_SECONDS=60` for the demonstration.

```sh
(umask 077; cp -n .env.example .env.devops-demo)
# Fill the demo settings in .env.devops-demo before continuing.
demo="docker compose --env-file .env.devops-demo -p bookit-devops-demo -f compose.yaml"
make -o .env COMPOSE="$demo" all
make COMPOSE="$demo" status
```

Use a fresh project name and backup directory for each recovery rehearsal. Run the following with the same project name and environment. See the [DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md) for exact commands.

1. Open the HTTPS homepage and `/status`. Confirm the four service checks are operational. Inspect the five Prometheus targets.
2. Open `/grafana/` in a private browser window and confirm it requires sign-in. After signing in, open both BookIt dashboards and expand the **bookit** group under **Alerting → Alert rules → Data source-managed**.
3. Sign in to BookIt, browse rooms and create a reservation. Allow at least two 15-second scrapes. Inspect the HTTP rate, P95 latency and database metrics.
4. Stop the isolated backend. Check `/status` and watch `BackendUnavailable` go from Pending to Firing in Grafana. Start the backend again and confirm the alert clears and status returns to Operational.
5. Use `make COMPOSE="$demo" backups` to observe two automatically published archives, then run `make COMPOSE="$demo" backup` and list the new archive.
6. Restore an archive into the isolated recovery volume and compare users, rooms, reservations and uploaded files with the source fixture.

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
- GitHub branches and pull requests tracked work across feature areas. The team used pull request descriptions and diffs to communicate proposed changes and review them before merging into `main`.
- The team used WhatsApp and Discord for day-to-day communication and met regularly in person at the 1337 campus.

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
| Monitoring | Prometheus, Grafana, Blackbox and PostgreSQL Exporter | Internal metrics and probes, alert rules and dashboards. |

## Database Schema

The schema is in [backend/prisma/schema.prisma](backend/prisma/schema.prisma) and its migrations in [backend/migrations](backend/migrations). Prisma generates UUID strings for the entity IDs, and PostgreSQL stores those IDs and their foreign keys as `text`.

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
| User | id (text), email (unique text), passwordHash (text), role (enum), status (enum) | Accounts and permissions. |
| Session | id (text), userId (text FK), tokenHash (unique text), expiresAt (timestamp) | Logged-in sessions. |
| ApiKey | id (text), userId (nullable text FK), keyHash (unique text), scopes (text[]), revokedAt (timestamp) | Public API access. |
| Room | id (text), name (text), type (enum), capacity (int), availableHours (int[]), image / pdf (bytea) | Bookable rooms and their files. |
| Booking | id (text), userId (nullable text FK), roomId (text FK), apiKeyId (nullable text FK), startsAt / endsAt (timestamptz), status (enum) | Reservations and their history. |
| Notification | id (text), userId (text FK), type (text), data (jsonb), isRead (boolean) | Messages for each user. |
| BookingLimits | id (int, single row), daily (int), weekly (int) | Booking limits set by the administrator. |
| RateLimitBucket | key (text), startedAt (timestamptz), count (int) | Request rate limiting. |

## Features List

| Feature | Description | Members |
| --- | --- | --- |
| Authentication and accounts | Registration, login, approval, suspension, roles | aschalh (API), yofouzi and memahamo (screens) |
| Room management | Create, edit, disable, delete, available hours | memahamo, aschalh |
| Booking | Weekly availability, booking review and confirmation, cancellation, booking history and limits per room type | yofouzi (student), memahamo, aschalh |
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
| Public API | Major | 2 | Lets other tools use room data: Scoped API keys, rate limiting, and Swagger for five operations under `/api/public`: list rooms, read one room, create, update and delete. | aschalh |
| Advanced permissions | Major | 2 | A campus needs roles: user management, role guards and views per role. | aschalh, memahamo |
| Advanced analytics dashboard | Major | 2 | Shows how rooms are used: interactive daily bar chart, status pie chart, occupancy rate, live refresh, date range and room filters, CSV export of per-room figures. | hlamhans, memahamo |
| ORM | Minor | 1 | Prisma for typed access and migrations. | aschalh, memahamo |
| Notification system | Minor | 1 | Users are told about creations, updates and deletions that concern them. | aschalh, yofouzi, memahamo |
| Advanced search | Minor | 1 | Text search, type and capacity filters, sorting, pagination. | yofouzi, memahamo, aschalh |
| Custom design system | Minor | 1 | Shared colors, type and spacing scale, icons, and more than 10 components in `frontend/src/components`. | memahamo |
| Multiple languages | Minor | 1 | English, French, Arabic with a language switcher. | memahamo, yofouzi |
| Right-to-left languages | Minor | 1 | The whole layout is mirrored for Arabic. | memahamo, yofouzi |
| Additional browsers | Minor | 1 | Exercises student and admin workflows in Firefox and Edge, alongside Chrome. The browser versions and limitations are listed below. | memahamo |
| Data import and export | Minor | 1 | CSV and JSON, validation before import, bulk import. | memahamo, aschalh |
| User activity analytics | Minor | 1 | Per-user activity and insights. | hlamhans, memahamo, yofouzi |
| File upload and management | Minor | 1 | PNG, JPEG and PDF, checked in browser and server, protected access, preview, progress, delete. | hlamhans, memahamo |
| Monitoring with Prometheus and Grafana | Major | 2 | Operate the application: exporters, dashboards, alert rules, authenticated Grafana. | yofouzi |
| Health checks, status page and backups | Minor | 1 | Detect failures and recover data: health endpoints, status page, scheduled backups, restore procedure. | yofouzi |

The team claims 23 module points (6 × 2 + 11 × 1). The subject requires 14 validated points and awards up to 5 bonus points for additional validated modules. User activity analytics is the User Management minor module "User activity analytics and insights dashboard" (§IV.3): each student sees their weekly activity, and administrators see the same data per user.

### Browser support

Google Chrome is the reference browser. The main journeys were run automatically with Google Chrome 159, Microsoft Edge 159 and Mozilla Firefox 162 on Linux: accounts and approval, booking and cancellation, administration, notifications and live updates, room import and export, photo and PDF uploads, themes, English, French and Arabic (right-to-left), and layouts from 390 to 1366 px.

Known limitations:

- The local HTTPS certificate must be accepted or trusted in each browser.
- The date picker and file chooser use each browser's own appearance, and their language follows the browser settings.
- Tests were automated in headless mode. Safari was not tested.

## Individual Contributions

- **memahamo:** administration pages and layout, shared components and design scale, themes and Arabic layout, admin translations, moderator role, room available hours, permanent room deletion, booking limits, public API demo page; current maintenance of the database (schema, migrations, seed) and platform logic with aschalh.
- **yofouzi:** public, authentication and student pages, student API integration, routing, monitoring, status page, backups and disaster recovery.
- **aschalh:** NestJS setup, registration, login and sessions, account approval and suspension, roles, admin user management, notifications, public API, keys, rate limiting, OpenAPI documentation, security hardening; current maintenance of the database and platform logic with memahamo.
- **hlamhans:** Socket.IO and live updates, campus and user analytics, private room files; also wrote the first version of the rooms and booking models, since taken over by memahamo and aschalh.

### Implementation challenges

- **Booking concurrency (memahamo, aschalh).** Booking creation locks the student and the room inside a transaction before checking limits and capacity. PostgreSQL exclusion constraints prevent overlapping confirmed meeting-room bookings and overlapping confirmed bookings for the same student.
- **Keeping availability current (hlamhans, yofouzi, memahamo).** The backend publishes campus changes through Socket.IO, and the frontend refreshes the affected views from the API.
- **Preserving booking data during recovery (yofouzi).** The restore worker loads an archive into a separate PostgreSQL volume so the team can inspect the recovered records before a cutover. [Disaster recovery](docs/disaster-recovery.md)

## Resources

- [React](https://react.dev/), [React Router](https://reactrouter.com/), [Bootstrap](https://getbootstrap.com/docs/5.3/)
- [NestJS](https://docs.nestjs.com/), [Prisma](https://www.prisma.io/docs), [PostgreSQL](https://www.postgresql.org/docs/)
- [Socket.IO](https://socket.io/docs/v4/), [Caddy](https://caddyserver.com/docs/), [Docker Compose](https://docs.docker.com/compose/)
- [Prometheus](https://prometheus.io/docs/), [Grafana](https://grafana.com/docs/)
- [MDN Web Docs](https://developer.mozilla.org/), [OWASP Cheat Sheets](https://cheatsheetseries.owasp.org/)
- Project documents: [API contract](docs/API_CONTRACT.md), [DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md), [Disaster recovery](docs/disaster-recovery.md), [Student guide](frontend/src/assets/rooms/student-guide.pdf)

### AI use

The team used ChatGPT and Codex for BookIt development and documentation. For the student frontend, AI helped refine React pages and connect authentication, room and booking screens to the NestJS API. For DevOps, AI helped review the Makefile and Docker Compose configuration and document monitoring, alerts, backups and recovery. For this README, Codex compared the document against Chapter VI of the v21.2 subject and checked its setup instructions, database fields and repository links against the code.
