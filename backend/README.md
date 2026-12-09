# BookIt backend

NestJS with Express, Prisma and PostgreSQL. Start the complete project from the repository root with `make`; Docker installs the locked dependencies and runs migrations, the room seed and the backend.

## Database and first administrator

The initial migration creates the current schema. Use a fresh database for this version if your existing database has the previous migration history. Keep the old database and its backups for the corresponding release. See [database recovery](../docs/disaster-recovery.md).

Startup creates three default rooms if there are no rooms, and one protected administrator from `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in the root `.env`. The password is stored as a bcrypt hash. Existing accounts and rooms are preserved on subsequent starts.

- ADMIN: all management features; a second ADMIN cannot be created.
- MODERATOR: rooms, their image/PDF and reservations.
- STUDENT: approved students can book rooms and manage their own reservations.

Public registration creates a pending student. The administrator approves or rejects the account; a rejected account can be approved later.

## Booking rules

Bookings are confirmed immediately when the room, hours, capacity and student limits allow it. The booking window is the current Monday-to-Sunday week in Africa/Casablanca.

- Meeting: one hour, reserving the whole room.
- Study: one seat for four consecutive available hours, starting on any full hour and ending within the same day.
- Each student: one booking per type per day, three per type per week, with no overlapping bookings.
- Cancellation more than 30 minutes before the start restores quota. A later cancellation frees the place but still counts toward quota and blocks new bookings on that day.
- Disabling a room cancels future bookings and notifies students; ongoing bookings remain valid.

Transactions and row locks protect quotas and shared capacity. Database constraints also prevent overlapping confirmed meeting bookings and overlapping bookings for the same student.

Each room can store one optional JPEG/PNG image and one optional PDF, up to 10 MiB each. The frontend uses a default image when none is uploaded.

## API and checks

With the default Compose ports:

- Website: `https://localhost:4430`
- Swagger: `https://localhost:4430/campus-api/api/docs`
- Readiness: `https://localhost:4430/campus-api/health/ready`

Caddy forwards `/campus-api` requests to the backend. `HTTP_PORT` and `HTTPS_PORT` in the root `.env` set public ports; `make` prints the website address. Host Node/npm installations are not needed when using Docker.

Authenticated browser requests use the session cookie. The [public API](../docs/PUBLIC_API.md) uses scoped Bearer keys; booking keys are linked to an approved student and share that student's booking limits. Notifications are stored in PostgreSQL; Socket.IO reports relevant changes to connected accounts.

```sh
docker compose exec backend npm run lint
docker compose exec backend npm test
docker compose exec backend npm run db:status
```

See the [API contract](../docs/API_CONTRACT.md) and [recovery instructions](../docs/disaster-recovery.md) for endpoint details and backups.

## Monitoring and recovery

Compose runs the Prometheus metrics listener on the internal network. The readiness check queries PostgreSQL, and the reservations health check verifies that the booking table is readable. Caddy serves the public status page at `/status` and Grafana at `/grafana/`.

Backups include room media stored in PostgreSQL. Use the [DevOps study guide](../docs/DEVOPS_STUDY_GUIDE.md) for monitoring and the [recovery instructions](../docs/disaster-recovery.md) for an isolated restore.
