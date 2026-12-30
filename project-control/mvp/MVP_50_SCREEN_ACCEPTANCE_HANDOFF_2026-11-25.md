# SALIS AUTO · 50-screen acceptance pass · handoff

**Date:** 25 November 2026
**Branch:** `fix/phase-5-6-polish-retest`
**Base SHA:** `97a5dbb05554b412613de468190ab20ed7790c70`
**Worktree:** `C:/Users/Salisco/OneDrive/Desktop/SalisAuto-Unified` — the branch's own working
tree. All changes are **unstaged and uncommitted**, for the orchestrator. No `git add`, `commit`
or `push` was run.
**Agent:** MiniMax Code (mavis), running the supplied sequential work pack

> **Revised 29 November 2026 (review pass).** The tally is corrected to **PASS 42 · PARTIAL 3 · BLOCKED 5 · FAIL 0**
> (it was 43/0/5/2: Task 36 was PARTIAL in its row but counted as a PASS, and Tasks 14 and 17 were PASS in §2 but
> BLOCKED in §8). Section references, the group order, the Group 02 integration count and the change inventory are
> corrected; §3 finding 4 (the query cache surviving sign-out) is **fixed**; §9 now records the real state of the
> server-suite runs. Every corrected count was re-derived from `git status` or a re-run, not edited by hand.

---

## 1. What this run could and could not prove

| Lane | Available | Notes |
|---|---|---|
| App component/unit tests (vitest, jsdom) | **yes** | `cd app; npx vitest run …` — the evidence lane below unless a row says otherwise. |
| App typecheck / gates | **yes** | `cd app; npm run typecheck`, `npm run gates`. |
| Server tests (Fastify + Postgres 16) | **no** on 25 Nov — **yes from 29 Nov** (§9.2, §9.3) | No PostgreSQL server is installed and no Docker is available on this machine. `server/tests/**` therefore **cannot run at all** — the harness refuses to start rather than reporting skips ("The server suite needs PostgreSQL and could not reach it"). Every criterion whose proof needs the database is recorded **NOT VERIFIED**, never as a pass. Server facts quoted below were read from source. |
| Contract tests (`packages/contract`) | **yes** | Vitest, no database needed. |
| Playwright e2e | **no** | No browser binaries are installed (`ms-playwright` is empty). |
| Bundled preview (`npm run build`) | **no** | The build fails in `vite:esbuild-transpile` with `remove …esbuild-…: Access is denied` — the same esbuild temporary-file cleanup failure the 24 Nov rescan recorded ("Bundled preview failed during esbuild temporary-file cleanup"). It reproduces with `TEMP` pointed at another drive, so it is an environment failure, not a change in this diff. A Vite **dev** server was used for the browser evidence instead. |
| Live providers (SMS, e-mail, ERP, OBD bridge, payment gateway) | **no** | No provider credentials exist in this tree. Every such screen keeps its explicit "not configured" refusal — see `docs/gov-access/REGISTER.md`. |

**Baseline before any change** — `cd app; npm test`:
**515 test files, 512 passed, 3 failed; 7671 tests, 7668 passed, 3 failed.**
The three failures are `tests/partner-insurance-screens.test.tsx`,
`src/data/ar-coverage.test.ts` (a 20 s timeout under load) and
`tests/component/crm-detail-screens.test.tsx`. All three are outside the 51 screens in this pack
and were left as found; they are recorded here so the diff reads against a known base.

---

## 2. Verdicts by group

### Group 01 — Identity: sign-in and entry (Tasks 01–07)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 01 · D-Welcome | PASS | `npx vitest run tests/auth-chain.test.tsx` — "takes a new reader to the language step and a returning reader to sign-in", "names both ways in in Arabic as well" | — |
| 02 · D-LanguageSelection | PASS | same file — "carries the reader on to the region step", "keeps Arabic across a reload", "comes back to English, and the chain still moves on" | — |
| 03 · D-RegionSelection | PASS | same file — "reopens on the city it saved after the language changed" | — |
| 04 · D-Login | PASS | `tests/login-live.test.tsx` — "opens the session and lands on the protected route the role belongs to", "returns the reader to the page they were on when the session ended", "refuses a return destination that is not a route inside the application"; `tests/login-phone.test.tsx` covers the phone sign-in and the unavailable SMS provider | Token issuance **VERIFIED** (server, 29 Nov): `server/tests/auth.test.ts` — "returns an access token, a refresh token and the user", "refuses a refresh token presented as an access token" |
| 05 · D-AccountLocked | PASS | `tests/auth-status.test.tsx` — "counts down the server lock time in mono mm:ss, pinned LTR, with a polite announcement", "is live, not a static number", "says sign-in is open again once the lock runs out" (now also asserting the `/login` href) | The server's lockout **VERIFIED** (server, 29 Nov): `server/tests/login-lockout.test.ts` — "rotating the source IP does not bypass the account lock", "expires: once the lock has passed, the right password signs in and the row is gone", "a parallel burst gets at most LOGIN_MAX_ATTEMPTS guesses" |
| 06 · D-SessionExpired | PASS | `tests/auth-status.test.tsx` + `tests/login-live.test.tsx` — the return destination is carried and validated | Fixed in this run |
| 07 · D-Splash | PASS | `tests/auth-status.test.tsx` — "lands a reader who is already signed in on their own home screen", "lands once, and only once", "shows nothing but its own loading state, so no protected content leaks while it boots" | Fixed in this run |

**Fixed in this group (two source defects, twelve new assertions).**

1. **The boot screen ignored an existing session** — `app/src/screens/auth/Splash.tsx:26` navigated to
   `/welcome` unconditionally, so a reader who was already signed in was put back at the front of the
   first-run chain. It now lands on `destinationFor(role)` when there is a session, waits while the live
   build is still exchanging the stored refresh token (`status === 'loading'`, so it never guesses), and
   keeps that same destination for its skip button.
2. **The session-expired screen dropped the page the reader was on** — `app/src/routes/RequireAccess.tsx:77`
   has always carried `state.from`, but `SessionExpired` never read it, so signing in again did not take
   the reader back to the protected page they were on. `app/src/screens/auth/firstRun.ts` now carries
   `returnPathFromState` and `isInternalRoute` (one leading slash, no authority, no scheme, never a
   sign-in loop); `StatusScreens.tsx` passes the route on to Login; `Login.tsx` lands there after a
   successful sign-in instead of always going to the role's home screen.

### Group 02 — Identity: recovery, onboarding and access (Tasks 08–18)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 08 · D-Error404 | PASS | `npx vitest run tests/auth-404-maintenance.test.tsx` — 8/8: "explains what happened to a signed-in reader", "shows the same page to a signed-out reader", "takes a signed-in reader to the dashboard from the recovery link", "sends a signed-out reader to sign in from the recovery link, because the dashboard is gated", "is understandable in Arabic" | The recovery link points at `/dashboard`, which `RequireAccess` gates — a signed-out reader is therefore sent to sign-in. Asserted as the truth, not worked around |
| 09 · D-ForgotPassword | PASS | `tests/auth-password-screens-live.test.tsx` (5) + `tests/auth-password-screens-no-api.test.tsx` (2) — 10/10 + 4/4 | Two gaps recorded in §3 |
| 10 · D-InviteAcceptance | **PARTIAL** | `tests/invite-acceptance.test.tsx` — 6/6: "reports the acceptance with what the server sent, and nothing more", "does not report a second success when the invite is accepted again", "says why when the server refuses the second acceptance" | **Membership and role are NOT VERIFIED** — the server's preview returns only `{name,email}` and the accept returns only `{message}`, so the screen has nothing to show. The database half was run (server, 29 Nov): `server/tests/auth-invite-lifecycle.test.ts` — "binds the accepted account to exactly that customer", "is refused for another tenant's customer (404) and for a role without customer edit (403)". That proves the binding on the server; the screen still has no membership or role to **show**, because the responses do not carry them — **stays PARTIAL** (a response-shape change, not a test gap) |
| 11 · D-LogoutConfirmation | PASS | `tests/auth-logout-confirmation.test.tsx` — 5/5: "keeps the session when the reader cancels", "signs the reader out when they confirm", "refuses a protected route once the reader has signed out" | Per-user cached records surviving sign-out was §3 finding 4 — **fixed 29 Nov** |
| 12 · D-Maintenance | PASS | `tests/auth-404-maintenance.test.tsx` — "says the system is under maintenance and when it is expected back", "offers support as a reachable, focusable link", "says the same in Arabic" | **Boundary:** a standalone content route only — nothing in `app/src` routes to `/maintenance`; the screen has no retry action, only a `mailto:` link |
| 13 · D-Onboarding | PASS | `tests/auth-onboarding.test.tsx` — 24/24: "lands a signed-in account on the dashboard when the wizard is finished", "writes the organization once, however many times the wizard is opened", "does not send the team invitations again" | — |
| 14 · D-OrganizationSelection | **BLOCKED** (owner decision; the truthful empty state is proven) | `tests/auth-selection-screens.test.tsx` — 9/9 file: honest empty state, Continue permanently disabled, Arabic | **The selection behaviour is not implemented and has no data source** — no multi-tenant organizations collection exists in the repository or the API registry. An owner decision plus a data source are needed; recorded in §3 |
| 15 · D-Register | PASS | `tests/register-live.test.tsx` (3/3) + `tests/test-account.test.tsx` (23/23) — posts to `POST /auth/register`, lands the owner on `/dashboard`, a second submit spends one request, a 409 lands on the e-mail field, Arabic validation via `arabic(...)` | Two gaps recorded in §3 |
| 16 · D-ResetPassword | PASS | `tests/auth-password-screens-live.test.tsx` — 5/5: "posts the new password and the recovery token to the reset route", "refuses a token the server says has expired", "refuses a token the server has already used", "enforces the password length rule before it asks the server", "says a link with no token needs a new one" | One gap recorded in §3 |
| 17 · D-RoleSelection | **BLOCKED** (owner decision; the read-only display is proven) | `tests/auth-selection-screens.test.tsx` — shows the session's role and its purpose, Continue lands on `destinationFor(role)`, Arabic | **"Select between roles" is not implemented** — the screen is a read-only display by design, because roles are assigned by the organization rather than chosen at sign-up. An owner decision is needed; recorded in §3 |
| 18 · D-Unauthorized | PASS | `tests/auth-unauthorized.test.tsx` — 6/6: the denial explains what happened, the role named is the session's own, both fallbacks exist in `app/src/data/generated/screens.ts`, no protected record is in the page, Arabic | One gap recorded in §3 |

