# Transcendence Booking System – API Contract

- **Version:** 1.0
- **Status:** Draft – Pending Frontend Approval
- **Backend:** NestJS
- **API Documentation:** Swagger / OpenAPI (`/api/docs`)
- **API Base URL:** `/campus-api` behind the bundled Caddy proxy

This document defines the API contract between the backend and frontend teams. It specifies request and response structures, authentication requirements, validation rules, HTTP status codes, and standardized error responses.

The contract must be reviewed and approved by both teams before implementation. Once implemented, Swagger/OpenAPI should reflect the actual API behavior and remain the technical source of truth.

---

## 1. General Conventions

- All API requests and responses use JSON unless otherwise specified.
- Request header: `Content-Type: application/json`.
- Response header: `Content-Type: application/json`.
- HTTP status codes follow REST conventions.
- All errors follow the standardized error format defined in Section 6.
- All timestamps use ISO 8601 format in UTC.
- API endpoint paths are lowercase.
- Authentication uses server-side sessions stored in the database.
- Passwords and session identifiers must never be exposed in API response bodies.

### Base URLs

| Purpose                   | Path          |
| ------------------------- | ------------- |
| API Base URL behind Caddy | `/campus-api` |
| Direct backend API URL    | `/`           |
| Swagger UI                | `/api/docs`   |
| Health Check              | `/health`     |

Swagger selects `/campus-api` behind Caddy and `/` when accessed directly.
`SWAGGER_SERVER_URL` is an optional override; leave it unset for this automatic
selection. Caddy strips `/campus-api` before forwarding requests.
With default Compose ports, open `https://localhost:4430/campus-api/api/docs`.

### Resource security review

The backend includes authenticated room availability, realtime, analytics,
notifications, and room media endpoints. They use the current session identity
and role checks; media uploads validate content and store bytes in PostgreSQL.

---

## 2. Authentication & Session Management

### 2.1 Authentication Strategy

The application uses server-side session authentication.

- Sessions are stored server-side in the database.
- Each session is identified by an opaque, randomly generated session identifier.
- The session identifier is sent to the browser through an HTTP cookie.
- The frontend must never read, store, or manually manage the session identifier.

### 2.2 Session Cookie

| Property    | Value                                    |
| ----------- | ---------------------------------------- |
| Cookie name | `sid`                                    |
| HttpOnly    | `true`                                   |
| Secure      | `true` in production (HTTPS)             |
| SameSite    | `Lax`                                    |
| Path        | `/`                                      |
| Max-Age     | Defined by backend session configuration |

The backend must clear the cookie when the user logs out.

### 2.3 Authentication Endpoints

#### `POST /auth/login`

Accepts `{ "email": "student@example.com", "password": "..." }`. The backend
normalizes the email, verifies the bcrypt password hash, rejects pending or
suspended accounts, stores only a SHA-256 hash of a random session token, and
sets the opaque token in the `sid` cookie. Successful responses return the safe
user object without a password or session identifier.

Unknown emails and incorrect passwords return `401 INVALID_CREDENTIALS`.
Pending and suspended accounts return `403` with `ACCOUNT_PENDING` or
`ACCOUNT_SUSPENDED`.

Passwords must be between 8 and 72 UTF-8 bytes. The 72-byte upper bound is
required by bcrypt; longer passwords are rejected with `400
VALIDATION_ERROR` rather than silently truncated.

#### `GET /auth/session`

Public session discovery for the frontend. Returns `200 { "user": null }` for
missing, invalid or expired sessions, or `200 { "user": <current user> }` for a
valid session. It never treats a guest as authenticated. Database failures still
return an error. This response is not cached. Private endpoints continue to
require a valid session and return 401 otherwise.

#### `POST /auth/logout`

Invalidates the current database session when present, clears the `sid` cookie,
and returns `{ "success": true }`. Logout is safe to repeat.

The session lifetime is configured with `SESSION_TTL_DAYS` and defaults to
one day. Each valid authenticated HTTP request extends the server-side session
and refreshes the `sid` cookie to expire 24 hours after the latest activity.
Expired sessions are rejected. `Secure` is enabled automatically when
`NODE_ENV=production`.

### 2.3 Frontend Requirements

Frontend developers must include credentials in authenticated requests.

**Fetch:**

```javascript
fetch("/auth/session", {
  method: "GET",
  credentials: "include",
});
```

**Axios:**

```javascript
axios.get("/auth/session", {
  withCredentials: true,
});
```

