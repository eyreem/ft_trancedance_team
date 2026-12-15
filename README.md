*This project has been created as part of the 42 curriculum by memahamo, yofouzi, aschalh, hlamhans.*

# BookIt Campus

## Description

BookIt Campus is a room booking website for a campus. Approved students can see what is free, then book a seat in a shared study room or a whole meeting room. Staff manage the rooms, the accounts and the bookings.

### Key features

- Registration with administrator approval. Three roles: student, moderator and administrator.
- Room catalog with search, filters, sorting and pagination.
- Weekly availability in campus time (Africa/Casablanca). Meeting rooms are booked for 1 hour and study rooms for 4 hours. Administrators set daily and weekly limits per student and room type.
- Live updates with Socket.IO, booking history, notifications and a personal activity dashboard.
- Admin dashboard with statistics, date ranges and report export.
- Room photo and PDF upload. Room import and export in CSV and JSON.
- Public API with API keys, rate limits and Swagger documentation.
- English, French and Arabic (right to left), several colour themes, desktop and mobile layouts.
- Privacy Policy and Terms of Service pages.
- Monitoring, a status page, automatic backups and a restore procedure.

## Instructions

### Prerequisites

| Tool | Notes |
| --- | --- |
| Docker | Docker Engine or Docker Desktop, running. |
| Docker Compose v2 | A recent version that supports `up --wait-timeout`. |
| GNU Make | Runs the project commands. |
| Google Chrome | Latest stable version. It is the reference browser. |
| A free port | `4430` by default, for HTTPS. |
| Internet access | To download the Docker images on the first `make`. |
| OpenSSL (optional) | To generate passwords. |

You do not need Node.js or PostgreSQL on your machine. The containers build BookIt with Node.js 22.23.4 and run PostgreSQL 16.

### Start BookIt

Open a terminal in the project folder.

1. Run `make`. The first time, it creates a private `.env` file from [.env.example](.env.example) and stops.
2. Fill in the empty values in `.env`:

   | Setting | What to put |
   | --- | --- |
   | `POSTGRES_PASSWORD` | A strong database password. |
   | `DATABASE_URL` | Replace `PASSWORD` with the same database password. URL-encode special characters. |
   | `INITIAL_ADMIN_EMAIL` | The email of the first administrator. |
   | `INITIAL_ADMIN_PASSWORD` | The password of the first administrator: 8 to 72 UTF-8 bytes. |
   | `GRAFANA_ADMIN_PASSWORD` | At least 16 characters, different from `GRAFANA_ADMIN_USER`. |
   | `POSTGRES_EXPORTER_PASSWORD` | At least 16 characters, different from `POSTGRES_PASSWORD`. |
   | `HTTPS_PORT` | Keep `4430`, or choose a free port. |

   To generate a password, run `openssl rand -hex 24`. Keep `.env` private and never commit it.

3. Run `make` again. It builds and starts all services, waits until they are healthy, then prints the BookIt address.

At startup, the backend updates the database schema, adds the default rooms and sample data, and creates the first administrator if there is none.

Good to know:

- The database keeps the password from its first start. To start over with a new password, run `make fclean`. This deletes the data.
- If you change `POSTGRES_USER` or `POSTGRES_DB`, change `DATABASE_URL` too.
- After a code change, run `make` again to rebuild.

### Open BookIt

| Page | Address |
| --- | --- |
| BookIt | <https://localhost:4430/> |
| API documentation (Swagger) | <https://localhost:4430/campus-api/api/docs> |
| System status | <https://localhost:4430/status> |
| Grafana | <https://localhost:4430/grafana/> |
| Backend liveness | <https://localhost:4430/campus-api/health> |
| Backend readiness | <https://localhost:4430/campus-api/health/ready> |

Use your own port if you changed `HTTPS_PORT`. Only Caddy opens a port on the machine: it serves the frontend and forwards API and Socket.IO requests to the backend, which talks to the database on the private Docker network.

Caddy uses a local HTTPS certificate, so the browser shows a warning the first time. Accept the warning, or trust the certificate on the machine.

### Quick tour

