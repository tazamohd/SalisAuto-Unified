# Handoff: OTP testing stand-in (SMSGate)

Written 2026-12-01 by ZCode, the agent that did the task, for Codex to pick up cold.

- Repo: `SalisAuto-Unified`, branch `otpcode`, HEAD `6c5e47deb4`.
- Nothing is staged, committed or pushed. Every change is in the working tree.
- Project rules are in `AGENTS.md` at the repo root. The ones that shaped this task: no `git add`, `commit` or `push`; no new dependencies; no edits to `.env*` except adding variable names without values to `.env.example`; report real command output.

## 1. What was asked

The owner wrote: "i wanna to fix the otp code by using any free opensource to use it in the testing just for now and we already apply for service providors but the process takes time".

In short: make one-time codes work for testing now, using a free open-source stand-in, while the application to the commercial SMS provider is being processed.

## 2. Diagnosis: the OTP code was not broken

One-time codes already had four delivery modes in `server/src/auth/otp.ts`, selected by `OTP_TRANSPORT`:

| Value | Behaviour |
| --- | --- |
| `unconfigured` (default) | Refuses with 503, naming the missing keys. Nothing is sent. |
| `log` | Writes the code to the API log, labelled as a development transport. |
| `memory` | For the test suite only. |
| `live` | Phone codes through `MESSAGING_TRANSPORT` (Unifonic or Twilio), email codes and links through SMTP. Each channel refuses with 503 unless its own provider is configured. |

With no provider approved, a phone code refused with 503. That refusal is the designed behaviour, not a bug.

## 3. The decision, and why

I asked the owner which stand-in they wanted (SMSGate adapter, log mode only, or Mailpit for email). No answer came back, so I proceeded on the recommended route and documented the two zero-code options alongside it.

- **No free service can text a Saudi number by itself.** The free open-source route is a self-hosted gateway that sends from a real SIM.
- **Chosen: SMSGate** (`https://github.com/android-sms-gateway/server`). Its server is Apache-2.0 and maintained (last push 2026-11-29). A team Android phone with the SMSGate app sends each text from its own SIM.
- **Scope followed the Twilio precedent.** Commit `a6e5ba46f7` ("Twilio as an SMS provider for one-time codes") touched seven files. This change touches the same areas plus docs and one new test file.
- **Default behaviour is unchanged.** A deployment that selects no transport refuses exactly as before.

## 4. What changed

| File | Change |
| --- | --- |
| `server/src/integrations/messaging.ts` | New `smsgateClient(config, fetchImpl)` (lines 441-467 at handoff; the POST is on line 450). `MESSAGING_TRANSPORT=smsgate` joins the live cases in `messagingTransportFor`. `messagingStatus` gets a `test gateway` state and a `SMS test gateway (SMSGate, self-hosted)` dependency label. `MessagingUnavailable` names `smsgate` when the missing keys start with `SMSGATE_`. The client `provider` union gains `'smsgate'`. |
| `server/src/integrations/config.ts` | `MESSAGING_TRANSPORT` enum gains `'smsgate'`. New keys `SMSGATE_API_BASE`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD` (default empty). New `SMSGATE_KEYS` and a small helper `smsKeysFor(transport)` that replaces the Twilio/Unifonic ternaries in three files. `messagingConfigured` is true for `smsgate` with all three keys set. |
| `server/src/integrations/otp-delivery.ts` | Refusals name `smsgate` and its keys when it is the selected transport. A WhatsApp pick on `smsgate` refuses with a message naming the "SMSGate test gateway". |
| `server/src/app.ts` | Builds `smsgateClient` when `MESSAGING_TRANSPORT` is `smsgate` and it is configured. |
| `server/src/integrations/center/adapters.ts` | The Integration Center reports `smsgate` as `mode: 'live'` with an English and Arabic detail that says "Test gateway" and "not a provider". |
| `server/tests/messaging-smsgate.test.ts` | New. 17 tests, modelled on `messaging-twilio.test.ts`. |
| `server/.env.example` | Variable names only, no values, plus comments. |
| `docs/17_API_INTEGRATION/PROVIDERS.md` | New section 4.4 "Testing before a provider is approved" (SMSGate steps, log mode, Mailpit). Summary table rows for Twilio (was missing) and SMSGate. Keys table and testing table updated. |
| `docs/gov-access/messaging-and-otp.md` | Call-site line numbers refreshed (they were already stale), a Twilio row added, a new section "Interim test gateway" with five open questions for the owner. |
| `docs/gov-access/REGISTER.md` | Row G-26 updated (source cell, status cell) and a dated paragraph appended. |

Not done, on purpose: no `.env` change, no migration, no contract or frontend change, no dependency, no change under `deploy/`, no SMSGate deployment, no roles or databases created on any Postgres instance.

## 5. Behaviour after the change

With `MESSAGING_TRANSPORT=smsgate`, `SMSGATE_API_BASE`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD` set and `OTP_TRANSPORT=live`:

