# M5: Socket.IO, testing and the backend stack

## What this delivery does

M5 uses the same backend stack as main: **NestJS with the Express adapter,
PostgreSQL, and Prisma**. The old M5 branch already used NestJS and Express;
it was missing the current database integration and other main-branch updates.
This is a branch integration and a stronger M5 implementation, not a conversion
from a separate plain-Express application.

Issue #70 is covered by the runnable two-client prototype and test runner.
The additional independent task is **Socket.IO lifecycle hardening and standalone
diagnostics**. It covers automatic reconnection, polling, shutdown, connection
cleanup, oversized messages, and a reproducible smoke command. It does not import
M3 authentication or M4 rooms/bookings.

The broader #73 task also asks for authoritative business-data refresh and UI
feedback. A transport reconnect alone does not finish that task. Its application
integration remains open, as do authenticated event groups, booking broadcasts,
analytics, and file ownership/access work that depends on M3 or M4.

## Understand the stack

| Part | Responsibility |
| --- | --- |
| NestJS | Modules, controllers, dependency injection, and gateway lifecycle |
| Express | HTTP server adapter used by NestJS |
| Socket.IO | Realtime connections attached to that server |
| Prisma | Database client and versioned migrations |
| PostgreSQL | Persistent application data |
| Vitest | Automated tests against real local servers |

`src/main.ts` starts `AppModule` with an explicit `ExpressAdapter`.
`AppModule` imports both `PrismaModule` and `RealtimeModule`. Existing database
features therefore keep PostgreSQL and Prisma. Socket connection tests load only
`RealtimeModule`: a connection lifecycle does not need a database query.

## Quick start: test M5 without a database

Use a supported Node.js version (the package requires >=22.13.0; Node 24 was tested).
From the repository root:

```sh
cd backend
npm ci
npm run db:generate
npm run test:m5
```

`db:generate` produces the Prisma client from the schema. It does not connect to
PostgreSQL. `test:m5` runs the 15 socket tests, builds the backend, and starts a
temporary compiled NestJS/Express server for the smoke check. This server binds
only to `127.0.0.1` and asks the OS for an unused port. It closes automatically.
Neither DATABASE_URL nor TEST_DATABASE_URL is required for these M5 checks.

Run individual parts when useful:

```sh
npm run test:socket
npm run smoke:sockets
```

The smoke check prints three PASS lines: two clients connect independently;
client A reconnects after its transport closes while B stays connected; both
clients disconnect cleanly. A failure prints FAIL and returns a nonzero exit code.

## Run the full application

The real API requires PostgreSQL. Follow `docs/M4_BACKEND_GUIDE.md` for the existing
database setup, migrations, seed data, and API commands. A local shell workflow is:

```sh
cd backend
cp .env.example .env
# Set DATABASE_URL to your local PostgreSQL database.
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run start:dev
```

Keep real credentials out of Git. The root compose configuration uses the `db`
hostname inside containers; a host-side Node process normally uses `127.0.0.1`.
Do not use production data for tests. Full API tests require a separate
TEST_DATABASE_URL whose database name ends in `_test`:

```sh
npm run db:test:deploy
npm run test:e2e
```

`npm test` runs unit tests, and `npm run lint` checks TypeScript source and tests.
The e2e command includes the same 15 socket cases, so do not count them twice.

## Check an already-running backend

In another terminal, from `backend/`:

```sh
npm run demo:sockets
```

The default address is `http://127.0.0.1:3000`. To use a different local port:

```sh
# Bash / zsh
SOCKET_URL=http://127.0.0.1:4000 npm run demo:sockets
```

```powershell
# PowerShell
$env:SOCKET_URL = 'http://127.0.0.1:4000'
npm run demo:sockets
```

Use only a backend you intend to test: this command makes two real connections.
HTTP and HTTPS URLs are accepted; URLs containing embedded credentials are rejected.
The script never logs credential-bearing URLs. Connection waits are bounded at
five seconds; cleanup runs on success and on failure.

## Read the implementation

| File | What to read there |
| --- | --- |
| `src/realtime/realtime.module.ts` | Registers and exports the gateway |
| `src/realtime/realtime.gateway.ts` | Connection/disconnection hooks and transport limits |
| `test/realtime.e2e-spec.ts` | Real client/server lifecycle regression tests |
| `vitest.config.socket.ts` | Reuses Nest-compatible compilation but removes database setup |
| `scripts/socket-check.mjs` | Shared two-client and reconnect diagnostic |
| `scripts/socket-smoke.mjs` | Temporary local server built from the real RealtimeModule |
| `scripts/two-clients-demo.mjs` | Runs the diagnostic against a supplied backend |

The gateway uses Socket.IO's own connection registry, so there is no second list
to keep synchronized. Connection logs use debug level to avoid routine production
log noise. The maximum Socket.IO message is 16 KiB, including the encoded event
packet. An oversized message closes that connection; other clients remain usable.
The namespace connection timeout is 10 seconds. Future file transfers should use
a validated HTTP upload flow, rather than bypassing this message limit.

The test helpers attach listeners before starting a connection or closing a
transport. Every wait has a deadline. Each test owns its own server, disconnects
its clients, checks that the server registry is empty, and closes the application.
These details prevent false passes caused by stale sockets from a previous test.

## What the 15 tests prove

1. The HTTP adapter is Express.
2. Two clients have separate connections.
3. Disconnecting one client leaves the other connected.
4. Unknown namespaces are rejected.
5. HTTP polling works independently of WebSocket transport.
6. A deliberate client disconnect allows an explicit later reconnect.
7. A dropped transport triggers automatic reconnect with a new socket ID.
8. A server-requested disconnect does not automatically reconnect.
9. Twenty simultaneous connections are cleaned up.
10. Five repeated connection cycles leave no retained sockets.
11. Messages over 16 KiB are rejected without disrupting another client.
12. Nest application shutdown closes connected clients.
13. The external two-client command succeeds and cleans up.
14. An invalid URL makes the command fail with exit code 1.
15. An unavailable server makes the command fail within a bounded time.

These are correctness checks, not a capacity benchmark. They do not establish how
many concurrent users a production deployment can support.

## Reconnection is not business-data recovery

A temporary network loss can cause missed events. The diagnostic verifies that a
transport reconnects; it does not replay bookings, authenticate a user, join private
rooms, or refresh UI data. A later application integration should re-check the
session, restore authorized subscriptions, and fetch the current server state.
That work belongs with the M3/M4 contracts and is intentionally separate here.

## Troubleshooting

- **Missing Prisma client during build:** run `npm run db:generate` after `npm ci`.
- **Missing dist files:** run `npm run smoke:sockets`, which builds first.
- **Demo timeout:** start the target API and check its host/port. Use the standalone
  smoke command to distinguish a target-server problem from a gateway problem.
- **Full API tests reject the database URL:** use a dedicated database ending in
  `_test`, then run `npm run db:test:deploy`.
- **Manual disconnect does not reconnect:** this is expected. Use `connect()` to
  reconnect deliberately; automatic recovery applies to an unexpected transport loss.

## Official references

- NestJS gateways: https://docs.nestjs.com/websockets/gateways
- Socket.IO client lifecycle: https://socket.io/docs/v4/client-api/
- Socket.IO disconnect handling: https://socket.io/docs/v4/tutorial/handling-disconnections
- Socket.IO server options: https://socket.io/docs/v4/server-options
