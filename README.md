*This project has been created as part of the 42 curriculum by memahamo, yofouzi, aschalh, hlamhans.*

# BookIt Campus

## Description

BookIt Campus lets approved students reserve a seat in a shared study room or book a meeting room for exclusive use. Students can see current availability before booking, and campus staff can manage room schedules, accounts and reservations.

### Key features

- Account registration with administrator approval and role-based access for students, moderators and administrators.
- Room catalog with search, filters, sorting and pagination.
- Weekly availability in the Africa/Casablanca time zone, with one-hour meeting-room bookings and four-hour study-room bookings. Administrators set daily and weekly booking counts per student and room type.
- Live availability updates over Socket.IO, plus booking history, notifications and a personal activity dashboard.
- Admin dashboard with statistics, date ranges and report export.
- Room photo and PDF upload, CSV/JSON import and export.
- Secured public API with API keys, rate limiting and Swagger documentation.
- English, French and Arabic (right-to-left), several color themes, desktop and mobile layouts.
- Privacy Policy and Terms of Service pages.
- Monitoring, status page, scheduled backups and a recovery procedure.

## Instructions

### Prerequisites

- Git, a running Docker Engine or Docker Desktop, the Docker Compose v2 plugin with `up --wait` and `--wait-timeout` support, and GNU Make. Check the installation with `docker info`, `docker compose version` and `make --version`.
- Access to the repository and the container registries used by Compose, the latest stable Google Chrome for evaluation, and an available host port (default `4430`).
- Optional local OpenSSL for generating passwords. The Dockerfiles install dependencies and build BookIt with Node.js 22.23.4. Compose runs PostgreSQL 16.

### Start BookIt

1. Clone the repository and enter the project root.

   ```sh
   git clone https://github.com/eyreem/ft_trancedance_team.git
   cd ft_trancedance_team
   ```
2. Create a private root `.env`.

   ```sh
   (umask 077; cp -n .env.example .env)
   ```

3. Fill in the required values in `.env`. Run `openssl rand -hex 24` separately for each password you want to generate.

   | Setting | Value to supply |
   | --- | --- |
   | `POSTGRES_PASSWORD` | Use a strong database password. An existing PostgreSQL volume retains the credentials from its initialization. |
   | `DATABASE_URL` | Replace `PASSWORD` with the same database password, URL-encoded if it contains special characters. If you change `POSTGRES_USER` or `POSTGRES_DB`, update the URL to match. |
   | `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` | Use a valid email address and a password of 8–72 UTF-8 bytes. These settings bootstrap an administrator when there is no approved administrator. |
   | `GRAFANA_ADMIN_PASSWORD` | Use a password of at least 16 characters that differs from `GRAFANA_ADMIN_USER`. |
   | `POSTGRES_EXPORTER_PASSWORD` | Use a password of at least 16 characters that differs from `POSTGRES_PASSWORD`. |
   | `HTTPS_PORT` | Keep `4430` or select an unused port. |

   Keep `.env` private. The committed template is [`.env.example`](.env.example).

4. Build and start the stack.

   ```sh
   make
   ```

   Compose builds the images and waits for the configured health checks. During backend startup, Prisma applies migrations, the seed runs, and the backend checks whether it needs to bootstrap the initial administrator. If `.env` is missing when you run `make`, the Makefile creates it and exits so you can fill in the settings before running `make` again.

### Open and use BookIt

| Entry point | Default URL |
| --- | --- |
| BookIt | <https://localhost:4430/> |
| API documentation | <https://localhost:4430/campus-api/api/docs> |
| Public system status | <https://localhost:4430/status> |
| Grafana | <https://localhost:4430/grafana/> |
| Backend liveness | <https://localhost:4430/campus-api/health> |
| Backend readiness | <https://localhost:4430/campus-api/health/ready> |

Open the HTTPS URL printed by `make`. Caddy publishes the HTTPS port, while the backend and database communicate over the Compose network. For local HTTPS, copy the public Caddy CA certificate from the container and trust it on the evaluation machine. A command-line readiness check can use the certificate directly. Use the port set in `.env` if you changed it.

```sh
docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt ./bookit-local-ca.crt
curl --cacert ./bookit-local-ca.crt https://localhost:4430/campus-api/health/ready
```

1. Sign in with the initial administrator and make a room available under **Rooms**.
2. Register a student in a separate browser session, then approve the student under **Users** in the admin workspace.
3. Sign in as the approved student, choose a free slot, select **Review reservation**, and confirm the booking.
4. Open **My Bookings** to view or cancel the reservation. Cancelling less than 30 minutes before its start blocks the student from making new bookings for the reservation’s scheduled date in campus time.

The frontend build runs TypeScript checks and uses Vite to produce `dist`. Caddy serves those files and forwards API and Socket.IO requests. After frontend changes, run `make` to rebuild. With local dependencies installed, `npm run build` from `frontend/` runs the same checks and build.

### Day-to-day commands

| Command | Purpose |
| --- | --- |
| `make ps` / `make status` | Show active services or all Compose containers. |
| `make logs` | Follow backend logs. |
| `make clean` | Stop and remove the Compose containers while preserving named volumes. |
| `make fclean` / `make re` | Delete the Compose volumes, including the application database and recovery data. `make re` then rebuilds the project. |

## Monitoring and alerts

Backend liveness reports whether NestJS can answer. Readiness also runs a PostgreSQL query and returns HTTP 503 if that check fails. The separate status service reads Prometheus measurements and remains reachable through Caddy when the API is down. It shows missing or stale measurements as **Unknown**.

Prometheus scrapes five targets every 15 seconds. The backend exposes an HTTP duration histogram. PostgreSQL Exporter provides connectivity, open connections and database size. Blackbox Exporter probes the HTTPS homepage, API readiness and reservation reads.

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

On a fresh deployment, the backup worker creates the first archive after the backend is ready. By default it then backs up the database every 24 hours and keeps the seven most recent successful archives. In an isolated demo use a shorter `BACKUP_INTERVAL_SECONDS` and adjust `BACKUP_KEEP` if needed. The host backup directory defaults to `.bookit-backups`. Use `make backups` or `docker compose logs backup` to check backup activity. `make clean` stops and removes the Compose containers and keeps the volumes and backup archives. Room uploads are PostgreSQL records and are included in each archive.

```sh
make backup
make backups
make restore BACKUP=ARCHIVE_NAME_FROM_MAKE_BACKUPS
```

Recovery creates an isolated PostgreSQL cluster in the Compose recovery volume. It accepts one explicit archive and requires an empty destination. Verify the restored data before considering any cutover. For verification, cutover, rollback and retention, see [Disaster recovery](docs/disaster-recovery.md). See the [DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md) for configuration and queries.

### Monitoring and recovery demo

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
4. Stop the isolated backend. Check `/status` and watch `BackendUnavailable` go from Pending to Firing in Grafana. Restart the backend and confirm the alert clears and status returns to Operational.

   ```sh
   docker compose --env-file .env.devops-demo -p bookit-devops-demo stop backend
   # Observe the status page and Grafana before starting the backend again.
   docker compose --env-file .env.devops-demo -p bookit-devops-demo start backend
   ```
5. Use `make COMPOSE="$demo" backups` to observe two automatically published archives, then run `make COMPOSE="$demo" backup` and list the new archive.
6. Restore an archive into the isolated recovery volume and compare users, rooms, reservations and uploaded files with the source fixture.

## Team Information

| Member | 42 login | Role | Responsibilities |
| --- | --- | --- | --- |
| Meryem Mahamou | memahamo | Project Manager, developer | Planning, coordination, admin frontend, shared components and styles, and database and platform logic with aschalh. |
| Youssef Fouzi | yofouzi | Product Owner, developer | Product priorities, student and public pages, authentication screens, monitoring and backups. |
| Assia Chalh | aschalh | Technical Lead, developer | Architecture, authentication, permissions, the public API, notifications, and database and platform logic with memahamo. |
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
| Database | PostgreSQL | Transactions enforce capacity and quotas, and PostgreSQL exclusion constraints protect against overlapping reservations. |
| ORM | Prisma | Typed queries and versioned migrations. |
| Security | bcrypt, server sessions in HttpOnly cookies | Passwords are salted and hashed. Sessions can be revoked. |
| Deployment | Docker Compose, Caddy | Compose starts the stack in one command and Caddy serves it over HTTPS. |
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
| Frontend and backend frameworks | Major | 2 | React provides reusable views for the student and admin workspaces. NestJS separates the API by feature and centralizes validation and permissions. | memahamo, yofouzi, aschalh, hlamhans |
| Realtime features | Major | 2 | Availability must stay current: Socket.IO broadcasts changes and handles reconnection. | hlamhans |
| Public API | Major | 2 | Lets authorized campus tools integrate with room data. Scoped keys, rate limits and Swagger cover five routes under `/api/public`: `GET /rooms`, `GET /rooms/:id`, `POST /rooms`, `PUT /rooms/:id`, and `DELETE /rooms/:id`. | aschalh |
| Advanced permissions | Major | 2 | A campus needs roles: user management, role guards and views per role. | aschalh, memahamo |
| Advanced analytics dashboard | Major | 2 | Shows how rooms are used: interactive daily bar chart, status pie chart, occupancy rate, live refresh, date range and room filters, CSV export of per-room figures. | hlamhans, memahamo |
| ORM | Minor | 1 | Prisma keeps queries typed across booking and account services and applies versioned schema migrations. | aschalh, memahamo |
| Notification system | Minor | 1 | In-app notifications tell students and staff about relevant changes, such as booking confirmation or cancellation and room or account updates. The UI supports read state. | aschalh, yofouzi, memahamo |
| Advanced search | Minor | 1 | Text search, type and capacity filters, sorting, pagination. | yofouzi, memahamo, aschalh |
| Custom design system | Minor | 1 | Shared colors, type and spacing scale, icons, and more than 10 components in `frontend/src/components`. | memahamo |
| Multiple languages | Minor | 1 | English, French, Arabic with a language switcher. | memahamo, yofouzi |
| Right-to-left languages | Minor | 1 | The whole layout is mirrored for Arabic. | memahamo, yofouzi |
| Additional browsers | Minor | 1 | Exercises student and admin workflows in Firefox and Edge, alongside Chrome. The browser versions and limitations are listed below. | memahamo |
| Data import and export | Minor | 1 | CSV and JSON, validation before import, bulk import. | memahamo, aschalh |
| User activity analytics | Minor | 1 | Students can see reservation patterns and recent activity. Staff can open the corresponding per-user report. | hlamhans, memahamo, yofouzi |
| File upload and management | Minor | 1 | PNG, JPEG and PDF, checked in browser and server, protected access, preview, progress, delete. | hlamhans, memahamo |
| Monitoring with Prometheus and Grafana | Major | 2 | Operate the application: exporters, dashboards, alert rules, authenticated Grafana. | yofouzi |
| Health checks, status page and backups | Minor | 1 | Detect failures and recover data: health endpoints, status page, scheduled backups, restore procedure. | yofouzi |

The team claims 23 module points (6 × 2 + 11 × 1). The subject requires 14 validated points and awards up to 5 bonus points for additional validated modules. User activity analytics is the User Management minor module "User activity analytics and insights dashboard" (§IV.3): each student sees their weekly activity, and administrators see the same data per user.

### Browser support

Google Chrome is the reference browser. The team's recorded headless Linux checks used Google Chrome 159, Microsoft Edge 159 and Mozilla Firefox 162. Covered journeys include accounts and approval, booking and cancellation, administration, notifications and live updates, room import and export, photo and PDF uploads, theme switching, English, French and Arabic (right-to-left), and viewport widths from 390 to 1366 px.

Known limitations:

- The local HTTPS certificate must be accepted or trusted in each browser.
- The date picker and file chooser use each browser's own appearance, and their language follows the browser settings.
- Safari is outside the documented test coverage.

## Individual Contributions

- **memahamo:** administration pages and layout, shared components and design scale, themes and Arabic layout, admin translations, moderator role, room available hours, permanent room deletion, booking limits, public API demo page, and current maintenance of the database (schema, migrations, seed) and platform logic with aschalh.
- **yofouzi:** public, authentication and student pages, student API integration, routing, monitoring, status page, backups and disaster recovery.
- **aschalh:** NestJS setup, registration, login and sessions, account approval and suspension, roles, admin user management, notifications, public API, keys, rate limiting, OpenAPI documentation, security hardening, and current maintenance of the database and platform logic with memahamo.
- **hlamhans:** Socket.IO and live updates, campus and user analytics, and private room files. Also wrote the first version of the rooms and booking models, since taken over by memahamo and aschalh.

### Implementation challenges

- **Booking concurrency (memahamo, aschalh).** Booking creation locks the student and the room inside a transaction before checking limits and capacity. PostgreSQL exclusion constraints prevent overlapping confirmed meeting-room bookings and overlapping confirmed bookings for the same student.
- **Keeping availability current (hlamhans, yofouzi, memahamo).** The backend publishes campus changes through Socket.IO, and the frontend refreshes the affected views from the API.
- **Preserving booking data during recovery (yofouzi).** The restore worker loads an archive into a separate PostgreSQL volume so the team can inspect the recovered records before a cutover. [Disaster recovery](docs/disaster-recovery.md)

## Resources

- 42 `ft_transcendence` subject, version 21.2. Chapter IV defines the modules and Chapter VI defines the README requirements.
- [React](https://react.dev/), [React Router](https://reactrouter.com/), [Bootstrap](https://getbootstrap.com/docs/5.3/)
- [NestJS](https://docs.nestjs.com/), [Prisma](https://www.prisma.io/docs), [PostgreSQL](https://www.postgresql.org/docs/)
- [Socket.IO](https://socket.io/docs/v4/), [Caddy](https://caddyserver.com/docs/), [Docker Compose](https://docs.docker.com/compose/)
- [Prometheus](https://prometheus.io/docs/), [Grafana](https://grafana.com/docs/)
- [MDN Web Docs](https://developer.mozilla.org/), [OWASP Cheat Sheets](https://cheatsheetseries.owasp.org/)
- [API contract](docs/API_CONTRACT.md), [DevOps study guide](docs/DEVOPS_STUDY_GUIDE.md), [Disaster recovery](docs/disaster-recovery.md), [Student guide](frontend/src/assets/rooms/student-guide.pdf)

### AI use

The team used AI mainly for two things: **testing** and **design inspiration**. AI results were treated as suggestions. A team member reviewed and tested each one before it was kept.

#### Testing (main use)

AI tools, mainly Claude Code driving real browsers through Playwright, tested BookIt on a separate copy of the full stack. They checked:

- **User journeys** in Chrome, Firefox and WebKit: registration and approval, booking and cancellation, live updates, photo and PDF uploads, room import and export, English, French and Arabic, and screen widths from 390 to 1366 px.
- **Several users at the same time**, for example 30 students booking the same slot at once. Exactly one succeeded.
- **Permissions:** every API endpoint as a guest, a student, a moderator and an administrator.
- **Security:** attempts to reuse or forge session and connection identifiers, malformed input, and fake or oversized files.
- **DevOps:** stopping the backend and the database to check the status page and alerts, then restoring a backup and comparing it with the original data.
- **The subject:** the mandatory requirements and each claimed module.

This helped us find hidden problems that manual testing had missed, especially in security, for example:

- **Live connections:** anyone who knew a live connection's identifier could read its updates while it was still connecting. Now every request on a connection must carry the login cookie that opened it.
- **Photo preview:** opening a room photo printed errors in the browser console. The security header on room files was adjusted.
- **Protections already in place:** the tests also confirmed several of them. JavaScript cannot read the login cookie, Socket.IO identifiers are refused as a login, and simultaneous bookings never produce a double booking.

The tests also reported smaller issues, such as some unusual input that caused server errors, for the team to fix.

#### Design inspiration

AI helped us explore ideas for page layouts, colour palettes and the structure of the student and administration screens. We used these ideas as starting points and built the final design ourselves, in the shared components ([frontend/src/components](frontend/src/components)) and themes ([frontend/src/theme](frontend/src/theme)).

#### Other uses

ChatGPT and Codex helped in smaller ways:

- **checking this README:** against Chapter VI of the subject.
- **Explaining the subject:** when a point of the subject was unclear, ChatGPT helped us understand what it required before we built it.
- **Checking the code against the subject:** we went through the mandatory requirements and each claimed module, and used ChatGPT to check that every point is implemented in the code.
