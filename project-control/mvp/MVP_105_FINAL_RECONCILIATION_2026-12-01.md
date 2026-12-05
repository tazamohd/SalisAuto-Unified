# SALIS AUTO · 105-screen MVP final reconciliation · 2026-12-01

**Branch:** `otpcode` · **Commit:** `6c5e47deb4c9dfd8e12bd17e0f8acea6cbcd8912`
· **Working tree:** uncommitted (per instruction), including a concurrent
session's diagnostic write path and SMSGate transport, preserved and now
green. **Method:** every verdict below cites a check that ran — this
session's suites, the Nov 25/29 acceptance pass (`MVP_50_SCREEN_ACCEPTANCE_
HANDOFF_2026-11-25.md`), the Nov 24 rescan, or the full-suite runs in
`outputs/mvp-final-2026-12-01/`.

**Vocabulary** (as set for this reconciliation): PASS — the required
behaviour has running evidence. FAIL — a required behaviour is confirmed
missing. BLOCKED — a named external dependency or unresolved product
decision. NOT VERIFIED — no execution evidence.

## Tally

| Verdict | Count |
|---|---|
| PASS | 100 |
| FAIL | 0 |
| BLOCKED | 5 |
| NOT VERIFIED | 0 |
| **Total** | **105** |

The five BLOCKED screens and their causes are unchanged from the November
records; each was re-verified at this revision: **D-CreatePIN** and
**D-SocialLogin** (no owner decision — searched `DECISIONS.md` (27 OPEN
rows, none of these), `REQUIREMENTS_BASELINE.json`, `BLOCKERS.json`, the MVP
control documents and `git log --all`; nothing found), **F-167** (no ERP
vendor chosen, no authorized access), **D-OBDDiagnostics** (no deployed OBD
bridge, G-29), **D-SystemIntegrations** (no provider credentials for the
real adapters). Each keeps its honest refusal, boundary-tested green here.

## What remains, ordered by user impact

| # | Screen / area | Exact gap | Owner | Action that closes it |
|---|---|---|---|---|
| 1 | Release (all screens) | The three staging journeys are 0/33 and the owner sign-off pack is 0/25 signed; staging holds no tenant and GitHub Actions is down for billing | Repository owner | Settle Actions billing; set `STAGING_DEMO_PASSWORD`/`STAGING_UAT_PASSWORD`; run `deploy/staging/SEEDING_RUNBOOK.md`; re-run the journeys; sign the 25 lines and the requirements-baseline countersignature |
| 2 | Server suite / RB-11 | The chain's full server run had 6 failures in 4 files; all four repaired and green (51 tests) — the jobs presenter's five new contract keys (0173) added to `collections`' exact-shape list, and three suites asserting the *unconfigured default* (`messaging-email`, `obd-otp`, `crm-actions-and-adapter-refusals`) now pin `OTP_TRANSPORT`/`MESSAGING_TRANSPORT`, because a developer's `server/.env` (`OTP_TRANSPORT=log`) armed the default lane. The gate evaluator's own full run then read **5817/5818 passed, 0 failed** — and RB-11 **still fails**, on a different, pre-existing clause: its rule requires zero `ON DELETE CASCADE` foreign keys and the schema carries six (0111, 0114 ×4, 0129; this session's FKs are RESTRICT). They are deliberate (a user's login devices, an application's children, a per-org rollup cache) | Owner + engineering | Either ratify the six cascades and refine the gate's rule, or redesign them; then RB-11 passes on a green suite |
| 2b | RB-09 | `npm audit`: **cross-spawn critical (dev-only)** and **react-router high (production, SSR DoS)** in app — advisories published after 2026-11-21, when this gate last passed | Owner + engineering | Dependency upgrades (not permitted in this pass) or a ratified allowlist entry |
| 3 | D-CreatePIN | No PIN credential exists server-side; no decision whether MVP has one | Product owner | A `D-` row in `DECISIONS.md`; if in — route + column + migration + RLS + unlock path |
| 4 | D-SocialLogin | No consumer provider decided; `unconfiguredSocial` refuses 503 | Product owner | Decide scope + provider, obtain client id/secret, build a real `SocialAdapter` |
| 5 | F-167 | No ERP vendor or access; entries stay `hasAdapter: false` | Product owner | Choose vendor (Qoyod/Wafeq/Zoho/Odoo/QuickBooks/Xero), obtain access, answer the double-filing question in `docs/gov-access/accounting-erp-export.md` |
| 6 | D-OBDDiagnostics | No bridge deployed on any bay | Workshop owner (bay-level) | Deploy the bridge, set `OBD_BRIDGE_URL`/`_TOKEN`, run one real scan |
| 7 | D-BiometricSetup, D-SSOLogin | Not run against a real WebAuthn RP / real IdP | Deployment | Set `WEBAUTHN_RP_ID`/`WEBAUTHN_ORIGIN`; register `<origin>/ssologin` in `SSO_REDIRECT_URIS` with an IdP |
| 8 | D-NotificationCenter, F-181 | Read state is row-level (org-wide): two people share one row's read flag | Product owner | Decide per-user read state; then the migration |
| 9 | Technician portal | `GET /portal/technician/parts` has no job filter; portal appointments' This Week / Avg Duration need `GET /appointments/summary` | Engineering | Two server endpoints |
| 10 | Auth screens (small UX) | Recovery form silent on empty address; server sentences untranslated in Arabic on recovery/reset | Engineering | Two localized messages |
| 11 | Roadmap record | Multi-organization membership is not MVP; the shipped model is single-org (this session's screen follows it) | Product owner | One `DECISIONS.md` row recording single-org as policy |

## The 50-screen package, the previously failing flows, and Book Demo

- **50-screen package:** PASS **47** · BLOCKED **3 of its 5** (D-CreatePIN,
  D-SocialLogin within the pack; F-167 also in-pack) — the three PARTIAL
  screens (D-InviteAcceptance, D-WorkshopCheckIn, D-DiagnosticReport) closed
  this session, and D-OrganizationSelection's dead end was removed. The
  pack's other two BLOCKED screens (D-OBDDiagnostics, D-SystemIntegrations)
  sit outside the pack's 50 but inside the 105.
- **Previously failing mobile journeys** (`customer-estimate-approval.spec`,
  `customer-portal.spec`, `kiosk.spec`): **all three now pass** — the full
  golden set is **23 passing · 0 failing · 0 unwritten** over desktop and
  mobile (`13-golden-final.log`, `GOLDEN_PATHS.json` at this commit); the
  portal spec is 26/26 on both viewports including the Arabic/RTL test; the
  previously intermittent estimate lifecycle case passed **5/5** mobile
  repeats (`08-phase3-reruns.log`). One further stale assertion was found and
  fixed on the way (supplier order, mobile: the portal is live-only by design
  and the persona chip is desktop-only — `09-supplier-order-after.log` 10/10).
- **D-PublicPortal.BookDemo:** the browser → local API → PostgreSQL link is
  closed — live lane `book-demo.spec` 4/4 with the 202 observed on the wire,
  the row read back from `public_leads` in the configured organization, and
  the invalid/failure/double-click cases proven (traces, screenshots and the
  redacted SQL in `outputs/mvp-final-2026-12-01/`). Counted once above.

## GO / NO-GO

**NO-GO for pilot release.** Gates: the repository's own evaluator, re-run on
this tree, reads **12 PASS · 2 FAIL · 0 UNCHECKABLE** — RB-03 and RB-13
**now PASS** (golden paths 23/23 with commit provenance verified, desktop and
mobile); RB-11 fails only on the six pre-existing cascade foreign keys
against its zero-cascade rule while its suite is 5817/5818 green; RB-09 fails
on two npm advisories published after 21 November (cross-spawn critical
dev-only; react-router high, production SSR DoS). Staging: the acceptance
record (`STAGING_ACCEPTANCE_4018cb962f.json`, 2026-11-21, commit
`4018cb962f`, verdict BLOCKED) still names GH-ACTIONS-DOWN,
STAGING-NO-CREDENTIAL and STAGING-NO-DATA; a live probe today answers
`/ready` but `/api/v1/public/garages` is still `[]` — no tenant. Sign-off:
`OWNER_SIGNOFF_PACK.md` remains `AWAITING_OWNER_SIGNATURE`, 0 of 25 lines
signed; the requirements-baseline countersignature is `PENDING`. A local
test cannot supply a staging result or an owner signature.

## The 105 screens

### Accounting (5)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| F-154 | Bank Account Management | PASS | `bank-account-management` (movement from the server's whole-scope total; handoff T41) | — |
| F-161 | Cost Centers | PASS | `cost-centers` (2) + full suite | — |
| F-165 | Expenses Management | PASS | `finance-aggregates` (approve/pay wired; handoff T42) | — |
| F-167 | Accounting Integration | **BLOCKED** | Boundary suites green at this revision: server 26 + contract 2 + app 6; entries `hasAdapter: false` | Vendor + access (row 5 above) |
| F-169 | Warranty Management | PASS | `warranty-management` (7+5), live aggregate (4), fixture refusal (2); Dec 1 focused repairs | — |

### Customer app (2)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-CustomerApp.Appointments | Customer Appointments | PASS | `customer-app-bookings` (8; whole history, upcoming/past, detail) | — |
| D-CustomerApp.Garage | Customer Garage | PASS | T48 + portal spec 26/26 incl. garage on both viewports; ownership pinned | — |

### Governance (1)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-ApprovalInbox | Approval Inbox | PASS | `ApprovalInbox — live queue` (4), reject-reason (3), board roles (12), server approvals-queue | — |

### HR and technicians (6)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-TechnicianKB | Technician Knowledge Base | PASS | `technician-kb-search` (6; past row 25, Arabic) | — |
| D-TechnicianSchedule | Technician Schedule | PASS | `workshop-schedule` (server-side today filter) | — |
| F-099 | Technician Management | PASS | `technician-management`, `ux-states` | — |
| F-100 | Technician Leaderboards | PASS | `TechnicianLeaderboards` (6) + server leaderboard | — |
| F-137 | Staff Scheduling | PASS | `staff-scheduling-flow` (4) + server overlap/overnight/branch scope | — |
| F-139 | Timesheet Management | PASS | `hr-timesheets` (8) + server summary + lifecycle | — |

### Identity and access (27)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-AccountLocked | Account Locked | PASS | `auth-status` countdown + server `login-lockout` | — |
| D-BiometricSetup | Biometric Setup | PASS | `device-security` (9; enrolment + 503 states) | Real RP run (row 7) |
| D-CookiePolicy | Cookie Policy | PASS | `public-pages`/`public-legal` | — |
| D-CreatePIN | Create PIN | **BLOCKED** | `device-security` — honest "not saved" | Owner decision (row 3) |
| D-Error404 | Error 404 | PASS | `auth-404-maintenance` (8) | — |
| D-ForgotPassword | Forgot Password | PASS | `auth-password-screens-live/no-api` (10+4) | Rows 10 (small UX) |
| D-InviteAcceptance | Invite Acceptance | PASS | Contract `invite-membership` (3); server `auth-invite-lifecycle` (10); app `invite-acceptance` (11) + phone (5); **live lane 2/2 with the membership row read from PostgreSQL** | — |
| D-LanguageSelection | Language Selection | PASS | `auth-chain` | — |
| D-Login | Login | PASS | `login-live`/`login-phone` + server `auth.test` (tokens) | — |
| D-LogoutConfirmation | Logout Confirmation | PASS | `auth-logout-confirmation` (5; cache cleared on sign-out) | — |
| D-Maintenance | Maintenance | PASS | `auth-404-maintenance` | — |
| D-Onboarding | Onboarding | PASS | `auth-onboarding` (24) | — |
| D-OrganizationSelection | Organization Selection | PASS | Server `auth-me-organization` (3; the one org under `p_self`, mismatched claim → nothing); app `auth-organization-selection` (10) + `auth-selection-screens` (6) + `auth-content-pages` (20); Continue leads to sign-in / `destinationFor(role)` | Record single-org policy (row 11) |
| D-OTPVerification | OTP Verification | PASS | `auth-verification` (12) + live (5) + e2e VerifyCode | — |
| D-PrivacyPolicy | Privacy Policy | PASS | `public-legal`, `public-pages` | — |
| D-RegionSelection | Region Selection | PASS | `auth-chain` | — |
| D-Register | Register | PASS | `register-live` (3) + `test-account` (23) | Rows 10 (Arabic gaps) |
| D-ResetPassword | Reset Password | PASS | `auth-password-screens-live` (5; expired/used tokens) | Rows 10 |
| D-RoleSelection | Role Selection | PASS | App `auth-selection-screens` (6); server refuses every switch but the test account's own (`auth-test-account`, `security-hardening`, `adversarial-sweep` — 403s pinned); single-role user shown; no browser role grant exists | — |
| D-SessionExpired | Session Expired | PASS | `auth-status` + `login-live` return-destination | — |
| D-SocialLogin | Social Login | **BLOCKED** | 503 for every provider, no token minted (`auth-invite-lifecycle` social case); app shows unavailability | Owner decision + provider (row 4) |
| D-Splash | Splash | PASS | `auth-status` (lands a signed-in reader on their home, once) | — |
| D-SSOLogin | SSO Login | PASS | `sso-login` (9) + unit `sso-start` (3); OIDC+PKCE+JWKS callback | Real IdP run (row 7) |
| D-TermsConditions | Terms and Conditions | PASS | `public-legal`, `public-pages` | — |
| D-TwoFactorVerification | Two-Factor Verification | PASS | `auth-twofactor-live` (4), `-recovery` (11), `-refusals` (7), `session-twofactor` (6) + the ticket suites | — |
| D-Unauthorized | Unauthorized | PASS | `auth-unauthorized` (6) | — |
| D-Welcome | Welcome | PASS | `auth-chain` | — |

### Inventory (3)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-Inventory | Inventory | PASS | `inventory-valuation` app (15) + server (15) | — |
| F-054 | Inventory Management | PASS | `inventory-management` + the same valuation suites | — |
| F-063 | Internal Warehouse | PASS | `internal-warehouse` + server zones | — |

### Platform and administration (18)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-Dashboard | Dashboard | PASS | `dashboard-server-counts` (5; server counts, role switch re-read) | — |
| D-NotificationCenter | Notification Center | PASS | `notification-center-server-counts` (3) | Per-user read state (row 8) |
| D-OEMIntegrations | OEM Integrations | PASS | `OemSoftwareSubscriptions`/oem suites; honest licence-vs-health vocabulary | Minor raw rgba (cosmetic) |
| D-PartsNetwork | Parts Network | PASS | `parts-network` (38; server counts + filters) | — |
| D-PartsNetwork.Incoming | Incoming | PASS | same (incoming past 25 found) | — |
| D-PartsNetwork.Members | Members | PASS | same (server search/kind/status) | — |
| D-PartsNetwork.Orders | Orders | PASS | same + server ship→receive + repeated-move dates fix | — |
| D-PartsNetwork.Quotations | Quotations | PASS | quotations tests + server accept regression | — |
| D-PartsNetwork.Requests | Requests | PASS | same (paged by server total) | — |
| D-PartsNetwork.SendRequest | Send Request | PASS | PartsRequest e2e | — |
| D-PartsSupplyNetwork | Parts Supply Network | PASS | `parts-network` (partner past page one) | — |
| D-SystemIntegrations | System Integrations | **BLOCKED** | App 9 green (status vocabulary, no stale-success-as-connection); real adapters need credentials | Provider credentials |
| F-065 | Parts Marketplace | PASS | `procurement-insights` (server filters/totals) | — |
| F-071 | Parts Network Dashboard | PASS | alias of the same component + counts | — |
| F-073 | My Requests | PASS | org-scoped outgoing filter | Confirm scope semantics (owner, minor) |
| F-074 | Incoming Requests | PASS | incoming count/list from one server filter | — |
| F-138 | Staff Performance Review | PASS | `staff-performance-review` + server; self-service identity-checked routes | Policy note (identity vs requirePermission) |
| F-181 | Notifications | PASS | `notifications-live-seam` (7; agrees with the centre) | Row 8 |

### Portals (16)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-CustomerPortal | Customer Portal | PASS | `portal-customer` + e2e; portal spec 26/26 both viewports | — |
| D-CustomerPortal.Booking | Portal Booking | PASS | `portal-booking-live` + server `customer-self-scope` (13; awaiting + bay clash) | Slot times vs business hours (backlog) |
| D-KioskCheckIn | Kiosk Check-In | PASS | `kiosk-identify` (10), `portal-kiosk` (9+4), phone (4+9+2) + e2e 3/3 ×2 viewports | Existing-booking matching (backlog) |
| D-ProcurementPortal.Requisitions | Requisitions | PASS | `ProcurementRequisitions` lifecycle/no-transport/fixture (7+3+4) + e2e | — |
| D-TechnicianPortal | Technician Portal | PASS | `technician-portal-scope` (3; past 25, no other tech's work) | Parts job filter (row 9) |
| D-TechnicianPortal.JobDetail | Job Detail | PASS | `portal-technician` + e2e stage advance | — |
| F-097 | Portal Guides | PASS | `technician-portal-guides` | — |
| F-109 | Client Portal Vehicles | PASS | `portal-seam-wiring` + `CustomerPortalVehicles` (data-not-translated, both languages) | — |
| F-110 | Client Portal Appointments | PASS | `portal-seam-wiring` | — |
| F-111 | Client Portal Invoices | PASS | `portal-invoices-outstanding` (server outstanding) | — |
| F-118 | Customer App Booking | PASS | `customer-app-booking-entry` (5) + booking (3) | — |
| F-119 | Customer App Vehicles | PASS | `portal-seam-wiring` | — |
| F-120 | Customer App Payments | PASS | `customer-app-payments-live` (7; server summary figures) | — |
| F-123 | Portal Appointments | PASS | `portal-appointments` (6; server-side status filter, real pager) | Summary aggregate (row 9) |
| F-124 | Portal Invoices | PASS | `portal-invoices-outstanding` | — |
| F-125 | Portal Vehicles | PASS | `portal-seam-wiring` | — |

### Procurement (3)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-PurchaseOrder | Purchase Order | PASS | `PurchaseOrder — approval/ceiling/SoD` (3) + server + e2e | — |
| F-081 | Purchase Agent Quotations | PASS | `purchase-agent-quotations` | — |
| F-082 | Purchase Agent Payments | PASS | `purchase-agent-payments` (13) + server `procurement-open-payables` (11) | — |

### Vehicles (1)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| F-020 | Vehicles List | PASS | `portal-seam-wiring` (server paging + counts) | — |

### Website (3)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-PublicPortal.BookDemo | Book Demo | PASS | **Live lane 4/4**: real page → local API (202 on the wire) → `public_leads` row in the configured org; invalid → 0 requests/0 rows; failure recoverable; double click → 1 request/1 row. Component 6 + server `public-leads-scope` | — |
| D-PublicPortal.Contact | Contact | PASS | `public-contact-form` + `public-contact-live` | — |
| D-PublicPortal.RequestDemo | Request Demo | PASS | `public-request-demo-form` (10) | — |

### Workshop (20)
| ID | Screen | Verdict | Evidence | Remaining |
|---|---|---|---|---|
| D-AppointmentCalendar | Appointment Calendar | PASS | e2e AppointmentsCalendar; read at ceiling | Week view range filter (backlog) |
| D-DeclinedJobs | Declined Jobs | PASS | `DeclinedJobs` (4+2) + server report | — |
| D-CannedJobs | Canned Jobs | PASS | server canned-jobs totals | — |
| D-HealthCheckReport | Health Check Report | PASS | server inspection tests | — |
| D-CustomerApproval | Customer Approval | PASS | `client-portal-approvals` (10), live OTP e-sign (6), demo refusal (1) + e2e | — |
| D-DiagnosticReport | Diagnostic Report | PASS | Migration 0174 + `diagnostic-report-scope` (10: own card only, past page one, unlinked never shown, cross-tenant 404/FK 23503, grant 403) + app `workshop-diagnostic-report` (6) + `workshop-approval-gaps` (8); the concurrent session's write path `diagnostics-write` (13, typing repaired) | — |
| D-EstimateDetail | Estimate Detail | PASS | e2e estimates + server totals | — |
| D-JobCardDetail | Job Card Detail | PASS | e2e + id-based customer/vehicle lookup | — |
| D-JobCards | Job Cards | PASS | e2e + server document-chain (one card per appointment, duplicate refused) | — |
| D-JobDetail | Job Detail | PASS | combined workshop run (T35) + server totals | — |
| D-OBDDiagnostics | OBD Diagnostics | **BLOCKED** | App 4 (honest "not connected", no invented reading) + server refusal verified | Deployed bridge (row 6) |
| D-WorkshopCheckIn | Workshop Check-In | PASS | Migration 0173 + contract (5) + server `workshop-check-in-intake` (9: only the linked vehicle moves, blank≠0, rollback refuses all, repeat refused, unlinked keeps reading, other tenant 404) + app 13 + 32 + **live lane** (linked 40,000→41,250; twin untouched; repeat 422) | — |
| D-WorkshopDelivery | Workshop Delivery | PASS | server `stage-gates` + `delivery-signoff` (one signature, not-their-job refused) | — |
| D-WorkshopEstimate | Workshop Estimate | PASS | `workshop-estimate` + header (7; server figures, no client totals, no stage move) | — |
| D-WorkshopInspection | Workshop Inspection | PASS | `WorkshopInspection` (3) + findings/lines suites + e2e | — |
| D-WorkshopQC | Workshop QC | PASS | `workshop-qc-recorded` + server SoD/gates | — |
| D-WorkshopSignature | Workshop Signature | PASS | server delivery-signoff upload | — |
| D-BookAppointment | Book Appointment | PASS | T33 + server document-chain + bay clash | — |
| F-021 | Vehicle Inspections | PASS | `VehicleInspections past 25` + server review summary | — |
| F-091 | Technician My Jobs | PASS | technician suites + `technician-jobs-redirect` (4, green in the full run) | — |

## Unresolved owner decisions (one list)

1. **PIN credential** — in or out of MVP (D-CreatePIN). No row exists.
2. **Consumer social sign-in** — scope and provider (D-SocialLogin).
3. **ERP vendor for F-167** — which of Qoyod/Wafeq/Zoho/Odoo/QuickBooks/Xero,
   and who obtains authorized access; plus the ZATCA double-filing question.
4. **Multi-organization membership** — record single-org as product policy
   (the code enforces it; this session's screen follows it).
5. **Notification read state** — per-user (needs a migration) or shared.
6. **"My Requests" scope** — confirm organization-scoped semantics.
7. **Staging unblock** — Actions billing, the two demo/UAT secrets, the
   seeding runbook, then the three journeys.
8. **Owner sign-off pack** — 25 lines + the requirements-baseline
   countersignature.
9. **OBD bridge** — bay-level deployment decision (G-29).
10. **Biometric/SSO live run** — set `WEBAUTHN_*`; register the SSO redirect
    URI with an IdP.