1. Sign in as the first administrator and make a room available under **Rooms**.
2. In another browser session, register a student. Approve the student under **Users**.
3. Sign in as the student, choose a free slot, select **Review reservation** and confirm.
4. Open **My Bookings** to see or cancel the booking. Cancelling less than 30 minutes before the start blocks the student from new bookings for that day (campus time).

### Commands

| Command | What it does |
| --- | --- |
| `make` | Build and start everything. |
| `make ps` | Show all containers and their state. |
| `make logs` | Follow the backend logs. |
| `make clean` | Stop and remove the containers. The data is kept. |
| `make fclean` | Remove the containers, the built images and the volumes. The database and the recovery data are deleted. |
| `make re` | Run `make fclean`, then `make`. |
| `make backup` | Make a backup now. |
| `make backups` | List the backups. |
| `make restore BACKUP=<name>` | Restore one backup into a separate recovery database. |

## Monitoring and alerts

| Part | What it does |
| --- | --- |
| Health checks | `/campus-api/health` answers when the backend runs. `/campus-api/health/ready` also queries PostgreSQL and returns HTTP 503 if that fails. |
| Status page | `/status` shows the state of each service. It still works when the API is down. Missing or old data shows as **Unknown**. |
| Prometheus | Collects data from 5 targets every 15 seconds: backend request times, PostgreSQL Exporter (connection, open connections, database size) and Blackbox probes (homepage, API readiness, reservation reads). |
| Grafana | Two ready dashboards in the **BookIt** folder (see below). |
| Alerts | Two rules, checked every 15 seconds: API readiness and PostgreSQL connection. Each one fires after 45 seconds of failure or missing data. |

Grafana dashboards:

- **BookIt Application Monitoring:** API readiness, HTTP requests per second and P95 response time.
- **BookIt Database Monitoring:** PostgreSQL connection, open connections and database size.

Sign in to Grafana with `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD`, then change the password. Use Viewer accounts for daily use. Grafana always asks for a login and works only over HTTPS. The alerts are under **Alerting → Alert rules → Data source-managed → bookit**. Prometheus and the exporters cannot be reached from outside Docker.

## Backups and recovery

- **Automatic backups:** the first backup runs when the backend is ready, then one every 24 hours. The 7 newest are kept. Change this with `BACKUP_INTERVAL_SECONDS` and `BACKUP_KEEP` in `.env`.
- **Where they are:** in the `.bookit-backups` folder of the project (`BOOKIT_BACKUP_DIR` changes it). `make clean` keeps them. Room photos and PDFs are stored in the database, so every backup includes them.
- **Restore:** `make restore` checks the backup (SHA-256), restores it into a separate recovery database and prints the number of users, rooms and reservations. The live database is not changed. The recovery volume must be empty. To restore again, first delete the old recovery volume with `docker volume rm bookit_recovery_data`.

Check the restored data before you use it in place of the live database, and keep the old database volume so you can go back.

### Monitoring and recovery demo

For a quick demo, set `BACKUP_INTERVAL_SECONDS=60` in `.env` and run `make`. Set it back to `86400` after the demo.

1. Open the homepage and `/status`. The four services are **Operational**.
2. Open `/grafana/` in a private window: it asks for a login. Sign in, then open both BookIt dashboards and the **bookit** alert rules.
3. Sign in to BookIt, browse the rooms and book one. Wait about 30 seconds, then look at the request rate, P95 time and database charts.
4. Stop the backend. `/status` shows the problem, and in Grafana the `BackendUnavailable` alert goes from Pending to Firing. Start the backend again: the alert clears and the status is back to Operational.

   ```sh
   docker compose stop backend
   docker compose start backend
   ```

5. Run `make backups` to see the automatic backups. Run `make backup`, then `make backups` again to see the new one.
6. Run `make restore BACKUP=<name>` and compare the printed numbers of users, rooms and reservations with BookIt.

## Team Information

| Member | 42 login | Role | Responsibilities |
| --- | --- | --- | --- |
| Meryem Mahamou | memahamo | Project Manager, developer | Planning, coordination, admin frontend, shared components and styles, and database and platform logic with aschalh. |
| Youssef Fouzi | yofouzi | Product Owner, developer | Product priorities, student and public pages, authentication screens, monitoring and backups. |
| Assia Chalh | aschalh | Technical Lead, developer | Architecture, authentication, permissions, the public API, notifications, and database and platform logic with memahamo. |
| Hamza Lamhansal | hlamhans | Developer | Realtime, analytics and file upload services. |

