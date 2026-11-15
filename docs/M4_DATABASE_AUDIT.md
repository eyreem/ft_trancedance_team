# M4 task #104: read-only database integrity audit

## What changed

M4 now has a standalone maintenance command:

```sh
npm run db:audit
```

It checks the existing Room and Booking tables for five kinds of inconsistent
data. These inconsistencies can appear when someone imports legacy records or
writes directly to PostgreSQL instead of using the normal API validation.

The command reports problems; it does not repair, delete, cancel, or rewrite
records. Its implementation imports only Prisma. It does not start NestJS, the
Express server, authentication, Socket.IO, or the frontend, and does not query
User, Session, Notification, or ApiKey. It needs an accessible PostgreSQL database
with the existing migrations applied. No new dependency or migration is required.

This is one new independent M4 task, tracked as GitHub issue #104. The existing
NestJS + Express + PostgreSQL + Prisma stack stays in place.

## Why this is useful

API validation prevents bad requests while they pass through the API. A database
audit answers a different question: do the records already stored in the database
still follow the selected business rules? For example, a room imported directly
with a capacity of 1001 is outside the API's accepted range, even though the
basic positive-capacity database constraint allows it.

Run the audit after a controlled import, when investigating unusual availability,
or before reviewing a test dataset. A clean result means these five checks found
nothing in the inspected snapshot. It is not a complete security review, schema
verification, or proof that every possible business rule holds.

## Run it locally

From the repository root:

```sh
cd backend
npm ci
cp .env.example .env
# Edit DATABASE_URL for the database you intend to inspect.
npm run db:generate
npm run build
npm run db:audit
```

For a new local development database, apply the existing migrations with
`npm run db:deploy` before auditing it. Do not point development seed or test
commands at production data. The audit itself is read-only and does not need seed
data; an empty database with the schema applied is a valid clean result.

If dependencies and compiled output already exist, only the last command is
needed. Rebuild after editing the TypeScript audit implementation. To view help:

```sh
npm run db:audit -- --help
```

Help requires installed dependencies but no database connection.

## Read the output

A clean empty-database report looks like this; the timestamp varies:

```text
M4 database audit: PASS
Snapshot: 2026-11-15T22:00:00.000Z
Scanned 0 rooms and 0 bookings.
PASS ROOM_DETAILS: 0
PASS ROOM_EQUIPMENT: 0
PASS BOOKING_CANCELLATION: 0
PASS BOOKING_CREATION_WINDOW: 0
PASS UPCOMING_BOOKING_LIMIT: 0
No records were changed. Samples are limited to 10 IDs per check.
```

A check with findings prints FAIL, the total affected count, and up to ten sample
IDs. IDs are sorted so repeated runs against unchanged data give stable samples.
Names, email addresses, passwords, session tokens, and connection URLs are not
included. Sample IDs are diagnostic references; keep reports with the project team.

| Exit code | Meaning | Next action |
| --- | --- | --- |
| 0 | All five checks passed | Keep the report if useful. |
| 1 | At least one check found inconsistent data | Inspect the sampled records and decide the correct fix. |
| 2 | The audit could not complete | Check configuration, build output, migrations, access, or timeouts. |

Exit code 2 must never be treated as a clean report. The command prints a generic
connection/query failure instead of exposing a raw database error that might
contain sensitive data. Unknown options are rejected, including `--fix`: there
is intentionally no automatic repair mode.

## The five checks

| Code | What is checked | Count and sample ID |
| --- | --- | --- |
| ROOM_DETAILS | Space-trimmed name has 1-120 characters; location has 1-200; capacity is 1-1000. | Affected rooms; room ID. |
| ROOM_EQUIPMENT | At most 20 entries; no null or space-only entries; each space-trimmed entry is at most 50 characters; no exact duplicate entries. | Affected rooms; room ID. |
| BOOKING_CANCELLATION | Confirmed bookings have no cancelledAt value; cancelled bookings have one. | Affected bookings; booking ID. |
| BOOKING_CREATION_WINDOW | startsAt is later than createdAt and no more than 336 elapsed hours after it. | Affected bookings; booking ID. |
| UPCOMING_BOOKING_LIMIT | An owner has at most two confirmed bookings starting after the database snapshot time. | Affected owners; userId stored in Booking. |

