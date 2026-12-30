/** Authorization data, in the one place both sides read it from.
 *
 *  The frontend copy in `app/src/data/generated/rbac.ts` is an authored file;
 *  this copy is what the **server** enforces with. They are asserted identical
 *  by `server/tests/rbac-parity.test.ts` — if one is edited and the other is
 *  not, that test fails rather than the API quietly granting more than the
 *  sidebar shows.
 *
 *  Frontend RBAC is not a security boundary. It hides and disables; every
 *  request is re-checked here. */
import { z } from 'zod'

/** v=view · c=create · e=edit · d=delete · a=approve · x=export
 *
 *  Six letters, not five, and `x` is export rather than delete. `handoff/RBAC.md`
 *  documents five and calls `x` delete; the matrix disagrees and the matrix is
 *  what is enforced. `dashboard/owner`, `hr/manager` and `accounting/manager`
 *  are all `vx` — nobody deletes a dashboard — while `d` appears as `vced` for
 *  roles that may remove an appointment and `vcedax` for the full set.
 *
 *  This is not a naming quibble. `routes/collections.ts` checked `'x'` on
 *  DELETE, which under the correct reading granted delete to every role holding
 *  view-plus-export: accountant on the audit log, job cards, estimates and
 *  inventory; technician and customer on their portals. Twenty-odd cells, live
 *  until it was caught. Any caller still reading this enum as five letters is
 *  asking the wrong question. */
export const action = z.enum(['v', 'c', 'e', 'd', 'a', 'x'])
export type Action = z.infer<typeof action>

