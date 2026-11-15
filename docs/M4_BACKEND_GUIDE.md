# M4 backend guide: NestJS, Express, PostgreSQL and Prisma

## Scope and technology

This change implements M4 issues **#54–#66 and #69**: database setup, room administration, availability, bookings, concurrency protection, search, transfers and automated tests. Issues **#67 and #68** involve M5 events/analytics and remain outside this independent M4 work. M3 continues to own authentication and account administration.

The repository already used NestJS with Express and Prisma with PostgreSQL. There was no Fastify application to replace. `main.ts` now selects `ExpressAdapter` explicitly. The supplied planning PDFs described an older Express/Sequelize proposal; this implementation uses **NestJS + Express + Prisma + PostgreSQL**.

| Tool | Responsibility |
| --- | --- |
| NestJS | Controllers, dependency injection, guards, validation and modules. |
| Express | HTTP requests, responses, cookies and file uploads underneath NestJS. |
| Prisma | Typed queries, transactions and migration history. |
| PostgreSQL 16 | Persistent data, constraints and row locks. |

## Start the application

For Docker development, install Docker with Compose and run from the repository root:

```sh
make
make seed
```

`make` creates `.env` from the root example if missing. Edit it for your environment. Compose starts PostgreSQL, waits for health, installs locked backend packages, generates Prisma Client, applies pending migrations and starts NestJS in watch mode.

API: `http://localhost:3000`. Swagger: `http://localhost:3000/api`. Existing frontend: `http://localhost:5174`. API routes have no `/api` prefix; `/api` is documentation.

`make clean` stops containers and retains data. `make fclean` removes volumes including database data; use it only for an intentional local reset. This is a development stack, not a production HTTPS deployment.

For a backend running directly on your computer, use Node.js 22.13+ or a supported newer LTS and a running PostgreSQL instance. Create `bookit_db`, then:

```sh
cd backend
cp .env.example .env
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run start:dev
```

Set the database credentials in `backend/.env`. Use `localhost` for a host-run backend; the Compose database hostname is `db`. Node loads `.env` in the provided commands; already-exported environment variables take precedence. For compiled execution: `npm run build`, then `npm run start:prod`.

No user passwords are seeded. Register an account and use the existing M3 approval/admin workflow. The seed creates only three fictional rooms. Optional Observe monitoring starts only when both Observe credentials are present.

## Follow one request

1. Express receives a request and NestJS selects the controller.
2. `SessionGuard` reads the `sid` cookie and loads the current user.
3. Account-status and role guards check approval and permissions.
4. DTO validation rejects malformed or unexpected fields.
5. The controller delegates to a service.
6. The service applies business rules and uses Prisma to query PostgreSQL.
7. NestJS sends JSON; the existing exception filter formats errors.

User IDs and roles for booking ownership come from the authenticated session. A client cannot reserve on behalf of another user by adding `userId` to the request body.

## Read the code in this order

| File under `backend/` | Purpose |
| --- | --- |
| `src/main.ts`, `src/app.setup.ts` | Explicit Express startup; CORS, validation, errors and Swagger. |
| `src/app.module.ts` | Registers controllers and services. |
| `src/prisma.service.ts` | One application Prisma client with startup/shutdown cleanup. |
| `prisma/schema.prisma`, `prisma.config.ts` | Data models and migration/seed configuration. |
| `src/rooms/rooms.controller.ts` | Room HTTP endpoints. |
| `src/rooms/rooms.service.ts` | Visibility, room changes and combined search. |
| `src/rooms/room-input.dto.ts`, `room-query.dto.ts` | Input constraints and allowed query fields. |
| `src/rooms/room-transfer.service.ts` | Validated atomic JSON/CSV import and export. |
| `src/bookings/bookings.controller.ts` | Booking HTTP endpoints. |
| `src/bookings/bookings.service.ts` | Ownership, row locks, booking limits and cancellation. |
| `src/bookings/booking-time.ts`, `clock.service.ts` | UTC instants, Casablanca display and testable current time. |
| `test/bookings.e2e-spec.ts`, `room-management.e2e-spec.ts` | Real HTTP and PostgreSQL tests. |

## Data model and migrations

`Room`: UUID `id`, `name`, `type` (`study`/`meeting`), positive integer `capacity`, `location`, `active` (default true), and `equipment` (string array, default empty).

`Booking`: UUID `id`, `userId`, `roomId`, `startsAt`, `endsAt`, `status` (`confirmed`/`cancelled`), `createdAt`, nullable `cancelledAt`. Timestamps use PostgreSQL `timestamptz(3)`; responses serialize UTC timestamps. A user has many bookings and a room has many bookings. Room deletion is restricted by the foreign key; the API disables rooms instead of deleting records.

The additive migration `20261115210000_add_bookings_and_room_equipment` preserves existing tables and adds:

- Room equipment and the Booking table with foreign keys.
- A check that end time is exactly 60 minutes after start time.
- A check that the start is aligned to a UTC hour.
- A unique partial index on `(roomId, startsAt)` **only where status is confirmed**.
- Indexes supporting room availability and user booking counts.

The partial index is custom SQL: Prisma's ordinary unique model declaration cannot express this predicate. Preserve the SQL migration. Historical cancelled bookings may share a slot, but only one confirmed booking may occupy it.

`db:generate` generates the client; `db:deploy` applies committed SQL; `db:status` reports migration state. None of these commands seeds data automatically. `db:seed` inserts missing fixed demo IDs and does not overwrite edits. It refuses production mode. Never rewrite an already-applied migration; add a new one.

## HTTP endpoints

All room/booking endpoints require a valid, approved session. Unauthenticated requests return 401; disallowed roles/statuses return 403.

| Method and path | Access and behavior |
| --- | --- |
| `GET /ready` | Public database readiness: 200 when connected, 503 on failure. |
| `GET /rooms` | Array ordered by name/ID; students see active rooms, admins see all. |
| `GET /rooms/:id` | One visible room, otherwise 404. |
| `GET /rooms/search` | Combined filters; returns `{items,total,page,pageSize}`. |
| `POST /rooms` | Admin creates a validated room (201). |
| `PATCH /rooms/:id` | Admin edits supplied fields; `active:false` disables. |
| `DELETE /rooms/:id` | Admin soft-disable; returns the retained room (200). |
| `GET /rooms/:id/availability?date=YYYY-MM-DD` | Hourly slots for that Casablanca calendar date. |
| `POST /rooms/import` | Admin imports JSON body or multipart `file` (201). |
| `GET /rooms/export?format=json` | Admin downloads all rooms; `csv` also supported. |
| `POST /bookings` | Approved student creates one booking (201). |
| `GET /bookings` | Students' own bookings; admins can query all. Paginated. |
| `PATCH /bookings/:id/cancel` | Owner or admin cancels before start (200). |

Room creation requires `name`, `type`, `capacity`, `location`; `active` and `equipment` are optional. Names and locations are trimmed. Name length: 1–120; location: 1–200; capacity: integer 1–1000; equipment: at most 20 unique strings, each 1–50 characters. Unknown fields and null values are rejected. Updates validate supplied fields using the same rules.

Room search: `q` searches name/location; `type`, `minCapacity`, `location`, and comma-separated `equipment` combine with AND. Equipment requires all named items. Text search is case-insensitive; equipment matching is exact and case-sensitive. Admins may filter `active=true|false`. Students may not request inactive rooms. `sort=name|capacity|location`, `order=asc|desc`, `page=1`, `pageSize=20` (max 100). Ties use ID ascending, making pagination deterministic for an unchanged dataset. Concurrent edits can still move records between separate page requests.

Booking list: `roomId`, admin-only other `userId`, `status=confirmed|cancelled`, `period=all|upcoming|current|past`, `from`, `to`, `page`, `pageSize`. `from` is inclusive and `to` exclusive on start time. Times need `Z` or an explicit offset; `from < to`. Upcoming means start > now; current means start <= now < end; past means end <= now. Status is an independent filter: add `status=confirmed` when needed. Results include the room and sort by start then ID.

## Booking rules and concurrency

A booking body contains only:

```json
{"roomId":"ROOM_UUID","startsAt":"2026-04-20T09:00:00+01:00"}
```

This historical timestamp illustrates format only; real requests must use a future slot. Prefer sending an exact `startsAt` returned by availability.

- Only approved students may create bookings. The service rereads approval inside the transaction.
- A slot starts on a full hour and lasts exactly 60 elapsed minutes.
- Start must be strictly after now and at most 14 × 24 hours ahead, inclusive at the upper boundary.
- A student may have at most two confirmed bookings whose start is still in the future.
- A room must exist and be active.
- Cancellation is allowed only strictly before start. Repeating an already-successful cancellation returns the same cancelled record.
- Owners cannot view/cancel another student's booking; the response is 404. Admins can cancel future bookings.
- Disabling a room **preserves existing bookings**, while rejecting new ones. Re-enable with `PATCH` and `active:true`.

Creation runs inside one database transaction. It locks the user first, then the room, reads current state/time, counts upcoming bookings, and inserts. Requests by the same student queue behind the user lock, so two simultaneous requests cannot both use the same remaining quota. Room edits and booking creation serialize through the room row. The partial unique index is the final protection against a duplicate confirmed slot. A database uniqueness violation becomes `409 SLOT_UNAVAILABLE`.

Other domain conflicts are `BOOKING_LIMIT_REACHED`, `ROOM_INACTIVE` and `BOOKING_ALREADY_STARTED` (409). Malformed/time-window inputs are 400 `VALIDATION_ERROR`. Failed transactions roll back all writes. The two-booking policy is enforced by this service transaction, not a standalone SQL check; other writers must use equivalent locking.

## Casablanca time without ambiguity

Every Prisma application connection sets the PostgreSQL session timezone to UTC, so timestamp parameters remain unambiguous even when the database host uses local time. The server uses the runtime's IANA `Africa/Casablanca` rules rather than a fixed +01:00 offset. Availability walks real UTC hours and then labels them locally. Each slot provides `startsAt`, `endsAt` (UTC), `localStart`, `localEnd` (explicit local offsets), and `available`.

