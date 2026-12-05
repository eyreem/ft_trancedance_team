# BookIt public API

## Address and interactive documentation

Start the project with `make`. With the default Compose settings:

- Website: `https://localhost:4430`
- Swagger: `https://localhost:4430/campus-api/api/docs#/public-api`
- OpenAPI JSON: `https://localhost:4430/campus-api/api/docs-json`
- Public API base: `https://localhost:4430/campus-api/api/public`

If `HTTPS_PORT` changes, use that port for all four URLs. On another computer,
`localhost` refers to that computer; start the project there first. A local Caddy
certificate must be trusted by the browser or HTTP client.

For local backend development, Swagger is also available at
`http://localhost:3000/api/docs` when the backend port is published. Swagger
selects `/` for direct requests and `/campus-api` behind Caddy. An explicit
`SWAGGER_SERVER_URL` overrides this selection. The normal website and API use
Caddy's HTTPS address, without publishing the database or backend publicly.

The paths below are relative to the public API base. In Swagger, open the
`public-api` group. Request schemas, responses and errors are documented there.

## Create a key and authenticate

An **approved administrator** creates a key in **Admin → API Access**. Select
only the required permissions, choose an expiration date and save the complete
`tk_live_...` secret: it is shown once. Key listings show metadata, never the
secret or its SHA-256 hash.

Public requests use a key, rather than the browser's login cookie:

```http
Authorization: Bearer YOUR_API_KEY
```

In Swagger, click **Authorize** and paste the raw key into **bearer** (Swagger
adds `Bearer`). The cookie authentication field is for the application's
session endpoints, not public API authentication.

```bash
# Use your configured HTTPS port and a trusted local Caddy certificate.
BASE_URL='https://localhost:4430/campus-api/api/public'
API_KEY='YOUR_API_KEY'
curl "$BASE_URL/rooms" -H "Authorization: Bearer $API_KEY"
```

Do not put keys in URLs, screenshots, frontend source code or Git.

### Supported permissions

| Scope | Permission |
| --- | --- |
| `rooms:read` | List/search active rooms, read a room and booking policy |
| `rooms:write` | Create, update, replace and deactivate rooms |
| `bookings:read` | Read this key's bookings, the linked student's usage and room availability |
| `bookings:write` | Confirm bookings immediately and cancel this key's bookings |

These are the four scopes accepted when creating a key. Old key metadata may
contain legacy scopes; `analytics:read`, `users:read` and `notifications:read`
do not expose public endpoints and cannot be selected for new keys.

### Key management endpoints

These paths are **backend paths**, outside `/api/public`. They require an
approved admin **session cookie**; a public API key cannot manage keys.
Through Caddy, prefix them with `/campus-api`.

| Method | Path | Result |
| --- | --- | --- |
| POST | `/admin/api-keys` | Create a key; return its secret once |
| GET | `/admin/api-keys` | Return `{ "keys": [...] }` with metadata only |
| DELETE | `/admin/api-keys/:id` | Revoke the key; subsequent public requests return 401 |

Minimal room-reading key body:

```json
{
  "name": "Read campus rooms",
  "scopes": ["rooms:read"]
}
```

For booking permissions, `userId` is **required** and must identify an
**approved student**. Replace the example UUID with a real student's ID:

```json
{
  "name": "Student booking integration",
  "scopes": ["rooms:read", "bookings:read", "bookings:write"],
  "userId": "550e8400-e29b-41d4-a716-446655440000"
}
```

`name` is 1–100 characters. `scopes` is a non-empty array. Optional `expiresAt`
is an ISO 8601 timestamp strictly in the future; omission creates a key without
an expiry through the API. The admin UI requires an expiry date. Missing
student identity with any booking permission returns `400 STUDENT_IDENTITY_REQUIRED`.
Revocation stops API access; it does not itself cancel existing bookings.

## All 14 public operations

All require a Bearer key with the listed scope.