- `GET /api/v1/auth/providers` reports `otpChannels.sms: true` and `whatsapp: false`, so the app's channel picker offers text messages only.
- A phone code goes out through the existing ledger (`message_deliveries`, provider `smsgate`) and stops at `sent`. There are no delivery reports.
- A gateway refusal (HTTP 400 or 401), an unreachable gateway, or a 2xx without a message `id` is a 503-class `TransportUnavailable`. The ledger row is marked `failed`, never `sent`.
- With the keys missing, the refusal names exactly what to set, for example: `Phone codes need MESSAGING_TRANSPORT=smsgate and SMSGATE_API_BASE, SMSGATE_PASSWORD.`

## 6. The SMSGate contract the adapter is built on

Verified on 2026-12-01 against `https://docs.sms-gate.app/` and the server repository's generated OpenAPI spec (`internal/sms-gateway/openapi/docs.go` on branch `master`). The project moves quickly; re-check before relying on details.

- **Send one text:** `POST {origin}/api/3rdparty/v1/messages`, JSON body `{"phoneNumbers": ["+9665XXXXXXXX"], "textMessage": {"text": "..."}}`. The adapter adds the plus; the rest of the codebase normalises numbers without it.
- **Auth:** HTTP Basic with the login the Android app generates. The spec lists `ApiAuth` (Basic) and `JWTAuth` as both valid on this endpoint. Basic was chosen for simplicity; the JWT route is `POST /api/3rdparty/v1/auth/token` with scope `messages:send`.
- **Responses:** `202` with `GetMessageResponse` (required `createdAt`, `deviceId`, `id`, `recipients`, `state`). The spec's example `id` is `PyDmBQZZXYmyxMwED8Fzy`, 21 characters, well inside the ledger's `provider_message_id` column (`varchar(120)`). `400` and `401` return `ErrorResponse` (`code`, `data`, `message`).
- **Server:** Docker image `ghcr.io/android-sms-gateway/server:latest`, needs MySQL 8.0.13+ or MariaDB 10.2.7+. `config.yml` needs `gateway.mode: private` and `gateway.private_token`. The background worker is a separate process and is optional.
- **Android app:** Settings, then Cloud Server. API URL `https://<host>/api/mobile/v1` plus the private token. The app requires HTTPS unless it is the insecure build variant.
- **Privacy facts, from the project's own README and example config:** in private mode the wake-up push to the phone passes through `https://api.sms-gate.app/upstream/v1`; the message itself is fetched from your server. The gateway stores each message in its own database. Its README lists a worker task that hashes processed messages every 168 hours by default and one that deletes messages older than 720 hours, and its config also has `messages.hashing_interval_seconds` (60), described as "real-time message hashing". **How long a text stays readable there was not determined.**

## 7. Verification

### Server

| Command | Result |
| --- | --- |
| `cd server && npm run typecheck` | Exit 0. |
| `cd server && npm test` | Did not start. See section 8. |
| Three database-free suites through a scratch config | 39 passed: `messaging-smsgate` 17, `messaging-twilio` 13, `integration-status-honesty` 9. |

The scratch config is the server's own `vitest.config.ts` without the `globalSetup` database gate. It lived outside the repo and was deleted afterwards. To recreate it, write this file anywhere outside the repo and run the command below:

```js
// vitest.nodb.config.mjs
const contract = 'C:/Users/Salisco/OneDrive/Desktop/SalisAuto-Unified/packages/contract/src'
export default {
  resolve: {
    alias: {
      '@salis/contract/rules': `${contract}/rules/index.ts`,
      '@salis/contract': `${contract}/index.ts`,
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], setupFiles: [], fileParallelism: false, testTimeout: 30000, hookTimeout: 60000 },
}
```

```bash
cd server && npx vitest run --root . --config <path-to>/vitest.nodb.config.mjs \
  tests/messaging-smsgate.test.ts tests/messaging-twilio.test.ts tests/integration-status-honesty.test.ts
```

### Contract

`cd packages/contract && npm run typecheck && npm test`: exit 0, 31 files, 272 tests passed. No contract file was changed by this task.

### App

| Command | Result |
| --- | --- |
| `cd app && npm run gates` | Exit 0. |
| `cd app && npm run typecheck` | Exit 0. |
| `cd app && npm test` | Exit 1. 563 files: 561 passed, 2 failed. 8178 tests: 8176 passed, 2 failed. Ran in 741 seconds with 563 workers. |
| `cd app && npx vitest run tests/unit/route-barrel-names.test.ts src/data/ar-coverage.test.ts` | Exit 0. 6 tests passed, in 2.7 s and 4.4 s. |

The two app failures were both `Test timed out in 20000ms`, not assertion failures:

- `tests/unit/route-barrel-names.test.ts`: "resolve /vehicle-cost-report to the workshop screen".
- `src/data/ar-coverage.test.ts`: "no new override lands without a source that asks for it (ratchet)".

Both pass alone, so they look like load timeouts. No app file was changed by this task.

