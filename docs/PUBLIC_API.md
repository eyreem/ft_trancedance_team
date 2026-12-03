# Public API guide

The public API is available under `/api/public` and is documented interactively
at `http://localhost:3000/api/docs`. The OpenAPI JSON is available at
`http://localhost:3000/api/docs-json`.

## Authentication

An approved administrator creates an API key with `POST /admin/api-keys`. The
raw `tk_live_...` value is returned only once. Store it securely and send it
on every public request:

```http
Authorization: Bearer YOUR_API_KEY
```

Example:

```bash
curl http://localhost:3000/api/public/rooms \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Missing, malformed, invalid, expired, or revoked keys return `401` with
`API_KEY_INVALID`. A valid key without the endpoint's scope returns `403`.

## Scopes

| Scope                | Permission                                     |
| -------------------- | ---------------------------------------------- |
| `rooms:read`         | Read active room summaries                     |
| `rooms:write`        | Create, update, or deactivate rooms            |
| `bookings:read`      | Read bookings created by the current API key   |
| `bookings:write`     | Create bookings                                |
| `analytics:read`     | Reserved for authorized analytics endpoints    |
| `users:read`         | Reserved for authorized user endpoints         |
| `notifications:read` | Reserved for authorized notification endpoints |

## Create an API key

An approved administrator sends `POST /admin/api-keys` with:

```json
{
  "name": "Campus analytics",
  "scopes": ["rooms:read", "bookings:read"],
  "expiresAt": "2027-01-01T00:00:00.000Z"
}
```

`name` is required (1–100 characters), `scopes` is a required non-empty array
of the listed scope values, and `expiresAt` is optional ISO 8601 and must be
in the future. The response includes the raw key once; subsequent key listings
show metadata only.

## Endpoints

All endpoints require a Bearer API key.

### List rooms

`GET /api/public/rooms`

Required scope: `rooms:read`

```bash
curl http://localhost:3000/api/public/rooms \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Response `200`:

```json
{
  "rooms": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Conference Room",
      "capacity": 20,
      "available": true
    }
  ]
}
```

### Get a room

`GET /api/public/rooms/:id`

Required scope: `rooms:read`

```bash
curl http://localhost:3000/api/public/rooms/550e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Returns `200` with one room, or `404` if the room does not exist or is inactive.

### Manage rooms

These operations require `rooms:write`:

- `POST /api/public/rooms` creates a room from the standard room fields.
- `PATCH /api/public/rooms/:id` updates a subset of those fields.
- `DELETE /api/public/rooms/:id` deactivates a room while preserving its
  bookings and history.

Room writes use the same validation and service rules as the
session-authenticated admin endpoints. Invalid bodies return `400`; a missing
room returns `404`.

### List bookings

`GET /api/public/bookings`

Required scope: `bookings:read`

```bash
curl http://localhost:3000/api/public/bookings \
  -H "Authorization: Bearer YOUR_API_KEY"
```

The response contains only bookings owned by the authenticated API key:

```json
{
  "bookings": [
    {
      "id": "650e8400-e29b-41d4-a716-446655440000",
      "roomId": "550e8400-e29b-41d4-a716-446655440000",
      "startTime": "2026-11-20T10:00:00.000Z",
      "endTime": "2026-11-20T11:00:00.000Z",
      "createdAt": "2026-11-13T10:00:00.000Z"
    }
  ]
}
```

Optional numeric query parameters `page` and `pageSize` default to `1` and `20`;
`pageSize` is limited to 100. Example: `GET /api/public/bookings?page=2&pageSize=10`.

### Search rooms

`GET /api/public/rooms/search`

Required scope: `rooms:read`. Supports optional `search` text, plus numeric
`page` (default `1`) and `pageSize` (default `20`, maximum `100`). For example:
`GET /api/public/rooms/search?search=conference&page=1&pageSize=20`.

### Create a booking

`POST /api/public/bookings`

Required scope: `bookings:write`

```bash
curl -X POST http://localhost:3000/api/public/bookings \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "roomId": "550e8400-e29b-41d4-a716-446655440000",
    "startTime": "2026-11-20T10:00:00.000Z",
    "endTime": "2026-11-20T11:00:00.000Z"
  }'