| Method | Path | Scope | Purpose |
| --- | --- | --- | --- |
| GET | `/rooms` | `rooms:read` | List active rooms |
| GET | `/rooms/search` | `rooms:read` | Search and paginate active rooms |
| GET | `/rooms/:id` | `rooms:read` | Read one active room |
| GET | `/booking-policy` | `rooms:read` | Read the current week and booking rules |
| POST | `/rooms` | `rooms:write` | Create a room |
| PATCH | `/rooms/:id` | `rooms:write` | Update selected fields |
| PUT | `/rooms/:id` | `rooms:write` | Replace every editable field |
| DELETE | `/rooms/:id` | `rooms:write` | Deactivate the room, preserving history |
| GET | `/rooms/:id/availability?date=YYYY-MM-DD` | `bookings:read` | Read slots and linked-student eligibility |
| GET | `/bookings` | `bookings:read` | List bookings created with this key |
| GET | `/bookings/usage` | `bookings:read` | Read the linked student's daily/weekly usage |
| GET | `/bookings/:id` | `bookings:read` | Read a booking owned by this key |
| POST | `/bookings` | `bookings:write` | Submit a request for admin approval |
| DELETE | `/bookings/:id` | `bookings:write` | Cancel an upcoming booking owned by this key |

### Rooms: requests and responses

`GET /rooms` returns `{ "rooms": [...] }`. Each room includes `id`, `name`,
`type`, `capacity`, `location`, `active`, `equipment`, `availableHours` and the
legacy `available` flag. **`available` means active**, not free at a chosen time.
Use the availability operation for a time-specific answer.

`GET /rooms/search?search=meeting&page=1&pageSize=20` returns
`{ "rooms": [...], "total": 3, "page": 1, "pageSize": 20 }`.
`pageSize` is capped at 100. The full query schema is in Swagger.

Send JSON for room writes, with `Content-Type: application/json`:

```json
{
  "name": "Meeting Room A",
  "type": "meeting",
  "capacity": 6,
  "location": "First floor",
  "active": true,
  "equipment": ["wifi", "power"],
  "availableHours": [8, 9, 10, 14, 15]
}
```

- **POST** requires `name`, `type`, `capacity` and `location`. Omitted `active`
  defaults to true; omitted `equipment` defaults to an empty list; omitted
  `availableHours` defaults to all 24 hours.
- **PUT** requires **all seven fields** above, including `active`, `equipment`
  and `availableHours`. Arrays replace the old lists. An omitted field is 400.
- **PATCH** changes only supplied fields. An omitted array is preserved.
- `type` is `study` or `meeting`; `capacity` is an integer from 1 to 1000.
- `availableHours` contains unique integers 0–23; `8` opens 08:00–09:00 every
  day. An empty array closes every slot. A study session needs all four of its
  hours enabled. A study room without any four consecutive enabled hours is
  saved as inactive. It stays inactive after hours are repaired until an admin
  enables it. Enabling without valid hours returns 409 STUDY_HOURS_REQUIRED.
  Automatic deactivation preserves ongoing bookings and cancels future requests
  and bookings with notifications. Other edits cannot invalidate existing
  pending/confirmed bookings; a conflicting edit returns 409.
- Equipment is optional. Canonical Wi-Fi/power names are `wifi` and `power`;
  other equipment labels are accepted (up to 20 unique labels).

Successful POST returns **201** with the room; PATCH/PUT return **200** with the
updated room. DELETE returns **200** with `active: false`. Deactivation keeps
ongoing confirmed bookings, cancels future requests/bookings and notifies
students. Reactivation does not restore cancellations. This public DELETE
**does not permanently delete** a room.

### Bookings: a complete flow

1. Create a key with `rooms:read`, `bookings:read` and `bookings:write`, linked
   to the approved student's `userId`.
2. Read `/booking-policy`, then choose a date within the current week.
3. Read `/rooms/:id/availability?date=YYYY-MM-DD`. Choose a future slot whose
   `bookable` is true. `available` describes physical space; `bookable` also
   checks this student's eligibility. When false, inspect `reason`.