The creation-window check uses the stored creation time, not today's date. An old
booking can therefore remain valid historical data. The exact fourteen-day limit
is accepted. This is an audit of recorded timestamps; it does not reconstruct a
past API request or resolve clock skew between systems.

The upcoming-limit check ignores cancelled, current, and past bookings. It groups
by the userId already present in Booking and does not load the User table. A room
being disabled does not invalidate its existing bookings: M4 intentionally retains
that history.

Counts are per check. The same room or booking may fail more than one check, so
adding the counts does not produce a unique number of damaged records.

## Export JSON for another tool

```sh
npm run --silent db:audit -- --json > audit-report.json
```

The same redirection works in Bash and PowerShell. With `--json`, stdout contains
the report and diagnostic failures go to stderr. `--silent` removes npm's command
banner. Check the exit code as well as the output file: on operational failure,
the file may be empty.

The JSON contains version, checkedAt, ok, roomsScanned, bookingsScanned, and checks.
Each check has code, description, affectedCount, and sampleIds. The version is 1,
and checkedAt is an ISO timestamp in UTC. A sample list never contains more than
ten IDs, even when the total count is larger.

## Follow the code

1. `scripts/audit-db.mjs` validates options and reads DATABASE_URL. It creates one
   Prisma/PostgreSQL connection configured for UTC and read-only transactions.
2. It imports the compiled `dist/maintenance/database-audit.js` module. If the
   build is missing, it prints the commands needed to generate and build it.
3. `src/maintenance/database-audit.ts` opens a repeatable-read transaction and
   explicitly marks it read-only. All counts describe the same database snapshot.
4. Each static, parameter-safe query counts findings in PostgreSQL and returns
   only the first ten sorted IDs. It does not transfer the entire dataset into Node.
5. The wrapper formats text or JSON, chooses an exit code, and closes the client.

The connection wait is bounded at five seconds, each SQL statement at five seconds,
and the transaction at thirty seconds. Large or blocked queries can therefore
fail with exit code 2 instead of being reported as successful. A read-only query
still uses database resources; no production capacity benchmark is claimed.

## Reproduce the verification

Use a separate disposable PostgreSQL database whose name ends in `_test`, as
required by the existing test harness. Set TEST_DATABASE_URL in backend/.env.
The test setup deletes test records, so it must never target real user data.

```sh
npm run db:generate
npm run build
npm run db:test:deploy
npm run test:audit
npm test
npm run test:e2e
npm run lint
```

The new integration cases cover an empty database; valid history and disabled
rooms; invalid details; all equipment conditions; both cancellation mismatches;
historical dates and the exact fourteen-day boundary; quota filtering; unchanged
rows; a read-only database connection; JSON output; all three exit statuses;
help; invalid flags; and redaction of a failed connection's credentials.

The full e2e command already includes the audit cases. Do not count the same cases
again merely because the targeted test command was also run.

## If a report contains findings

First confirm that DATABASE_URL points to the intended environment. Inspect the
reported IDs through a trusted database tool or existing authorized application
flow. Decide the correct value from the real source of truth; the audit cannot
know whether, for example, a capacity of 1001 was a typo or a changed requirement.
Apply any repair as a separate reviewed change, then run the audit again. This
command neither invents replacement values nor silently changes stored data.

## References

- Task: https://github.com/eyreem/ft_trancedance_team/issues/104
- PostgreSQL transactions: https://www.postgresql.org/docs/current/sql-set-transaction.html
- Prisma 7 transactions: https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions
