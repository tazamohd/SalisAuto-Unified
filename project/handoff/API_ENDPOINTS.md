# API Endpoints — SALIS AUTO

REST/JSON. All routes tenant-scoped by JWT; all responses re-check RBAC on the server (never trust the client). Payloads referenced as `Entity` map to shapes in `DATA_MODEL.md`.

Conventions:
- **List** endpoints support `?page=1&pageSize=25&sort=field:desc&q=search&filter[field]=value`.
- **Detail** endpoints return the full entity + expanded relations.
- All mutating endpoints return the updated entity, not `{ok:true}`.
- Errors: `{ error: { code, message, field? } }`, HTTP status 400/401/403/404/409/422.
- Timestamps: ISO 8601 UTC.
- Amounts: minor-units integer in the DB (`halalas`), formatted at the API boundary.

## Auth
- `POST /auth/login` — body: `{email, password, orgSlug?, rememberMe?}`. Returns `{accessToken, refreshToken, user}`. Access token embeds `{sub, role, org_id, branch_id, scope}`. `rememberMe` is an optional boolean (default `false`): `true` issues a longer-lived remembered-session refresh token (`REMEMBER_ME_TTL_DAYS`, default 90 days, versus the default `REFRESH_TOKEN_TTL_DAYS`, 30 days). The intent is signed into the refresh token and preserved across rotations, including the reuse-grace replay; an account with a second factor carries it through the MFA ticket, so `POST /auth/2fa/verify` needs no extra field. The longer session ends on `POST /auth/logout` exactly like a default one; omitted or `false` leaves session lifetime unchanged.
- `POST /auth/register` — body: `{name, email, password, phone?, organizationName?}`. Creates an organization, its main branch and one `owner`, and returns the same `{accessToken, refreshToken, user}` login does (201). The role is never an input: a registrant owns the tenant they just created and nothing else. `409` when the address already has an account, `400` when the password policy refuses it, both naming `error.field`.
- `POST /auth/switch-role` — body: `{role}`. Authenticated. Only an account whose **own** role is `test` may call it; everyone else gets `403`. Returns a fresh `{accessToken, refreshToken, user, entitlements}` for the acting role. The acting role is stored on the user row, so it survives a refresh and is enforced by row-level security like any other role; the switch is audited.
- `POST /auth/refresh` — body: `{refreshToken}`.
- `POST /auth/logout` — invalidates the refresh token.
- `POST /auth/forgot-password` — starts recovery.
- `POST /auth/reset-password` — with recovery token.
- `POST /auth/verify-otp` — 6-digit OTP (email or SMS).
- `POST /auth/2fa/enrol`, `POST /auth/2fa/verify` — TOTP.
- `POST /auth/biometric/enrol`, `POST /auth/biometric/challenge` — WebAuthn.
- `POST /auth/sso/start`, `POST /auth/sso/callback` — enterprise SSO.
- `POST /auth/social/:provider` — Google, Apple.
- `GET /auth/me` — the signed-in user, role, entitlements. `user.baseRole` is the account's own role, which differs from `user.role` only while the test account is acting as another one.
- `PATCH /auth/me` — body: `{name}`. The only self-editable field; email is the sign-in identity and isn't changed here. Returns the same `{user, entitlements}` shape `GET /auth/me` does.
- `POST /auth/change-password` — body: `{currentPassword, newPassword}`. Verifies the current password before hashing the new one, `400` naming `error.field` (`current`/`next`) otherwise. Every session is revoked on success, this account's included — the caller signs itself out.

## Access policy (admin)

Gated on `admin` in the **static** matrix, never the effective one: were these
read from the effective matrix, a per-user grant of `admin` would buy the
authority to write per-user grants and the escalation would fund itself in one
request.

- `GET /admin/access-policy` — `{policy: {accessModel, branchConfinement}, configured}`. `configured:false` means the tenant has never chosen and is running the shipped defaults (`role` / `off`).
- `PATCH /admin/access-policy` — body `{accessModel?, branchConfinement?}`. Audited; invalidates the org's policy cache and every user's grant cache, because a model change rewrites what each stored grant means.
- `GET /admin/user-access-grants?userId=` — the org's grants, or one user's, with the target's name and role joined in.
- `PUT /admin/user-access-grants` — body `{userId, module, actions, reason?}`. Upsert on `(user, module)`; revives a soft-deleted row rather than racing the partial unique index. `201` when created, `200` when updated.
- `DELETE /admin/user-access-grants/:id` — soft delete, audited, `204`.