4. POST `/bookings` using the room ID and the slot's **`startsAt`** value as
   **`startTime`**. Replace both placeholders below before sending:

```json
{
  "roomId": "ROOM_ID",
  "startTime": "SLOT_START_TIME"
}
```

```bash
curl -X POST "$BASE_URL/bookings" \
  -H "Authorization: Bearer $API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"roomId":"ROOM_ID","startTime":"SLOT_START_TIME"}'
```

`startTime` must contain `Z` or a UTC offset. Optional `endTime` must match the
end derived by the server. Use current availability instead of copying old
example dates.

5. A **201** response contains the new booking, including `id`, `roomId`,
   `startTime`, `endTime`, `createdAt` and **`status: "confirmed"`**.
   The booking reserves capacity immediately; no admin approval is needed.
6. GET `/bookings/:id` to read its current status. GET `/bookings` returns
   `{ "bookings": [...] }`, accepting `page` (default 1) and `pageSize`
   (default 20, maximum 100). It lists only bookings **created with this key**,
   not every booking made by the student through the app or other keys.
7. DELETE `/bookings/:id` cancels an owned future booking and returns
   **200** with `status: "cancelled"`. A different key receives 404 even if it
   represents the same student.

### Shared booking rules

- The booking window is the **current Monday–Sunday week** in
  `Africa/Casablanca`, not seven days from today.
- Meetings last **one hour** and reserve the whole room. Study sessions last
  **four consecutive hours**, starting on any available full hour (for example,
  **09–13** or **10–14**), with one seat per student.
- Room hours must allow the whole interval; starts must be future full hours.
  Intervals end within the same campus day (midnight can be the exclusive end).
- Each student has **one confirmed booking per type per day** and **three per
  type per week**, with no personal overlap. All app bookings and keys share
  these limits. Completed confirmed bookings still count in that week.
- Confirmation is immediate and consumes capacity and quota in the same
  transaction. A row lock serializes reservations for the same room: the first
  successful transaction reserves the room/seat, and later requests get 409
  when no capacity remains. No booking approval/rejection endpoints exist.
- Cancelling a confirmed booking **more than 30 minutes before its start**
  restores quota. With **30 minutes or less** remaining, the room/seat is freed,
  but the cancellation still counts and the student cannot book again that day.
  Admin cancellations do not penalize the student. Cancellation after the start is refused.

## Errors and rate limiting

```json
{
  "statusCode": 403,
  "code": "FORBIDDEN",
  "message": "API key lacks the required scope",
  "details": []
}
```

| Status | Meaning |
| --- | --- |
| 400 | Invalid body/query, missing student identity, invalid booking interval |
| 401 | Missing/invalid/expired/revoked key, or its linked student is no longer eligible |
| 403 | Valid key lacks a required scope |
| 404 | Room not found/inactive, or booking not owned by this key |
| 409 | Booking rule, capacity, quota, room state or room-edit conflict; inspect `code` |
| 429 | Key exceeded its request limit |
| 500 | Unexpected server error |

By default, each valid authorized key allows **100 requests per 60-second fixed
window**. Limits are independent between keys. `PUBLIC_API_RATE_LIMIT` and
`PUBLIC_API_RATE_WINDOW_MS` configure them. Runtime counters are stored in
PostgreSQL's `RateLimitBucket` table with an atomic update, shared between
backend instances using that database.

Authorized responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining` and
`Retry-After`. On **429 RATE_LIMIT_EXCEEDED**, wait the indicated number of
seconds before retrying. Invalid keys and missing permissions are rejected
before this per-key counter is consumed.

## Verification

The remaining unit tests run without a separate PostgreSQL database.

```bash
cd backend
npm test -- src/api-keys/ src/public-api/
npm run lint
```

These unit tests cover API-key validation, numeric pagination and Swagger routing.
They do not test the complete booking workflow against a real database.