### 2.4 Frontend/backend account-field alignment

Student registration accepts `fullName`, `email`, `password`, and
`acceptedTerms: true`. The backend stores the name and consent timestamp and
returns the display name as `name`. Admin user creation accepts `name`,
`email`, a required `password`, and optional `role`; new accounts start as
`PENDING`. Admin edits accept `name`, `email`, `role`, and `password`. Account
status changes use `PATCH /admin/users/:id/status` or the dedicated lifecycle
routes.

### 2.5 CORS

The backend must:

- Allow the configured frontend origin from `FRONTEND_ORIGIN` (default:
  `https://localhost:4430`). Docker Compose sets it using `HTTPS_PORT`.
- Enable credentials.
- Never combine `Access-Control-Allow-Credentials: true` with a wildcard origin (`*`).
- Configure allowed methods and headers appropriately.

**Security note:** If frontend and backend are deployed on different sites, cookie and CSRF protection settings must be reviewed. SameSite=Lax alone is not a complete CSRF protection strategy.

---

## 3. Data Models & Types

### 3.1 User Status

| Value       | Description                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| `PENDING`   | Account registered and waiting for admin approval. It can view its status, but cannot use protected operations. |
| `APPROVED`  | Account approved and active. Can log in.                                                                        |
| `REJECTED`  | Account rejected. The session may expose account status, but protected operations are forbidden.                |
| `SUSPENDED` | Account suspended by an administrator. Cannot log in.                                                           |

### 3.2 User Roles

| Value       | Description                                 |
| ----------- | ------------------------------------------- |
| `STUDENT`   | Default role assigned during registration.  |
| `ADMIN` | The single protected administrator created from `.env`. |
| `MODERATOR` | Rooms and reservations management only. |

The frontend must never assign its own user roles or account statuses.

### 3.3 Authorization

Authorization is enforced by the backend, not by frontend visibility:

- `SessionGuard` reads `sid`, validates expiration, and loads the current user
  from the database on every protected request.
- `AccountStatusGuard` allows `APPROVED` by default. Pending, rejected, and
  suspended accounts receive `403 FORBIDDEN` for protected operations.
- `RolesGuard` enforces the `STUDENT`, `MODERATOR`, and `ADMIN` roles; only an authorized administrator can change a user's role.
- `PATCH /admin/users/:id/approve` and
  `PATCH /admin/users/:id/reject` require an authenticated, approved `ADMIN`.
  The backend loads the target from PostgreSQL. Approval accepts a `PENDING`
  or `REJECTED` account and changes it to `APPROVED`; rejection accepts only
  `PENDING`. These transitions are atomic and do not accept a request body.
- `PATCH /admin/users/:id/suspend` and
  `PATCH /admin/users/:id/reactivate` use the same authorization. Suspension
  is allowed only for `APPROVED` accounts; reactivation is allowed only for
  `SUSPENDED` accounts.
- `/auth/session` returns the current status so a pending account can see its
  approval state.
- `PATCH /admin/users/:id/status` requires an approved admin and accepts only
  `APPROVED`, `REJECTED`, or `SUSPENDED`, following the same lifecycle rules.
  An existing account cannot be reset to `PENDING`. Role changes are not accepted by this endpoint.
- `POST /admin/users`, `GET /admin/users`, `PATCH /admin/users/:id`, and
  `DELETE /admin/users/:id` require the same approved-admin authorization.
  The edit endpoint permits name, email, role, and password; account status
  remains managed by the dedicated lifecycle endpoints.
- `PATCH /admin/users/:id/role` assigns `STUDENT` or `MODERATOR` using the
  same approved-admin authorization. Assigning `ADMIN` to another account
  returns `409 SINGLE_ADMIN_ONLY`. The existing ADMIN can save their profile
  with the role unchanged.
- The single administrator cannot be deleted, suspended, rejected or demoted.

Because status is loaded from the database for every request, suspending an
approved user immediately blocks the next request even if their old session
cookie remains present.

### 3.3 User Response Object

The following structure represents a user returned by the API:

```json
{
  "id": "uuid",
  "name": "Amina Example",
  "email": "student@example.com",
  "role": "STUDENT",
  "status": "APPROVED",
  "createdAt": "2026-11-01T18:00:00.000Z"
}
```

**Security rules:**

- `passwordHash` must never be returned.
- Plain-text passwords must never be stored.
- Internal session information must never be returned.
- User objects must follow the same structure across endpoints unless explicitly documented otherwise.

---

## 4. API Endpoints

### 4.1 Health Check

**Method:** `GET`

**Endpoint:** `/health`

**Authentication:** Not required.

**Success:** `200 OK`

Response:

```json
{
  "status": "ok",
  "service": "backend"
}
```

### 4.2 Register

**Method:** `POST`

**Endpoint:** `/auth/register`

**Authentication:** Not required.

**Description:** Creates a new student account.

**Request Body:**

```json
{
  "fullName": "Amina Example",
  "email": "student@example.com",
  "password": "StrongPassword123!",
  "acceptedTerms": true
}
```

**Success:** `201 Created`

Response:

```json
{
  "id": "uuid",
  "name": "Amina Example",
  "email": "student@example.com",
  "role": "STUDENT",
  "status": "PENDING",
  "createdAt": "2026-11-01T18:00:00.000Z"
}
```

**Business rules:**

- New accounts are created with the `STUDENT` role.
- New accounts receive the `PENDING` status.
- Registration does not automatically create an authenticated session.
- Email addresses must be unique.
- `fullName` is trimmed and stored as the user's `name`.
- `acceptedTerms` must be the JSON boolean `true`; its acceptance timestamp is stored.
- Passwords must be hashed server-side.
- Passwords must be 8-72 UTF-8 bytes to match bcrypt's input limit.

**Possible errors:**

| HTTP | Error Code             |
| ---- | ---------------------- |
| 400  | `VALIDATION_ERROR`     |
| 409  | `EMAIL_ALREADY_EXISTS` |

### 4.3 Login

**Method:** `POST`

**Endpoint:** `/auth/login`

**Authentication:** Not required.

**Description:** Authenticates a user and creates a server-side session.

**Request Body:**

```json
{
  "email": "student@example.com",
  "password": "StrongPassword123!"
}
```

**Success:** `200 OK`

Response header:

```http
Set-Cookie: sid=<session-id>; HttpOnly; Secure; SameSite=Lax; Path=/
```

Response body:

```json
{
  "id": "uuid",
  "email": "student@example.com",
  "role": "STUDENT",
  "status": "APPROVED",
  "createdAt": "2026-11-01T18:00:00.000Z"
}
```

**Business rules:**

- Only `APPROVED` accounts can log in.
- `PENDING` accounts cannot log in.
- `SUSPENDED` accounts cannot log in.
- A successful login creates a new server-side session.
- The session identifier is delivered through an HttpOnly cookie.
- The backend must not reveal whether an email exists when credentials are invalid.
- Failed credentials are limited per normalized email/IP pair: after five
  failed attempts, further attempts are locked for 60 seconds. A successful
  login resets that account/IP counter. The pair-based key prevents one source
  IP from locking the account out for users on other IPs.
- Login attempts are also limited to 20 per IP in 60 seconds. Both limits
  return `429 RATE_LIMIT_EXCEEDED` with a one-minute wait message and
  `Retry-After`; counters expire automatically.

**Possible errors:**

| HTTP | Error Code            | Description                                       |
| ---- | --------------------- | ------------------------------------------------- |
| 400  | `VALIDATION_ERROR`    | Invalid request data                              |
| 401  | `INVALID_CREDENTIALS` | Incorrect email or password                       |
| 403  | `ACCOUNT_PENDING`     | Account awaiting approval                         |
| 403  | `ACCOUNT_REJECTED`    | Account rejected                                  |
| 403  | `ACCOUNT_SUSPENDED`   | Account suspended                                 |
| 429  | `RATE_LIMIT_EXCEEDED` | Too many failed attempts for this email/IP window |

### 4.4 Approve or reject an account

**Methods:** `PATCH`

**Endpoints:**

- `/admin/users/:id/approve`
- `/admin/users/:id/reject`

**Authentication:** Required; the session user must be an approved `ADMIN`.

**Request body:** None.

**Success:** `200 OK`

Approval response:

```json
{
  "id": "uuid",
  "status": "APPROVED",
  "message": "Account approved successfully"
}
```

Rejection returns the same shape with `REJECTED` and
`"Account rejected successfully"`.

The target must exist and be `PENDING`. A missing target returns `404
NOT_FOUND`; an already decided account returns `409
ACCOUNT_STATUS_CONFLICT`. The update is persisted in PostgreSQL through
Prisma and is conditional on the current `PENDING` status.

### 4.5 Notifications

Notifications are persisted in PostgreSQL and are created internally when
account lifecycle events occur. There is no public notification-creation
endpoint.

| Method   | Endpoint                  | Authentication      |
| -------- | ------------------------- | ------------------- |
| `GET`    | `/notifications`          | Authenticated user  |
| `PATCH`  | `/notifications/:id/read` | Authenticated owner |
| `DELETE` | `/notifications/:id`      | Authenticated owner |

`GET /notifications` returns only notifications belonging to the current
session user. Mark-read and delete operations also require ownership; a
notification belonging to another user is treated as `404 NOT_FOUND`.

The following lifecycle events create notifications for the affected user:

| Event               | Title                 |
| ------------------- | --------------------- |
| Account approved    | `Account approved`    |
| Account rejected    | `Account rejected`    |
| Account suspended   | `Account suspended`   |
| Account reactivated | `Account reactivated` |

Unauthenticated requests return `401 UNAUTHENTICATED`.

### Management permissions

`MODERATOR` is a third user role stored in the existing User table. An approved
admin creates or assigns it through the existing user endpoints. Pending,
rejected and suspended accounts cannot be promoted to MODERATOR.
The platform has one ADMIN: the protected account created from the initial admin
environment settings. Creating or promoting another ADMIN returns
`409 SINGLE_ADMIN_ONLY`. The UI offers Student and Moderator for other accounts.
A partial unique database index also prevents concurrent ADMIN creation.

- ADMIN: all management pages and endpoints.
- MODERATOR: room list/details/availability, create/edit/disable/delete, image/PDF
  management, and reservation list/details/filter/export/cancellation.
- STUDENT: existing student access and booking rules.

Moderators use the same Rooms and Reservations pages, starting at `/admin/rooms`.
Users, Dashboard, Import/Export and API key management remain ADMIN-only, including
direct API requests. Moderators receive room and booking notifications/events,
not other users' account changes or API key events. Only students create bookings.

### 4.6 Public API keys

Only approved administrators can manage public API keys:

| Method   | Endpoint              | Purpose           |
| -------- | --------------------- | ----------------- |
| `POST`   | `/admin/api-keys`     | Create a key      |
| `GET`    | `/admin/api-keys`     | List key metadata |
| `DELETE` | `/admin/api-keys/:id` | Revoke a key      |

Creation accepts `name`, a non-empty `scopes` list and optional future ISO 8601
`expiresAt`. Only `rooms:read` and `rooms:write` are accepted for new keys.
Keys are not linked to students. The secret `tk_live_...` is returned once;
only its SHA-256 hash is persisted. Listings never return the secret or hash.
Revocation blocks subsequent requests.

Public clients send `Authorization: Bearer <key>`. There are five public operations:

| Method | Endpoint | Scope |
| --- | --- | --- |
| GET | `/api/public/rooms` | `rooms:read` |
| GET | `/api/public/rooms/:id` | `rooms:read` |
| POST | `/api/public/rooms` | `rooms:write` |
| PUT | `/api/public/rooms/:id` | `rooms:write` |
| DELETE | `/api/public/rooms/:id` | `rooms:write` |

PUT requires every editable room field. DELETE deactivates the room and uses
the same booking and notification rules as the admin form. Public booking
operations are removed; student bookings still use the session API.
Browser sessions are required to manage keys; public keys cannot manage keys.

All backend HTTP routes are limited to 200 requests per IP in a 60-second
fixed window by `IP_RATE_LIMIT` and `IP_RATE_WINDOW_MS`. Compose trusts one
proxy hop from Caddy; Express `request.ip` therefore uses the forwarded client
address rather than Caddy's address. Runtime counters use atomic PostgreSQL
`RateLimitBucket` updates shared across backend instances. Exhausted quotas
return `429 RATE_LIMIT_EXCEEDED` with `Retry-After` and reset automatically
when the window expires.

The public API also retains a per-key limit of 200 requests per 60-second
window, configured with `PUBLIC_API_RATE_LIMIT` and
`PUBLIC_API_RATE_WINDOW_MS`. Authorized responses include
`X-RateLimit-Limit`, `X-RateLimit-Remaining` and `Retry-After`.

Swagger is served at `/api/docs` directly and `/campus-api/api/docs` through Caddy;
it selects the matching server prefix unless `SWAGGER_SERVER_URL` overrides it.

### 4.7 Suspend or reactivate an account

**Methods:** `PATCH`

**Endpoints:**