A clock-back day can contain 25 hourly slots. For example, 2026-02-15 has two local 02:00 labels in the tested timezone data: `02:00+01:00` and `02:00+00:00`, representing different instants. A clock-forward day can contain 23 slots: 2026-03-22 skips local 02:00. Every stored booking still lasts exactly one real hour. Midnight uses the next date rather than an ambiguous hour 24.

Past starts and starts beyond the horizon are omitted. Booked slots remain visible with `available:false`. Availability is a snapshot, not a reservation: handle a 409 when another student books before submission. Keep the Node runtime/timezone data updated when civil-time rules change.

## Import and export

Imports accept either a JSON array, `{ "rooms": [...] }`, or one multipart field named `file` containing `.json` or `.csv`. Files must be UTF-8, at most 1 MiB, and contain 1–500 rows. Ordinary JSON bodies also follow Express's body size limit. Use file upload for larger payloads.

Columns: `id,name,type,capacity,location,active,equipment`. An ID is optional on import: missing IDs create new UUIDs; existing IDs update those rooms. Reimporting an exported file therefore does not duplicate IDs. Records without IDs create new rooms on every import. Optional omitted fields preserve existing values on update, or use defaults on create. An import is **atomic**: validate every row first, then upsert all rows in one transaction. Unknown/duplicate CSV headers, duplicate IDs and invalid data reject the import. Row errors identify fields such as `rows[2].capacity` (one-based data rows).

CSV capacity is an integer, active is literal `true`/`false`, and equipment is a JSON array stored in the CSV cell. Use the export as a template; a CSV library handles quoting for commas, quotes and Unicode. JSON export preserves room values exactly. CSV export prefixes spreadsheet-formula-like values with an apostrophe for safe spreadsheet viewing; such text therefore intentionally differs on CSV reimport. Use JSON for an exact round trip of those values.

The upload endpoint never executes imported data. Room imports do not import users, passwords, sessions or bookings.

## Verify safely

Integration tests delete data between cases. Use a separate disposable database whose name ends in `_test`. The test runner never falls back to your normal `DATABASE_URL`.

Create `bookit_test` in PostgreSQL. With the default Compose development role:

```sh
docker compose exec db createdb -U bookit bookit_test
```

Then set `TEST_DATABASE_URL` in `backend/.env` to that database, and run:

```sh
cd backend
npm run db:generate
npm run db:test:deploy
npm run build
npm run lint
npm test
npm run test:e2e
```

Tests cover real HTTP guards and PostgreSQL, parallel slot contenders, parallel quota requests, cancellation/slot reuse, inactive rooms, SQL constraints, own/admin lists, validation, stable combined filters, atomic imports and CSV/JSON round trips. Unit tests cover midnight and both Casablanca clock-change directions. Existing auth and Socket.IO tests also run; four incorrectly nested auth tests were moved to suite level without removing their assertions. Files run sequentially because the integration suites share one test database.

`npm run test:rooms` runs the room-read suite. `npm run test:m4` runs all M4 integration suites. Unit time tests are included in `npm test`.

## Limits and handoff

M4 backend endpoints are implemented. The existing frontend still contains preview data and needs its team's API integration. M5 event publication (#67), analytics assistance (#68), and full realtime booking broadcasts are separate work. M3 owns registration, approval and session behavior; this work consumes those guards instead of introducing another authentication system.

Docker/Compose configuration is provided, but Docker was unavailable in the implementation environment. Validation used a real local PostgreSQL 16 instance and Node; do not describe that as a Docker deployment test.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Missing `DATABASE_URL` | Copy/edit `backend/.env`, or configure container environment. |
| Host `db` cannot resolve | Use localhost outside Compose. |
| Missing Prisma model/table | Run both `db:generate` and `db:deploy`. |
| 401 | Sign in and send the `sid` cookie, e.g. browser `credentials: include`. |
| 403 | Check current approval and role. |
| Student gets 404 for a disabled room | Expected visibility policy. |
| 409 on booking | Read the stable domain code; refresh availability/quota. |
| Tests refuse database URL | Use a separate database ending in `_test`. |
| Time labels differ after a runtime update | Check civil-time rules; compare UTC instants, never just clock labels. |

## References

- NestJS adapters: https://docs.nestjs.com/techniques/performance
- Prisma PostgreSQL: https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql
- Prisma seeding: https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/seeding
- PostgreSQL row locks: https://www.postgresql.org/docs/16/explicit-locking.html
- PostgreSQL partial indexes: https://www.postgresql.org/docs/16/indexes-partial.html
- CSV tooling: https://csv.js.org/parse/ and https://csv.js.org/stringify/

## Independent database audit

Task #104 adds `npm run db:audit`, a read-only Room/Booking integrity report.
See [M4_DATABASE_AUDIT.md](M4_DATABASE_AUDIT.md) for setup, checks, exit codes,
JSON export, and the targeted PostgreSQL tests.
