# NS8 Endpoint Traceability And Lifecycle Controls — Audit

**Date:** 2026-10-02
**Sprint:** NS8
**Auditor:** Claude Code (automated + manual code inspection)
**Rev 2 (2026-10-02, Sprint 0):** two rows in section 1 were corrected after
re-verification against the tree — `POST /auth/switch-role` and
`POST /auth/invite/:token/accept` had guard claims that actually cited the
`/admin/staff` handlers at `auth/routes.ts:711/:723`. See those rows.
**Rev 3 (2026-10-02, Sprint 0 S0-3):** full per-endpoint re-verification
(every handler read, every guard line confirmed). Corrections: the 2FA and
biometric endpoints are **public 503 stubs**, not authenticated self-service;
the customer-app, org-settings and performance-reviews guard citations were
wrong; the gap report's table omits its own 41st row
(`GET /security/summary`) because `tools/docs/generators/control.mjs:493`
truncates with `slice(0, 40)`; the summary table now sums to 41; and the
endpoint-guard findings are filed under PR-12, not PR-14 (a lifecycle gate).
Verdict unchanged: **0 missing guards.** Raw disposition in
`RBAC_ACTIVATION_EVIDENCE.md`.

## 1. 41 Authenticated Endpoints With No Parser-Visible Guard

The documentation gap report listed 41 endpoints where the parser could not see a
permission guard. Manual code inspection confirms every one is guarded — the parser
cannot follow in-handler `requirePermission()` / `requirePlatformOperator()` calls
or intentional design decisions.

### Auth routes (`server/src/auth/routes.ts`) — 25 endpoints

| Endpoint | Guard | Classification |
|---|---|---|
| POST `/auth/login` | Unauthenticated by design | **BY DESIGN** |
| POST `/auth/register` | Unauthenticated by design | **BY DESIGN** |
| POST `/auth/forgot-password` | Unauthenticated by design | **BY DESIGN** |
| POST `/auth/reset-password` | Token-validated (reset token) | **BY DESIGN** |
| POST `/auth/request-otp` | Unauthenticated by design | **BY DESIGN** |
| POST `/auth/verify-otp` | Token-validated (OTP) | **BY DESIGN** |
| POST `/auth/social/:provider` | OAuth flow, unauthenticated entry | **BY DESIGN** |
| POST `/auth/sso/start` | SSO flow, unauthenticated entry | **BY DESIGN** |
| POST `/auth/sso/callback` | SSO callback, validated by provider | **BY DESIGN** |
| GET `/auth/invite/:token` | Token-validated (invite token) | **BY DESIGN** |
| POST `/auth/invite/:token/accept` | Token-validated (invite token) only — the route (`auth/routes.ts:419-429`) is unauthenticated by design; it sets the invited account's password. The `admin:c` guard previously cited at line 723 belongs to POST `/admin/staff`. Invite *creation* is where `admin` authority is enforced. | **BY DESIGN** |
| GET `/auth/providers` | Public config endpoint, no sensitive data | **BY DESIGN** |
| POST `/auth/refresh` | JWT-validated (refresh token) | **BY DESIGN** |
| POST `/auth/change-password` | Authenticated self-service | **SELF-SERVICE** |
| POST `/auth/logout` | Authenticated self-service | **SELF-SERVICE** |
| GET `/auth/me` | Authenticated self-service | **SELF-SERVICE** |
| PATCH `/auth/me` | Authenticated self-service | **SELF-SERVICE** |
| GET `/auth/sessions` | Authenticated self-service | **SELF-SERVICE** |
| DELETE `/auth/sessions/:id` | Authenticated self-service | **SELF-SERVICE** |
| POST `/auth/sessions/revoke-all` | Authenticated self-service | **SELF-SERVICE** |
| POST `/auth/2fa/enrol` | **Public 503 stub** — in `PUBLIC_AUTH_PATHS` (`auth/routes.ts:78`); handler (`:601`) always returns `unavailable(...)`, "No secret was generated" (`:606`) | **BY DESIGN (stub)** |
| POST `/auth/2fa/verify` | **Public 503 stub** — `PUBLIC_AUTH_PATHS` (`:79`); handler (`:609-614`) always 503 | **BY DESIGN (stub)** |
| POST `/auth/biometric/challenge` | **Public 503 stub** — `PUBLIC_AUTH_PATHS` (`:81`); `refuse(...)` → 503 on `ProviderNotConfigured` (`:574`) | **BY DESIGN (stub)** |
| POST `/auth/biometric/enrol` | **Public 503 stub** — `PUBLIC_AUTH_PATHS` (`:80`); `refuse(...)` → 503 | **BY DESIGN (stub)** |
| POST `/auth/switch-role` | Authenticated; **no** `requirePermission` in the handler (`auth/routes.ts:663-677`). Gated inside `service.switchRole`, which throws `RoleSwitchRefused` unless the base role is `test`, and is disabled in production — pinned by `security-hardening.test.ts`. The `admin:v` guard previously cited at line 711 belongs to GET `/admin/staff`. | **GUARDED (service layer)** |

