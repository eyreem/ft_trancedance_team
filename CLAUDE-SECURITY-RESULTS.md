# Claude Security results

- Scanned: `https://github.com/eyreem/ft_trancedance_team`
- Mode: Scan codebase
- Commit: `1b0a28a394a25b292f53b57af43ffac6a926e714`
- Branch: `main`
- Effort: `low`
- Report written: `2026-12-08T03:15:24+00:00`
- Researchers: 1 of 1 returned
- Findings: 5 (0 CRITICAL, 1 HIGH, 2 MEDIUM, 2 LOW)
- Verification status: **verified**

## Coverage

This was a low-effort scan of the whole repository: 259 tracked files across `backend`, `frontend`, `devops`, `docs` and the root configuration. One researcher read the whole tree as a single component, `repository` (`.`), and looked for every kind of vulnerability. A low-effort scan has no inventory, so the scan did not split the tree into components or check that every directory was accounted for. No area was deliberately skipped. This is a fast pass and not an exhaustive read. A medium or high scan, which sends one researcher to each component, may find more.

The verification panel finished in one run. Every candidate got a verdict, and no candidate was lost or left unverified.

## Findings

### F1 — Committed template fixes the protected ADMIN credentials, and the Makefile never replaces them (HIGH, confidence high)

**Impact.** Full administrative takeover of the application: every account, booking, room, API key and analytics record. The primary admin cannot be demoted or deleted, so the owner cannot easily reclaim control beyond changing the password.

**Where.** `.env.example:21` in `BOOTSTRAP_ADMIN_PASSWORD (env template consumed by Makefile .env target)` — CWE-798

**What.** Commit e6bec45 put a fixed bootstrap admin email and password into the committed .env.example, where these lines had been empty. The Makefile `.env` target copies the template and only generates random values for lines that are empty (`sed s/^VAR=$/.../`), so the committed values reach `.env`. AdminBootstrapService then creates the primary ADMIN from them. The value passes the 8-72 byte check in admin-bootstrap.service.ts and LoginDto's normalisation.

README.md:7 could excuse this flaw. The scan took that into account and reports it anyway: The README tells operators to edit the copy, but backend/README.md:3, docs/PUBLIC_API.md:5 and the Makefile .env target (Makefile:31-38, which says it stored the credentials) all document a plain `make` start, and that start deploys the fixed admin password from .env.example:21 unchanged, so the README line only adds a hurdle and does not exclude this set-up.

**Exploit scenario.** An operator runs `make`, or runs `cp -n .env.example .env && make` without editing the file. An attacker who can reach port 4430 sends POST /campus-api/auth/login with the bootstrap email and password published in the public repository, setting SNI/Host to localhost. They receive a sid cookie for the single protected ADMIN. With it they can list all users with their emails, create, delete, suspend or re-role accounts, mint tk_live\_ API keys bound to any student, export and import all rooms, and cancel any booking.

**Preconditions.**

- Deployment created from this commit's .env.example without manually changing the bootstrap password (the Makefile's generator does not replace it)
- Fresh database, so the bootstrap admin is created from these values
- Network reach to the published Caddy HTTPS port

**Fix (not verified).** Restore empty values for BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, GRAFANA_ADMIN_PASSWORD, POSTGRES_EXPORTER_PASSWORD and POSTGRES_PASSWORD/DATABASE_URL in .env.example. Make AdminBootstrapService refuse to start when the password equals a known template value or the email. Rotate the admin password on any deployment built from this template.

**Verification.** 2 of 2 verifiers confirmed the flaw.

### F2 — Committed Grafana admin password survives into .env and opens the publicly proxied /grafana (MEDIUM, confidence high)

**Impact.** Full control of the monitoring stack. That gives visibility into operational metrics, lets the attacker suppress alerts, and gives SSRF-style reach into services on the internal monitoring network. The application database is not on that network.

**Where.** `.env.example:35` in `GRAFANA_ADMIN_PASSWORD (env template consumed by Makefile .env target)` — CWE-798

**What.** The template ships a fixed, non-empty Grafana admin password. The Makefile only generates a password when the line is empty, so the committed value reaches GF_SECURITY_ADMIN_PASSWORD. devops/grafana/start.sh only checks that it is at least 16 characters and differs from the username, which it does. Caddy publishes /grafana/\* to the network.

**Exploit scenario.** On a deployment built from the unedited template, an attacker browses to `https://<host>:4430/grafana/` and signs in as admin with the password published in the repository. As Grafana Admin they can read all operational dashboards and create users. They can also add data sources aimed at internal monitoring-network services such as Prometheus, Alertmanager, the exporters and backend:3000, and use them to query those services or silence alerts.

**Preconditions.**

- Deployment created from this commit's .env.example without changing GRAFANA_ADMIN_PASSWORD
- Grafana volume initialised with this password
- Network reach to the published Caddy HTTPS port

**Fix (not verified).** Leave GRAFANA_ADMIN_PASSWORD (and POSTGRES_EXPORTER_PASSWORD, which carries the same value) empty in .env.example so the Makefile generates them. Have start.sh reject known template values. Rotate the Grafana admin password on existing deployments.

**Verification.** 2 of 2 verifiers confirmed the flaw.

### F3 — Public registration reveals whether an email already has an account (409 EMAIL_ALREADY_EXISTS) (MEDIUM, confidence high)