export const moduleId = z.enum([
  'dashboard',
  'jobcards',
  'appointments',
  'estimates',
  'customers',
  'vehicles',
  'inventory',
  'procurement',
  'invoices',
  'payments',
  'accounting',
  'hr',
  'technicians',
  'crm',
  'callcenter',
  'reports',
  'approvals',
  'kiosk',
  'execreports',
  'portaltech',
  'portalcustomer',
  'portalsupplier',
  'portalprocure',
  /* Wave 3 (C5/C6): the fleet manager's and the insurer assessor's own
   * portals. Self-scoped through `app_fleet()` / the user's
   * `payer_partner_id`; staff hold a preview `v` like the other portals. */
  'portalfleet',
  'portalinsurer',
  /* Insurance policies/claims and loan contracts/repayments — vertical A's
   * four collections and the claim lifecycle (submit/approve/reject/pay). F-034:
   * these were gated on `accounting`, which conflated ledger authority with
   * claim adjudication; no dedicated role exists to hold different grants
   * here yet, so every cell below is copied verbatim from what `accounting`
   * granted, on its own column so the two can diverge without touching
   * ledger access. */
  'insurance',
  /* Expenses — recording an operating expense, and its approval and payment.
   * Split from `accounting` the same way `insurance` was split (F-034): the
   * expense lifecycle (record → approve → pay) is not ledger authority, and
   * gating it on `accounting` conflated "may record what the workshop spends"
   * with "may post journal entries, open supplier bills and register
   * payments". The owner's decision of 17 December is that the owner records
   * expenses and nothing more: every cell below is copied verbatim from what
   * `accounting` granted, except the owner's, which gains `c` — create an
   * expense — and keeps everything else it had on `accounting` untouched. The
   * owner therefore still holds no `c` on `accounting` itself, so it still
   * cannot post a journal entry, create a supplier bill or register a
   * payment.
   *
   * On its own column so the two can diverge without touching ledger access. */
  'expenses',
  'ai',
  /* AI platform administration — model/provider config, agent registry,
   * automation rules, workflow builder, cross-org conversation history — kept
   * apart from ordinary `ai` use so a Branch Manager or Service Advisor who
   * may run an assistant can never reach what configures the platform. */
  'aiadmin',
  'admin',
  /* Department directory only — split from `admin` (F-038) so Staff-Directory/
   * HR-Management/Departments (all `hr`-module screens) can read and, for hr,
   * create departments without also opening `admin`'s other collections
   * (branches, users, integrations, templates) to hr/accountant. */
  'departments',
  'settings',
  /* Platform/cross-tenant administration: the Super Admin console, global
   * roles & permissions, cross-tenant organization management. Distinct from
   * `admin` (tenant-scoped departments/branches/users) and `settings`
   * (tenant-scoped config) so a tenant role granted either of those never
   * inherits this one. */
  'superadmin',
  'audit',
  'network',
  /* Compliance registers (BLK-013 wave 2, pack AF). Three modules rather than
   * one because the three have different audiences, and one module would have
   * given every one of them all three:
   *   - `compliance` — the obligations register and waste-disposal records:
   *     owner and branch manager.
   *   - `quality` — nonconformities/CAPA and equipment calibration: the same,
   *     plus `qc`, whose work these are.
   *   - `safety` — the incident log: the same as `compliance`, plus `hr` to
   *     *view*, because an injury at work is an HR matter too.
   * The grants are proposals recorded as D-072 in project-control/DECISIONS.md
   * for the organization to confirm. No external role holds any of them. */
  'compliance',
  'quality',
  'safety',
  /* ── BLK-013 pack T: time & attendance ── */
  /* Technician time clock and attendance (`time_clock_entries`). A module of
   * its own because none of the existing ones fits without widening
   * something: `hr` would hand technicians employees, payroll lines and leave;
   * `portaltech` holds `v` for advisor and so would open branch attendance to
   * advisors, and it would need c/e cells; `technicians` would carry punch and
   * correct letters onto the roster grants advisor/qc/frontdesk hold. */
  'timeclock',
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  /* Performance reviews — personnel judgements about named staff. Its own
   * module because none fits: `hr` gives the accountant view (payroll needs
   * it; reviews must not) and gives a branch manager no create (managers
   * review their people). Owner, HR and test hold everything; `a` means "may
   * submit a review on another reviewer's behalf" (HR oversight). A manager
   * authors and edits their own drafts (`vce`). Nobody else — superadmin
   * included, since a platform operator has no business reading a tenant's
   * personnel reviews. The employee under review reads their own submitted
   * reviews through `GET /performance-reviews/mine`, which is authorised by
   * identity (`employees.user_id`), not by this module. */
  'performance',
  /* ── end pack U ── */
  /* ── OC-07: support impersonation ── */
  /* Acting as a tenant user, from the platform. Its own module rather than a
   *  letter on `superadmin`, because the authority is different in kind: the
   *  platform console reads and suspends *tenants*, while this signs in **as a
   *  named person** and produces requests that every downstream route sees as
   *  theirs. One module means one cell to withhold, and
   *  `security/impersonation.ts` can refuse on the module alone without
   *  reasoning about which of `superadmin`'s six letters meant this.
   *
   *  The routes read three letters: `v` = read the impersonation record,
   *  `c` = start one, `d` = end one. Nothing reads `e`, `a` or `x` — an
   *  impersonation is not editable, approvable or exportable; it is started
   *  and it is ended.
   *
   *  **`owner` holds nothing here, and that is the point.** It is the one role
   *  a reader might expect to hold it, and a tenant owner who could act as any
   *  of their own staff could produce requests attributed to each of them.
   *  `test` carries the full set, like every other column of this table, for
   *  the reason `tests/test-account.test.tsx` pins: the all-access QA account
   *  holds every grant by construction, and reading one column out of it would
   *  make that invariant a matter of memory. It grants `test` nothing in
   *  practice — `canImpersonate` also requires the `platform` data scope, and
   *  `test` is tenant-scoped (`all`) — which is exactly the arrangement pack Q
   *  left in place for `superadmin: vcedax` on `owner` and `test`. */
  'impersonation',
  /* ── end OC-07 ── */
  /* ── Receiving goods against a purchase order ── */
  /* Booking a receipt (`POST /procurement/purchase-orders/:id/receive`) on
   * its own module. P1-5 gave the storekeeper (`parts`) `procurement:e` so
   * it could receive, and that grant also opened every other procurement
   * edit: rewriting a purchase order's lines and supplier, editing and
   * submitting requisitions, editing suppliers, moving part-warranty claims.
   * Receiving is the storekeeper's job; ordering is not. `receiving:e` books
   * a receipt and nothing else; the route also still accepts
   * `procurement:e`, so the roles that already received keep doing so. */
  'receiving',
  /* ── end receiving ── */
  /* ── Customer signature recorded on the customer's behalf ── */
  /* `POST /estimates/:id/sign-on-behalf`: a staff member records that the
   * customer accepted an estimate (in person, by phone, in writing) with a
   * written reason, instead of the customer typing an OTP, a PIN or using a
   * passkey. Its own module rather than a letter on `estimates`, because the
   * authority is different in kind from editing an estimate: it writes the
   * customer's signature, which `estimates:e` deliberately cannot. One
   * letter is read: `c` = record a signature on the customer's behalf. `v`
   * comes with it only because no write is granted without its read
   * (app/tests/unit/rbac.test.ts); no route reads it. Owner, manager and
   * service advisor hold `vc`. It never sets the shop's
   * approval — `/estimates/:id/approve` still runs `estimates:a`, the SAR
   * ceiling and segregation of duties unchanged. */
  'signonbehalf',
  /* ── end signonbehalf ── */
])
export type ModuleId = z.infer<typeof moduleId>

export const roleId = z.enum([
  'owner',
  'superadmin',
  'manager',
  'advisor',
  'technician',
  'qc',
  'parts',
  'accountant',
  'hr',
  'frontdesk',
  'callcenter',
  'procurement',
  'supplier',
  'customer',
  /* HANDOFF §8 external payers (job core C1): a fleet's manager and an
   * insurer's assessor sign in from outside the garage, like `supplier`.
   * Scope `external`, no approval ceiling and, for now, no module grant: the
   * portal screens that will carry their grants are built from the design
   * bundle's matrix (`project/gms-data.js`), and a grant here without one there
   * would break client/server parity. */
  'fleet_manager',
  'insurer_assessor',
  /* The all-access QA account. Not a business role: `test` holds every action
   * on every module, so one login can walk the whole product end to end, and
   * it is the only role `/auth/switch-role` will act as another one from.
   * Its breadth is the reason `audit` is enforced rather than assumed — every
   * request it makes is written to the audit log under its own user id. */
  'test',
])
export type RoleId = z.infer<typeof roleId>