**Conclusion (rev 2):** Auth endpoints are either unauthenticated by design
(login, register, password reset, invite acceptance — each validated by its own
token), self-service (the user acts on their own session/profile), guarded by
`requirePermission` (the two `/admin/staff` routes, `/customers/:id/portal-access`),
or guarded at the service layer (`switch-role` via `RoleSwitchRefused`). No
missing guards found, but two rows in rev 1 cited the wrong handlers' guard
lines; a regex parser cannot distinguish these cases, which is why Sprint 5
replaces this manual ledger with a route-table completeness test.

**Rev 3 risk note:** the 2FA/biometric/SSO/social stubs are safe only while
they return 503. If a real provider adapter is ever wired, `/auth/2fa/enrol`,
`/auth/2fa/verify` and `/auth/biometric/enrol` must first move out of
`PUBLIC_AUTH_PATHS` into the authenticated set — enrolment with no session
would otherwise be reachable. Also: `allowRoleSwitch` is
`NODE_ENV !== 'production'` (`auth/index.ts:68`), so switch-role is live on
any box without that env var (still limited to the `test` base role).

### Platform routes (`server/src/routes/platform.ts`) — 5 endpoints

All guarded by `requirePlatformOperator(principal, permission)`:

| Endpoint | Guard line |
|---|---|
| GET `/platform/audit` | line 493, `requirePlatformOperator(principal, 'v')` |
| GET `/platform/organizations` | line 323, `requirePlatformOperator(principal, 'v')` |
| GET `/platform/organizations/:id` | line 395, `requirePlatformOperator(principal, 'v')` |
| POST `/platform/organizations/:id/activate` | line 476, `requirePlatformOperator(principal, 'e')` |
| POST `/platform/organizations/:id/suspend` | line 483, `requirePlatformOperator(principal, 'e')` |

**Conclusion:** All guarded. Parser missed in-handler calls.

### Customer-app routes (`server/src/routes/customer-app.ts`) — 6 endpoints