## Project Management

- **Task split:** work was divided by area: admin frontend, student frontend, authentication and API, bookings and realtime. Later, the database, rooms and booking part moved to memahamo and aschalh, who maintain it now.
- **Tools:** GitHub branches and pull requests. Each change was described and reviewed in a pull request before it was merged into `main`.
- **Communication:** WhatsApp and Discord every day, and regular meetings at the 1337 campus.

## Technical Stack

| Part | Technology | Why |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Bootstrap 5 | Reusable components, type checking, responsive grid with right-to-left support. |
| Backend | NestJS, TypeScript | Clear modules, guards for permissions, input validation and generated API documentation. |
| Realtime | Socket.IO | Reconnection handling and server push over the same HTTPS address. |
| Database | PostgreSQL | Transactions enforce capacity and quotas, and PostgreSQL exclusion constraints protect against overlapping reservations. |
| ORM | Prisma | Typed queries and versioned migrations. |
| Security | bcrypt, server sessions in HttpOnly cookies | Passwords are salted and hashed. Sessions can be revoked. |
| Deployment | Docker Compose, Caddy | One command starts the stack, and Caddy serves it over HTTPS. |
| Monitoring | Prometheus, Grafana, Blackbox and PostgreSQL Exporter | Metrics, probes, alert rules and dashboards. |

## Database Schema

The schema is in [backend/prisma/schema.prisma](backend/prisma/schema.prisma) and the migrations are in [backend/migrations](backend/migrations). IDs are UUIDs created by Prisma and stored as `text` in PostgreSQL, like the foreign keys that point to them.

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
| Languages, themes, responsive design | EN, FR, AR, right to left | memahamo, yofouzi |
| Legal pages | Privacy Policy and Terms of Service | yofouzi, memahamo |
| Monitoring and recovery | Metrics, alerts, status page, backups | yofouzi |

## Modules

Major = 2 points, Minor = 1 point.

| Module | Type | Pts | Why we chose it and how it works | Members |
| --- | --- | --- | --- | --- |
| Frontend and backend frameworks | Major | 2 | React gives reusable views for the student and admin workspaces. NestJS splits the API by feature and keeps validation and permissions in one place. | memahamo, yofouzi, aschalh, hlamhans |
| Realtime features | Major | 2 | Availability must stay current: Socket.IO broadcasts changes and handles reconnection. | hlamhans |
| Public API | Major | 2 | Lets authorized campus tools use room data. Scoped keys, rate limits and Swagger cover five routes under `/api/public`: `GET /rooms`, `GET /rooms/:id`, `POST /rooms`, `PUT /rooms/:id` and `DELETE /rooms/:id`. | aschalh |
| Advanced permissions | Major | 2 | A campus needs roles: user management, role guards and views per role. | aschalh, memahamo |
| Advanced analytics dashboard | Major | 2 | Shows how rooms are used: interactive daily bar chart, status pie chart, occupancy rate, live refresh, date range and room filters, CSV export per room. | hlamhans, memahamo |
| ORM | Minor | 1 | Prisma keeps queries typed in the booking and account services and applies versioned migrations. | aschalh, memahamo |
| Notification system | Minor | 1 | In-app notifications tell students and staff about changes, such as a booking confirmed or cancelled, or a room or account updated. Notifications can be marked as read. | aschalh, yofouzi, memahamo |
| Advanced search | Minor | 1 | Text search, type and capacity filters, sorting, pagination. | yofouzi, memahamo, aschalh |
| Custom design system | Minor | 1 | Shared colours, type and spacing scale, icons, and more than 10 components in `frontend/src/components`. | memahamo |
| Multiple languages | Minor | 1 | English, French and Arabic, with a language switcher. | memahamo, yofouzi |
| Right-to-left languages | Minor | 1 | The whole layout is mirrored for Arabic. | memahamo, yofouzi |
| Additional browsers | Minor | 1 | Student and admin workflows tested in Firefox and Edge, as well as Chrome. Versions and limitations are listed below. | memahamo |
| Data import and export | Minor | 1 | CSV and JSON, checked before import, bulk import. | memahamo, aschalh |
| User activity analytics | Minor | 1 | Students see their booking patterns and recent activity. Staff can open the same report for each user. | hlamhans, memahamo, yofouzi |
| File upload and management | Minor | 1 | PNG, JPEG and PDF, checked in the browser and on the server, protected access, preview, progress, delete. | hlamhans, memahamo |
| Monitoring with Prometheus and Grafana | Major | 2 | To run the app safely: exporters, dashboards, alert rules, Grafana with login. | yofouzi |
| Health checks, status page and backups | Minor | 1 | To detect failures and recover data: health endpoints, status page, automatic backups, restore procedure. | yofouzi |