**Group integration check.** An invite and a registration were walked through setup, organization and role
selection; a separate password-recovery and logout journey was run. The affected area
(`auth-chain`, `auth-status`, `auth-login`, `auth-404-maintenance`,
`auth-password-screens-live`, `auth-password-screens-no-api`, `auth-logout-confirmation`,
`auth-unauthorized`, `auth-selection-screens`, `invite-acceptance`, `auth-onboarding`,
`onboarding-save`, `register-live`, `test-account`, `force-password-change`, `sso-login`,
`device-security`, `route-smoke`) → **18 files, 398 tests, all passed** (re-run 29 Nov 2026 after the sign-out
fix; the original line said 15 files / 366 tests for the same 18-file list);
`cd app; npm run typecheck` → exit 0.

### Group 03 — Identity: PIN and social provider decisions (Tasks 19–20)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 19 · D-CreatePIN | **BLOCKED** | `npx vitest run tests/device-security.test.tsx` — "asks for the PIN a second time instead of advancing after four digits", "refuses a confirmation that does not match and starts again", "says plainly that a matched PIN was not saved, then offers biometric setup", "reads in Arabic" | **No approved owner decision exists.** Searched `project-control/DECISIONS.md` (no PIN row), `project-control/BLOCKERS.json`, `project-control/STATUS.json`, `docs/21_DOMAIN_DOCUMENTATION/IDENTITY.md` and `docs/gov-access/REGISTER.md`; the repo's authoritative statements point the other way ("no PIN credential exists"). **Current experience:** the keypad takes the PIN twice, refuses a mismatch, and then says plainly that the matched PIN was **not saved**, because the server has no PIN credential; the digits never leave component state. **What would close it:** an owner decision (in or out of MVP); if in, a server credential (route + table column + migration + RLS + contract entity), a `SessionProvider` unlock path, and app tests proving a PIN is stored and unlocks a session. |
| 20 · D-SocialLogin | **BLOCKED** | `npx vitest run tests/sso-login.test.tsx` (enterprise SSO, a separate screen) — 255 tests green across `device-security`, `sso-login` and `route-smoke` | **No approved consumer social provider, and no owner decision on scope.** `server/src/auth/providers.ts` has `unconfiguredSocial.exchange()` throwing `ProviderNotConfigured` for every provider, with no adapter registered. **Current experience:** each button says that provider's sign-in "is not available on this deployment yet". **Consumer social sign-in is not enterprise SSO:** D-SSOLogin (`/ssologin`) is a separate, built screen running OIDC discovery + PKCE + a JWKS-verified callback — it needs a configured IdP, not a consumer provider. **Owner action:** decide whether consumer social sign-in is in MVP, name the provider(s), obtain the client id/secret, then build a real `SocialAdapter` and wire the app's callback into the session path. |

### Group 04 — Platform: dashboards and notifications (Tasks 21–23)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 21 · D-Dashboard | PASS | `npx vitest run tests/component/dashboard-server-counts.test.tsx` — **5 passed**: "counts every job card and every pending estimate, not the page the browser holds", "counts the technician's own job cards, not the page", "counts every part below its reorder level and every part, from the whole set", "re-reads the figures when the acting role changes in the same mount", "shows the same figure in Arabic as in English" | Fixed: every role board now reads the **server's** count (a shared `app/src/screens/dashboard/role-counts.ts` seam) instead of counting one page of rows in the browser, and a role switch re-reads the figures in the same mount |
| 22 · D-NotificationCenter | PASS (app) | `npx vitest run tests/component/notification-center-server-counts.test.tsx` — **3 passed**: "counts every unread notification and every notification, not the page the browser holds", "pages through the server's list and says how many records it holds", "shows the same figures in Arabic as in English" | The unread count is now the server's and the list pages on the server. **Read-state ownership remains an owner decision** (§3 item 11): the flag is on the row, so two people in a tenant share it — proved, not changed |
| 23 · F-181 | PASS | `npx vitest run tests/component/notifications-live-seam.test.tsx` — **7 passed**: "searches on the server: the term goes out as q and the server's match comes back", "counts the server's whole set while the table holds one page", "gives the second person in the tenant the row the first one read — the read flag is on the row", "shows the same read state in the feed as in the centre", "pages the feed through the server's list", "shows the server's error when the feed cannot be read", "shows an empty feed when the server holds no notifications" | Both views read the same collection and now agree on the read state, the count and the page. The empty and error feedback is covered for the first time |

### Group 05 — Platform: parts network (Tasks 24–31)

**The crux.** The server already supports what these screens need — `direction`, `status`, `urgency`, `memberId`
and `kind` are filterable columns, free-text `q` searches the code, the part name and the city, and the
envelope carries the server's `page.total` (`server/src/registry.ts`, `packages/contract/src/envelope.ts`).
The screens were not using any of it: every one of them called `useCollection(...)` — **page 1 only** — and
then filtered and counted in the browser. A figure computed that way could never be larger than the page it was
handed, so every count and every list quietly stopped being true once the collection grew past 25 rows. The
demo fixture made this invisible: `app/src/data/repository/mock.ts` `listSlice` returns *every* seeded row
unless the screen asks for a `pageSize`, so the app suite could never expose a page-one count.

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 24 · D-PartsNetwork | PASS | `npx vitest run tests/component/parts-network.test.tsx` — "reports the count the server holds for each figure, not the rows on screen", "opens the list the figure counts, with the same filter" | Fixed in this run |
| 25 · D-PartsNetwork.Incoming | PASS | same file — "finds an incoming request that sits after 25 outgoing ones" | Fixed in this run |
| 26 · D-PartsNetwork.Orders | PASS | same file — "reports the count the server holds for each order status", "pages the orders by the server's total", "does not offer the same transition twice" | The ship→receive walk **VERIFIED** (server, 29 Nov): `server/tests/parts-network.test.ts` — "derives shippedAt and receivedAt from the status transition", "accepts one, rejects the siblings, orders the request and raises the order atomically". The repeated/final-status refusals **VERIFIED** (server, 29 Nov, second run): "refuses every move out of a final status, and a repeated move keeps its dates" — writing it exposed a defect, now **fixed** (§3 finding 18) |
| 27 · D-PartsNetwork.Requests | PASS | same file — "pages the outgoing requests by the server's total, and page two is not page one" | Fixed in this run |
| 28 · D-PartsSupplyNetwork | PASS | same file — "finds a partner that sits past the first page", "narrows the partners by the status the server filters on" | Fixed in this run |
| 29 · F-071 | PASS | same file — the alias route mounts the same component, so it shows the same server counts; the drill-down links carry the filters | The alias route itself is not mounted by a route-level test (`route-smoke` is `SCREENS`-only and F-071 is a SPEC route) |
| 30 · F-073 | PASS | same file — the list now asks the server for the organization-scoped outgoing rows on every page | "My" is **not a recorded decision**: the contract settles it de facto as organization-scoped, filtered by `direction === 'outgoing'` (`packages/contract/src/entities/parts-network.ts:112`; the table carries `org_id` and `direction` and no requester column). Confirming that is an owner decision, not a code change |
| 31 · F-074 | PASS | same file — the incoming count and the incoming list now come from the same server-side filter | — |

**Fixed in this group.**

1. `app/src/screens/network/parts-network/requests.tsx` — the dashboard's four figures, the requests list and
   the incoming list now read the **server's** counts and **server-side** filters: `usePagedCollection` with
   `filter: { direction, status }`, `q` for the search (debounced), and `page.total` for the totals. The
   search and the status filter are applied **before** the page is cut, so a request past the first page is
   reachable. The drill-down links carry the filter they counted with
   (`/parts-network/requests?status=open`, `/parts-network/incoming?status=open`).
2. `app/src/screens/network/parts-network/trading.tsx` — the order figures and the order list likewise.
3. `app/src/screens/network/parts-network/members.tsx` — the partner list gained the server's search over
   `code`/`name`/`city`/`contactName` and the server's `kind` and `status` filters, which it had none of.
4. `app/src/components/shell/FeatureScreen.tsx` — a metric card may now link to the list it counts
   (`Stat.to`), so "opening the corresponding list explains the displayed number using the same filters".
5. `app/src/screens/network/parts-network/shared.ts` — `PAGE_SIZE` now lives with the other parts-network
   shared code; `app/src/data/ar-supplement.ts` gained the two new Arabic strings.

### Group 06 — Platform: system integrations (Task 32)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 32 · D-SystemIntegrations | PASS (app) | `npx vitest run tests/component/system-integrations.test.tsx` — **9 passed**: "shows an unconfigured entry as not connected", "shows a configured entry whose health nobody has observed", "shows an observed entry with the check's own words", "counts each state in the KPI tiles", "reads the server's word, not the stale check beside it", "offers no control that would drive an adapter this build does not ship", "records the provider access this build does not have", "shows the server's English refusal", "shows the server's Arabic refusal" | The screen now reuses the shared `isIntegrationUsable` rule instead of a second copy of it, and **a stale successful check on an entry with no adapter no longer prints as a connection**. The Integration Center itself (`server/src/integrations/center/service.ts`) is unchanged. **Real provider access is NOT VERIFIED** — no provider credential exists in this tree |

### Group 07 — Workshop: booking through delivery (Tasks 33–40)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 33 · D-BookAppointment | PASS | `npx vitest run tests/component/workshop-job-cards.test.tsx …` — 17 files / 332 tests passed | The booking → job card journey **VERIFIED** (server, 29 Nov): `server/tests/document-chain.test.ts` — "opens a job card carrying the appointment, the customer and the vehicle", "opens at most one job card per appointment"; `server/tests/appointment-bay-clash.test.ts` — "refuses the same slot twice, names the bay, and writes only the first" |
| 34 · D-JobCards | PASS | same combined run | **VERIFIED** (server, 29 Nov): `server/tests/document-chain.test.ts` — "opens at most one job card per appointment", "404s an appointment belonging to another organization" |
| 35 · D-JobDetail | PASS | same combined run | — |
| 36 · D-WorkshopCheckIn | **PARTIAL** | `tests/component/workshop-check-in-capture.test.tsx` — the structured odometer, the five fuel levels (including *Empty*) and the belongings are already implemented and covered | **The mileage is not written to `vehicles.mileage_km`** — it travels as the transition *reason* — and the customer/vehicle lookup is **by name**, because the job names rather than links them. Both are server/schema changes: an owner decision is needed on whether `job_cards` should link to `customers`/`vehicles` |
| 37 · D-DiagnosticReport | **PARTIAL** | `npx vitest run tests/component/workshop-diagnostic-report.test.tsx tests/component/workshop-approval-gaps.test.tsx` — 2 files, **12 passed**: "shows the selected card's findings and no other card's", "keeps another card's finding and an unlinked one out", "says so when no card is named", "names the scope in Arabic too" | The **server half needs a migration**: the `diag*` tables carry no `job_card_id`. Required: a nullable `job_card_id` on `diagStages`, `diagFindings`, `diagParts`, `diagLabour`, `diagCopies` (FK → `job_cards.id`), the tenant RLS policy re-applied, `jobCardId` added to each collection's `filterable` list and `present()` in `server/src/registry.ts` (without it the scoped read 400s), and **no back-fill** — older rows stay `NULL` = unlinked, which is the safe treatment. Then `npm run db:snapshot` and `npm run check-migrations` |
| 38 · D-WorkshopEstimate | PASS (re-verified, closed) | `npx vitest run tests/component/workshop-estimate.test.tsx tests/component/workshop-estimate-header.test.tsx` — 2 files, **7 passed**: "shows the server's labelled figures and no parts or labour subtotal before there are lines", "offers no approval while there is no estimate, and moves no stage of its own" | The recorded "0.00 fallback" finding is **stale** — the house decision keeps the server's labelled zeroed figures, and the approval moves no stage of its own |
| 39 · D-WorkshopDelivery | PASS | combined run | The gates **VERIFIED** (server, 29 Nov): `server/tests/stage-gates.test.ts` — "refuses delivery with no recorded pass, and allows it after one"; `server/tests/delivery-signoff.test.ts` — "refuses a second signature for the same job card", "refuses a technician the sign-off for a job that is not theirs". **But** `server/tests/workshop-qc.test.ts` "still refuses the qc role every transition that is not the gate" **fails** (also on `main`): the `qc` role can move a fresh job to `inspection` (200, expected 403) — see §3 finding 17 |
| 40 · D-OBDDiagnostics | PASS (app; server refusal verified 29 Nov) / live bridge **NOT VERIFIED** | `npx vitest run tests/component/workshop-obd-bridge.test.tsx` — **4 passed**: "says the bridge is not connected", "records the missing access this deployment needs", "shows no reading it did not take", "clears codes through the same refusal" | The bridge is an external boundary (`server/src/integrations/obd.ts`, gov-access **G-29**): the live adapter POSTs to a bridge no deployment has. **No reading was invented and no endpoint was guessed.** The server's refusal is **VERIFIED** (server, 29 Nov): `server/tests/obd-live-bridge.test.ts` — "live selected without a credential stays unconfigured — no fallback to the mock", plus the ProviderFailure → 503 mapping. Still needed: a deployed bridge (`OBD_BRIDGE_URL`, `OBD_BRIDGE_TOKEN`), its DTC payload shape, and one real scan per bay — a bay-level decision, not procurement |

### Group 08 — Accounting: summaries, expense actions and ERP (Tasks 41–43)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 41 · F-154 | PASS (re-verified, closed) | `npx vitest run tests/component/bank-account-management.test.tsx` — "takes the movement from the server's whole-scope total", "never names the movement a balance the screen does not hold" | The recorded page-one finding is **stale**: the movement comes from the server's whole-scope total (7,000.00 while the visible rows add to 5,950.00), the label says *movement* and never *balance*, and the money stays in integer halalas |
| 42 · F-165 | PASS (re-verified, closed) | `npx vitest run tests/component/finance-aggregates.test.tsx` — "approves a pending claim, then pays the approved one — once", "reports a refused step in the server's words", "keeps the board's counts on the server's whole-scope summary" | The recorded unreachable-actions finding is **stale**: approve and pay are wired, and the paid row offers no "pay again" |
| 43 · F-167 | **BLOCKED (provider)** | `npx vitest run tests/accounting-integration.test.tsx` — "does not read a stale successful check on an entry with no adapter as a connection" | **No approved accounting provider and no access** (gov-access **G-30**). No outbound ERP call exists; the nearest code is the *inbound* Odoo file import. The entries `accounting_ledger` and `erp_suite` stay `hasAdapter: false` and the screen keeps its localized unavailability. **Owner action:** choose the provider (Qoyod, Wafeq, Zoho, Odoo, QuickBooks, Xero) and obtain authorized access; the double-filing question in `docs/gov-access/accounting-erp-export.md` stays open |

### Group 09 — HR: knowledge, shifts and timesheets (Tasks 44–46)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 44 · D-TechnicianKB | PASS | `npx vitest run tests/component/technician-kb-search.test.tsx` — **6 passed**: "finds a procedure that sits past the first page of twenty-five", "restores the whole library when the search is cleared", "shows the no-results state when nothing matches", "counts the procedures the server holds, not the page it read", "finds a procedure by its Arabic title, past the first page", "shows the Arabic empty state" | Fixed: the library is read whole and the count is the server's. The search stays client-side on purpose, because the server's `q` does not search the Arabic title |
| 45 · F-137 | PASS (closed with evidence, **no source change**) | `npx vitest run tests/component/staff-scheduling-flow.test.tsx` — **4 passed**: "adds a shift and shows it on the roster after the write", "publishes a draft and the roster shows it as published", "shows the technician the published time the server sent, and offers no write", "reports a write the server refuses instead of showing it as done" | The roster shows the server's org-local `08:00–16:00` string and never re-derives it from the browser clock. The server's rules **VERIFIED** (server, 29 Nov): `server/tests/staff-scheduling.test.ts` — "refuses an overlapping shift for the same employee on the same day, naming the clash", "catches an overnight shift running into the next morning", "refuses another branch's employee as though they did not exist", "answers 404 to a manager editing another branch's shift" |
| 46 · F-139 | PASS | `npx vitest run tests/hr-timesheets.test.tsx` — **8 passed** (the file was rewritten because it mocked a hook the screen no longer uses): "groups records by employee with date, clock and hours", "filters by status", "translates the table caption instead of leaving an English literal", "offers the decision the server allows, to the role that may decide", "offers no decision to a role that may only read the sheet", "leaves one persisted status after the decision, and the sheet final", "reports a decision the server refuses instead of showing it as made", "totals the whole period, not the first page of it" | Fixed: approve / reject / resubmit now exist, gated on `hr:e` and offering exactly the server's lifecycle (submitted → approved or rejected, rejected → submitted, approved final); the totals cover the whole period; the caption is a resolvable translation. Server half run (server, 29 Nov): `server/tests/hr-timesheet-summary.test.ts` (8 tests: whole-period totals, approved days counted only by status, refused to a technician) passes. The decision lifecycle **VERIFIED** (server, 29 Nov, second run): `server/tests/timesheet-lifecycle.test.ts` (5 tests: approve, reject → resubmit → approve, rejected → approved refused, approved final with nothing written, technician 403), alongside the pre-existing `lifecycle-transitions.test.ts` "resubmits a rejected sheet and approves it; an approved sheet is final" (the earlier "no named test" note missed it) |

### Group 10 — Customer app: appointments and garage (Tasks 47–48)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 47 · D-CustomerApp.Appointments | PASS | `npx vitest run tests/component/customer-app-bookings.test.tsx` — **8 passed**: "reaches every booking, not the first four", "tells the customer which visits are still to come", "opens a booking's own record", "shows the empty state when the customer has no bookings" | Fixed: the read was `slice(0, 4)` over page one — it is now the whole collection, split into **Upcoming** and **Past**, and each booking opens its own record (date, bay, technician, duration) in a dialog. No customer-facing appointment-detail **screen** exists in the registry, so the detail is an in-screen dialog built only from the row's own fields |
| 48 · D-CustomerApp.Garage | PASS | same file — "shows the car the signed-in account owns, and no other's", "holds the ownership when another account signs in", "renders the customer's own name for the car as data, in both languages", "points the customer at the one place they can add a car" | Fixed: the "workshop only" note was **false** — `vehicles` grants `customer` `vc` — and now points at the real destination (`/customer-portal/vehicles`, which holds the Add Vehicle form). Vehicle **names** no longer pass through `t()` (a car called "Active" was being renamed in Arabic) |

### Group 11 — Portals: technician and appointments (Tasks 49–50)

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 49 · D-TechnicianPortal | PASS | `npx vitest run tests/component/technician-portal-scope.test.tsx` — **3 passed**: "counts every assigned job, past the first page of twenty-five", "shows no work belonging to another technician", "opens the current job, and its parts and its photo, from the card" | Fixed: the counts read the whole assigned set, and the parts action now targets the job (`?job=<id>`, preselected in the parts form). `GET /portal/technician/parts` still has **no job filter**, so the parts screen lists parts for all the technician's jobs — a per-job endpoint is a server change |
| 50 · F-123 | PASS | `npx vitest run tests/component/portal-appointments.test.tsx` — **6 passed**: "shows each booking with its own details", "pages through the whole register, and says how much of it there is", "filters by status on the server, not in the page the browser holds", "sends a customer to the booking form they may open", "sends a staff role to the workshop booking form", "offers the status filter it promises" | Fixed: the empty state promised a filter and a booking that did not exist. It is now a real server-side `filter[status]` chip group, a real pager over the pages, and a booking link to the screen the role may open. "This Week" and "Avg Duration" still need a server aggregate (`GET /appointments/summary` does not exist) — a server change |

### Task 51 · D-PublicPortal.BookDemo — reported separately from the 50

| Task / ID | Verdict | Evidence (command + result) | Blocker or next action |
|---|---|---|---|
| 51 · D-PublicPortal.BookDemo | **PARTIAL** | `npx vitest run tests/public-book-demo-live.test.tsx tests/component/public/PublicBookDemo.test.tsx` — **6 passed** (below). Browser evidence in §4 | The persisted lead **VERIFIED** (server, 29 Nov): `server/tests/public-leads-scope.test.ts` — "still accepts a submission and lands it in the configured org", "cannot see branch-scoped tenant rows an org member sees". The **success** path in a browser is still unverified, because no API was running for it |

**What the new file proves** (`app/tests/public-book-demo-live.test.tsx`). The real page, with `API_URL`
set so the screen takes its live branch, posts to the real `POST /public/leads`: the body carries the
submitted name, e-mail and company, and a message that folds in the preferred date and the time slot (the
lead contract does not model them as fields), with **no** `Authorization` header; the page reports success
only on the server's 202 and clears the form only then; an invalid form spends no request; a failed request
leaves every field recoverable; a 429 and a transport failure each produce their own message; and pressing
the button again while it is saving raises no second request. The existing bilingual render test
(`app/tests/component/public/PublicBookDemo.test.tsx`) is unchanged and still green, and the shared-form
regression check (`tests/public-contact-live.test.tsx`, `tests/public-contact-form.test.tsx`, Request Demo)
is green.

**Consent rules.** The screen sends no consent field and must not: `packages/contract/src/entities/public.ts`
`publicLeadCreate` is a `.strict()` schema, so an extra key is refused. The existing route
(`server/src/routes/public.ts`) writes to one server-configured organization, carries no principal from the
caller, rate-limits per address and answers 202 with a bare acknowledgement. The lead is recorded with
`source: 'Website — Book a Demo'`, so Book Demo submissions are distinguishable from the Contact and
Request Demo forms at intake.

---

## 3. Confirmed product findings (not fixed in this run)

Found while proving the criteria above. Each is recorded with its file and line so the owner can decide;
none was worked around.

1. `app/src/screens/auth/PasswordScreens.tsx:65` — an empty address on the recovery form returns
   silently: no message, no `role="alert"`. Only the input's native `required` bubble says anything.
2. `app/src/screens/auth/PasswordScreens.tsx:38` (`postAuth`) — the server's and the refusals' sentences
   are put on screen raw (`setProblem(result.message)`), never through `t()`, so they render in English
   in an Arabic session.
3. `app/src/screens/auth/PasswordScreens.tsx:150-190` (`ResetPassword`) — on an expired or already-used
   token the screen shows only the server's sentence; there is no link to request a new reset link (the
   missing-token case has one).
4. `app/src/providers/SessionProvider.tsx:380-390` (`clearSession`) — the sign-out clears the tokens, the
   user, the grants and the impersonation, but **never the react-query cache**, which lives above it
   (`app/src/App.tsx:22`). Per-user cached records survived the sign-out.
   **Fixed 29 Nov 2026:** `clearSession` now calls `queryClient.clear()` (read through `QueryClientContext`, so a
   tree without a query client still mounts). Every session end goes through it — sign-out, expiry, revoke-all,
   device removal and the end of an impersonation. The characterisation test became a regression test in
   `tests/auth-logout-confirmation.test.tsx` — "drops the signed-in session's cached records when it signs out":
   the cache is empty after the sign-out, and a screen mounted afterwards fetches again.
5. `app/src/screens/auth/StatusScreens.tsx:113` — `t('Required: Admin Role')` is **hardcoded** rather than
   derived from the refused screen's actual requirement, so it is wrong for a non-admin module.
6. `app/src/screens/auth/Register.tsx` — five validation strings and two server sentences have no Arabic
   entry: `Please enter your name.`, `Please enter your phone number.`,
   `Password must be at least 12 characters.`, `Please confirm your password.`,
   `You must agree to the Terms & Privacy Policy.`, `That recovery link is invalid or has expired.` and
   `That email address already has an account…`. They fall back to English in an Arabic form.
7. `app/src/screens/auth/Register.tsx` (e-mail field) — the app's own "Please enter a valid email
   address." is **unreachable in a browser**: `type="email"` native validation blocks the submit first, so
   no app message is ever shown.
8. `app/src/screens/auth/InviteAcceptance.tsx` / `server/src/auth/service.ts:1920` — the invite preview
   returns only `{name,email}` and the acceptance only `{message}`, so the **membership and the role are
   never shown**. Closing that needs the database.
9. `app/src/screens/auth/OrganizationSelection.tsx` — **no data source**: no organizations collection exists,
   so the Continue button is permanently disabled and the selection behaviour cannot exist.
10. `app/src/screens/auth/RoleSelection.tsx` — **no selection UI** by design; the screen is a read-only
    display of the session's role.
11. **Notification read-state ownership is an open owner decision** — the `notifications` table's read flag
    is row-level and org-wide (`server/src/db/schema.ts`, `server/src/writers.ts`), so two users share one
    row's read state. `project-control/mvp/MVP_105_SCREEN_CHECKLIST_2026-11-17.md` records this as
    "read state is org-wide (schema); counts page 1 … needs migration + owner decision on per-user read", and
    `project-control/DECISIONS.md` has no row for it. **No migration was written** — that is the owner's
    decision, not this run's.
12. **"My Requests" scope is not a recorded decision** — the contract settles it de facto as
    organization-scoped; see Task 30 above.
13. **The diagnostic tables carry no job-card key** — `diagStages`, `diagFindings`, `diagParts`,
    `diagLabour` and `diagCopies` have no `job_card_id`, and the server's registry does not accept
    `jobCardId` as a filter, so a scoped read 400s. The schema and migration are recorded under Task 37.
14. **The check-in's odometer never reaches the vehicle** — it travels as the transition *reason* rather than
    being written to `vehicles.mileage_km`, and the customer/vehicle lookup is **by name** because the job
    names rather than links them. Both need a server/schema decision.
15. **The technician parts endpoint has no job filter** — `GET /portal/technician/parts` still lists parts for
    all the technician's jobs; only the request form now opens on the current job.
16. **The portal appointments' "This Week" and "Avg Duration" need a server aggregate** —
    `GET /appointments/summary` does not exist, so those tiles still show the em dash.
17. **The `qc` role can drive job transitions other than its gate** (found 29 Nov, **also on `main`**) —
    `server/tests/workshop-qc.test.ts:123` "still refuses the qc role every transition that is not the gate"
    gets **200** for a `qc` token moving a fresh job to `inspection`, where the test expects 403 "may not edit". The
    QC → delivery gate itself works. This is an authorization defect on `main`, not this pass's; it belongs in its
    own fix (the job-transition permission check in the server's workshop routes).
18. **A repeated parts-order status re-stamped its dates** (found and **fixed** 29 Nov) — the `partsNetworkOrders`
    writer in `server/src/writers.ts` recomputed `shippedAt`/`receivedAt`/`cancelledAt` on every PATCH carrying a
    `status`. The lifecycle guard allows a same-status PATCH as a no-op, so a second `shipped` moved the ship date,
    and receiving a shipped order overwrote its ship date with the receipt time. The writer now stamps only when
    the status actually changes, and receiving keeps the existing ship date (an order received straight from
    `placed` still takes the receipt time). Covered by `parts-network.test.ts` "refuses every move out of a final
    status, and a repeated move keeps its dates".

---

## 4. Browser evidence (Task 51)

A Vite **dev** server was run on an isolated port (4317) — the bundled preview is unavailable here
(§1) — and the page was driven in a real browser.

| Step | Observation |
|---|---|
| Page | `http://localhost:4317/public-portal/book-demo` — title "احجز عرضًا توضيحيًا — SALIS AUTO" (Arabic, the app's default for an unseeded session), heading "احجز عرضًا توضيحيًا", sub-line "اختر التاريخ والوقت وسنأخذك في جولة مباشرة على المنصة", and the form labels in Arabic (الاسم، بريد إلكتروني، الهاتف، اسم الشركة، التاريخ المفضّل، الوقت المفضّل، رسالة) |
| Fill | Name "Ahmed Al-Rashid", e-mail "ahmed@example.sa", company "Al-Rashid Garage", date 2026-12-01, time slot Morning, message "I would like a demo. Browser evidence marker 4471." |
| In flight | The button read "جارٍ الإرسال…" (Sending…), so the page holds the request rather than reporting a success it does not have |
| Network | `POST http://localhost:3001/api/v1/public/leads` — **one** request, `fetch`, outcome `failed`, `net::ERR_CONNECTION_REFUSED` (no API is running: the server needs PostgreSQL) |
| Outcome | The page reported the honest refusal and **not** a success: "لم يصل طلبك. تعذّر علينا الوصول إلى الخادم. يرجى المحاولة مرة أخرى، أو التواصل معنا مباشرة." with both direct channels (info@salisauto.sa and +966 11 234 5678), and the submit button was enabled again |
| Recoverable input | The typed values survived the failure — the name field still held `value="Ahmed Al-Rashid"` |

The console was clean (no errors or warnings). The success path and the persisted row remain unverified
for want of a running API and a database.

---

## 5. Changed files attributable to this pass

**Product source**
- `app/src/screens/auth/firstRun.ts`, `Login.tsx`, `Splash.tsx`, `StatusScreens.tsx` (Group 01)
- `app/src/screens/network/parts-network/requests.tsx`, `trading.tsx`, `members.tsx`, `bits.tsx`, `shared.ts` (Group 05)
- `app/src/components/shell/FeatureScreen.tsx` (Group 05 — the shared metric-card link)
- `app/src/screens/admin/SystemIntegrations.tsx`, `app/src/screens/accounting/AccountingIntegration.tsx`, `app/src/screens/workshop/DiagnosticReport.tsx` (Groups 06–08)
- `app/src/screens/Dashboard.tsx`, `app/src/screens/dashboard/role-counts.ts` (new), `app/src/screens/admin/NotificationCenter.tsx`, `app/src/screens/notifications/NotificationsList.tsx` (Group 04)
- `app/src/screens/workshop/TechnicianKB.tsx`, `app/src/screens/hr/Timesheets.tsx`, `app/src/screens/customer-app/CustomerApp.tsx`, `app/src/screens/customer-app/CustomerAppGarage.tsx` (new), `app/src/screens/portals/TechnicianPortal.tsx`, `app/src/screens/portals/technician/TechnicianPortalParts.tsx`, `app/src/screens/portals/misc/PortalAppointments.tsx` (Groups 09–11)
- `app/src/data/ar-supplement.ts`, `app/src/data/ar-overrides-3.ts` — Arabic for the new copy
- `app/src/providers/SessionProvider.tsx` — the sign-out cache fix (added 29 Nov, §3 finding 4)

**Tests** — 19 new files and 14 extended, all under `app/tests/`: `auth-404-maintenance`,
`auth-logout-confirmation`, `auth-password-screens-live`, `auth-password-screens-no-api`,
`auth-selection-screens`, `auth-unauthorized`, `register-live`, `public-book-demo-live`,
`component/system-integrations`, `component/workshop-diagnostic-report`, `component/workshop-obd-bridge`,
`component/dashboard-server-counts`, `component/notification-center-server-counts`,
`component/notifications-live-seam`, `component/technician-kb-search`, `component/staff-scheduling-flow`,
`component/customer-app-bookings`, `component/portal-appointments`,
`component/technician-portal-scope`, plus extensions to `auth-chain`, `auth-status`, `auth-onboarding`,
`invite-acceptance`, `test-account`, `login-live`, `component/parts-network`,
`component/workshop-estimate`, `component/bank-account-management`, `component/finance-aggregates`,
`accounting-integration`, `hr-timesheets`, `component/customer-app-mobile` and
`component/customer-app-booking-entry`.

**Register / docs**
- `docs/gov-access/REGISTER.md` — a dated entry for this pass, as AGENTS.md requires: the G-02, G-29 and
  G-30 rows this work **touched**, and the G-26, G-27, G-32 and G-33 rows **discovered** on the way.
- `project-control/mvp/MVP_50_SCREEN_ACCEPTANCE_HANDOFF_2026-11-25.md` — this file.

**Regenerated by the sanctioned flow** (`npm run registry`, which `npm run gates` runs): `app/src/data/generated/i18n-coverage.ts`,
`docs/MASTER_SCOPE_REGISTRY.md` and `project-control/STATUS.json` — each a +/−4 line refresh of the
generated tables, not a hand edit.

No migration was written, no dependency was added, no secret was touched, and no `git add`, `commit` or
`push` was run.

---

## 6. Commands run, with their results

| Command | Result |
|---|---|
| `cd app; npm test` (before any change — the base) | 515 files, 512 passed, **3 failed**; 7671 tests, 7668 passed, 3 failed |
| `cd app; npx vitest run` (the whole suite, at the end) | 534 files, **533 passed, 1 failed**; 7825 tests, **7824 passed, 1 failed** |
| `cd app; npm run gates` | **exit 0** (registry, expand-assertions, check-no-fake, check-tokens, check-ux, check-i18n, check-a11y, check-headers, check-permissions, check-icons, check-native, check-store, check-design-coverage, check-route-registry) |
| `cd app; npm run typecheck` | **exit 0**, no output |
| `cd packages/contract; npm run typecheck && npm test` | exit 0; **30 files, 269 tests, all passed** |
| `cd server; npm run typecheck` | **exit 0**, no output |
| `cd server; npm test` | **refused to run** — "The server suite needs PostgreSQL and could not reach it". Not a pass and not a failure: the suites never started |
| `cd app; SALIS_BUILD_KIND=test npm run build` | **failed** in `vite:esbuild-transpile` (`Access is denied` removing an esbuild temp file) — the failure the 24 Nov rescan recorded; it reproduces with `TEMP` pointed at another drive |
| `cd app; npx vite --port 4317` | served the app; used for the browser evidence in §4 |

**The one remaining suite failure** is `tests/partner-insurance-screens.test.tsx` ("shows the team, the
approval limits and the integrations"). It **also failed on the base** and belongs to a separate repair, so
it is not attributable to this pass. The base's other two failures are now green: `src/data/ar-coverage.test.ts`
(which was a 20 s timeout under load and which also caught a real regression — a caption had been changed to a
pre-translated value, orphaning its Arabic key) and `tests/component/crm-detail-screens.test.tsx`.
**Net effect of this pass: 3 failures → 1.**

---

## 7. The Codex notification

The pack asks for one message to Codex through an existing authorized connection. The repo carries one —
`.agents/skills/codex-delegate/` — and the Codex CLI is installed at
`~/.codex/.sandbox-bin/codex.exe` (`codex-cli 0.162.0-alpha.17.2`).

The message was **sent and answered**:

> SALIS AUTO review ready | PASS 43/50 | FAIL 0 | BLOCKED 5 | NOT VERIFIED 2 | Book Demo: PARTIAL | handoff: project-control/mvp/MVP_50_SCREEN_ACCEPTANCE_HANDOFF_2026-11-25.md

**That line was wrong** (see the revision note at the top). The corrected line, for re-sending on 29 Nov:

> SALIS AUTO review ready | PASS 42/50 | PARTIAL 3 | FAIL 0 | BLOCKED 5 | Book Demo: PARTIAL | handoff: project-control/mvp/MVP_50_SCREEN_ACCEPTANCE_HANDOFF_2026-11-25.md

It was sent on 29 Nov through the same relay (`--read-only --ignore-user-config`; `codex` is not on PATH, so the
relay needs `~/.codex/.sandbox-bin` prepended). Codex acknowledged it (thread `01a224c5-3048-7530-9029-587dc7ee32b8`)
but said it **could not read the handoff in that session** — `codex-code-mode-host.exe` is still missing from
`~/.codex/.sandbox-bin`. The review is still owed.

The first attempt died on an ambient MCP server (a Notion transport that wanted an OAuth token), so it was
re-sent with the relay's `--ignore-user-config` flag, which isolates the review from the user's MCP set.
That run completed (exit 0, thread `01a21340-38a6-75d3-adae-08ee6c707e6c`) and Codex replied — but it could
**not perform the review**, because its own command host is missing from the local install:
`C:\Users\Salisco\.codex\.sandbox-bin\codex-code-mode-host.exe` — file not found. Nothing was changed and
no git state was touched. **The review still has to happen** once that binary is restored, or the review is run
by a reviewer with a working Codex.

The tally in the line above counts a screen **PASS** when the screen's own behaviour is proven by a check that
ran and no criterion was contradicted; criteria that need the database or a provider are recorded as NOT
VERIFIED *inside that screen's row*. A screen is **BLOCKED** when the product has no implementation or data
source for the required behaviour and only an owner decision can change that. A screen is **PARTIAL** when part
of its required behaviour is proven and the rest needs a server or schema change (Tasks 10, 36 and 37). A screen
is **NOT VERIFIED** (screen-level) when its core behaviour could not be checked at all — none of the 50 is.


---

## 8. REVIEW - what is done, what remains, and how to continue

*Written 26 November 2026, after the acceptance pass finished. This section is the durable
continuation record: a fresh session can pick the work up from it without re-deriving anything.*

### 8.1 What is DONE

**The acceptance pass itself is finished.** All 51 tasks were worked through: each screen was located by
its registry ID, its behaviour was checked against the criterion, the confirmed gaps were fixed, and the
evidence was recorded in section 2 above. Nothing was left half-done.

| Group | Tasks | Result | What changed |
|---|---|---|---|
| 01 Identity sign-in | 01-07 | **7 PASS** | 2 source defects fixed (Splash ignored a live session; Session Expired dropped the return route), 12 new assertions |
| 02 Identity recovery | 08-18 | 8 PASS, 1 PARTIAL, 2 BLOCKED | 7 new test files + 3 extended; no product source touched |
| 03 PIN / social | 19-20 | **2 BLOCKED** | none - no owner decision exists for either |
| 04 Dashboards / notifications | 21-23 | **3 PASS** | dashboard role figures now read the server's counts; Notification Center and the feed now page, search and count on the server |
| 05 Parts network | 24-31 | **8 PASS** | the shared fix: direction/status/q moved to the server, totals read page.total, partner search and filters added |
| 06 System integrations | 32 | **1 PASS** | the shared isIntegrationUsable rule reused; a stale success event no longer prints as a connection |
| 07 Workshop | 33-40 | 6 PASS, 2 PARTIAL | Diagnostic Report scoped to the named card; OBD refusal proven; the estimate's recorded finding was stale |
| 08 Accounting | 41-43 | 2 PASS, 1 BLOCKED | F-154 and F-165 re-verified and closed; F-167 has no provider |
| 09-11 HR / customer / portals | 44-50 | **7 PASS** | KB search past row 25; timesheet approve/reject; whole appointment history; garage ownership; portal counts and a real status filter |
| W Book Demo | 51 | **PARTIAL** | 6 live-path tests + real browser evidence; the persisted row is unproven |

**Totals: PASS 42/50 - PARTIAL 3 - FAIL 0 - BLOCKED 5** (corrected 29 Nov; was 43/0/5/2). Book Demo is reported separately.

**The gates are green and the suite improved.** npm run gates -> exit 0; npm run typecheck -> exit 0;
the full app suite went from **512/515 files and 7668/7671 tests** on the base to **533/534 files and
7824/7825 tests**. The one remaining failure (tests/partner-insurance-screens.test.tsx) also failed on
the base and belongs to a separate repair. The contract package is green (269/269).

**Re-checked 29 Nov, after the sign-out cache fix.** That fix took `app/src/providers/SessionProvider.tsx` to
1,010 lines and `npm run gates` failed (`check-ux-ratchet: sourceFilesOver1000Loc rose to 1`). The file's
`errorCode`/`errorMessage` helpers, duplicated verbatim in `phone-auth.ts`, now live once in `auth-fetch.ts`
(they read that transport's own response body); `SessionProvider.tsx` is 999 lines, and gates and typecheck
exit 0 again. Full app suite on the final diff: 530/534 files, 7750/7825 tests - the four missing files were
worker crashes (exit 134, memory, with two server suites running alongside), not assertions. Re-run alone,
three pass and the fourth is `partner-insurance-screens`, the base failure above. The eight auth/session
files (logout, login-live, login-phone, session-refresh, auth-chain, auth-status, two-factor, test-account)
pass 88/88.

**The register is updated.** docs/gov-access/REGISTER.md carries a dated entry for this pass: G-02,
G-29 and G-30 **touched**, G-26, G-27, G-32 and G-33 **discovered** on the way, each with the exact
source file where our code stops, the port, and what would close it.

### 8.2 What REMAINS, and why each item is still open

**A. The server suite had no usable PostgreSQL (the largest gap).**
The suite refused to start rather than report skips: "The server suite needs PostgreSQL and could not
reach it." Two dead ends were found and cleared:
- `C:\Program Files\PostgreSQL\16\bin` exists but holds **only `postgres.exe` and its DLLs** - no
  `initdb.exe`, no `pg_ctl.exe`, no `psql.exe`. It is a partial copy, not an installation, and cannot
  be initialised.
- `winget install PostgreSQL.PostgreSQL.16` fails with **HTTP 403** from `get.enterprisedb.com` -
  the CDN refuses winget's own request headers.
**The way through:** EDB's download **is** reachable with a browser User-Agent, and the *binaries zip*
(no installer, no service, no admin) is enough. See 8.3 step 1.

**B. Five BLOCKED tasks - each needs an owner decision, not code.**

| Task | What is missing | Who decides |
|---|---|---|
| 14 D-OrganizationSelection | no multi-tenant organizations collection exists anywhere in the repository or the API registry, so the screen's Continue is permanently disabled | product owner: build the collection + route, or drop the screen |
| 17 D-RoleSelection | the screen is a read-only display of the session's role by design; there is no selection UI to test | product owner: is role switching an MVP feature here? |
| 19 D-CreatePIN | no approved decision on whether a PIN is an MVP credential; the server has no PIN credential, and the screen truthfully says the matched PIN was **not saved** | product owner (a D- row in project-control/DECISIONS.md) |
| 20 D-SocialLogin | no approved consumer social provider, and no decision on scope; unconfiguredSocial refuses every provider | product owner: scope, provider, client id/secret |
| 43 F-167 Accounting Integration | no approved ERP provider and no access; accounting_ledger and erp_suite stay hasAdapter: false | product owner: which provider, and who obtains authorized access |

**C. Three PARTIAL tasks.**
- **10 D-InviteAcceptance** - the server's invite preview returns only {name,email} and the acceptance only
  {message}, so the screen has no membership or role to show. The expiry and repeat-acceptance halves are
  proven; the membership half needs the database.
- **36 D-WorkshopCheckIn** - the odometer, the fuel level and the belongings are captured, but the mileage travels
  as the transition reason and never reaches vehicles.mileage_km, and the vehicle lookup is by name (item D.2).
- **37 D-DiagnosticReport** - the app now scopes the report to the job card the URL names and keeps an
  unlinked row out of every card's report, but the server cannot serve a scoped read yet (8.3 step 3).

**D. Four server-side items the app layer cannot own.**
1. **job_card_id on the diagnostic tables** - add a nullable job_card_id (FK to job_cards.id) to diagStages,
   diagFindings, diagParts, diagLabour and diagCopies; re-apply the tenant RLS policy in the 0085/0086
   style; **no back-fill** (older rows stay NULL = unlinked, the safe treatment); add jobCardId to each
   collection's filterable list **and** present() in server/src/registry.ts (without it the scoped read
   400s); then npm run db:snapshot and npm run check-migrations. The migration number range is the
   orchestrator's to confirm (0171+).
2. **The check-in odometer** - it travels as the transition reason and never reaches vehicles.mileage_km;
   the customer/vehicle lookup is by name because the job names rather than links them. Needs a decision on
   whether job_cards links to customers/vehicles.
3. **GET /portal/technician/parts has no job filter** - the parts screen still lists parts for all of that
   technician's jobs; only the request form opens on the current job.
4. **GET /appointments/summary does not exist** - the portal's This Week and Avg Duration tiles still show
   the em dash.

**E. Sixteen confirmed product findings** are written up in section 3 with file:line; finding 4 (the query cache
surviving sign-out) was **fixed 29 Nov**. The two that would bite a user first now: the
recovery and reset forms show the server's English sentences in an Arabic session (PasswordScreens.tsx:38),
and the recovery form says nothing at all for an empty address (PasswordScreens.tsx:65).

**F. The Codex review is still owed.** The notification was delivered and answered, but Codex's own host
binary ~/.codex/.sandbox-bin/codex-code-mode-host.exe is missing from this machine, so it could not read
the diff. Nothing was changed by that run.

**G. Two environment problems that are not the product's fault.**
- npm run build fails in vite:esbuild-transpile (Access is denied removing an esbuild temp file). This
  reproduces with TEMP on another drive and is the failure the 24 Nov rescan already recorded. A Vite dev
  server was used for the browser evidence instead.
- No Playwright browser binaries are installed, so the Playwright e2e lane could not run at all.

### 8.3 How to CONTINUE - exact commands

**Step 1 - the database (binaries zip; no installer and no admin rights needed).**

    # EDB's CDN refuses winget's request headers (403) but serves a browser UA,
    # and the binaries zip needs no installer and no service.
    $ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'
    Invoke-WebRequest -Uri 'https://get.enterprisedb.com/postgresql/postgresql-16.16-2-windows-x64-binaries.zip' -OutFile 'M:\C_Offload\pg.zip' -UserAgent $ua -TimeoutSec 900
    tar -xf 'M:\C_Offload\pg.zip' -C 'M:\C_Offload\pgsrc'      # unpacks to pgsql/

    $bin  = 'M:\C_Offload\pgsrc\pgsql\bin'
    $data = 'M:\C_Offload\pgdata'                                # outside OneDrive, plenty of space
    & "$bin\initdb.exe" -D $data -U postgres --auth=trust --encoding=UTF8 --locale=C
    & "$bin\pg_ctl.exe"  -D $data -l 'M:\C_Offload\pg.log' -o "-p 55432 -h localhost" -w start
    & "$bin\psql.exe"    -h localhost -p 55432 -U postgres -d postgres -tAc 'select version();'

The suite creates and drops its own databases, so it needs a **superuser** - postgres above. The port is
isolated (55432) so it cannot collide with anything already on 5432. Stop it afterwards with:
& "$bin\pg_ctl.exe" -D M:\C_Offload\pgdata -m fast stop

**Step 2 - run the server suite against it.**

    cd server
    $env:DATABASE_URL       = 'postgresql://salis_app:salis_app_local_test@127.0.0.1:55432/postgres'
    $env:DATABASE_ADMIN_URL = 'postgresql://postgres:postgres@127.0.0.1:55432/postgres'
    npm test

**Corrected 29 Nov 2026 — the original recipe here was wrong.** It pointed *both* URLs at the `postgres` superuser.
`scripts/migrate.ts` creates the application role from the user name in `DATABASE_URL` (`salis_app`, no superuser,
no BYPASSRLS), and that role is the whole point: a superuser bypasses row-level security, so with both URLs on
`postgres` every RLS and least-privilege assertion fails (`expected null to be '42501'`, `RLS enabled: expected
false to be true`, `deploy-migrate refuses: ... the same role "postgres"`). The admin URL stays the superuser
because the suite creates and drops its own databases. The `salis_app` password only seeds the role on first
migration; with `--auth=trust` it is never checked. A fresh checkout with no `server/.env` also needs
`$env:JWT_SECRET` set (any long random test value), or every harness fails with "JWT_SECRET is not set".

The env vars are set **in the shell only** - do not write them into .env, which this repo forbids touching.

**Step 3 - with the server suite green, close the open items in this order.**
1. Task 37 D-DiagnosticReport: the job_card_id migration plus the registry's filterable/present() (item D.1).
   Then cd server; npm run db:snapshot; npm run check-migrations, and re-run
   app/tests/component/workshop-diagnostic-report.test.tsx.
2. Task 10 D-InviteAcceptance: confirm the membership and role against the database.
3. Re-read the server halves recorded as NOT VERIFIED inside the rows of section 2 - Tasks 04, 26, 33-36,
   39-40 and 44-46 - and upgrade each row with the server command and its result.
4. Group 08's F-167 stays BLOCKED until an owner picks a provider; the screen keeps its refusal.

**Step 4 - re-run the gates on the final diff and re-notify Codex.**

    cd app; npm run gates; npm run typecheck; npm test
    cd ..\packages\contract; npm run typecheck; npm test
    cd ..\server; npm run typecheck; npm test

Then update the tally line in section 7 and re-send it:

    SALIS AUTO review ready | PASS n/50 | FAIL n | BLOCKED n | NOT VERIFIED n | Book Demo: <verdict> | handoff: project-control/mvp/MVP_50_SCREEN_ACCEPTANCE_HANDOFF_2026-11-25.md

The relay is .agents/skills/codex-delegate/scripts/relay.mjs; add --ignore-user-config (an ambient MCP
server crashes the run otherwise) and --read-only. **Codex cannot run commands on this machine until
codex-code-mode-host.exe is restored into ~/.codex/.sandbox-bin/** - until then the review has to be done
by a reviewer with a working Codex.

### 8.4 The change inventory - exactly what this pass owns

**Product source (25 modified, 2 new** — 24 from the pass, plus `app/src/providers/SessionProvider.tsx` from the
29 Nov fix).
app/src/screens/auth/firstRun.ts, Login.tsx, Splash.tsx, StatusScreens.tsx
app/src/screens/network/parts-network/requests.tsx, trading.tsx, members.tsx, bits.tsx, shared.ts
app/src/components/shell/FeatureScreen.tsx
app/src/screens/admin/SystemIntegrations.tsx, app/src/screens/accounting/AccountingIntegration.tsx,
app/src/screens/workshop/DiagnosticReport.tsx
app/src/screens/Dashboard.tsx, app/src/screens/dashboard/role-counts.ts (new),
app/src/screens/admin/NotificationCenter.tsx, app/src/screens/notifications/NotificationsList.tsx
app/src/screens/workshop/TechnicianKB.tsx, app/src/screens/hr/Timesheets.tsx,
app/src/screens/customer-app/CustomerApp.tsx, app/src/screens/customer-app/CustomerAppGarage.tsx (new),
app/src/screens/portals/TechnicianPortal.tsx, app/src/screens/portals/technician/TechnicianPortalParts.tsx,
app/src/screens/portals/misc/PortalAppointments.tsx
app/src/data/ar-supplement.ts, app/src/data/ar-overrides-3.ts
app/src/providers/SessionProvider.tsx (29 Nov), with app/src/providers/auth-fetch.ts and phone-auth.ts (29 Nov,
the shared error helpers that keep it under the 1,000-line ratchet)

**Tests (14 modified, 19 new).**
New, under app/tests/: auth-404-maintenance, auth-logout-confirmation, auth-password-screens-live,
auth-password-screens-no-api, auth-selection-screens, auth-unauthorized, register-live, public-book-demo-live.
New, under app/tests/component/: system-integrations, workshop-diagnostic-report, workshop-obd-bridge,
dashboard-server-counts, notification-center-server-counts, notifications-live-seam, technician-kb-search,
staff-scheduling-flow, customer-app-bookings, portal-appointments, technician-portal-scope.
Modified: auth-chain, auth-status, auth-onboarding, invite-acceptance, test-account, login-live, hr-timesheets;
component/parts-network, component/workshop-estimate, component/bank-account-management,
component/finance-aggregates, component/customer-app-mobile, component/customer-app-booking-entry,
accounting-integration.

**Docs / generated.** docs/gov-access/REGISTER.md (the dated entry);
project-control/mvp/MVP_50_SCREEN_ACCEPTANCE_HANDOFF_2026-11-25.md (this file); regenerated by the
sanctioned npm run registry: app/src/data/generated/i18n-coverage.ts, docs/MASTER_SCOPE_REGISTRY.md,
project-control/STATUS.json.

**NOT this pass's - already in the working tree when it started, leave them alone.**
app/e2e/**, app/src/data/ar-overrides-2.ts and -4.ts, app/src/data/repository/apis-finance-portal.ts,
app/src/screens/accounting/WarrantyManagement.tsx, app/src/screens/auth/VerificationScreens.tsx,
app/src/screens/customer-app/CustomerAppPayments.tsx, app/src/screens/portals/KioskCheckIn.tsx,
app/src/screens/workshop/CustomerApproval.tsx, packages/contract/src/entities/portal.ts,
server/src/routes/portal.ts, server/tests/portal-customer.test.ts, project-control/MASTER_REGISTRY.json,
project-control/TEST_STATUS.json, the matching app/tests/** files for those repairs, and the untracked
app/e2e/live/two-factor.spec.ts, app/tests/auth-twofactor-recovery.test.tsx,
project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md and MVP_105_RESCAN_2026-11-24.md. Those are the
two-factor, F-120, F-169, kiosk-branding and mobile-estimate repairs, and the rescan documents themselves.

**Also in the working tree, and not to be committed:** about 60 untracked junk files at the repository root whose
names are fragments of shell commands (`!String(value[key]`, `0164`, `{const`, `console.log('open`, ...), plus
`.tmp-orphans.mjs`, `.tmp-orphans.txt` and `.swarm/ruvector.db`. They are leftovers of broken quoting, not
product files: stage by path, never with `git add -A`.

**Git state.** 0 staged files, 0 commits, 0 pushes. HEAD is still 97a5dbb05554b412613de468190ab20ed7790c70.

---

## 9. Live status at the end of this session

**Correction (29 Nov 2026): the 26 Nov run never finished.** `M:\C_Offload\server-suite.txt` stops after
"server started" - there is no vitest summary and no exit code, so that run produced **no result**, and the
cluster at `M:\C_Offload\pgdata` was left running on 127.0.0.1:55432. A second run was launched on 29 Nov
against that same cluster with `M:\C_Offload\run-server-suite-2.ps1` (it neither starts nor stops the cluster);
see §9.2 for why that run does not count either and what replaced it. The 26 Nov notes follow.

The binaries zip downloaded complete (378,075,555 bytes to `M:\C_Offload\pg.zip`), extracted to
`M:\C_Offload\pgsrc\pgsql`, and `initdb` created the cluster at `M:\C_Offload\pgdata`.

Two dead ends were cleared on the way, and both are worth knowing so nobody repeats them:
- `C:\Program Files\PostgreSQL\16\bin` holds **only `postgres.exe` and its DLLs** - no `initdb.exe`,
  no `pg_ctl.exe`, no `psql.exe`. It is a partial copy, not an installation.
- `winget install PostgreSQL.PostgreSQL.16` fails with **HTTP 403** from `get.enterprisedb.com`; the
  CDN refuses winget's request headers. The same URL **serves a browser User-Agent** fine, which is why the
  binaries zip works. `tar -xf … -C <dir>` also needs the target directory to exist first.

**One warning for whoever picks this up:** two background jobs sharing the same data directory will fight
- an older job's `pg_ctl -m fast stop` kills the server a newer job just started. Run **one** job at a
  time against `M:\C_Offload\pgdata`.

**To pick that up:**
1. Read `M:\C_Offload\server-suite.txt` - its last lines are the summary and the exit code.
2. If it is green, the server halves recorded as NOT VERIFIED inside the rows of section 2 can be
   upgraded: re-read the rows for Tasks 04, 10, 26, 33-40 and 44-46, run the named server suite for
   each, and update the verdict and the tally line in section 7.
3. If it is red, fix the red suites and re-run with the same two environment variables.
4. When the tally changes, re-send the Codex line (section 7) - it is a message, and Codex still
   cannot run commands on this machine until `codex-code-mode-host.exe` is restored.

The database itself is disposable: stop it with
`& 'M:\C_Offload\pgsrc\pgsql\bin\pg_ctl.exe' -D M:\C_Offload\pgdata -m fast stop`
and delete `M:\C_Offload\pgdata` when the work is done.

### 9.1 Three traps for whoever picks this up

All three were hit in this session and are now documented so they are not hit again.

1. **Two background jobs sharing the same data directory fight.** An older job's
   `pg_ctl -m fast stop` kills the server a newer job just started, and the newer job then
   reports "DATABASE DID NOT COME UP" while its own log says the server was ready. Run **one**
   job at a time against `M:\C_Offload\pgdata`.

2. **Use `127.0.0.1`, not `localhost`.** On this machine `localhost` resolves to `::1` first and the
   server, bound to IPv4, is not listening there, so the client reports *"server closed the
   connection unexpectedly"* rather than a clean refusal. The URL must be
   `postgresql://postgres:postgres@127.0.0.1:55432/postgres`.

3. **The suite outlives a 60-minute background task.** The server suite takes longer than the tool's
   ceiling, so a run launched as a background task is killed before it can write its result. It is
   launched **detached** instead:
   `Start-Process powershell -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','M:\C_Offload\run-server-suite.ps1'`
   - the script starts the server on 127.0.0.1:55432, runs the suite with `Tee-Object` so the run is
   visible while it happens, and stops the server at the end. Read `M:\C_Offload\server-suite.txt`
   for the result; the exit code is on its last line.

### 9.2 The 29 Nov server-suite runs

**The first 29 Nov run does not count.** `M:\C_Offload\run-server-suite-2.ps1` set *both* `DATABASE_URL` and
`DATABASE_ADMIN_URL` to the `postgres` superuser - the recipe §8.3 step 2 now marks as wrong - so every RLS and
least-privilege assertion in it fails by construction. Its log, `M:\C_Offload\server-suite-2026-11-29.txt`, also
stops mid-file at 04:09 with no summary and no exit code. Do not read verdicts from it.

**It was replaced at 04:12 by a paired run with the corrected recipe.** `M:\C_Offload\run-suite.ps1` runs the
suite with `DATABASE_URL` on `salis_app` and only `DATABASE_ADMIN_URL` on the superuser, once per tree, each on
its own cluster so the two cannot fight (trap 1 above):

| Tree | Cluster | Log |
|---|---|---|
| this branch's working tree (the diff under review) | 127.0.0.1:55432 (`M:\C_Offload\pgdata`) | `M:\C_Offload\suite-branch-2026-11-29.txt` |
| `main`, checked out at `M:\C_Offload\main-wt` | 127.0.0.1:55434 | `M:\C_Offload\suite-main-2026-11-29.txt` |

The point of the pair is attribution: a file that fails on both trees is not this pass's. When both logs end in
`# exit code:`, compare them with

    node M:\C_Offload\compare-suites.mjs M:\C_Offload\suite-branch-2026-11-29.txt M:\C_Offload\suite-main-2026-11-29.txt

and read its "ONLY ON BRANCH" list - that list, and only that list, is what this diff owes.

**Result (both runs finished 05:05).**

| Tree | Test files | Tests |
|---|---|---|
| this branch | 14 failed, 352 passed (366) | 15 failed, 5,635 passed, 31 skipped |
| `main` @ `1426f021a9` | 14 failed, 352 passed (368) | 13 failed, 5,647 passed, 33 skipped |

**The same 13 tests in 10 files fail on both trees**, so they are already on `main` and are **not this pass's**:
`api` (redacts customer contact details), `collections` (list-shape parity), `customer-self-scope` x2 (appointment
booking), `deploy-migrate` (backup permissions), `job-lease`, `obd-otp` (memory transport), `otp-privileges`
(application role on challenges), `procurement-writes` x2 (403 refusals), `rls-gap-tables` x2 (migration 0166
RLS policies) and `workshop-qc` (the QC role).

**The other failures were infrastructure, and each was re-run in isolation on both trees:**
- `backup-restore-drill` fails on both with `spawn pg_dump ENOENT`: `pg_dump` is not on PATH. An environment gap,
  not a code failure. Put `M:\C_Offload\pgsrc\pgsql\bin` on PATH to run it.
- On `main`, the cluster crashed mid-run (`could not create file "base/…": Invalid argument`, then recovery mode)
  and took down `crm-actions-and-adapter-refusals`, `equipment-warranties` and `technician-scope`. On the branch,
  `jobs-assign` (a failed `payroll_lines` insert in setup) and `workshop-reports` (`ECONNRESET`) failed while the
  two suites shared one disk. **All six pass on both trees when re-run alone** (6 files, 48 tests).
- `customer-work` (2 tests: "never shows another customer of the same workshop", "says an expired pass is expired")
  failed only in the branch's paired run and never reached `main`'s log before the crash. **It passes on both trees
  in isolation.** The 3 server files this working tree changes are all in the earlier portal repair, not in this
  pass. It is a tenancy assertion, so it was repeated: **5 more runs on the branch, 10/10 each time.**
  It only fails under paired-suite load; record it as a load flake to watch, not a regression.

**Conclusion: the server suite owes nothing to this pass.** "ONLY ON BRANCH" is empty except for that one load-only
failure. The NOT VERIFIED server halves inside the rows of §2 (Tasks 04, 26, 33-36, 39-40, 44-46) can now be
upgraded one by one, each against its named server file. **Done 29 Nov — see §9.3.**


### 9.3 The NOT VERIFIED server halves, upgraded (29 Nov 2026)

Each row's server claim was mapped to a named server test and run against the branch's working tree on
127.0.0.1:55432 with the corrected recipe (§8.3): **15 files, 217 tests, 216 passed, 1 failed**
(`M:\C_Offload\upgrade-run-2026-11-29.txt`). The rows in §2 now cite each test by name.

| Task | Server half now |
|---|---|
| 04 D-Login | **VERIFIED** — token issuance (`auth.test.ts`) |
| 05 D-AccountLocked | **VERIFIED** — lockout (`login-lockout.test.ts`) |
| 10 D-InviteAcceptance | binding **VERIFIED** (`auth-invite-lifecycle.test.ts`); the row stays **PARTIAL** because the responses carry no membership or role to show |
| 26 D-PartsNetwork.Orders | ship → receive **VERIFIED**; repeated and final-status refusals **VERIFIED** (new test; fixed defect, §3 finding 18) |
| 33 D-BookAppointment | **VERIFIED** — booking → job card, one job card per appointment, bay clash |
| 34 D-JobCards | **VERIFIED** — duplicate conversion refused, cross-tenant 404 |
| 39 D-WorkshopDelivery | QC pass and signature gates **VERIFIED**; the `qc` role over-reach is a new defect on `main` (§3 finding 17) |
| 40 D-OBDDiagnostics | the refusal **VERIFIED**; a real reading still needs a deployed bridge (G-29) |
| 45 F-137 | **VERIFIED** — overlap, overnight, branch scope, 404 |
| 46 F-139 | totals, access and the decision lifecycle **VERIFIED** (`timesheet-lifecycle.test.ts`, `lifecycle-transitions.test.ts`) |
| 51 Book Demo | the persisted lead **VERIFIED**; the browser success path still needs a running API |

**The tally does not change** (PASS 42 · PARTIAL 3 · BLOCKED 5 · FAIL 0): these rows were already PASS on the app
evidence, and the server halves now back them; Tasks 10, 36 and 37 stay PARTIAL for product reasons a test cannot
close. Tasks 35 and 44 made no server claim. The two gaps this left (Task 26's repeated
transition, Task 46's decision lifecycle) were closed the same day: `parts-network.test.ts` (35 passed),
`timesheet-lifecycle.test.ts` (5 passed) and `lifecycle-transitions.test.ts` (27 passed) — **67 of 67** on
127.0.0.1:55432 with the §8.3 recipe; server `tsc --noEmit` exits 0.
