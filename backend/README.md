<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->



## Project setup

```bash
$ npm install
```

## First administrator

Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in the untracked root
`.env` file (or inject them through your secret manager). The backend creates the
first `ADMIN` with `APPROVED` status automatically during startup and stores a
bcrypt password hash. If an approved administrator already exists, startup leaves
accounts unchanged. If no approved administrator exists, both bootstrap settings
are required; startup fails clearly when either one is missing. Keep the password out of source
control and remove the bootstrap credentials from the environment after the
first admin has been created.

The first administrator is marked as protected: other administrators cannot suspend,
delete or demote it. Only approved accounts can be promoted to administrator.

Container startup creates three equipped, active rooms only when the room table is
empty. Restarts preserve existing rooms. No demo students or bookings are created.
Analytics remains empty until real bookings are created.

New booking requests have status `pending` and do not reserve a room or consume a
student's confirmed-booking quota. Administrators review them through
`PATCH /bookings/:id/approve` or `PATCH /bookings/:id/reject`. Approval rechecks the
student, room, time, limits and overlaps, confirms one request, and rejects
competing pending intervals only when the room is full (and overlapping requests from the same student). Unreviewed requests expire at their start time,
checked every minute. Notifications and realtime events report these changes.

Rooms accept an optional JPEG/PNG photo through the existing room-file endpoint.
Room responses expose the latest photo path in `imageUrl`; the UI uses a fallback
image when it is null. Default analytics intervals run from Monday through the
end of the current day in Africa/Casablanca. Explicit report ranges are supported.

## Reverse proxy and login limits

Open Swagger at `https://localhost:4430/campus-api/api/docs` with default Compose
ports. It selects `/campus-api` behind Caddy and `/` on the direct backend URL.
Leave `SWAGGER_SERVER_URL` unset unless overriding this automatic selection. Set
`TRUST_PROXY_HOPS=1` when Caddy is the only trusted proxy. Keep the backend
inaccessible to untrusted direct clients when trusting forwarded IP headers.

Failed login attempts are counted per email and client IP. Five failures are
allowed in a 15-minute window; the next attempt returns `429
RATE_LIMIT_EXCEEDED`. Configure `LOGIN_FAILED_ATTEMPT_LIMIT` and
`LOGIN_FAILED_ATTEMPT_WINDOW_MS` as needed. Login and public API counters are
stored in PostgreSQL, so backend instances share the same limits.

`make` builds both applications inside Docker with Node 22.23.4 and its bundled
npm 10.9.9. Host Node/npm and host `node_modules` are not used by this command.
Packages come from the committed lockfiles through `npm ci`; restarting the backend
runs migrations and the compiled application without reinstalling packages.

Open `https://localhost:4430`. The HTTP entry at `http://localhost:8080` redirects
there. To change the public ports, set `HTTP_PORT` and `HTTPS_PORT` in the root
`.env`. Compose uses them for port mappings, the Caddy redirect and the backend
origin; `make` prints the resulting HTTPS URL. Existing `.env` files without these
settings use 8080 and 4430. Caddy uses a local certificate. The backend and
PostgreSQL host ports remain loopback-only.

Fill the first-admin settings in the root `.env` before starting a new database.
That environment file and the database are local deployment data, not part of Git.

Authenticated browser write requests in production require an `Origin` (or
`Referer`) matching `FRONTEND_ORIGIN`. Security headers are set globally.
Sensitive user, room, API-key, and booking changes are stored in `AuditLog`
within the operation transaction and can be read by admins at
`GET /admin/audit-logs`. Uploads are limited to 25 files and 100 MiB per room.
Expired sessions and rate-limit rows are periodically cleaned up.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

Set `TEST_DATABASE_URL` to a disposable database ending in `_test` and apply its
migrations with `npm run db:test:deploy` before running integration tests.

```bash
# unit tests
$ npm run test

# e2e tests (the test server uses HTTP)
$ NODE_ENV=test FRONTEND_ORIGIN=http://localhost:5174 npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

Build the production bundle with `npm run build`, then run it with
`npm run start:prod` using deployment-provided environment variables. The
complete Docker stack is started from the repository root with `make`.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. To connect it, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It writes the app key and secret into `.env` and makes every `nest start` script (`start`, `start:dev`, `start:debug`) load it. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Study seats and cancellation rules

Study sessions start at 08:00, 12:00 or 16:00 in Africa/Casablanca and last four
hours. A confirmed student uses one seat. Meeting bookings reserve the whole
room for one hour. Pending requests use no seats. Room row locks serialize
approvals and capacity edits. Reducing study capacity below confirmed occupancy
is refused. Older booking times remain unchanged by the migration.

Student cancellation of a confirmed booking with 30 minutes or less remaining
frees the place but blocks new bookings of either type on that booking's campus
day, and still counts toward the weekly allowance. Earlier cancellations restore
the allowance. Cancelling pending requests has no penalty. Administrative room
closures and cancellations do not penalize students. Ongoing confirmed bookings
remain valid when a room is disabled; future requests and bookings are cancelled.