/** Row visibility. `platform` sees every tenant; `all` sees the whole
 *  organization; `branch`, `own`, `self`, `assigned` and `external` narrow it
 *  further. Enforced by Postgres RLS, not by a WHERE clause. */
export const dataScope = z.enum(['platform', 'all', 'org', 'branch', 'own', 'self', 'assigned', 'external'])
export type DataScope = z.infer<typeof dataScope>

/** module → role → granted actions, e.g. `'vcedax'`. `''` means denied.
 *
 *  The `customer` column is worth reading twice. It held `''` on every module
 *  but `portalcustomer` — a nav flag with no collection behind it — so the
 *  customer portal's five reads (`vehicles`, `appointments`, `invoices`,
 *  `jobs`, `estimates`) each returned 403 and the screen rendered error alerts
 *  to the only audience it has. The grants below are the smallest set those
 *  screens need: `v` on the four they read, `vc` on `appointments` because
 *  booking creates one. No `e`, no `d`, no `a`, and no `x` beyond the portal
 *  flag it already had.
 *
 *  Those grants are only safe because `drizzle/0014` gave the `self` scope
 *  something to narrow by. Read a grant here as "which module", never as
 *  "which rows": `jobcards: 'v'` also covers the diagnostic and knowledge-base
 *  collections, and what keeps a customer out of them is the deny-by-default
 *  `r_self` policy, not this table. */