- `/admin/users/:id/suspend`
- `/admin/users/:id/reactivate`

**Authentication:** Required; the session user must be an approved `ADMIN`.

**Request body:** None.

Suspension changes `APPROVED` to `SUSPENDED`, deletes all existing sessions
for the target user, and returns:

```json
{
  "id": "uuid",
  "status": "SUSPENDED",
  "message": "Account suspended successfully"
}
```

Reactivation changes `SUSPENDED` to `APPROVED` and returns the same shape with
`"Account reactivated successfully"`. Reactivation does not restore revoked
sessions; the user must log in again. Both transitions are persisted through
Prisma and reject invalid current states with `409
ACCOUNT_STATUS_CONFLICT`. A missing target returns `404 NOT_FOUND`.

### 4.6 Admin user CRUD

All endpoints in this section require an authenticated, approved `ADMIN`.

#### `POST /admin/users`

Creates a user with `APPROVED` status. The request accepts `name`, `email`, a
required `password`, and optional `role` (`STUDENT` or `MODERATOR`). Later status changes use
the dedicated status endpoints.
Passwords are hashed and never returned.

#### `GET /admin/users`

Returns `{ "users": [...] }` with safe user response objects only. Password
hashes and session records are never exposed.

#### `PATCH /admin/users/:id`

Updates `name`, `email`, `role`, and/or `password` atomically. Status changes must use
the approval, rejection, suspension, or reactivation endpoints. Duplicate emails
return `409 EMAIL_ALREADY_EXISTS`; an unknown user returns `404 NOT_FOUND`.

#### `PATCH /admin/users/:id/role`

Assigns `{ "role": "STUDENT" }` or `{ "role": "MODERATOR" }` and returns the safe
updated user object. A different account cannot receive ADMIN
(`409 SINGLE_ADMIN_ONLY`); the existing ADMIN may keep their role unchanged.
Invalid roles return `400 VALIDATION_ERROR`; an unknown user returns
`404 NOT_FOUND`. The sole administrator is protected from demotion (`403`).

#### `DELETE /admin/users/:id`

Deletes the user and returns `{ "message": "User deleted successfully" }`.
The current schema has only sessions as related user data; the Prisma
relationship uses cascade deletion, so deleting a user also revokes all of
that user's sessions. Administrators cannot delete themselves.

### 4.7 Logout

**Method:** `POST`

**Endpoint:** `/auth/logout`

**Authentication:** Optional. If a valid session cookie is present, that
session is invalidated; otherwise the cookie is still cleared and the request
succeeds.

**Description:** Terminates the current user session.

**Success:** `200 OK`

Response:

```json
{ "success": true }
```

**Behavior:**

- The server invalidates and deletes the current session.
- The `sid` cookie is cleared.
- The response body is `{ "success": true }`, including when no session was
  present, so logout can safely be repeated.

### 4.9 Rooms and bookings

All private room and booking endpoints require an approved session. Students
see only active rooms and their own bookings. Approved admins and moderators can manage rooms
and list campus bookings.

#### Rooms

- `GET /rooms` returns a JSON array of room objects.
- `GET /rooms/search` returns `{ "items": [...], "total": 0, "page": 1,
"pageSize": 20 }`. `page` and `pageSize` are numbers; `pageSize` is at most 100. Search filters include `q`, `type`, `minCapacity`, and
  `location`. Admins may additionally filter `active`.
- `GET /rooms/:id` returns one room. Students receive `404` for inactive rooms.
- `GET /rooms/:id/availability?date=YYYY-MM-DD` returns `{ roomId, date,
timezone, slots, week, durationMinutes, usage }`; each slot includes ISO `startsAt`/`endsAt`, campus timestamps with offsets, `available` (physical room availability), `bookable` (student eligibility), and `reason` (an error code or null). Admins see physical availability and may supply `userId` to inspect an approved student; they cannot book as students. Dates outside the current campus week return no slots.
- Admin-only `POST /rooms` creates a room; `PATCH /rooms/:id` updates it;
  `DELETE /rooms/:id` deactivates it without deleting booking history.
- Admin-only `DELETE /rooms/:id/permanent` deletes a room for good and returns
  `{ "id" }`. API keys cannot use it. It cancels future bookings, notifies the
  students and erases the room's files. Booking history and reports are kept.

#### Bookings