## 8. Not verified

1. **The full server suite did not run.** `tests/global-setup.ts` refuses to start without its database, with this message:

   ```
   Error: The server suite needs PostgreSQL and could not reach it: role "salis" does not exist
     tried: postgres://salis:***@localhost:55432/salis_auto
   ```

   This was still the case at handoff.

2. **No real SMSGate server or phone was used.** The adapter is tested only against a fake at the fetch boundary, built from the contract in section 6. Real sending, latency and Arabic text rendering on a handset are untested.

3. **The Android app's licence and source status were not verified.** Only the server's (Apache-2.0) was.

4. **Mailpit and log mode were not exercised in this session.** They are existing code paths; I documented them from the source and did not run them.

## 9. Environment notes

- **Another session is editing this checkout at the same time.** Files modified that this task did not touch include `server/src/auth/routes.ts`, `server/src/auth/service.ts`, `server/tests/auth-invite-lifecycle.test.ts`, `packages/contract/src/entities/auth.ts`, `app/src/screens/auth/InviteAcceptance.tsx`, `app/tests/invite-acceptance.test.tsx`, `app/src/data/ar-supplement.ts`, `app/src/data/generated/i18n-coverage.ts` and `project-control/TEST_STATUS.json`. `motaz/conductor-state/*` was already modified at the start. Leave them alone.
- **One line in `messaging.ts` is not this task's.** The Twilio state string was changed from one template literal to a string concatenation with identical output before I edited the file. It rides along in the diff.
- **A new Postgres instance appeared mid-session.** `M:/C_Offload/pgsrc/pgsql/bin/postgres.exe -D M:/C_Offload/pgdata-2026-12-01 -p 55432 -h 127.0.0.1`, started 2026-12-01 05:10 local, parent `cmd.exe`. It has no `salis` role. It looks like another session's setup in progress, which is why I created nothing in it. For whoever owns it: `loadDotEnvFile` in `server/src/env.ts` lets a value already in the process environment win over `.env`, so a process-scoped `DATABASE_ADMIN_URL` redirects the harness without touching `.env`.
- **Docker is not installed on this machine** (`docker: command not found`). SMSGate's server cannot run here. `deploy/staging` uses Docker, and staging runs with `NODE_ENV=production` (`deploy/staging/README.md:78`).
- **Shell gotcha:** `grep` on this machine is `ugrep`, and Git Bash rewrites patterns that start with `/` into Windows paths, so they match nothing. Use a pattern without a leading slash, or a fixed string.

## 10. Design choices worth knowing when reviewing

- **No production boot guard for `smsgate`.** Staging runs with `NODE_ENV=production`, so a guard would have blocked the intended staging use. Every status surface says "test gateway" instead. Whether a guard with an explicit opt-in is wanted is an open decision.
- **No delivery-report webhook**, matching the Twilio adapter. SMSGate has one (`/api/3rdparty/v1/webhooks`).
- **Health check mode is `live`** in the Integration Center, because messages really do reach handsets. The wording says it is a test gateway and not a provider. The status-honesty suite only forbids the word "live" on rows whose `configured` flag is false.

## 11. Open items

Owner decisions (recorded in `docs/gov-access/messaging-and-otp.md`):

1. Where the gateway may run. Staff phone numbers only; never customers.
2. How long a text stays readable in the gateway's database, and who may read it.
3. Whether the push relay through `api.sms-gate.app` is acceptable for the test numbers in use.
4. The Android app's licence.
5. Switching to `MESSAGING_TRANSPORT=unifonic` once the account and sender name are approved.

Engineering follow-ups, none of them started:

1. Run `cd server && npm run typecheck && npm test` once the `salis` role exists, and record the real output.
2. Deploy SMSGate on a host with Docker and send one code in Arabic and one in English. Confirm the `message_deliveries` row is `sent` with provider `smsgate`.
3. If the owner wants it on staging, a compose service (MariaDB, server, worker) in `deploy/staging/docker-compose.yml` plus a route through the reverse proxy for the phone's HTTPS. This changes a shared environment, so it needs the owner's go-ahead.
4. Decide on a production guard, and on whether `GO_LIVE_RUNBOOK.md` and `PRODUCTION_SETUP_CHECKLIST.md` should name `smsgate` as not for production.
5. Optional: the JWT token path instead of Basic auth, and a delivery-report webhook.
6. Pre-existing doc gaps noticed and left alone: `PROVIDERS.md` section 4.1 still says codes go out "through Unifonic" only, and lines 41-42 (at handoff) carry a duplicated, contradictory "Deferred, not built" pair.

## 12. One correction made while writing this report

The first version of `PROVIDERS.md` section 4.4 and of the open question in `messaging-and-otp.md` stated that the gateway keeps message text until its background worker hashes it, "never if the worker is not running". That went beyond what the project's README supports, because its config also has a "real-time" hashing setting. Both places, and section 6 above, now say the retention period was not determined. No code changed in that correction.