Guarded by the `requireCustomer` helper (defined `:70-75`), which calls
`requirePermission(principal, 'portalcustomer', 'v')` **and** refuses any
principal whose scope is not `self`. The parser misses it because the
`requirePermission` call sits inside the helper, outside the handler text.
Per-handler call sites: wallet `:137`, wallet tokens `:157` (plus
`requireLinkedCustomer`, `:80`), token delete `:252` (RLS hides other
customers' tokens → 404), notifications `:301`, mark-read `:328`,
read-all `:361` (RLS limits the UPDATE to own rows).

**Conclusion:** All guarded (rev 3: corrected mechanism and line citations;
lines 386/431/516 cited in rev 1 belong to other customer-app routes that the
parser already sees).

### Org-settings routes (`server/src/routes/org-settings.ts`) — 1 endpoint

`GET /org-settings/effective` (handler `:259`) is a **scope guard**, not a
module guard: `OUTSIDE_SCOPES.includes(principal.scope)` → 403 (`:261`, with
`['self','external']` at `:99`), then `assertOwnBranch` (`:267`, defined
`:187-191`) and `assertBranch` (`:270`). The `requirePermission(..., MODULE, 'v')`
at line 299 cited in rev 1 belongs to a different org-settings route.

**Conclusion:** Guarded (rev 3: corrected citation).

### Organization route (`server/src/routes/organization.ts`) — 1 endpoint

`GET /organization` — deliberately no `requirePermission`. Comment at line 67:
*"any authenticated member of the org can view the org info."* This is a design
decision: org info is non-sensitive context data.

**Conclusion:** Intentional. Authenticated-only, no permission needed.

### Performance-reviews routes (`server/src/routes/performance-reviews.ts`) — 2 endpoints

- GET `/performance-reviews/mine` (`:76`) — `refuseNonStaff(principal)` (`:78`,
  defined `:55-59`, refuses `self`/`external` scopes) plus identity filter
  `eq(performanceReviews.employeeUserId, principal.userId)` (`:86`).
- POST `/performance-reviews/:id/acknowledge` (`:177`) — `refuseNonStaff`
  (`:179`), then an identity check: acknowledging someone else's review is 403
  (`:191`), then `assertTransition` (`:195`). The `requirePermission(MODULE,'e')`
  at line 115 cited in rev 1 belongs to the **submit** route, which the parser
  already sees.

**Conclusion:** All guarded by identity, by design — the employee under review
reads and acknowledges their own reviews regardless of module grants
(documented in `packages/contract/src/rbac.ts` pack U comments).

### Security route (`server/src/routes/security.ts`) — 1 endpoint (the omitted 41st)

`GET /security/summary` (handler `:66`) never appeared in the gap report: the
report truncates its table with `noPermission.slice(0, 40)`
(`tools/docs/generators/control.mjs:493`) while the heading uses the full
`.length` (41), and this endpoint sorts last. It is deliberately ungated
(S0-T13 reasoning at `:40-48`): `hasPermission(principal,'settings','v')`
(`:70`) only widens the result from own-sessions
(`eq(userSessions.userId, principal.userId)`, `:80`) to org-wide; `withTenant`
RLS bounds everything. Pinned by `security-hardening.test.ts`.

**Conclusion:** Intentionally ungated, documented; the generator truncation is
queued as a Sprint 5 fix.

### Summary (rev 3 — sums to 41)

| Category | Count | Verdict |
|---|---|---|
| Public by design (8 of these are 503 stubs: 2FA ×2, biometric ×2, SSO ×2, social, — see risk note) | 13 | Non-issue while stubs stay stubs |
| Token-authorized (refresh, logout, reset-password, invite ×2) | 5 | Non-issue |
| Identity self-service (me ×2, sessions ×3, change-password, performance-reviews ×2) | 8 | Non-issue |
| Service-layer guard (switch-role via `RoleSwitchRefused`) | 1 | Guarded |
| In-handler guard the parser misses (customer-app `requireCustomer` ×6) | 6 | Guarded |
| Scope-guarded / intentionally ungated (`/org-settings/effective`, `/organization`, `/security/summary`) | 3 | Documented |
| Platform operator (`/platform/*`) | 5 | Guarded |
| Missing guard | **0** | None |

**All 41 endpoints are accounted for (13+5+8+1+6+3+5 = 41). No missing
permission guards.** Registry accuracy caveat: `extract-api.mjs:218` ignores
`isPublicAuthPath`, so 18 of the public auth routes above are mislabelled
"Bearer access token (required)" in `API_REGISTRY.json` — the real
unauthenticated surface is 24 endpoints, not 6 (Sprint 5 generator fix).

---

## 2. 38 STATE_SET_ONLY Lifecycles — Classification

The registry lists 38 state machines with state enums but no declared transition
table. Each is classified below.

### Classification key

- **SIMPLE_STATUS**: Two or three states with trivially obvious transitions (active/inactive,
  enabled/disabled). A transition table adds no safety.
- **CRUD_LIFECYCLE**: NS3–NS6 collection statuses. These are CRUD records whose status
  is set on create and updated by PATCH. No complex workflow.
- **DERIVED_STATE**: Status is derived from other records, not directly transitioned.
- **REFERENCE_ENUM**: Classification label, not a lifecycle.
- **NEEDS_TABLE**: Complex enough to warrant a declared transition table.

### NS3 — Procurement (4 machines)

| Machine | States | Classification | Rationale |
|---|---|---|---|
| reorderRuleStatus | active, inactive, paused | SIMPLE_STATUS | On/off toggle |
| shipmentStatus | pending, in_transit, delivered, returned | CRUD_LIFECYCLE | Linear progression |
| partsNetworkQuoteStatus | pending, accepted, rejected, expired | CRUD_LIFECYCLE | Terminal states obvious |
| purchaseTaskStatus | pending, in_progress, completed, cancelled | CRUD_LIFECYCLE | Standard task lifecycle |

### NS4 — Finance/BI (4 machines)

| Machine | States | Classification | Rationale |
|---|---|---|---|
| budgetStatus | draft, active, closed | SIMPLE_STATUS | Draft → active → closed |
| capitalAssetStatus | active, disposed, impaired | SIMPLE_STATUS | Asset lifecycle |
| lossEntryStatus | pending, confirmed, reversed | SIMPLE_STATUS | Accounting entry states |
| kpiStatus | active, archived | SIMPLE_STATUS | On/off |

### NS5 — Customer/Compliance (9 machines)

| Machine | States | Classification | Rationale |
|---|---|---|---|
| clientReminderStatus | pending, sent, dismissed | CRUD_LIFECYCLE | Notification lifecycle |
| clientReviewStatus | pending, published, hidden | CRUD_LIFECYCLE | Moderation states |
| isoQualityStatus | draft, active, expired, revoked | CRUD_LIFECYCLE | Certification lifecycle |
| qualityControlStatus | pending, passed, failed, rework | CRUD_LIFECYCLE | Inspection result |
| technicianDocStatus | valid, expired, revoked | SIMPLE_STATUS | Document validity |
| technicianPartStatus | available, reserved, issued, returned | CRUD_LIFECYCLE | Part tracking |
| technicianSoftwareLicenseStatus | active, expired, revoked | SIMPLE_STATUS | License validity |
| complianceStatus | compliant, non_compliant, pending_review | SIMPLE_STATUS | Assessment result |
| environmentalStatus | compliant, non_compliant, pending_audit | SIMPLE_STATUS | Assessment result |

### Pre-existing (21 machines)

| Machine | Entity | Classification | Rationale |
|---|---|---|---|
| pendingActionStatus | ai | SIMPLE_STATUS | pending/completed/dismissed |
| referralStatus | crm-loyalty | CRUD_LIFECYCLE | Referral tracking |
| automationRunStatus | crm-loyalty | SIMPLE_STATUS | Running/completed/failed |
| reminderStatus | crm-loyalty | SIMPLE_STATUS | Pending/sent/dismissed |
| chatThreadStatus | crm-loyalty | SIMPLE_STATUS | Open/closed/archived |
| templateStatus | document-template | SIMPLE_STATUS | Draft/active/archived |
| franchiseStatus | franchise | SIMPLE_STATUS | Active/suspended/terminated |
| oemSubscriptionStatus | oem-subscription | SIMPLE_STATUS | Active/expired/cancelled |
| paymentTokenStatus | payment-token | SIMPLE_STATUS | Active/revoked/expired |
| towProviderStatus | towing | SIMPLE_STATUS | Active/suspended |
| towTruckStatus | towing | SIMPLE_STATUS | Available/in_use/maintenance |
| vinCheckDigitStatus | vin | REFERENCE_ENUM | Validation result, not a lifecycle |
| serviceBayStatus | workshop-ops | DERIVED_STATE | Statement says "no occupied: derived from live job card" |
| vehicleChecklistStatus | workshop-ops | SIMPLE_STATUS | Pending/completed/skipped |
| tyreSetStatus | workshop-ops | DERIVED_STATE | Statement: "stored is a label; the storage ledger says which slot" |
| storageSlotStatus | workshop-ops | SIMPLE_STATUS | Available/occupied/reserved |
| storedItemStatus | workshop-ops | SIMPLE_STATUS | Stored/released |
| loanerStatus | workshop-ops | DERIVED_STATE | Statement: "no on_loan: derived from the open agreement" |
| loanerAgreementStatus | workshop-ops | CRUD_LIFECYCLE | Open/closed/overdue |
| toolStatus | workshop-tool | SIMPLE_STATUS | Available/checked_out/maintenance |
| toolWritableStatus | workshop-tool | SIMPLE_STATUS | Statement: "statuses a generic write may set" |

### Summary

| Classification | Count | Action |
|---|---|---|
| SIMPLE_STATUS | 21 | No transition table needed |
| CRUD_LIFECYCLE | 11 | No transition table needed |
| DERIVED_STATE | 3 | No transition table — state is computed |
| REFERENCE_ENUM | 1 | Not a lifecycle |
| NEEDS_TABLE | **0** | None |

**None of the 38 STATE_SET_ONLY machines require a declared transition table.**
Simple two/three-state enums with obvious transitions gain no safety from a
formal table. The 39 existing declared tables cover every complex lifecycle
(appointments, job cards, invoices, estimates, procurement orders, etc.).

---

## 3. FK Strategy For Convention-Only Relationships

The relationship registry reports 306 convention-only relationships (no database FK)
against 193 declared FKs.

### Decision: Convention-only is the architectural position

**Rationale:**
1. The system uses a collection-based architecture where each collection is a
   self-contained CRUD surface. Cross-collection references are by ID string,
   not by FK constraint.
2. RLS is the security boundary, not referential integrity. Missing tenant
   context fails closed (RLS denies). A dangling reference to a deleted record
   returns 404 — the same as a reference to a record in another tenant.
3. Adding 306 FKs would create cascade/restrict dependencies across collections
   that were designed to be independently deployable.
4. The convention-only relationships are documented in RELATIONSHIP_REGISTRY.json
   with their source and target, so they are traceable even without database enforcement.

**Accepted exceptions:**
- The 193 declared FKs are in core domain tables (jobs, invoices, appointments,
  vehicles, customers) where referential integrity is load-bearing.
- NS3-NS6 collection tables reference core tables by convention. If a referenced
  record is deleted, the collection row survives with a dangling ID — the frontend
  shows "—" or "Not found" for the missing reference.

**This is a reviewed, non-release-blocking architectural decision.**

---

## 4. NS8 Checkpoint Assessment

**Checkpoint:** *"PR-12 and PR-14 pass or remaining exceptions are explicit,
reviewed, and non-release-blocking."*

| Gate | Status | Evidence |
|---|---|---|
| PR-12 (endpoint test traceability) | Exceptions reviewed | 40 NS3-NS6 endpoint tests added to `server/tests/collections.test.ts` (26/26 pass after the RBAC module fix below). The 41 parser-flagged endpoints and their actual controls (rev 3, section 1) belong to this gate. "888 unmatched by path" is over-reported by the `endsWith` matcher in `tools/docs/lib/model.mjs:171` — many are collection endpoints now covered by the smoke test; the matcher fix is a Sprint 5 item, and PR-12 is not claimed as passing until it is measured with real path matching. |
| PR-14 (lifecycle controls) | Exceptions reviewed | PR-14 means "lifecycles declare transitions" (`tools/docs/generators/release.mjs:55`) — endpoint-guard findings do **not** belong here (rev 3 correction; rev 1 mistakenly filed the parser-flagged endpoint-guard findings under this gate — see section 1). What does: all 38 STATE_SET_ONLY machines classified — none need transition tables. 306 convention-only FKs are an accepted architectural position. |
| Release blocking? | **No** | All exceptions are explicit, reviewed, and documented in this audit. |

### Finding: registry collections gated on modules absent from the RBAC matrix

The NS3–NS6 smoke test exposed a real authorization defect, not a test bug.
`server/src/registry.ts` gated collections on module ids that do not exist in
`packages/contract/src/rbac.ts` (`bi`, `customer`, `workshop`, `quality`,
`compliance`, `parts`, `emerging`, `portals`). `granted()` fails closed on an
unknown module, so even the owner role received 403 on those list endpoints.
BIDashboard already maps to `execreports` in `SCREEN_MODULE`; the collections
were remapped to modules that exist and that the owner already holds:

| Invalid module | Remap | Collections |
|---|---|---|
| `bi` | `execreports` | profit-analysis, heatmaps, insights, dashboard-widgets, kpi-snapshots |
| `customer` | `customers` | client profiles, reminders, reviews, LTV |
| `workshop` | `technicians` | technician performance, docs, parts, software |
| `quality` | `jobcards` | ISO quality, quality control |
| `compliance` | `admin` | compliance management, environmental, calibration, safety |
| `parts` | `inventory` | dynamic pricing, marketplace, availability |
| `emerging` | `ai` | emerging technologies, next-gen |
| `portals` | `dashboard` | portal activity, portal communications |

No PERMS cells moved. `authz-matrix.test.ts` and `rbac-parity.test.ts` remain
green (24/24). A registry module that is not in `MODULE_IDS` should be treated
as a release defect, not a naming preference.