- `POST /bookings` accepts `{ "roomId": "uuid", "startsAt": "ISO-8601" }`.
  It immediately confirms a one-hour meeting or four-hour study booking for an approved student. The server derives the end from the room type. The response includes `status: "confirmed"`, the saved `roomType`.
  Capacity and student quotas are checked under row locks in the same transaction.
  Competing requests receive 409 when the room/seat is no longer available.
  Booking approval/rejection endpoints are removed; account approval remains unchanged.
- `GET /bookings` returns `{ "items": [...], "total": 0, "page": 1,
"pageSize": 20 }`. Students can list only their own bookings. Admins may
  filter by `userId`, `roomId`, `type`, `status`, `period`, `from`, and `to`.
- `PATCH /bookings/:id/cancel` cancels a future booking owned by the student
  or any future booking for an admin. Repeating cancellation returns the
  unchanged booking.

Booking filters use `period=all|upcoming|past|current`; `from` and `to` require
ISO timestamps with `Z` or an explicit UTC offset. Invalid ranges return
`400 VALIDATION_ERROR`; unavailable slots return `409 SLOT_UNAVAILABLE`.

### 4.10 Notifications and analytics

- `GET /notifications` returns `{ "notifications": [...] }` for the current
  user. `PATCH /notifications/:id/read` marks an owned notification read;
  `DELETE /notifications/:id` deletes an owned notification. A notification
  belonging to another user is reported as `404`.
- `GET /analytics/campus` is admin-only and returns campus totals, per-room
  utilization, and daily booking counts. Optional `from`, `to`, `roomId`, and
  `type` filters are documented by the `CampusQuery` schema in Swagger.
- `GET /analytics/users/:userId` is admin-only and returns that student's activity.
  Without `from`/`to`, both activity endpoints cover the current campus week,
  Monday to Sunday, including bookings later in the week.
- `GET /analytics/me` returns the current user's booking activity and recent
  bookings; callers cannot supply another user's ID.

### 4.11 Room photo and instructions

A room stores one optional JPEG/PNG photo and one optional PDF. Room responses
include `imageUrl`, `pdfUrl` and `pdfName`; absent files have null values. The
frontend uses its default room image when no photo is stored.

- `POST /rooms/:roomId/media/:kind` uploads or replaces a file. `kind` is `image`
  or `pdf`, with one multipart field named `file` and a maximum of 10 MiB.
- `GET /rooms/:roomId/media/:kind` streams it for an approved session user.
  Students cannot read media belonging to inactive or deleted rooms.
- `DELETE /rooms/:roomId/media/:kind` removes the file and its metadata.

Upload and deletion require an approved ADMIN or MODERATOR session. The server checks
extension, MIME type and actual image/PDF contents before storing bytes in Room.
The edit form provides selection, preview, upload progress and deletion for both
file types. Media changes notify admins and refresh rooms through Socket.IO.
Public API keys access room metadata, not the session-protected media routes.

---

## 5. Validation Rules

All incoming request data must be validated by the backend.

### 5.1 Email

| Rule           | Requirement            |
| -------------- | ---------------------- |
| Required       | Yes                    |
| Type           | String                 |
| Format         | Valid email address    |
| Maximum length | 254 characters         |
| Normalization  | Trimmed and lowercased |
| Uniqueness     | Must not already exist |

### 5.2 Password

| Rule           | Requirement    |
| -------------- | -------------- |
| Required       | Yes            |
| Type           | String         |
| Minimum length | 8 characters   |
| Maximum length | 72 UTF-8 bytes |

Passwords must be hashed server-side using a secure password hashing algorithm.

The frontend must never send a password hash instead of the original password.

### 5.3 Role and Status

- `role` is assigned by the backend.
- `status` is assigned by the backend.
- Clients cannot choose or modify these fields during registration.
- If the client sends these properties in a request where they are not allowed, the request must be rejected.

### 5.4 Unknown Properties

The backend must reject requests containing unexpected properties.

Example:

```json
{
  "email": "student@example.com",
  "password": "StrongPassword123!",
  "role": "ADMIN"
}
```

Expected response:

`400 VALIDATION_ERROR`

### 5.5 Validation Behavior

- Validation must happen before business logic execution.
- Invalid input must never reach the service layer as trusted data.
- Validation errors must follow the standardized error format.
- Sensitive values, especially passwords, must never appear in error messages or logs.

---

## 6. Standard Error Response Format

All API errors must follow the same response structure.

**Example:**