**Impact.** Enumeration of registered users (students, moderators, the admin email), which helps targeted credential attacks.

**Where.** `backend/src/auth/auth.service.ts:546` in `throwDuplicateEmail` — CWE-204

**What.** Anyone can call the unauthenticated POST /auth/register with an email of their choice. A unique-constraint violation on User.email is mapped to a distinct 409 EMAIL_ALREADY_EXISTS response, while a new email returns 201. Registration has no rate limit, so this is a clean account-existence oracle. It defeats the generic INVALID_CREDENTIALS design at login.

docs/API_CONTRACT.md:307 could excuse this flaw. The scan took that into account and reports it anyway: The register contract lists 409 EMAIL_ALREADY_EXISTS as intended, but the same contract at line 355 promises not to reveal email existence, and this response gets round that promise for any unauthenticated caller.

**Exploit scenario.** An attacker scripts POST /campus-api/auth/register with candidate emails and a valid-looking body. A 409 EMAIL_ALREADY_EXISTS confirms an account, including the admin and moderators. The attacker then targets those emails with password spraying, which the per email+IP limiter does not stop when it comes from distributed IPs, or with phishing. Each probe of a new email also creates a PENDING account and staff notifications.

**Preconditions.**

- Network access to /campus-api/auth/register

**Fix (not verified).** Return the same 201/202 response whether or not the email exists, and notify the existing owner out of band. Add per-IP rate limiting to registration.

**Verification.** 2 of 2 verifiers confirmed the flaw.

### F4 — Login skips bcrypt for unknown emails, creating a timing oracle for account existence (LOW, confidence medium)

**Impact.** Discloses which emails are registered, despite the generic error message.

**Where.** `backend/src/auth/auth.service.ts:77` in `login` — CWE-208

**What.** The email in POST /auth/login is attacker-controlled. When no user matches, the short-circuit skips the cost-12 bcrypt.compare, so unknown emails return measurably faster than known ones, even though both return INVALID_CREDENTIALS. The difference was inferred from the code and not measured.

**Exploit scenario.** An attacker sends one login attempt per candidate email and records response latency. Responses that take about 200 ms or more of extra bcrypt work show that the account exists. A single request per email stays well under the 5-failures-per-15-minutes limiter.

**Preconditions.**

- Network access to /campus-api/auth/login
- Timing differences observable over the network (not measured here)

**Fix (not verified).** When the user is not found, run bcrypt.compare against a fixed dummy hash of the same cost so both paths take the same time.

**Verification.** 2 of 3 verifiers confirmed the flaw.

### F5 — Origin check for login/register matches exact paths only, so a trailing slash or case variant bypasses it (login CSRF) (LOW, confidence medium)

**Impact.** Login CSRF: the victim is silently signed in as the attacker, and their activity is recorded under the attacker's account. No access to the victim's own account.

**Where.** `backend/src/app.setup.ts:64` in `configureApp` — CWE-352

**What.** Requests without a sid cookie only get the Origin/Referer check when request.path is exactly /auth/login or /auth/register. Express routing, which NestJS uses here, is non-strict and case-insensitive by default, and no override was found in backend/src. So /auth/login/ or /AUTH/LOGIN reaches the same handler with no Origin check, and Nest parses urlencoded bodies by default. This was inferred from framework defaults and not executed.

**Exploit scenario.** An attacker page auto-submits a cross-site HTML form (application/x-www-form-urlencoded) to `https://<host>:4430/campus-api/auth/login/` with the attacker's own student credentials. The victim's browser carries no Lax sid cookie on the cross-site POST, so the gate is skipped. The login succeeds and the top-level navigation response sets a sid cookie for the attacker's account in the victim's browser. Anything the victim then does, such as booking rooms, happens in the attacker's account. The same trick works for creating pending registrations.

**Preconditions.**

- Victim visits an attacker-controlled page
- Attacker holds an approved student account
- Browser accepts the Set-Cookie on the cross-site top-level POST response

**Fix (not verified).** Normalise the path (lowercase, strip trailing slashes) before comparison, or apply the Origin check to every unsafe request regardless of path or cookie presence. Optionally enable Express strict/case-sensitive routing.

**Verification.** 2 of 2 verifiers confirmed the flaw.

## What was verified

**From the scan's records:** Candidates: 5. Candidates confirmed by at least 2 verifiers: 5 (reported on their own: 5; listed under or merged into another finding: 0). Candidates left out since fewer than 2 verifiers voted to report them: 0. Candidates decided on two verifiers' votes, because those two settled the result: 4. If other text in this report gives a different count, use this one.

Researchers read the code and raise candidate findings. Independent verifiers then try to disprove each one from the code, one each on reachability, impact and defenses. Where two of them settle the result, a third vote is not needed, so 2 of 2 is a complete panel. The scan's agents are told to read the repository's code, and never to build, test or execute it. Take each finding as derived from reading, not as demonstrated.

The lens verifiers' votes do not confirm the text under Impact, Exploit scenario, Preconditions or Fix.

## Context for this scan

- This scan was given: `README.md`; `backend/README.md`; `docs/API_CONTRACT.md`; `docs/PUBLIC_API.md`.
- A wrong or outdated statement in what this scan was given can lower a flaw's severity, or keep the flaw out of the report.