**Total: 23 points** (6 Major × 2 + 11 Minor × 1). The subject requires 14 validated points and gives up to 5 bonus points for extra validated modules.

"User activity analytics" is the User Management minor module "User activity analytics and insights dashboard" (§IV.3).

### Browser support

Google Chrome is the reference browser. The team also tested on Linux (headless) with Chrome 159, Edge 159 and Firefox 162. The tests covered accounts and approval, booking and cancellation, administration, notifications and live updates, import and export, photo and PDF uploads, themes, the three languages (with Arabic right to left) and screen widths from 390 to 1366 px.

Known limitations:

- Each browser must accept or trust the local HTTPS certificate.
- The date picker and file chooser look different in each browser, and their language follows the browser settings.
- Safari was not tested.

## Individual Contributions

- **memahamo:** administration pages and layout, shared components and design scale, themes and Arabic layout, admin translations, moderator role, room available hours, permanent room deletion, booking limits, public API demo page. Maintains the database (schema, migrations, seed) and platform logic with aschalh.
- **yofouzi:** public, authentication and student pages, student API integration, routing, monitoring, status page, backups and disaster recovery.
- **aschalh:** NestJS setup, registration, login and sessions, account approval and suspension, roles, admin user management, notifications, public API, keys, rate limiting, OpenAPI documentation, security hardening. Maintains the database and platform logic with memahamo.
- **hlamhans:** Socket.IO and live updates, campus and user analytics, private room files. Also wrote the first version of the rooms and booking models, later taken over by memahamo and aschalh.

### Challenges and solutions

- **Two students booking the same slot (memahamo, aschalh).** Booking locks the student and the room in a transaction before checking limits and capacity. PostgreSQL exclusion constraints block overlapping confirmed meeting-room bookings and overlapping confirmed bookings by the same student.
- **Keeping availability current (hlamhans, yofouzi, memahamo).** The backend sends campus changes through Socket.IO, and the frontend reloads the affected views from the API.
- **Safe recovery (yofouzi).** A restore goes into a separate PostgreSQL volume, so the team can check the data before using it.

## Resources

- 42 `ft_transcendence` subject, version 21.2. Chapter IV defines the modules and Chapter VI the README requirements.
- [React](https://react.dev/), [React Router](https://reactrouter.com/), [Bootstrap](https://getbootstrap.com/docs/5.3/)
- [NestJS](https://docs.nestjs.com/), [Prisma](https://www.prisma.io/docs), [PostgreSQL](https://www.postgresql.org/docs/)
- [Socket.IO](https://socket.io/docs/v4/), [Caddy](https://caddyserver.com/docs/), [Docker Compose](https://docs.docker.com/compose/)
- [Prometheus](https://prometheus.io/docs/), [Grafana](https://grafana.com/docs/)
- [MDN Web Docs](https://developer.mozilla.org/), [OWASP Cheat Sheets](https://cheatsheetseries.owasp.org/)
- [Student guide](frontend/src/assets/rooms/student-guide.pdf)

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

- **Checking this README** against Chapter VI of the subject.
- **Explaining the subject:** when a point of the subject was unclear, ChatGPT helped us understand what it required before we built it.
- **Checking the code against the subject:** we went through the mandatory requirements and each claimed module, and used ChatGPT to check that every point is implemented in the code.