HTTP `400 Bad Request`

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Validation failed",
  "details": [
    {
      "field": "email",
      "rule": "isEmail",
      "message": "Invalid email format"
    }
  ]
}
```

The web app sends `X-BookIt-Client: web`. For those requests only, a `4xx` error is
answered with HTTP `200`, the real status is in the `X-BookIt-Status` header (and in
`statusCode`), and the body is unchanged. This keeps the browser console free of
errors. Clients that do not send the header get the normal HTTP status.

### 6.1 Error Fields

| Field        | Type   | Description                              |
| ------------ | ------ | ---------------------------------------- |
| `statusCode` | Number | HTTP status code                         |
| `code`       | String | Stable machine-readable error identifier |
| `message`    | String | Human-readable error description         |
| `details`    | Array  | Additional validation information        |

### 6.2 Error Conventions

- `code` is stable and must never change without an agreed API contract update.
- Frontend logic must rely on `code`, not on `message`.
- `message` may change without breaking frontend integrations.
- `details` contains validation information only for `VALIDATION_ERROR`.
- For other errors, `details` must be an empty array.
- Internal stack traces, database errors, and sensitive information must never be exposed to clients.

---

## 7. Standard Error Codes

| HTTP Status | Error Code              | Description                                    |
| ----------- | ----------------------- | ---------------------------------------------- |
| 400         | `VALIDATION_ERROR`      | Invalid or unexpected request data             |
| 401         | `UNAUTHENTICATED`       | Missing, invalid, or expired session           |
| 401         | `INVALID_CREDENTIALS`   | Incorrect email or password                    |
| 403         | `ACCOUNT_PENDING`       | Account waiting for approval                   |
| 403         | `ACCOUNT_REJECTED`      | Account rejected                               |
| 403         | `ACCOUNT_SUSPENDED`     | Account suspended                              |
| 403         | `FORBIDDEN`             | Authenticated user lacks required permissions  |
| 404         | `NOT_FOUND`             | Requested resource does not exist              |
| 409         | `EMAIL_ALREADY_EXISTS`  | Email already registered                       |
| 409         | `CONFLICT`              | Request conflicts with existing resource state |
| 429         | `RATE_LIMIT_EXCEEDED`   | Too many requests or failed login attempts     |
| 500         | `INTERNAL_SERVER_ERROR` | Unexpected server-side error                   |

---

## 8. HTTP Status Code Conventions

| Status                    | Usage                                    |
| ------------------------- | ---------------------------------------- |
| 200 OK                    | Successful request                       |
| 201 Created               | Resource successfully created            |
| 204 No Content            | Successful request without response body |
| 400 Bad Request           | Invalid request or validation failure    |
| 401 Unauthorized          | Authentication required or invalid       |
| 403 Forbidden             | Authenticated but not authorized         |
| 404 Not Found             | Resource not found                       |
| 409 Conflict              | Resource conflict                        |
| 500 Internal Server Error | Unexpected server error                  |

---

## 9. Frontend / Backend Responsibilities

### Backend Responsibilities

- Validate all incoming requests.
- Hash and securely store passwords.
- Manage user sessions.
- Enforce authentication and authorization.
- Assign user roles and account statuses.
- Return standardized success and error responses.
- Maintain Swagger documentation.
- Never expose sensitive internal data.

### Frontend Responsibilities

- Send requests using the documented endpoint paths and HTTP methods.
- Send valid request bodies.
- Include credentials in authenticated requests.
- Handle HTTP status codes and stable error codes.
- Display appropriate user-facing error messages.
- Never store or read the session cookie manually.
- Never trust frontend-provided roles or account statuses.

---

## 10. Pending Decisions – Frontend Team Approval

The following points must be confirmed before considering this contract final:

1. **Password rules:** Are minimum 8 and maximum 72 UTF-8 bytes sufficient? Is additional complexity required?
2. **Registration fields:** Is email and password sufficient, or do we also need first name, last name, or other information?
3. **Account status:** Do we need a `REJECTED` status in addition to `PENDING`, `APPROVED`, and `SUSPENDED`?
4. **CORS and cookie configuration:** Confirm frontend origin and deployment setup.
5. **Additional endpoints:** What other endpoints does the frontend require?
6. **Error format:** Confirm that the proposed error structure works for frontend error handling.
7. **API base path:** Confirm whether the API should use `/` or a prefix such as `/api`.

---

## 11. Contract Maintenance

- Changes to request or response structures must be communicated to both teams.
- Breaking API changes require frontend/backend agreement.
- Swagger documentation must be updated whenever the API contract changes.
- All endpoints must be tested against their documented request, response, and error structures.
- This document must remain consistent with the implemented API.

**End of API Contract – Version 1.0 (Draft)**


### Weekly booking policy (M4/M5 update)

- The booking window is the current Monday–Sunday week in `Africa/Casablanca`.
  A new week is calculated from the current date; history is never reset or deleted.
- Starts must be future full hours. Meetings last one elapsed hour; study sessions last four elapsed hours.
  The interval must end by midnight on the selected campus day. Midnight is an exclusive end,
  so a Sunday booking can finish exactly at the following Monday's midnight.
- Each student has a daily and a weekly limit per room type (default: 1 per campus day,
  3 per campus week). The administrator changes them with `PUT /bookings/limits`
  `{ "daily": 2, "weekly": 5 }` (ADMIN only; `weekly` cannot be lower than `daily`).
  Existing bookings are kept when a limit is lowered.
  Completed, running and future confirmed bookings count. Late student cancellations
  of confirmed bookings (30 minutes or less before start) also count and block that day.
  The two types may be booked on the same day if their intervals do not overlap.
- Cancelling more than 30 minutes before start restores quota.
  Admin cancellations do not penalize students. Cancellation after the start is refused.
- `GET /bookings/policy` returns timezone, week dates and boundaries, durations and limits.
- `GET /bookings/usage` returns `userId`, policy fields, `used`, `remaining` and per-day counts.
  Students see themselves; admins must provide `?userId=<student-id>`.
- `PUT /api/public/rooms/:id` requires `rooms:write` and every editable room field.

Room rules:

- Deleting a room permanently while a confirmed booking is running returns `409 ROOM_HAS_ACTIVE_BOOKING`
  with no changes. A deleted room returns `404` everywhere and cannot be restored; importing its ID returns `400`.
- Disabling a room keeps running bookings and cancels future confirmed bookings in the same transaction and notifies affected students.
  Re-enabling never restores cancelled bookings. DELETE, PATCH, PUT and CSV/JSON import share these rules.
- Room type changes are refused while running/future confirmed bookings exist (`ROOM_TYPE_CONFLICT`).
  Historical bookings keep a type snapshot, so later room edits cannot reclassify old report counts.
- Room imports identify existing rooms by `id`; names are not unique identifiers.
  CSV columns: `id,name,type,capacity,location,active,availableHours`.
  Older CSV files without the schedule column remain accepted.
  `availableHours` is a JSON array inside its CSV cell. Import is atomic.
- Daily `availableHours` contains selected hour starts (integers 0–23); [] closes all slots.
  Study bookings may start on any full hour (for example, 09–13 or 10–14).
  Every hour of the four-hour interval must be enabled; the booking must end by midnight.
  Study rooms with no complete four-hour interval are saved as inactive; future
  requests/bookings are cancelled and students notified, while ongoing bookings remain valid.
  Repairing the hours does not reactivate the room automatically.
  Enabling without four consecutive hours returns 409 STUDY_HOURS_REQUIRED.
  Other room hour edits conflicting with confirmed bookings return 409.
  Public PUT requires the complete list; PATCH preserves omitted fields.

Additional errors: `BOOKING_OUTSIDE_WEEK`, `BOOKING_CROSSES_DAY`, `DAILY_BOOKING_LIMIT`,
`WEEKLY_BOOKING_LIMIT`, `STUDENT_BOOKING_OVERLAP`,
`ROOM_HAS_ACTIVE_BOOKING`, `ROOM_TYPE_CONFLICT`, `ROOM_IMPORT_CONFLICT`.
An availability slot may also return `ADMIN_CANNOT_BOOK` as its eligibility reason.

Reports retain historical date ranges (maximum 366 days), separate confirmed and cancelled totals,
and count cancellation even when it happened before the reserved time.
Daily `bookings` includes both; daily `confirmed` and `cancelled` are available separately.
Occupied hours count only confirmed intervals and are clipped to the requested report range.
Room metadata in `byRoom` is current metadata; booking type filters use the saved booking type.

Bookings store only `startsAt` and `endsAt`, with `confirmed` or `cancelled` status.
The shared booking rules apply to the app and public API. The initial migration
creates this schema directly; it does not recreate removed booking states.

Notifications store `type` and `data`; the frontend generates their title and
message in EN/FR/AR. They have no target links. Read state and Socket.IO updates
remain available. The AuditLog table and its endpoint have been removed.