```

Response `201` contains the created booking. The shared booking service
rejects invalid or out-of-week times with `400`, missing rooms with `404`, and inactive rooms or booking conflicts with `409`. `endTime` is optional; when supplied it must match the server-derived duration (meeting: one hour, study: four hours). Booking keys require an approved student `userId` and share that student's daily/weekly quota.

### Get a booking

`GET /api/public/bookings/:id`

Required scope: `bookings:read`

```bash
curl http://localhost:3000/api/public/bookings/650e8400-e29b-41d4-a716-446655440000 \
  -H "Authorization: Bearer YOUR_API_KEY"
```

Only the API key that owns the booking can retrieve it. Other keys receive
`404`, which avoids exposing whether another client's booking exists.

## Errors

Errors use the same JSON shape for all public endpoints:

```json
{
  "statusCode": 403,
  "code": "FORBIDDEN",
  "message": "API key lacks the required scope",
  "details": []
}
```

| Status | Code/meaning                                          |
| ------ | ----------------------------------------------------- |
| `400`  | Invalid request body or booking interval              |
| `401`  | Missing, invalid, expired, or revoked API key         |
| `403`  | API key lacks the required scope                      |
| `404`  | Room/booking not found or not owned by the key        |
| `409`  | The room is already booked for the requested interval |
| `429`  | The API key exceeded its request limit                |
| `500`  | Unexpected server error                               |

## Rate limits

Each API key can make **100 requests per 60-second fixed window**. Quotas are
independent between keys. Successful and limited responses include:

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
Retry-After: 30
```

After the limit is reached, the API returns `429` with
`{"statusCode":429,"code":"RATE_LIMIT_EXCEEDED","message":"Too many requests","details":[]}`.
Wait for `Retry-After` seconds before retrying. The defaults can be changed
with `PUBLIC_API_RATE_LIMIT` and `PUBLIC_API_RATE_WINDOW_MS`. Counters are
currently in memory and expired windows are cleaned up as requests arrive, so
this policy is reliable for one backend instance. A multi-instance deployment
must use shared storage such as Redis.

## Reproducing security tests

Run unit and service-level security tests with:

```bash
cd backend
npm test -- --run
npm run lint
```

The end-to-end suite uses PostgreSQL and applies the configured migrations:

```bash
docker compose up -d db
cd backend
npm run test:e2e
```

The tests cover login failures, pending/rejected/suspended accounts, session
revocation, admin-only role changes, API-key scope enforcement, public endpoint
delegation, booking conflicts, and booking ownership isolation.


## Current weekly rules and availability

Bookings use the current Monday–Sunday week in Africa/Casablanca, never a rolling window.
A student may book each room type once per day and three times per week, with no personal overlap.
Study sessions last four hours; meetings last one hour. The complete interval must finish by campus midnight.
Cancelled bookings refund quota; completed confirmed bookings still count for that week.

- `GET /api/public/booking-policy` (`rooms:read`) returns the current week and policy.
- `GET /api/public/bookings/usage` (`bookings:read`) returns the bound student's used/remaining quota.
- `GET /api/public/rooms/:id/availability?date=YYYY-MM-DD` (`bookings:read`) returns full-duration slots,
  physical `available`, student `bookable`, and a `reason` code when booking is blocked.
- `DELETE /api/public/bookings/:id` (`bookings:write`) cancels a future booking owned by that key.
- `PUT /api/public/rooms/:id` (`rooms:write`) fully replaces editable fields; PATCH remains partial.

Room equipment is optional; canonical names for Wi-Fi and power sockets are `wifi` and `power`. Public room-list `available` remains the legacy
active flag; use the availability endpoint for time-specific availability and student eligibility.
Room disable refuses a running booking, otherwise cancels future bookings and notifies students.
New rules apply to API bookings identically to browser bookings. Legacy rows retain their original duration.
