# MVP-20 — Evidence: verify transactional email and account recovery delivery

**Outcome: NEEDS_HUMAN.** Everything an agent can build and test up to the boundary is built and tested on this
tree: the sending-domain pre-flight (environment + SPF/DKIM/DMARC over public DNS), the public-origin boot guards,
and a delivery-boundary suite that follows the emailed reset, invite and approval links end to end and proves what a
refused recipient records. What the acceptance criteria ask for cannot be produced by an agent: an authorised
operator must publish DNS for a real domain, provision a relay, receive real messages in both languages, trigger a
real bounce, and capture that evidence. Nothing here invents a verified domain, a provider success or a delivery —
no real relay, mailbox, DNS zone or government endpoint was contacted, and no secret was read or written.

**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`**, branch `mvp-06/staging-config`. The working tree also
carries other lanes' uncommitted work (§9).
**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, PostgreSQL 16 reachable on `localhost:55432`;
the server harness dropped and rebuilt `salis_auto_test` from the committed migrations for every file it ran.
**Fixture/live mode:** **fixture only.** The SMTP side ran against the local mock (`server/tests/provider-mocks.ts`);
the pre-flight's DNS half ran against an injected zone in tests, and its one live-CLI smoke run (`--no-dns`) opened
no socket. No `.env` value was read; the only `.env*` change is variable NAMES with no values in
`server/.env.example`.
**Recorded:** 2026-10-26, +0300.

---

## 1. Prerequisite evidence was checked, not assumed

| Dependency | What the queue claims | What is actually on the tree | Consequence for this task |
|---|---|---|---|
| **MVP-14** | prerequisite | **Untraceable.** No `project-control/completion/evidence/MVP-14.md`, no `MVP-14*` work file, and the token `MVP-14` has zero occurrences anywhere in the repository (searched `project-control/`, `docs/`, `deploy/`, `.github/`). No lane's evidence references it either. | Recorded as a gap, not assumed done. Nothing this task builds depends on a hidden MVP-14 artefact: the email transport, ledger and recovery flows are complete and tested on the tree. If MVP-14 was meant to deliver a verified sending domain or a public origin, that is exactly what the operator step in `deploy/email/SENDING_DOMAIN.md` still requires — and it remains undone, as it must until an operator does it. |
| **MVP-16** | prerequisite | **Done.** `MVP-16-OPEN-WORK.md` records it; `drizzle/0108_integration_center.sql` refuses any status outside `not_connected`/`needs_credentials`/`sandbox`/`live`; `server/tests/integration-status-honesty.test.ts` pins the vocabulary. Re-ran that suite now: 9 tests passed. | The honesty layer this task builds on is real: email reports `configured` only when `EMAIL_TRANSPORT=smtp` **and** `SMTP_HOST`, `EMAIL_FROM` and `APP_PUBLIC_URL` are all present, and nothing may claim a connection it does not have. |

Neither prerequisite is a blocker: MVP-16 is satisfied, and MVP-14's absence is recorded rather than papered over.

## 2. What the brief asked, and what the tree showed

| Work item | Found before this task | Done here |
|---|---|---|
| 1. Verified sending domain, SPF/DKIM/DMARC policy, configured transport | The transport existed (`server/src/integrations/email.ts`, three honest states, TLS by default, shared per-recipient ledger) and `PROVIDERS.md` §5.1 said "publish SPF, DKIM and DMARC" — but **nothing checked any of it**. The go-live runbook's P-20 was a sentence with no procedure, no evidence table and no tool. `EMAIL_FROM` and the two link bases were free-text: a `http://` or `localhost` origin, or a base with a query string, silently produced broken or plaintext credential links. | **Built:** `tools/email/sending-domain-check.mjs` — the value-blind pre-flight (sender mailbox, public origin, the two links the server will mail, TLS settings, SPF syntax and relay include, DMARC policy incl. RFC 7489 §6.6.3 organisational-domain inheritance, DKIM incl. CNAME-following), plus **`deploy/email/SENDING_DOMAIN.md`** — the operator sequence with blank evidence tables and redaction rules. **Guarded:** `APP_PUBLIC_URL` and `APPROVAL_LINK_URL_BASE` are refused at boot when they cannot produce a link a customer can open (§3.2). |
| 2. Validate invites, password reset, approval links, bounced/retried delivery, correct public origins | `messaging-email.test.ts` proved the messages send and the reset/invite links work, but: the link's **origin and base path** were never asserted; no test built a link from an origin with a base path or trailing slash; the SMTP mock could not refuse a recipient, so **no test exercised a bounce at all** — the `failed` ledger path, the 503 surface and a retry were untested for email; the approval link's base was asserted nowhere. | **Built:** `server/tests/email-delivery-boundary.test.ts` (14 tests) — §3.3. **Extended:** the SMTP mock can refuse the next RCPT with a 5xx (permanent) or 4xx (deferral) reply. |

## 3. What this task changed

### 3.1 `tools/email/sending-domain-check.mjs` + `tools/email/sending-domain-check.test.mjs` (new, 27 tests)

The pre-flight an authorised operator runs on their own machine before trusting a reset link:

- `EMAIL_FROM` parses as one mailbox on a domain that is not a placeholder, a reserved test suffix or a free mailbox
  provider; the report prints the **domain only** — a local part is somebody's name, and this output is meant to be
  pasted into evidence.
- `APP_PUBLIC_URL` is an absolute URL with no query or fragment (both the reset route and the approval route append
  `?token=…`, and a base with its own query swallows it), https in production, not loopback or single-label, and —
  when `CORS_ORIGINS` is set — its origin is allowed, because the reset page loads from that origin and then calls
  the API. It renders the **exact two links** the server will mail (`/reset-password?token=…`,
  `/invite-acceptance?token=…`) from the same join `otp-delivery.ts` uses.
- The transport: `EMAIL_TRANSPORT=smtp` with neither `SMTP_SECURE` nor `SMTP_REQUIRE_TLS` fails (a token in clear),
  a URL-shaped `SMTP_HOST` fails, `SMTP_USER` without `SMTP_PASSWORD` (or the reverse) fails, port 25 warns.
- SPF: exactly one `v=spf1` record, a default that is not `+all`, at least one authorising mechanism, the relay's
  documented `include:` when `--relay-spf-include` names it, and the RFC 7208 §4.6.4 ten-lookup limit as a warning.
- DMARC: `v=DMARC1` first, a `p=` value, `p=none` reported as a **warning** (a ramp is a decision, not a defect),
  `rua` recommended, `pct<100` and a missing `sp=` noted; if the exact name has no record, the organisational
  domain's record is read and *said so* (RFC 7489 §6.6.3).
- DKIM: only when the operator supplies the selector — it belongs to the relay and is not guessable; a missing
  selector is `SKIP`, never a pass. The record may sit behind a CNAME.
- `--no-dns` runs the environment half offline; `--json` prints one object for the evidence file. Exit 0/1/2.

Its test suite runs the DNS half against an injected zone, so every branch is exercised against literal records.
Two tests are load-bearing beyond the tool: one proves no password, mailbox or token reaches the report; one reads
`server/src/security/public-base-url.ts` and asserts the boot guard and this tool still refuse the same URL shapes —
they are two copies of one rule, and a test is what keeps them one rule.

### 3.2 Boot guards on the two public link bases (`server/src/security/public-base-url.ts` new; `integrations/config.ts`, `env.ts`)

`publicBaseUrlProblem()` (shape: absolute, scheme, no credentials, **no query or fragment**, has a host) and
`publicHostProblem()` (production: not loopback, not a single-label host, not a private/reserved literal, not a
reserved `.test`/`.example`/`.invalid` suffix). Deliberately **not** a reuse of `assertPublicUrl` (`outbound-url.ts`):
that one guards tenant-named URLs, resolves DNS and must fail closed offline; this one runs at boot, where a DNS
failure is not an unsafe deploy. `isPrivateAddress` is shared, so the address rules cannot disagree.

- `APP_PUBLIC_URL` (`integrations/config.ts`): shape refined in every environment; in production, `https` on a
  public host is required whenever the value is set. Empty stays allowed — an unconfigured deployment sends no link
  at all, and `emailConfigured` already reports the missing keys.
- `APPROVAL_LINK_URL_BASE` (`env.ts`): shape refined in every environment; production refuses the development
  `http://localhost:5173/estimate-approval` default, because the reminder worker and the issue-link route would text
  every customer a link to their own phone.

The message is a refusal sentence, not a number: `APPROVAL_LINK_URL_BASE points at localhost. The estimate approval
link is sent to customers, so production must name the public URL of the approval screen…`.

### 3.3 `server/tests/email-delivery-boundary.test.ts` (new, 14 tests) + `provider-mocks.ts` refusal control

The suite runs the whole plane against the SMTP mock with `APP_PUBLIC_URL=https://portal.salisauto.test/app/`
(base path **and** trailing slash, on purpose — the shape an operator copies out of a browser) and
`APPROVAL_LINK_URL_BASE=https://portal.salisauto.test/app/estimate-approval`:

| Test | What it pins |
|---|---|
| reset link | the mailed link is exactly `<origin>/app/reset-password?token=…` (no `//app`), the token resets the password, and signing in with the new password works |
| invite link | the link is `<origin>/app/invite-acceptance?token=…`; the token previews the invited address, accepting sets the password, signing in works |
| approval link | `POST /estimates/:id/issue-approval-link` returns `url` beginning with the configured base (not the default), and the token in it loads the estimate on `GET /public/estimates/:token` |
| 550 bounce | the API answers 503 `external_dependency_unavailable`, no message is sent, and the new `message_deliveries` row is `failed` with the relay's `550` in `error` — purpose `reset`, recipient masked `h***@salisauto.sa`, never the local part, never a token |
| cooldown after the bounce | an immediate second reset answers 202 with `resendAfterSeconds` and **sends nothing** — the failure consumed the per-destination budget, and the honest consequence is a cooldown, not a duplicate storm |
| 451 deferral | recorded `failed` with the `451` text, rather than retried behind the caller's back |
| retry | the same receipt send after the refusal produces a second ledger row `sent` and a real Arabic message; the first row is still `failed` |
| bounced invite | the account is left `pending`, no mail exists, and a second `POST /admin/staff` with the same address answers **409** — §4 is the finding |
| boot guards | `APP_PUBLIC_URL` with a query, a relative value, `http` in production, a `.test` host in production and `localhost` in production are all refused; a base path and a trailing slash are accepted; `APPROVAL_LINK_URL_BASE` refuses the localhost default in production and accepts a public https URL in every environment |

`provider-mocks.ts` gained one additive capability, `refuseNext(count, reply)`: the next `count` RCPT TO commands are
answered with the given reply (5xx permanent, 4xx deferral). No existing mock behaviour changed —
`messaging-email.test.ts` still passes unchanged (16 tests, re-run after the change).

### 3.4 Documentation and wiring

- **`deploy/email/SENDING_DOMAIN.md`** (new) — the operator checklist: the two origins and what each is for; the
  sending-domain decision; what to copy from the relay (its documented `include:` and its selector — never guessed);
  the three DNS records with the ramp; the environment table (names only); how to run the pre-flight and what each
  failure means; nine evidence flows with what "pass" means; the blank evidence record (§7) with the redaction
  rules; and §8, the open questions that are not engineering's to invent.
- **`server/.env.example`** — added the missing variable NAME `APPROVAL_LINK_URL_BASE=` (no value) and comments for
  `EMAIL_FROM`/`APP_PUBLIC_URL` stating the rules the code now enforces.
- **`docs/17_API_INTEGRATION/PROVIDERS.md`** §5.1 — the `APP_PUBLIC_URL` row now states the real rule; the go-live
  paragraph points at the checklist and the pre-flight; the test table gained the boundary suite and the tool's own
  suite.
- **`docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md`** — P-20 now says SPF **and DKIM and DMARC** and requires the
  delivery evidence, grounded in the checklist; the §7.2 DNS row says the include and selector come from the relay
  and names the verification command.
- **`docs/gov-access/REGISTER.md`** — the MVP-20 note: no government or regulated-authority dependency was found or
  touched; the relay is a commercial sub-processor (P-09/DPA), and the neighbours checked are recorded there.
- **`.github/workflows/ci.yml`** — one step in the existing tooling job runs
  `node --test tools/email/sending-domain-check.test.mjs`, so the pre-flight cannot rot silently. (CI itself is
  still down: DEF-091.)

### 3.5 Not changed

No route, screen, contract entity, schema, migration, dependency or `BASELINE.json`. No migration number was
allocated because no schema change was made — `npm run check-migrations` reports 140 migrations, journal and files
in step, tip snapshot `0139_snapshot.json` present, and no pending schema changes. `ZATCA_MODE`, `EMAIL_TRANSPORT`
and every secret stayed as they were.

## 4. What writing the tests found

1. **A bounced staff invite cannot be recovered.** `createStaffUser` commits the `pending` user, issues the
   challenge, then sends; if the relay refuses, the route answers 503 and the account is left pending with a live
   invite token — but no route mints a fresh link, and a second `POST /admin/staff` answers 409
   `email_taken`. The same shape exists in `grantCustomerPortalAccess`. Pinned in the suite (not papered over); the
   fix is a resend route plus a screen action, which is a follow-up task, not something an operator should work
   around in the database. Recorded in the checklist's §8 as the thing an operator must know on the first bounce.
2. **Asynchronous bounces are not ingested.** The ledger records what the relay answered at submission time. A
   message the relay accepts and later fails looks `sent` until a human looks at the relay. Consuming DSNs or a
   provider webhook needs the relay's own signed report format, which is not guessed here — it is the first open
   question in the checklist's §8.
3. **The mock itself was hiding the failure path.** Until `refuseNext` existed, the suite could not express "the
   relay said no", which is why email was the one channel whose `failed` path had no test.
4. **The development approval-link default was production-safe by luck, not by rule.** `APPROVAL_LINK_URL_BASE`
   defaulted to `http://localhost:5173/estimate-approval` with no environment check anywhere; the guard now makes
   the failure a boot refusal in production and a test in every environment.

## 5. Acceptance criteria, point by point

| Criterion | Verdict | Evidence |
|---|---|---|
| An authorised operator supplies real-domain delivery evidence | **NOT MET — needs_human.** No DNS record has been published, no relay account exists in this deployment, no message has reached a real mailbox, and no bounce has been observed. The checklist's §7 tables are blank on purpose; nothing here may fill them. | `deploy/email/SENDING_DOMAIN.md` §6–§7 (the flows and the blank record); §5 of this file (the pre-flight is ready but has never run against a real zone) |
| Included recovery/invite flows work | **Met, at the fixture boundary.** The reset link, the invite link and the approval link are asserted character-exact against the configured origins and followed end to end (token → password → sign-in; token → preview → accept → sign-in; token → public estimate load), in both languages for the mailed copy (existing suite) and with the ledger recording every refusal. | §3.3; `messaging-email.test.ts` 16 tests still passing |
| No secret is written to repository/evidence | **Met.** No `.env` value was read or written; the only `.env*` edit adds the NAME `APPROVAL_LINK_URL_BASE=` with no value. The pre-flight prints the sending domain, mechanisms and policy — never the mailbox's local part, the password or a token — and a test asserts exactly that. | §3.1; `sending-domain-check.test.mjs` "the report never carries the password, the mailbox or a token" |

## 6. Commands run, and their real results