export const PERMS: Readonly<Record<ModuleId, Readonly<Record<RoleId, string>>>> = {
  /* `e`/`d` added to every role that already holds `v` here (BLK-004,
   * Notification Center — same hand-applied-exception discipline the header
   * comment above describes for `SCREEN_MODULE`, applied here instead
   * because notifications need write letters `dashboard` never carried).
   * Marking a notification read or dismissing it is a personal act on a
   * user's own tenant-visible feed, not a business-record edit, so it rides
   * on the same broad view grant every operating role already holds on this
   * module rather than gating it behind a narrower one. `supplier`/
   * `customer` stay blank: neither role has a notification feed. */
  'dashboard': { 'owner': 'vedx', 'superadmin': 'vedx', 'manager': 'vedx', 'advisor': 'ved', 'technician': 'ved', 'qc': 'ved', 'parts': 'ved', 'accountant': 'vedx', 'hr': 'ved', 'frontdesk': 'ved', 'callcenter': 'ved', 'procurement': 'ved', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'jobcards': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedax', 'advisor': 'vcea', 'technician': 've', 'qc': 'va', 'parts': 'v', 'accountant': 'vx', 'hr': '', 'frontdesk': 'vc', 'callcenter': 'v', 'procurement': '', 'supplier': '', 'customer': 'v', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'appointments': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedax', 'advisor': 'vced', 'technician': 'v', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': 'vced', 'callcenter': 'vced', 'procurement': '', 'supplier': '', 'customer': 'vc', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'estimates': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vceax', 'advisor': 'vce', 'technician': 'v', 'qc': '', 'parts': 'v', 'accountant': 'vx', 'hr': '', 'frontdesk': 'v', 'callcenter': 'v', 'procurement': '', 'supplier': '', 'customer': 'v', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'customers': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedx', 'advisor': 'vce', 'technician': 'v', 'qc': '', 'parts': '', 'accountant': 'vx', 'hr': '', 'frontdesk': 'vce', 'callcenter': 'vce', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* `customer: vc` — a customer adds their own car from the portal. The row
   * is theirs by construction: `selfColumns` writes `customerId` from the
   * principal and `r_self`'s WITH CHECK refuses anything else, so `c` here
   * can only ever create a vehicle the customer owns. No `e`/`d`: the garage
   * corrects a plate or a VIN, since its records hang off them. */
  'vehicles': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedx', 'advisor': 'vce', 'technician': 'v', 'qc': 'v', 'parts': '', 'accountant': 'v', 'hr': '', 'frontdesk': 'vce', 'callcenter': 'v', 'procurement': '', 'supplier': '', 'customer': 'vc', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'inventory': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedax', 'advisor': 'v', 'technician': 'v', 'qc': '', 'parts': 'vcedax', 'accountant': 'vx', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': 'vcex', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* P1-5: `parts` gains `e` so the storekeeper can RECEIVE goods against a
     purchase order (the receive route's own gate). Receiving is an edit of
     the PO's lifecycle — draft → receiving → received — and the stock it
     moves is inventory, where parts already holds the full grant. The
     procurement role keeps its full grant: that an ordering agent may also
     receive is the matrix's existing rule, and narrowing it here would be a
     new restriction with a wider blast radius than the fix (DECISIONS.md). */
  'procurement': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcax', 'advisor': '', 'technician': '', 'qc': '', 'parts': 'vc', 'accountant': 'vax', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': 'vcedax', 'supplier': 'v', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'invoices': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vceax', 'advisor': 'vc', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vcedax', 'hr': '', 'frontdesk': 'vc', 'callcenter': 'v', 'procurement': '', 'supplier': '', 'customer': 'v', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'payments': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcax', 'advisor': 'vc', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vcedax', 'hr': '', 'frontdesk': 'vc', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'accounting': { 'owner': 'vax', 'superadmin': 'v', 'manager': 'vx', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vcedax', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'hr': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vx', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vx', 'hr': 'vcedax', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'technicians': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedax', 'advisor': 'v', 'technician': 'v', 'qc': 'v', 'parts': '', 'accountant': '', 'hr': 'vcedx', 'frontdesk': 'v', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'crm': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedx', 'advisor': 'vce', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': 'vced', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'callcenter': { 'owner': 'vx', 'superadmin': 'v', 'manager': 'vx', 'advisor': 'v', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': 'v', 'callcenter': 'vcedx', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'reports': { 'owner': 'vx', 'superadmin': 'vx', 'manager': 'vx', 'advisor': 'v', 'technician': '', 'qc': 'v', 'parts': 'vx', 'accountant': 'vx', 'hr': 'vx', 'frontdesk': '', 'callcenter': '', 'procurement': 'vx', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'approvals': { 'owner': 'vax', 'superadmin': 'vx', 'manager': 'vax', 'advisor': 'va', 'technician': '', 'qc': '', 'parts': 'va', 'accountant': 'vax', 'hr': 'va', 'frontdesk': '', 'callcenter': '', 'procurement': 'vax', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'kiosk': { 'owner': 'v', 'superadmin': 'v', 'manager': 'v', 'advisor': 'v', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': 'vcex', 'callcenter': 'v', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'execreports': { 'owner': 'vx', 'superadmin': 'vx', 'manager': 'vx', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vx', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* `c`/`e` added for `customer` on `portalcustomer` (BLK-013 wave 2, pack
   * AE). The customer portal now writes: a customer rates their own finished
   * job and writes to the service desk (`c`) and edits their own phone and
   * preferences (`e`). Every such write goes through
   * `server/src/routes/portal.ts`, which also requires the portal persona's own
   * scope (`self`), and lands only on the caller's own row because `r_self`
   * (`drizzle/0069_portal_scopes.sql`) refuses any other. `technician` keeps
   * `vx` on `portaltech`: the technician's clock is pack T's `timeclock`
   * module and their profile needs only `portaltech:v`. No other role moves,
   * and neither role gains a letter on any operational module. */
  'portaltech': { 'owner': 'v', 'superadmin': 'v', 'manager': 'v', 'advisor': 'v', 'technician': 'vx', 'qc': 'vx', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'portalcustomer': { 'owner': 'v', 'superadmin': 'v', 'manager': 'v', 'advisor': 'v', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': 'v', 'callcenter': 'v', 'procurement': '', 'supplier': '', 'customer': 'vcex', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'portalsupplier': { 'owner': 'v', 'superadmin': 'v', 'manager': 'v', 'advisor': '', 'technician': '', 'qc': '', 'parts': 'v', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': 'v', 'supplier': 'vx', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'portalprocure': { 'owner': 'v', 'superadmin': 'v', 'manager': 'v', 'advisor': '', 'technician': '', 'qc': '', 'parts': 'v', 'accountant': 'v', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': 'vx', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'portalfleet': { 'owner': 'v', 'superadmin': 'v', 'manager': 'v', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': 'vcea', 'insurer_assessor': '', 'test': 'vcedax' },
  'portalinsurer': { 'owner': 'v', 'superadmin': 'v', 'manager': 'v', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': 'vea', 'test': 'vcedax' },
  'insurance': { 'owner': 'vax', 'superadmin': 'v', 'manager': 'vx', 'advisor': 'vce', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vcedax', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* Expenses — every cell copied verbatim from `accounting`, except the
   * owner's, which gains `c` so the owner may record an expense (the owner's
   * decision of 17 December). The owner holds no `c` on `accounting` itself,
   * so it still cannot post a journal entry, create a supplier bill or
   * register a payment. */
  'expenses': { 'owner': 'vcax', 'superadmin': 'v', 'manager': 'vx', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vcedax', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'ai': { 'owner': 'vcedax', 'superadmin': 'vcedax', 'manager': 'vce', 'advisor': 'v', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'v', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'aiadmin': { 'owner': 'vcedax', 'superadmin': 'vcedax', 'manager': '', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'admin': { 'owner': 'vcedax', 'superadmin': 'vcedax', 'manager': 'v', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'departments': { 'owner': 'vcedax', 'superadmin': 'vcedax', 'manager': 'v', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'v', 'hr': 'vc', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'settings': { 'owner': 'vcedax', 'superadmin': 'vcedax', 'manager': 've', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'superadmin': { 'owner': 'vcedax', 'superadmin': 'vcedax', 'manager': '', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'audit': { 'owner': 'vx', 'superadmin': 'vx', 'manager': 'vx', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': 'vx', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'network': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcedx', 'advisor': '', 'technician': '', 'qc': '', 'parts': 'vced', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': 'vcedax', 'supplier': 'vce', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* BLK-013 wave 2, pack AF — see the `moduleId` comment above and D-072.
   * Manager holds `vce` with no delete and no export, and is narrowed to its
   * own branch by RLS (`scope: 'branch'`). `superadmin` holds `v`, as it does
   * on every other tenant module. */
  'compliance': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vce', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'quality': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vce', 'advisor': '', 'technician': '', 'qc': 'vce', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  'safety': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vce', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': 'v', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* ── BLK-013 pack T: time & attendance ── */
  /* v = read (RLS decides WHICH rows: own for a technician, the branch for a
   * manager, the org for hr/owner); c = punch — clock in/out and break
   * start/end on one's OWN shift; e = correct or void SOMEONE ELSE's entry,
   * with a reason (segregation of duties refuses one's own); x = export;
   * d = soft delete (owner/test; no route exposes it yet).
   *
   * Technician holds `vc` and nothing more: no `e` (no self-correction — a
   * mistaken punch is corrected by a manager) and no `x` (technician export
   * stays pinned to `portaltech`). This is explicitly NOT an `hr` grant to
   * technician. qc and accountant are '' by default; changing either is one
   * cell. The policy (`PUT /time-clock/policy`) is org configuration and is
   * gated on `settings:e`, so no settings cell moves either. */
  'timeclock': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': 'vcex', 'advisor': '', 'technician': 'vc', 'qc': '', 'parts': '', 'accountant': '', 'hr': 'vex', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  'performance': { 'owner': 'vcedax', 'superadmin': '', 'manager': 'vce', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': 'vcedax', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* ── end pack U ── */
  /* ── OC-07: support impersonation ── */
  /* Only the platform operator, and only start/view/end. See the module's own
   * note in `moduleId` above for why `owner` and `test` are empty here. */
  'impersonation': { 'owner': '', 'superadmin': 'vcd', 'manager': '', 'advisor': '', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* ── end OC-07 ── */
  /* ── Receiving goods against a purchase order ── */
  /* Every role that could receive before (`procurement:e`: owner, the
   * ordering agent, test) keeps the same letters it holds on `procurement`;
   * the storekeeper gets `ve` here and drops to `vc` on `procurement`. The
   * manager approves purchase orders and does not receive them, as before. */
  'receiving': { 'owner': 'vcedax', 'superadmin': 'v', 'manager': '', 'advisor': '', 'technician': '', 'qc': '', 'parts': 've', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': 'vcedax', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* ── end receiving ── */
  /* ── Customer signature recorded on the customer's behalf ── */
  /* Owner, manager and service advisor record it (`vc`); `test` carries the
   * full set like every other column. See the module's note above. */
  'signonbehalf': { 'owner': 'vc', 'superadmin': '', 'manager': 'vc', 'advisor': 'vc', 'technician': '', 'qc': '', 'parts': '', 'accountant': '', 'hr': '', 'frontdesk': '', 'callcenter': '', 'procurement': '', 'supplier': '', 'customer': '', 'fleet_manager': '', 'insurer_assessor': '', 'test': 'vcedax' },
  /* ── end signonbehalf ── */
}

export interface RoleMeta {
  scope: DataScope
  /** Approval ceiling in **SAR**. `null` = unlimited, `0` = may not approve. */
  limitSar: number | null
}

export const ROLE_META: Readonly<Record<RoleId, RoleMeta>> = {
  'owner': { scope: 'all', limitSar: null },
  'superadmin': { scope: 'platform', limitSar: null },
  'manager': { scope: 'branch', limitSar: 50000 },
  'advisor': { scope: 'branch', limitSar: 5000 },
  'technician': { scope: 'own', limitSar: 0 },
  'qc': { scope: 'branch', limitSar: 0 },
  'parts': { scope: 'branch', limitSar: 10000 },
  'accountant': { scope: 'all', limitSar: 25000 },
  'hr': { scope: 'all', limitSar: 15000 },
  'frontdesk': { scope: 'branch', limitSar: 0 },
  'callcenter': { scope: 'all', limitSar: 0 },
  'procurement': { scope: 'all', limitSar: 20000 },
  'supplier': { scope: 'external', limitSar: 0 },
  'customer': { scope: 'self', limitSar: 0 },
  /* Self-scoped: bound to one fleet through `app_fleet()` (0164). */
  'fleet_manager': { scope: 'self', limitSar: 0 },
  'insurer_assessor': { scope: 'external', limitSar: 0 },
  /* Organization-wide, not `platform`: "do everything" stops at the tenant
   * boundary. A test account that could read another organization's rows would
   * make every isolation guarantee conditional on which demo user is signed
   * in. Unlimited ceiling, because approving is one of the things it tests. */
  'test': { scope: 'all', limitSar: null },
}

/* ── staff accounts ── */
/** The roles that are the organization's own employees — a staff account.
 *
 *  The `users` table holds three kinds of account, and only one of them is
 *  a member of the garage:
 *
 *  - the roles below — the employees, whose account is the identity that
 *    signs in to do the work;
 *  - `customer` and `supplier` — portal logins. The customer row is a
 *    person the garage bills; the supplier row is a partner's portal.
 *    Neither is on the staff board, and a customer who happens to share a
 *    name with an employee says nothing about the workshop's payroll;
 *  - `superadmin` — a platform operator, who is nobody's colleague — and
 *    `test`, a provisioning account.
 *
 *  So "a name this organization already uses" means a name one of its
 *  *employees* already uses. The duplicate-name warning compares against
 *  this list, not against every row in `users`: a garage with a thousand
 *  customer portal logins must not be told that every new employee
 *  collides with somebody.
 *
 *  `owner` is here: the owner is the garage's own head, and a board that
 *  cannot tell the owner from a new hire is the board this warning exists
 *  to protect. `ROLE_IDS` is the full role list; this is the staff subset
 *  of it, written out because a role's scope says what it may *see*, and
 *  this says what it *is*.
 */
export const STAFF_ACCOUNT_ROLES: readonly RoleId[] = [
  'owner',
  'manager',
  'advisor',
  'technician',
  'qc',
  'parts',
  'accountant',
  'hr',
  'frontdesk',
  'callcenter',
  'procurement',
]

/** Field-level redaction: named fields hidden from named roles. */
export const FIELD_RULES: readonly { field: string; ar: string; hidden: readonly RoleId[] }[] = [
  { field: 'Part cost / margin', ar: 'تكلفة القطعة / الهامش', hidden: ['advisor', 'technician', 'qc', 'frontdesk', 'callcenter', 'customer', 'supplier', 'fleet_manager', 'insurer_assessor'] },
  { field: 'Labour cost rate', ar: 'تكلفة أجر العمل', hidden: ['technician', 'qc', 'frontdesk', 'callcenter', 'customer', 'supplier', 'fleet_manager', 'insurer_assessor'] },
  /* D-1 (owner, option B): a manager keeps the `hr` grant for the staff
   * directory but is never given a pay figure. */
  { field: 'Employee salary', ar: 'راتب الموظف', hidden: ['manager', 'advisor', 'technician', 'qc', 'parts', 'frontdesk', 'callcenter', 'procurement', 'supplier', 'customer', 'fleet_manager', 'insurer_assessor'] },
  { field: 'Supplier purchase price', ar: 'سعر الشراء من المورد', hidden: ['advisor', 'technician', 'qc', 'frontdesk', 'callcenter', 'customer', 'fleet_manager', 'insurer_assessor'] },
  { field: 'Customer contact details', ar: 'بيانات اتصال العميل', hidden: ['technician', 'qc', 'supplier', 'fleet_manager', 'insurer_assessor'] },
  /* P0-2: a technician's data ends at the cars assigned to them. What a
   * customer has spent across the shop is a commercial figure for the desk,
   * not for the bay — the customer list a technician reads carries neither
   * the `spent` string the presenter formats nor the raw halalas. */
  { field: 'Customer spend', ar: 'إجمالي إنفاق العميل', hidden: ['technician'] },
  /* P0-2: prices on an estimate are the desk's side of the conversation. A
   * technician reads an estimate's lines to know what work was agreed, not
   * what it costs — the totals and the line unit prices both stop at the
   * server for this role. */
  { field: 'Estimate prices', ar: 'أسعار عرض السعر', hidden: ['technician'] },
  { field: 'Bank account details', ar: 'بيانات الحساب البنكي', hidden: ['advisor', 'technician', 'qc', 'parts', 'frontdesk', 'callcenter', 'hr', 'procurement', 'supplier', 'customer', 'fleet_manager', 'insurer_assessor'] },
  { field: 'Branch P&L', ar: 'أرباح وخسائر الفرع', hidden: ['advisor', 'technician', 'qc', 'parts', 'frontdesk', 'callcenter', 'procurement', 'supplier', 'customer', 'fleet_manager', 'insurer_assessor'] },
  /* DVHC (Sprint 2, P0). RLS lets a customer read their own job's inspection
   * findings — the point of a customer-facing health-check report — but a
   * technician's internal note is a column those rows carry, not a row a
   * policy could deny outright. `server/src/registry.ts`'s `REDACTIONS` nulls
   * it for whatever role this rule hides it from. */
  { field: 'Inspection internal notes', ar: 'ملاحظات الفحص الداخلية', hidden: ['customer', 'supplier', 'fleet_manager', 'insurer_assessor'] },
  /* What the desk writes on a booking is the workshop's note to itself. A
   * customer reads their own bookings, so the column is held back. */
  { field: 'Booking notes', ar: 'ملاحظات الحجز', hidden: ['customer', 'supplier', 'fleet_manager', 'insurer_assessor'] },
]

/** Segregation of duties — two responsibilities one person must not hold. */
export const SOD: readonly { a: string; b: string; ar: readonly string[]; risk: string }[] = [
  { a: 'Raise purchase order', b: 'Approve purchase order', ar: ['رفع أمر شراء', 'اعتماد أمر شراء'], risk: 'high' },
  { a: 'Create supplier', b: 'Approve supplier payment', ar: ['إنشاء مورد', 'اعتماد دفعة للمورد'], risk: 'high' },
  { a: 'Post journal entry', b: 'Approve journal entry', ar: ['تسجيل قيد', 'اعتماد قيد'], risk: 'high' },
  { a: 'Perform repair', b: 'Pass quality check', ar: ['تنفيذ الإصلاح', 'اعتماد فحص الجودة'], risk: 'high' },
  { a: 'Issue stock', b: 'Adjust stock count', ar: ['صرف مخزون', 'تعديل جرد المخزون'], risk: 'medium' },
  { a: 'Create employee', b: 'Approve payroll run', ar: ['إنشاء موظف', 'اعتماد مسير الرواتب'], risk: 'medium' },
]

export const MODULE_IDS = moduleId.options
export const ROLE_IDS = roleId.options

/** Does `role` hold `act` on `mod`? */
export function can(mod: ModuleId, act: Action, role: RoleId): boolean {
  return (PERMS[mod]?.[role] ?? '').includes(act)
}

export function scopeOf(role: RoleId): DataScope {
  return ROLE_META[role].scope
}

/** Approval ceiling in halalas. `null` = unlimited. */
export function approvalCeilingHalalas(role: RoleId): number | null {
  const sar = ROLE_META[role].limitSar
  return sar === null ? null : sar * 100
}

/** May `role` approve a value of `amountHalalas`?
 *
 *  Derived, never stored: any role with a non-zero ceiling implicitly holds
 *  `approvals: 'va'`, which is why the matrix and the approval inbox cannot
 *  disagree. */
export function canApprove(
  role: RoleId,
  amountHalalas?: number,
  module: string = 'approvals'
): boolean {
  // Authority and ceiling answer different questions and both must hold. `qc`
  // approves a job card with a ceiling of zero — it passes quality, it releases
  // no money. `superadmin` has an unlimited ceiling and approve only on ai,
  // admin and settings, because a platform administrator administers the
  // platform rather than approving a tenant's purchase orders.
  //
  // Reading the ceiling alone said yes for superadmin on every business
  // document — a tenant-boundary violation, and a disagreement with the
  // Approval Inbox, which reads the matrix. The client engine was corrected
  // first; this copy had regressed to ceiling-only and is now aligned.
  if (!can(module as ModuleId, 'a', role)) return false
  const ceiling = approvalCeilingHalalas(role)
  if (ceiling === 0) return amountHalalas === undefined
  if (ceiling === null) return true
  return amountHalalas === undefined || amountHalalas <= ceiling
}

/** Is this field redacted for this role? */
export function fieldHidden(field: string, role: RoleId): boolean {
  const rule = FIELD_RULES.find((f) => f.field === field)
  return !!rule && rule.hidden.includes(role)
}

/* ── BLK-013 pack Q: platform administration ── */
/** May `role` use `/platform/*`? Both must hold: the role's data scope is
 *  `platform`, AND it holds the `superadmin` module grant for `act`.
 *
 *  Derived, never listed, so today it is exactly `['superadmin']`. The module
 *  grant alone is not enough: the design matrix also gives `owner` and `test`
 *  `superadmin: vcedax`, and `rbac-parity.test.ts` pins PERMS to that matrix —
 *  but both are tenant-scoped (`all`), and "do everything" stops at their own
 *  tenant. A future role that gains the `platform` scope still has to be
 *  granted the module to pass. */
export function isPlatformOperator(role: RoleId, act: Action = 'v'): boolean {
  return ROLE_META[role].scope === 'platform' && can('superadmin', act, role)
}

export const PLATFORM_OPERATOR_ROLES: readonly RoleId[] = ROLE_IDS.filter((r) => isPlatformOperator(r))
/* ── end pack Q ── */

/* ── OC-06: administrative roles, for the admin IP allowlist ── */
/** The modules that make a role an administrator of its organization.
 *
 *  Holding any letter on any of these is what "administrator" means here:
 *  `admin` (branches, users, integrations, templates), `aiadmin` (the AI
 *  platform), `settings` (tenant configuration) and `superadmin` (the
 *  cross-tenant console). An `accountant` who may post a journal entry is not
 *  one of these; a `manager` who may read `admin` and edit `settings` is. */
export const ADMIN_AUTHORITY_MODULES: readonly ModuleId[] = [
  'admin',
  'aiadmin',
  'settings',
  'superadmin',
]

/** Does `role` administer its organization? Derived from the matrix rather
 *  than listed, for the same reason `isPlatformOperator` is: a role added or
 *  a cell opened later is covered without anybody remembering to extend a
 *  list. Today it is exactly `owner`, `superadmin`, `manager` and `test`. */
export function isAdministrativeRole(role: RoleId): boolean {
  return ADMIN_AUTHORITY_MODULES.some((mod) => (PERMS[mod]?.[role] ?? '') !== '')
}

export const ADMIN_ROLE_IDS: readonly RoleId[] = ROLE_IDS.filter(isAdministrativeRole)

/** May an organization's IP allowlist refuse this role?
 *
 *  Administrative roles, minus the platform operator. The exemption is the
 *  break-glass half of the feature and it is derived, not a special case in
 *  the enforcement path: a tenant that allow-lists an office it then loses
 *  access to is recovered by the platform operator, who is never refused by a
 *  tenant's own list. A tenant cannot grant itself this exemption, because
 *  `platform` scope is not a thing any tenant role holds. */
export function isIpAllowlistEnforced(role: RoleId): boolean {
  return isAdministrativeRole(role) && !isPlatformOperator(role)
}

export const IP_ALLOWLIST_ENFORCED_ROLES: readonly RoleId[] = ROLE_IDS.filter(isIpAllowlistEnforced)
/* ── end OC-06 ── */

/* ── OC-07: support impersonation ── */
/** May `role` start, read or end an impersonation? Both halves must hold, for
 *  the same reason `isPlatformOperator` needs both: the data scope has to be
 *  `platform` (derived from the role, never read off a token) **and** the
 *  `impersonation` module has to grant `act`.
 *
 *  Derived rather than listed, so it is exactly `['superadmin']` today and
 *  stays correct if a role's scope changes. Unlike `superadmin`, the module
 *  grant is empty for `owner` and `test`, so this is the narrower of the two
 *  tests on every axis — which is the point: acting as a named person is not
 *  the same authority as reading the tenant directory. */
export function canImpersonate(role: RoleId, act: Action = 'c'): boolean {
  return ROLE_META[role].scope === 'platform' && can('impersonation', act, role)
}
/* ── end OC-07 ── */

/* ── finance F1-09: Odoo's accounting groups, derived from the matrix ── */
/** Odoo's four accounting access groups, with English and Arabic labels.
 *
 *  - **Billing** (`account.group_account_invoice`): issues invoices and takes
 *    payments at the counter; never sees journal entries. Advisers and front
 *    desk cashiers.
 *  - **Accountant** (`account.group_account_user`): full accounting — journal
 *    entries, matching, the Register Payment wizard, reports.
 *  - **Adviser** (`account.group_account_manager`): an accountant who also
 *    holds settings, so lock dates (F2-07) and the accounting configuration.
 *  - **Auditor** (`account.group_account_readonly`): reads the ledger and the
 *    reports and writes no journal entry. A role's invoicing and counter
 *    payments are its own cells (`financeCapabilitiesOf`), so an owner or a
 *    manager is an Auditor of the ledger who can still invoice.
 *
 *  These are not new rows of `PERMS`: `rbac-parity.test.ts` pins the role list
 *  and the matrix to the design bundle, and a second matrix would drift from
 *  the first. A role's finance group is **derived** from the cells it already
 *  holds (`financeRoleOf`), the way `isAdministrativeRole` is, so a cell
 *  opened later moves the role into its group without anybody editing a list. */
export const FINANCE_ROLES = [
  { value: 'billing', en: 'Billing', ar: 'الفوترة' },
  { value: 'accountant', en: 'Accountant', ar: 'محاسب' },
  { value: 'adviser', en: 'Adviser', ar: 'مستشار' },
  { value: 'auditor', en: 'Auditor', ar: 'مدقق' },
] as const
export type FinanceRole = (typeof FINANCE_ROLES)[number]['value']

export interface FinanceCapabilities {
  /** Issue invoices (`invoices:c`). */
  invoice: boolean
  /** Take a payment against an invoice (`payments:c`, the counter route). */
  registerPayment: boolean
  /** Journal entries, journal items, the chart and the ledger reports:
   *  `write` with `accounting:c` and `accounting:e`, `read` with
   *  `accounting:v`. */
  journalEntries: 'none' | 'read' | 'write'
  /** Lock dates and the accounting configuration pages (`settings:e`). */
  settings: boolean
}

/** What a role can do in finance, read from its matrix cells. Computed, not
 *  listed, so it cannot disagree with `can()`. */
export function financeCapabilitiesOf(role: RoleId): FinanceCapabilities {
  return {
    invoice: can('invoices', 'c', role),
    registerPayment: can('payments', 'c', role),
    journalEntries:
      can('accounting', 'c', role) && can('accounting', 'e', role) ? 'write' : can('accounting', 'v', role) ? 'read' : 'none',
    settings: can('settings', 'e', role),
  }
}

/** The ledger access that defines each finance group, Odoo's split. Only
 *  this is fixed per group: a role's other finance cells (invoicing, counter
 *  payments, settings) come from the matrix through `financeCapabilitiesOf`,
 *  so an owner who reads the ledger and also invoices is an Auditor of the
 *  ledger who can still invoice. `packages/contract/test/ledger-report.test.ts`
 *  checks every role's computed access against its group here. */
export const FINANCE_GROUP_LEDGER: Readonly<Record<FinanceRole, { journalEntries: FinanceCapabilities['journalEntries']; settings?: boolean }>> = {
  billing: { journalEntries: 'none' },
  accountant: { journalEntries: 'write', settings: false },
  adviser: { journalEntries: 'write', settings: true },
  auditor: { journalEntries: 'read' },
}

/** The finance group a role belongs to, or null when it has no finance access.
 *  Read in this order: write access to the ledger (`accounting:c` and `e`)
 *  makes an accountant, and an adviser when the role also edits settings;
 *  read-only ledger access (`accounting:v`) makes an auditor; no ledger access
 *  but invoicing or counter payments makes billing. */
export function financeRoleOf(role: RoleId): FinanceRole | null {
  const ledgerWrite = can('accounting', 'c', role) && can('accounting', 'e', role)
  if (ledgerWrite) return can('settings', 'e', role) ? 'adviser' : 'accountant'
  if (can('accounting', 'v', role)) return 'auditor'
  if (can('invoices', 'c', role) || can('payments', 'c', role)) return 'billing'
  return null
}

/** The roles of each finance group, derived. */
export function rolesOfFinanceGroup(group: FinanceRole): RoleId[] {
  return ROLE_IDS.filter((r) => financeRoleOf(r) === group)
}
/* ── end finance F1-09 ── */