**Access models** (`accessModel`): `role` is the shipped behaviour — grants are
stored and ignored. `role_user` makes the role a baseline a grant edits in
either direction, where an empty `actions` is a revocation rather than silence.
`assigned` makes the grants the entitlement in full: a module nobody assigned is
denied however generous the role is.

**Branch confinement** (`branchConfinement`): `off` is the shipped behaviour
(S4-3). `staff` narrows every org-wide role except `owner` and `superadmin` to
its own branch at the database; `all` narrows the owner too. `superadmin` is
never confined — it is the cross-tenant console. A user carrying no branch is
never confined either, because narrowing them would hand `r_branch` a null to
match and deny every row.

## Public (unauthenticated)
- `POST /public/garage-applications` — a business applies to join the platform.
- `POST /public/supplier-applications` — a supplier applies.
- `POST /public/customers/register` — body: `{garageId, name, phone, email?, password}`. Sends OTP.
- `POST /public/customers/verify-otp` — body: `{phone, otp}`.
- `POST /public/customers/resend-otp` — 60s throttle.
- `GET  /public/plans` — subscription catalog (marketing page).

## Platform (superadmin only)
- `GET  /platform/applications?type=garage|supplier&status=pending`
- `POST /platform/applications/:id/approve`
- `POST /platform/applications/:id/reject` — body `{reason}`
- `GET  /platform/subscription-requests?status=pending`
- `POST /platform/subscription-requests/:id/approve`
- `POST /platform/subscription-requests/:id/reject`
- `GET  /platform/stores` — all garages on the platform
- `GET  /platform/support-tickets`
- `POST /platform/support-tickets/:id/assign`
- `GET  /platform/system-health`
- `GET  /platform/audit-log`

### Control Room (platform operator console, `/control-room`)
The client is `app/src/data/repository/apis-control-room.ts`, and the row shapes are in `rows-control-room.ts`. The server routes below were read from `server/src/routes/` on 2026-11-12.

Served today and used by the Control Room:
- `GET  /platform/organizations` → tenant rows (`controlRoomApi.tenants`).

Also served today, and the planned screens should reuse them rather than add new routes:
- `GET  /platform/organizations/:id`, `POST /platform/organizations/:id/suspend|activate`
- `GET  /platform/registrations[/:id]`, `POST /platform/registrations/:id/verification/:state`, `POST /platform/registrations/:id/registry-check`
- `GET  /platform/audit`
- `GET|POST /platform/impersonation`, `DELETE /platform/impersonation/:id`

Planned and not served. The live client throws `RepositoryError('unsupported')` for each of these, and the screen shows a "not served yet" state:
- `GET  /platform/control-room/home` → `CrHome` (the decision queue, counts, component health, today's figures, on-call)
- `POST /platform/control-room/decisions/:id` → take one queue decision; `DELETE` undoes it
- `POST /platform/requests/approve` → body `{ids}`, bulk approval; undo by reverting the same ids
- `POST /platform/support-tickets` → body `CrTicketDraft`; assigns the ticket and stamps the SLA due time by priority (P1 1 h, P2 4 h, P3 24 h)
<!-- Control Room · tickets group -->
- `GET  /platform/support-tickets` → `CrTicketBoard` (every ticket with its proposed next step, the routing rules, staff, the open incident) — CRTickets
- `GET  /platform/support-tickets/:id` → `CrTicketDetail` (the conversation, tenant, linked and suggested incident) — CRTicket
- `POST /platform/support-tickets/:id/next-step` with body `{actor}` takes the line's step (link, take, hand over, ready reply, refer, approve). `DELETE` undoes it, and a refund approval reverts its `platform/requests` row too
- `POST /platform/support-tickets/distribute` assigns every unowned ticket by skill and load and returns `{assigned:[{staffId,count}]}`; undo by reverting the same ids
- `PUT  /platform/support-tickets/rules/:key` with body `{enabled}` covers `by_skill | enterprise_first | incident_autoreply | auto_close`
- `POST /platform/support-tickets/:id/incident` with body `{incidentId}` links a ticket to an incident
- `POST /platform/support-tickets/:id/messages` with body `CrTicketReply` adds a reply or an internal note, and resolves the ticket when asked. Delivery on WhatsApp sits on register row G-18, which has no inbound port
- `GET  /platform/comms` → `CrComms` (announcements, status page, team channels, handover, reply templates, audiences, channels, reach) — CRComms
- `POST /platform/announcements` with body `CrAnnouncementDraft` queues or schedules an announcement; `POST /platform/announcements/:id/schedule` schedules a draft
- `POST /platform/status-page/updates`, `POST /platform/team-channels/:key/read`, `POST /platform/handover/send` and `PUT /platform/comms/channels/:key` each take an undo by `DELETE` or the inverse `PUT`
- `GET  /platform/whatsapp/templates` → `CrWaBoard`, and `POST /platform/whatsapp/templates` with body `CrWaTemplateDraft` submits a template. `PUT /platform/whatsapp/templates/:id` resubmits a rejected one. Review is Meta's and needs a port that does not exist yet (`docs/gov-access/whatsapp-template-review.md`) — CRWhatsApp
<!-- end tickets group -->
- Incidents, release notes, security, analytics, billing, partners, staff and on-call: owned by the Control Room screens that need them, and added here when they are built.

Control Room · staff group (CRStaff, CRSecurity, CRHelp; CRMore reads nothing). Planned and not served; the live client throws `RepositoryError('unsupported')` for each, and the row shapes are `CrTeam`, `CrSecurity` and `CrHelp` in `rows-control-room.ts`. Every write's undo is the inverse call named beside it:
- `GET  /platform/team` → `CrTeam` (members with presence and open work, today's rota, swap requests, role permissions, the audit trail, the team safeguards, today's first-reply time and satisfaction)
- `POST /platform/team/invitations` → body `CrTeamInviteDraft`; refuses an address outside the company domain (422) or one already invited (409). Undo: `DELETE /platform/team/invitations/:id`
- `POST /platform/team/rota/swaps/:id/approve`. Undo: `POST /platform/team/rota/swaps/:id/reopen`
- `PUT  /platform/team/policies/:key` → body `{on}`; `audit_everything` answers 403. Undo: the same call with the previous value
- `GET  /platform/security` → `CrSecurity` (today's alerts, sign-in policies, owners without 2FA, the last checks; a check with no date on record is `null`)
- `POST /platform/security/alerts/:id/resolve` → locks the account and sends a recovery link, asks the owner, or revokes the integration key, by alert kind (`securityAction` in the client). Undo: `DELETE /platform/security/alerts/:id/resolution`
- `POST /platform/security/mfa-activation` → sends the 2FA activation to every owner without it. Undo: `DELETE /platform/security/mfa-activation` (withdraws the unread invitations)
- `PUT  /platform/security/policies/:key` → body `{on}`. Undo: the same call with the previous value
- `GET  /platform/help` → `CrHelp` (articles, recurring questions with no article, display settings, impact)
- `POST /platform/help/articles` → body `CrHelpArticleDraft`, saved as a draft for the reviewer. Undo: `DELETE /platform/help/articles/:id`
- `POST /platform/help/articles/:id/publish`. Undo: `POST /platform/help/articles/:id/unpublish`
- `POST /platform/help/articles/:id/assign-update` → the reviewer takes the update. Undo: `PUT` the previous assignee
- `POST /platform/help/gaps/:id/draft` and `POST /platform/help/gaps/draft-all` → drafts from the team's last ticket reply. Undo: delete the drafts created
- `PUT  /platform/help/settings/:key` → body `{on}`. Undo: the same call with the previous value
#### Control Room · requests group (Requests, Subscription review)
Planned and not served; the live client throws `RepositoryError('unsupported')` for each, and both screens show a "not served yet" state. Shapes are in `rows-control-room.ts` under "Control Room · requests group".
- `GET  /platform/requests` → `CrRequestsBoard` (open requests and those acted on, each with its tracking record: tab, owner, SLA due time, step, findings, the one action; the counts by filter and by tab; the bulk-approvable set; the viewer's staff id for «لي»). The SLA per tab is `REQUEST_SLA` in `apis-control-room.ts`: sign-up 4 h, plan change 1 working day, customization 2 working days, data import 24 h.
- `POST /platform/requests/:id/action` → body `{}`; takes the request's one action and answers `CrRequestOutcome`; `409` if it was already acted on. `DELETE` the same path undoes it, including any tenant it admitted and the home-queue line it decided.
- `GET  /platform/requests/:id/review` → `CrSignupReviewView`; `404` for a request that is not a sign-up. The CR and activity lines carry `officialCheck: { ref, state: 'not_connected' }` until G-05 / G-08 have an adapter. When this is built it should read the applicant's papers from `GET /platform/registrations/:id` (listed above) rather than duplicate them, and it must never report an authority's match that `POST /platform/registrations/:id/registry-check` did not return.
- `POST /platform/requests/:id/decision` → body `CrReviewDecisionDraft` (`choice`: `approve` | `request_info` | `reject`, `message`, `notifyWhatsApp`); `422` with `field: 'message'` when asking for information or rejecting without a message; writes the audit row under the operator's name; `DELETE` undoes it.
- `POST /platform/requests/:id/review/session` → books the onboarding session the sign-up's note asks for, answering `{ at }`; `409` if it is already booked; `DELETE` frees it.
- The bulk suggestion on the requests page reuses `POST /platform/requests/approve` (above).
- «حالات غرفة التحكم» (`Control-Room-States`) reads nothing: it is a reference of specimens.
#### Control Room · tenants group (CRTenants, CRTenant, CRBilling, CRPartners)
Client: `app/src/data/repository/apis-control-room-tenants.ts`. Served today and used:
- `GET  /platform/organizations` → the tenant directory (`tenantDirectory`); the stage, health score, at-risk and follow-up figures are not in the row, so the screen leaves those cards and actions out.
- `GET  /platform/organizations/:id` → one tenant (`tenantDetail`): CR and VAT numbers, plan, branches, users, subscription requests, status history.
- `POST /platform/organizations/:id/suspend` (reason required) and `…/activate` → the «إيقاف مؤقت للحساب» switch (`setTenantStatus`); Undo calls the other one with the version the first returned.

Planned and not served (`RepositoryError('unsupported')`, status 501):
- `GET  /platform/tenants/health` → per-tenant stage, trial end, health score, failed payments, customer-success owner (the directory's chips and cards)
- `POST /platform/tenants/assign-success` → body `{tenantIds}`; `POST /platform/tenants/:id/calls` → log a call
- `GET|PATCH /platform/organizations/:id/controls` → support access with the owner's permission, beta features
- `POST /platform/organizations/:id/support-access-requests` → asks the owner; the owner grants it. Not the impersonation route (`/platform/impersonation` acts as a tenant user and needs the `impersonation` module).
- `POST /platform/organizations/:id/branch-requests/:rid/approve`, `POST /platform/support-tickets/:id/replies`
- `GET  /platform/billing` → MRR, overdue, collection, approvals, plans, revenue by plan
- `POST /platform/billing/invoices/:id/payment-link`, `POST /platform/billing/dunning/:id/(assign|remind)`, `POST /platform/billing/reminders` (bulk), `POST /platform/billing/approvals/:id/approve`. A refund or a discount is a request: it should reuse `POST /platform/requests/approve` above.
- `GET|POST /platform/partners`, `POST /platform/partners/:id/(approve-commission|send-offer|review)`

A payment link needs an online payment provider (register row G-16) and is not built against one; the platform's own invoices would be issued through the existing ZATCA service (G-06), never from these routes.
Control Room · health group (`Control-Room-Health`, `-Incident`, `-Analytics`, `-Releases`). Planned and not served. The client is `apis-control-room-health.ts`, and its live side throws `RepositoryError('unsupported')` for each of these. No route today serves platform-wide health: `GET /system/status` is one tenant's own view under `settings:v`, so it is not reused here.
- `GET  /platform/health` → `CrHealth` (every health line, with metrics, alert rule and owner; platform load; on-call now and next; the active incident)
- `POST /platform/health/checks/:id/actions` → take the line's one action (`add_workers | escalate | renew_certificate`) and return the line; `DELETE` undoes it
- `GET  /platform/incidents/:idOrCode` → `CrIncidentDetail` (timeline, affected tenants with pending invoices, updates, status page, follow-ups)
- `POST /platform/incidents/:id/steps/:stepId/approve`, `POST /platform/incidents/:id/follow-ups/:followUpId/task` → each with a `DELETE` to undo
- `POST /platform/incidents/:id/updates` → body `CrIncidentUpdateDraft` (`message`, `channels: all | in_app`, `attachToTickets`); numbers the update, stamps the status page when `channels` is `all`, sets the next update due in 30 min; `DELETE /platform/incidents/:id/updates/:updateId` undoes it
- `GET  /platform/analytics` → `CrAnalytics` (30-day onboarding funnel, feature adoption, retention, top cancellation reason)
- `POST /platform/analytics/funnel/:step/nudge` → send the help message to the workshops stopped before `step`; `DELETE` undoes it
- `GET  /platform/releases` → `CrReleases` (releases, feature flags, what's-new announcements, last deploy, release rules)
- `POST /platform/releases` → body `CrReleaseDraft`; refuses `rollout: everyone` while `gradual_required` is on, and `when: now` in peak hours (16:00–21:00 local) while `no_peak_hours` is on, naming the field (422)
- `POST /platform/releases/:id/approve`, `POST /platform/releases/:id/expand` (to 50% of active tenants), `POST /platform/feature-flags/:id/advance`, `PUT /platform/release-rules/:key` → each with an inverse

## Subscription (tenant admin)
- `GET  /subscription` — current plan + entitlements + usage
- `GET  /subscription/plans`
- `POST /subscription/change` — body `{toPlanId, reason}`. Immediate if same-or-cheaper; otherwise creates a subscription_requests row.
- `POST /subscription/cancel` — immediate.
- `POST /subscription/reactivate`
- `GET  /subscription/invoices` — billing invoices for the tenant.

## Users, roles, teams, tenants
- `GET  /admin/users`, `POST /admin/users`, `PATCH /admin/users/:id`, `DELETE /admin/users/:id`
- `POST /admin/users/:id/reset-password`
- `POST /admin/users/invite` — sends invite email/SMS.
- `GET  /admin/roles`, `POST /admin/roles`
- `PATCH /admin/permissions` — body `{roleId, module, actions}`. Backs the matrix editor.
- `GET  /admin/teams`, CRUD.
- `GET  /admin/departments`, CRUD.
- `GET  /admin/branches`, CRUD.
- `GET  /admin/organizations` — platform-scoped.
- `GET  /admin/audit-log?entity=&actor=&from=&to=`

## Workshop core
- `GET  /jobs`, `GET /jobs/:id`, `POST /jobs`, `PATCH /jobs/:id`, `DELETE /jobs/:id`
- `POST /jobs/:id/transition` — body `{to: 'inspection'|'estimate'|...}`. Server validates state machine.
- `POST /jobs/:id/assign` — body `{techId}`.
- `POST /jobs/:id/upload` — inspection photos, docs.
- `GET  /appointments`, CRUD + `GET /appointments/calendar?from=&to=`.
- `GET  /estimates`, CRUD.
- `POST /estimates/:id/send-for-customer-approval` — triggers OTP + link.
- `POST /estimates/:id/customer-approve` — customer submits signature + selected line ids.
- `GET  /invoices`, CRUD.
- `POST /invoices/:id/issue` — locks the invoice, generates ZATCA QR, immutable.
- `POST /invoices/:id/payments` — body `{amount, method, ref}`.
- `GET  /receipts`, `POST /receipts`, `GET /receipts/:id/pdf`.

## Customers, vehicles, fleets
- `GET  /customers`, CRUD. `GET /customers/:id/360` — full profile with vehicles, jobs, invoices, notes.
- `GET  /vehicles`, CRUD. `GET /vehicles/:id/history` — every job, part, service.
- `POST /vehicles/:id/documents` — upload registration, insurance.
- `GET  /fleets`, CRUD. `POST /fleets/:id/contracts`.

## Inventory & Parts
- `GET  /inventory`, CRUD. Movements: `POST /inventory/:id/movement` body `{type: 'in'|'out'|'transfer'|'adjust', qty, ref}`.
- `GET  /purchase-orders`, CRUD, `POST /purchase-orders/:id/receive`.
- **Parts Network (B2B):**
  - `GET  /parts-network/requests` — my outgoing RFQs
  - `POST /parts-network/requests` — send a new RFQ (broadcast to targeted regions)
  - `GET  /parts-network/requests/:id/quotes` — incoming quotes for one RFQ
  - `POST /parts-network/requests/:id/quotes/:qid/accept` — creates a PO
  - `GET  /parts-network/incoming` — RFQs sent to me (I'm a supplier)
  - `POST /parts-network/incoming/:id/quote` — submit a quote
  - `GET  /parts-network/members` — network partners
  - `GET  /parts-network/orders` — orders across both sides

## Team
- `GET  /technicians`, CRUD.
- `GET  /technicians/schedule?date=&branchId=`
- `POST /technicians/:id/assign` — assign to a job.
- `GET  /hr/payroll`, generation endpoints.

## CRM & Marketing
- `GET  /crm/leads`, CRUD, `POST /crm/leads/:id/convert` (→ Opportunity).
- `GET  /crm/opportunities`, CRUD, stage transitions.
- `GET  /crm/tasks`, CRUD.
- `GET  /crm/segments`, CRUD, `GET /crm/segments/:id/members`.
- `GET  /crm/campaigns`, CRUD.
- `POST /crm/campaigns/:id/send` — dispatch (email/SMS/WhatsApp).
- `GET  /crm/campaigns/:id/stats` — sent/delivered/opened/clicked/replied.

## Accounting
- `GET  /accounting/coa`, CRUD (tree).
- `GET  /accounting/journal-entries`, CRUD, `POST /accounting/journal-entries/:id/post`.
- `GET  /accounting/expenses`, CRUD, approval workflow.
- `GET  /accounting/tax`, `POST /accounting/tax/zatca-return`.
- `GET  /accounting/bank-recon`, `POST /accounting/bank-recon/import` (CSV or bank feed).
- `GET  /accounting/statements/trial-balance?asOf=`
- `GET  /accounting/statements/income?from=&to=`
- `GET  /accounting/statements/balance-sheet?asOf=`
- `GET  /accounting/statements/cash-flow?from=&to=`

## Reports
- `GET  /reports/executive?range=`
- `GET  /reports/operational?range=&branchId=`
- `GET  /reports/workshop?range=`
- `GET  /reports/inventory`
- `GET  /reports/sales`
- `GET  /reports/insurance`
- `GET  /reports/loans`
- `POST /reports/custom` — the report builder submits its config JSON.
- `GET  /reports/bi/dashboard/:id`

## Diagnostics
- `POST /diagnostics/sessions` — start a scan on a VIN.
- `GET  /diagnostics/sessions/:id` — live sensor stream (SSE).
- `GET  /diagnostics/sessions/:id/dtc` — trouble codes read.
- `POST /diagnostics/reports` — generate a diagnostic report (PDF + shareables).
- `POST /diagnostics/reports/:id/share` — body `{recipients: ['reception','customer','storekeeper','supervisor']}`. Backend fans out notifications.

## Knowledge base
- `GET  /kb/procedures`, `GET /kb/procedures/:id`
- `GET  /kb/dtc/:code` — full DTC reference (symptoms, causes, steps)
- `GET  /kb/torque?make=&model=`
- `GET  /kb/wiring?make=&model=`

## AI Platform
- `POST /ai/chat` — body `{message, threadId?}`. Streams via SSE.
- `GET  /ai/prompts`, CRUD.
- `GET  /ai/agents`, `POST /ai/agents/:id/run`.
- `GET  /ai/agents/:id/runs` — history.
- `GET  /ai/conversations`
- `GET  /ai/analytics` — usage, cost.
- `GET  /ai/model-settings`, `PATCH /ai/model-settings`.

## Portals
- `GET  /portal/technician/jobs` — jobs assigned to me
- `POST /portal/technician/jobs/:id/step` — check-off inspection step
- `GET  /portal/customer/vehicles` — my vehicles
- `POST /portal/customer/bookings` — request an appointment
- `GET  /portal/customer/service-tracking/:jobId` — live status
- `GET  /portal/supplier/orders` — POs I received
- `POST /portal/supplier/orders/:id/confirm`
- `GET  /portal/procurement/requisitions`

## Notifications
- `GET  /notifications` — inbox
- `POST /notifications/:id/read`
- `POST /notifications/read-all`
- `GET  /notifications/preferences`, `PATCH` — per-channel opt-in

## Files
- `POST /files/upload` — multipart, returns `{id, url, mime, size}`. Signed short-URLs on read.
- `GET  /files/:id` — 307 redirect to signed URL.

## Search
- `GET  /search?q=&scope=jobs|customers|vehicles|invoices|all` — cross-entity federated search.

## WebSockets / SSE

Where live updates matter, stream via SSE (simpler than sockets for one-way):
- `GET /streams/jobs/:id` — job status changes
- `GET /streams/diagnostics/:sessionId` — live sensors
- `GET /streams/notifications` — push new notifications
- `GET /streams/ai/chat/:threadId` — streamed AI responses