| Command (from) | Result |
|---|---|
| `node --test tools/email/sending-domain-check.test.mjs` (root) | **27 passed, 0 failed** |
| `node tools/email/sending-domain-check.mjs --no-dns` (root, smoke with fixture env) | report printed, exit 0; the live-DNS path was **not** exercised against any real zone |
| `npx vitest run tests/email-delivery-boundary.test.ts` (server) | **14 passed** |
| `npx vitest run tests/messaging-email.test.ts` (server, after the mock change) | **16 passed** |
| `npx vitest run tests/env-hardening.test.ts tests/env.test.ts tests/integration-status-honesty.test.ts` (server) | **36 passed** (22 + 5 + 9) |
| `npm run check-migrations` (server) | `check-migrations OK — 140 migrations, journal and files in step, tip snapshot 0139_snapshot.json present, generate reports no schema changes` |
| `npm run typecheck` (server) | **2 errors, both from untracked files other lanes left in the shared tree, neither this task's:** `tests/obd-live-bridge.test.ts(17,10)` (`'"../src/integrations/obd"' has no exported member named 'liveObdBridge'`) and `scripts/deploy-rehearsal.ts(463,24)` (`TS2345` — a file that appeared at 21:09 while this task was running). Both are `??` in `git status`. With exactly those two files excluded via a temporary tsconfig (deleted after each run), `tsc --noEmit` exits **0** — every tracked server file, including all of this task's, typechecks |
| `npm run typecheck` (packages/contract) | exit 0 |
| `npm test` (packages/contract) | **22 passed** (2 files) |
| `npm run gates` (app) | exit **0** (registry, tokens, bundle budgets, headers, a11y, i18n coverage, verified claims, golden paths 23/23, …) |
| `npm run typecheck` (app) | exit 0 |
| `npm test` (app) | First run: 3 files failed / 5806 passed with 13 worker-start timeouts — the machine was saturated by leftover vitest processes from earlier runs (since killed). Clean re-run with `--maxWorkers=2`: **5940 passed, 1 expected fail, 2 failed in 1 file** — `tests/mvp-scope-reconciliation.test.ts`, an **untracked** file from another lane whose count ratchets disagree with the current registries (`expected 1278 to be 1425`, `expected 225 to be 275`). This task changes no app file, screen or route, so those ratchets are not its drift |
| `npm test` (server, full suite) | **294 files: 288 passed, 6 failed; 4836 tests: 4815 passed, 19 failed, 1 expected fail, 1 skipped** (one run, 87 min). Attribution, each proved by an isolation re-run of the five files afterwards (**58/58 passed**): **migrate-guard (1) — this task's regression, now fixed:** `runMigrations` calls `loadEnv()` first, so the new approval-base guard fired before the refusal that test exists to prove; the test's production stubs gained the same one-line baseline the file already used for the three earlier guards, and it passes. **backup-restore-drill (6) — environmental:** every failure is `scratchDatabases()` seeing `salis_auto_test_drill_20261025123512_62596`, a scratch database left by an earlier run killed mid-drill on this shared machine; dropped it, and the file passes 12/12. **repair-cases (10), pdpl (1), maintenance-schedules (1) — wall-clock, pre-existing:** all three compute expectations from `Date.now()` (`lossDate: tomorrow`, a 30-day deadline, `today`'s snooze bound) and the run crossed the Asia/Riyadh–UTC midnight (per-file results stamped 22:51Z = 01:51 +0300), so `tomorrow` was `today` and a deadline landed a day early; their sources are unmodified in this tree, this task does not touch them, and each file passes in isolation outside that window |

## 7. What is still external (the operator's list)

Full detail in `deploy/email/SENDING_DOMAIN.md`; the short version:

1. [D] choose the sending domain (a dedicated subdomain is recommended in §1) and the public web origin;
2. provision the relay for that domain and copy its documented SPF `include:` and DKIM selector;
3. publish SPF, DKIM and DMARC (§3 of the checklist), then re-run the pre-flight with real DNS;
4. set the environment values (§4), restart, and confirm `email` reads `live` in diagnostics;
5. run the nine evidence flows (§6) — including a real bounce and a retry — and fill the blank tables in §7;
6. decide, as the owner: the DMARC ramp (`p=none` → `quarantine` → `reject`), the `rua` mailbox, and the relay as a
   sub-processor under P-09 with counsel's eyes on the DPA.

Until 5 is done by an authorised operator, "transactional email is verified" is not a claim this project can make.

## 8. New gaps and the next eligible task

| Gap | Where it is recorded | Suggested next task |
|---|---|---|
| A bounced staff/customer invite cannot be reissued (no route; re-invite answers 409) | §4 here; `server/tests/email-delivery-boundary.test.ts` pins it; `deploy/email/SENDING_DOMAIN.md` §8.2 tells the operator not to work around it | A `POST /admin/staff/:id/resend-invite` route (`admin:e`, audit, supersede the old challenge) plus a screen action, contract-first |
| Asynchronous bounces (DSN/provider reports) are not ingested; an accepted-then-failed message looks `sent` | `deploy/email/SENDING_DOMAIN.md` §8.1 (open question to the chosen relay) | Once a relay is chosen: a signed report/webhook boundary in the same idiom as the Unifonic delivery report |
| MVP-14 is untraceable in this repository | §1 here | The orchestrator should re-issue or re-point that task |
| `app/tests/mvp-scope-reconciliation.test.ts` (untracked) disagrees with the registries by ~147 screens / 50 endpoints | §6 here | The lane that owns the scope ledger must reconcile its baseline with the registries |

## 9. Unrelated work preserved

The working tree carries other lanes' uncommitted changes (`.github/workflows/ci.yml`, `app/*`, `docs/*`, …). This
task edited only the files listed in §3 and §6, plus the production baselines of two existing server test fixtures
(`env-hardening.test.ts` and `migrate-guard.test.ts`: each stubs the production variables `loadEnv()` checks, and
the new approval-base guard is now one of them, as their own comments explain). Three untracked files from other
lanes were **left exactly as found** and are named where they block a check: `server/tests/obd-live-bridge.test.ts`
and `server/scripts/deploy-rehearsal.ts` (server `typecheck`) and `app/tests/mvp-scope-reconciliation.test.ts`
(app `npm test`). No commit was made by this task; everything is left in the working tree for the orchestrator.
