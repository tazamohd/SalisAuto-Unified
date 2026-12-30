/** The RBAC persona lab — §50.
 *
 *  A release gate and a diagnostic in one file. It boots the same ephemeral
 *  PostgreSQL the test suites use, mints a token for each of the fourteen roles,
 *  and fires one request at every permission-gated surface the server exposes.
 *  For each `(role × module × action)` cell it compares what the server actually
 *  did against `granted(module, action, role)` — the *same* oracle
 *  `requirePermission` enforces with, read live from `@salis/contract` — and
 *  labels the cell:
 *
 *    ALLOWED     the matrix grants it and the server let it through
 *    DENIED      the matrix withholds it and the server refused (403 forbidden)
 *    UNEXPECTED  the two disagree — either a hole (server granted what the
 *                matrix withholds) or a wall (server refused what it grants)
 *
 *  Plus a tenant-isolation / IDOR pass: a token scoped to the *other* org, and a
 *  stranger inside the home org, try to reach home-org records by id. A leak —
 *  any cross-boundary read or write that succeeds instead of 404-ing — is a hard
 *  failure independent of the matrix.
 *
 *  The process exits non-zero on any UNEXPECTED cell or any isolation breach, so
 *  CI can run it as a gate. It never exits zero by accident: if the database
 *  will not come up, `startHarness()` throws and `main()` turns that into a loud
 *  non-zero exit rather than an empty, green report.
 *
 *  ── How the gate is probed without mutating anything real ──────────────────
 *  `requirePermission` is the *first* thing every probed handler does, and on
 *  these surfaces it is the only thing that can throw `forbidden` — the few
 *  handlers with a *second*, scope-conditioned `forbidden` (`requireStaff`,
 *  `requireCustomerPortal`, `requireOrgWide`, …) are deliberately excluded from
 *  the matrix sweep and listed where `GENERATED_BESPOKE_SURFACES` is built,
 *  because a role-only oracle cannot judge a scope decision. Every other
 *  failure —
 *  a bad body (`bad_request` / `validation_failed`), a missing record
 *  (`not_found`), an over-ceiling approval (`approval_required`) — carries a
 *  different code, even when it shares the 403 status. So the permission
 *  decision can be read off the error *code* alone, and every write/approve
 *  probe is aimed at a **non-existent id** (or sent an empty body): a role that
 *  holds the grant sails past the gate and then trips on the missing record
 *  (404), which still reads as "the gate allowed it". Nothing real is deleted,
 *  approved or overwritten, and the harness database is thrown away at the end
 *  regardless.
 */
import { granted, GRANT_ACTIONS, type GrantAction } from '../src/security/actions'
import { COLLECTIONS } from '../src/registry'
import { startHarness, SEED, type Harness } from '../tests/harness'
import { INSURANCE_FILE_MODULE } from '../src/security/insurance-file'
import { MODULE_IDS, ROLE_IDS, scopeOf, type ModuleId, type RoleId } from '@salis/contract'

const API_PREFIX = '/api/v1'

/** A syntactically valid ULID that the seed never mints, so every write/approve
 *  probe resolves to a 404 *after* the permission gate has spoken. This is the
 *  same sentinel `tests/isolation.test.ts` pastes into URLs. */
const ABSENT_ID = '01JNOSUCHRECORDATALL000001'

/** One request aimed at one `(module, action)` gate. `body: undefined` sends no
 *  payload; a `{}` body is enough to carry a granted role past the gate and into
 *  validation, which fails closed on the empty object without writing a row. */
interface Surface {
  module: ModuleId
  /** Further modules any one of which also grants the letter on this surface
   *  (`CollectionDef.alsoModules`, finance F1-05: `partners` is read on
   *  `customers` or `procurement`). The oracle admits a role granted on
   *  `module` *or* on one of these, as `requireCollectionPermission` does. */
  alsoModules?: readonly ModuleId[]
  /** A second module on which the role must hold the same letter
   *  (`CollectionDef.alsoRequires`, `requireInsuranceFile`). */
  alsoRequires?: ModuleId
  action: GrantAction
  /** Human label for the report, e.g. `GET /customers`. */
  label: string
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  url: string
  body?: unknown
  /** Roles that hold the letter and are refused here all the same, because
   *  they act through a route of their own. Such a role getting past the gate
   *  is reported like any other disagreement. */
  refusedRoles?: readonly RoleId[]
}

/** `granted()` on the surface's module, or on any of its `alsoModules`. */
function grantedOn(module: ModuleId, alsoModules: readonly ModuleId[] | undefined, action: GrantAction, role: RoleId): boolean {
  return granted(module, action, role) || (alsoModules ?? []).some((m) => granted(m, action, role))
}

/** The verdict for one `(surface × role)` request. */
type Verdict = 'ALLOWED' | 'DENIED' | 'UNEXPECTED'

interface CellResult {
  surface: Surface
  role: RoleId
  expected: boolean
  /** What the gate did: `denied` iff it answered 403 `forbidden`. */
  gate: 'allowed' | 'denied'
  verdict: Verdict
  status: number
  code?: string
}

interface IsolationCheck {
  name: string
  /** True when the boundary held. */
  ok: boolean
  detail: string
}

export interface LabReport {
  cells: CellResult[]
  surfaces: Surface[]
  unexpected: CellResult[]
  /** The deliberately-ungated pass: one row per `(ungated surface × role)`. */
  ungated: UngatedResult[]
  /** Rows where the ungated expectation did not hold — a gate grew onto an
   *  open endpoint, or a scope guard refused a role it documents letting in. */
  ungatedViolations: UngatedResult[]
  isolation: IsolationCheck[]
  isolationBreaches: IsolationCheck[]
  /** `(module, action)` pairs the matrix grants to someone but no surface
   *  probes — recorded so a gap is visible rather than silently absent. */
  skipped: { module: ModuleId; action: GrantAction; reason: string }[]
  counts: { allowed: number; denied: number; unexpected: number }
}

/* ─────────────────────────────────────────────────────── surface enumeration */

/** Collections whose **create** is owned by a bespoke router.
 *
 *  `branches` is created by `routes/branches.ts`, which gates it on
 *  `admin:c` — an administration grant, because a branch is an
 *  organization-level fact — rather than on the collection's own
 *  `dashboard:c`, which no role holds. The generic oracle below would read
 *  the owner as "the matrix withholds, the server allowed" for a route the
 *  matrix never described. The bespoke probe further down reads the same
 *  route with its real module and action. */
const BESPOKE_CREATE: ReadonlySet<string> = new Set(['branches'])

/** Collections whose create refuses the customer's own scope: they hold
 *  `appointments:c` for `POST /customer-app/bookings`, not for the desk's route
 *  (`CUSTOMER_CREATES_ELSEWHERE` in `routes/collections.ts`). That a customer
 *  can book there is `tests/customer-booking.test.ts`. */
const CREATE_REFUSES_SELF: ReadonlySet<string> = new Set(['appointments'])

/** The generic collection router (`routes/collections.ts`) gives every
 *  collection a `v` (list) surface, an `x` (export) surface — `GET
 *  /{path}/export`, the gated CSV egress — and, where the collection is
 *  `writable`, the `c`/`e`/`d` triple. Export used to be the one grant no
 *  endpoint consumed, so the lab skipped every `x` cell; the generic export
 *  route closed that hole, and the probe below now exercises it exactly like
 *  the others. `a` (approve) is still never generic — it lives on the bespoke
 *  routers enumerated further down. */
function collectionSurfaces(): Surface[] {
  const surfaces: Surface[] = []
  for (const c of COLLECTIONS) {
    /* `bespoke: true` means a dedicated router owns this path end-to-end and
     * the generic router never registers for it (`registerCollectionRoutes`
     * skips it so the two cannot collide on the same URL). None of the uniform
     * URLs below exist for such a collection, so probing them measures
     * Fastify's router, not the gate: `PATCH /admin/rbac-matrix/:id` 404s for
     * every role before any handler runs, and `GET /admin/rbac-matrix/export`
     * lands on `/:module` with module `export` and 400s after the `v` gate has
     * already passed — both of which this lab scores as "allowed", so a
     * correctly-gated bespoke collection looked like 25 holes. Same reasoning
     * as `deletable: false` below. The real routes are probed explicitly in
     * `GENERATED_BESPOKE_SURFACES`, which is where a bespoke path belongs. */
    if (c.bespoke) continue
    surfaces.push({
      module: c.module,
      alsoModules: c.alsoModules,
      alsoRequires: c.alsoRequires,
      action: 'v',
      label: `GET /${c.path}`,
      method: 'GET',
      url: `/${c.path}`,
    })
    /* The export route is registered for every collection, but it is only worth
     * probing where the matrix actually grants `x` to someone on this module —
     * a module with no export grant has nothing to disagree about. Every
     * collection's module does carry `x` today, so this covers them all; the
     * guard keeps the probe honest if a future module drops the grant. */
    if (ROLE_IDS.some((role) => grantedOn(c.module, c.alsoModules, 'x', role))) {
      surfaces.push({
        module: c.module,
        alsoModules: c.alsoModules,
        alsoRequires: c.alsoRequires,
        action: 'x',
        label: `GET /${c.path}/export`,
        method: 'GET',
        url: `/${c.path}/export`,
      })
    }
    if (!c.writable) continue
    /* A collection whose create is owned by a bespoke router answers
     * `POST /<path>` with that router's gate, not the collection's own, so
     * the generic oracle would score a correct answer as a disagreement.
     * The bespoke path is probed on its own further down. */
    if (!BESPOKE_CREATE.has(c.key)) {
      surfaces.push({
        module: c.module,
        alsoModules: c.alsoModules,
        alsoRequires: c.alsoRequires,
        action: 'c',
        label: `POST /${c.path}`,
        method: 'POST',
        url: `/${c.path}`,
        body: {},
        ...(CREATE_REFUSES_SELF.has(c.key) ? { refusedRoles: ROLE_IDS.filter((role) => scopeOf(role) === 'self') } : {}),
      })
    }
    surfaces.push({
      module: c.module,
      alsoModules: c.alsoModules,
      alsoRequires: c.alsoRequires,
      action: 'e',
      label: `PATCH /${c.path}/:id`,
      method: 'PATCH',
      url: `/${c.path}/${ABSENT_ID}`,
      body: {},
    })
    /* `deletable: false` means the delete routes are not registered at all
     * (`registerOne` returns before them), so there is no `d` surface to
     * probe: every role would get the router's 404, which is neither the
     * matrix's grant nor its refusal. */
    if (c.deletable === false) continue
    surfaces.push({
      module: c.module,
      alsoModules: c.alsoModules,
      alsoRequires: c.alsoRequires,
      action: 'd',
      label: `DELETE /${c.path}/:id`,
      method: 'DELETE',
      url: `/${c.path}/${ABSENT_ID}`,
    })
  }
  return surfaces
}

/** Action-gated endpoints outside the generic router. Each was read out of
 *  `routes/*.ts` and confirmed to call `requirePermission` (the stated module
 *  and action) as its *first* statement, so a 403 here is the gate and nothing
 *  downstream. Approve (`a`) has no generic surface at all, so these are the
 *  only probes that cover it: procurement, hr and accounting through their
 *  approval endpoints, and jobcards through the QC → delivery transition, which
 *  the matrix (correctly) gates on `jobcards:a` rather than `:e` (F-014). */
const BESPOKE_SURFACES: readonly Surface[] = [
  /* approve (a) — the action the generic router never exposes */
  {
    module: 'procurement',
    action: 'a',
    label: 'POST /procurement/requisitions/:id/approve',
    method: 'POST',
    url: `/procurement/requisitions/${ABSENT_ID}/approve`,
    body: {},
  },
  {
    module: 'procurement',
    action: 'a',
    label: 'POST /procurement/purchase-orders/:id/approve',
    method: 'POST',
    url: `/procurement/purchase-orders/${ABSENT_ID}/approve`,
    body: {},
  },
  {
    module: 'hr',
    action: 'a',
    label: 'POST /leave-requests/:id/approve',
    method: 'POST',
    url: `/leave-requests/${ABSENT_ID}/approve`,
    body: {},
  },
  {
    module: 'accounting',
    action: 'a',
    label: 'POST /insurance-claims/:id/approve',
    method: 'POST',
    url: `/insurance-claims/${ABSENT_ID}/approve`,
    body: {},
  },
  {
    module: 'jobcards',
    action: 'a',
    label: 'POST /jobs/:id/transition (→ delivery)',
    method: 'POST',
    url: `/jobs/${ABSENT_ID}/transition`,
    body: { to: 'delivery' },
  },
  /* a handful of bespoke edit/view surfaces, to prove those gates too */
  {
    module: 'accounting',
    action: 'e',
    label: 'POST /bank-statements/:id/match',
    method: 'POST',
    url: `/bank-statements/${ABSENT_ID}/match`,
    body: {},
  },
  {
    module: 'inventory',
    action: 'e',
    label: 'POST /inventory/:id/movement',
    method: 'POST',
    url: `/inventory/${ABSENT_ID}/movement`,
    body: {},
  },
  {
    module: 'hr',
    action: 'a',
    label: 'POST /payroll/runs/:id/post',
    method: 'POST',
    url: `/payroll/runs/${ABSENT_ID}/post`,
    body: {},
  },
  {
    module: 'jobcards',
    action: 'e',
    label: 'POST /jobs/:id/assign',
    method: 'POST',
    url: `/jobs/${ABSENT_ID}/assign`,
    body: {},
  },
  {
    module: 'approvals',
    action: 'v',
    label: 'GET /approvals',
    method: 'GET',
    url: '/approvals',
  },
  /* estimates, invoices and payments carry line items and derived money, so
   * their create/edit/approve live in bespoke routers rather than the generic
   * one (the generic collection gives only their `v` surface). Each of these
   * gates on its stated module/action as the first statement. */
  {
    module: 'estimates',
    action: 'c',
    label: 'POST /estimates',
    method: 'POST',
    url: '/estimates',
    body: {},
  },
  {
    module: 'estimates',
    action: 'e',
    label: 'PATCH /estimates/:id',
    method: 'PATCH',
    url: `/estimates/${ABSENT_ID}`,
    body: {},
  },
  {
    module: 'estimates',
    action: 'a',
    label: 'POST /estimates/:id/approve',
    method: 'POST',
    url: `/estimates/${ABSENT_ID}/approve`,
    body: {},
  },
  {
    module: 'invoices',
    action: 'c',
    label: 'POST /invoices',
    method: 'POST',
    url: '/invoices',
    body: {},
  },
  {
    module: 'invoices',
    action: 'e',
    label: 'PATCH /invoices/:id',
    method: 'PATCH',
    url: `/invoices/${ABSENT_ID}`,
    body: {},
  },
  {
    module: 'payments',
    action: 'c',
    label: 'POST /receipts',
    method: 'POST',
    url: '/receipts',
    body: {},
  },
]

/** One-line constructor for the generated list below: the label is derived so
 *  every entry stays a single row with its citation. Writes carry an empty
 *  `{}` body on purpose — each cited handler validates the body (or loads the
 *  record) *after* the gate, so a granted role answers 400/404 without a row
 *  ever being written, and a denied role answers 403 `forbidden` first. */
function s(
  module: ModuleId,
  action: GrantAction,
  method: Surface['method'],
  url: string,
  body?: unknown,
): Surface {
  return { module, action, label: `${method} ${url.replace(ABSENT_ID, ':id')}`, method, url, body }
}

/** S2-2: the bespoke sweep, generated rather than hand-grown. Each row below
 *  was extracted from `src/routes/*.ts` by scanning for `app.METHOD('path')`
 *  registrations whose handler opens with a literal
 *  `requirePermission(principal, '<module>', '<action>')` before any other
 *  meaningful statement — so for these surfaces a 403 `forbidden` *is* the
 *  permission gate and nothing downstream. The citation on every row is the
 *  `requirePermission` call's file:line under `src/routes/`.
 *
 *  Deliberately NOT probed here, because their decision is conditioned on the
 *  principal's *scope*, not only the role matrix — the matrix-only oracle
 *  would mislabel them (the grant exists, a scope guard still refuses):
 *    – `/portal/chat/threads(/:id)` and `/portal/loyalty`: `requireCustomerPortal`
 *      refuses every non-`self` scope (chat.ts:95,104; loyalty.ts:155) although
 *      staff hold `portalcustomer:v` for the preview nav.
 *    – `/appointment-reminders` (+ its writes): `requireStaff` refuses `self`
 *      scope (appointment-reminders.ts:76,127,142) although the customer holds
 *      `appointments:v`.
 *    – `/zatca/chain/verify` and `/zatca/submissions`(+drain): `requireOrgWide`
 *      refuses branch scope (zatca.ts:188,198,208) although manager/advisor/
 *      frontdesk hold the module grant.
 *    – `/customer-app/payment-methods|notifications`: `requireCustomer` refuses
 *      staff scopes (customer-app.ts:120–205).
 *  Those guards are deliberate (scope is a second, orthogonal axis); probing
 *  them against `granted()` alone would manufacture false UNEXPECTEDs. The
 *  ungated trio (`/organization`, `/security/summary`, `/org-settings/effective`)
 *  is probed separately by `UNGATED_SURFACES` below. */
const GENERATED_BESPOKE_SURFACES: readonly Surface[] = [
  /* ── reads (v) ─────────────────────────────────────────────────────── */
  s('ai', 'v', 'GET', '/ai/reports/usage-summary'), // ai-reports.ts:46
  s('ai', 'v', 'GET', '/ai/settings'), // ai.ts:118
  s('ai', 'v', 'GET', '/ai/templates'), // ai.ts:171
  s('aiadmin', 'v', 'GET', '/ai/outputs'), // ai.ts:161
  s('ai', 'v', 'GET', '/ai/assistant/threads'), // ai.ts:171
  s('ai', 'v', 'GET', `/ai/assistant/threads/${ABSENT_ID}`), // ai.ts:185
  s('estimates', 'v', 'GET', '/ai/recommend/parts'), // ai.ts:217
  s('jobcards', 'v', 'GET', '/ai/recommend/assignment'), // ai.ts:225
  s('appointments', 'v', 'GET', '/ai/recommend/schedule'), // ai.ts:233
  s('vehicles', 'v', 'GET', '/ai/predict/maintenance'), // ai.ts:244
  s('jobcards', 'v', 'GET', '/ai/predict/diagnostics'), // ai.ts:252
  s('inventory', 'v', 'GET', '/ai/predict/inventory'), // ai.ts:260
  s('jobcards', 'v', 'GET', '/ai/damage-assessments'), // ai.ts:285
  s('aiadmin', 'v', 'GET', '/ai/automation/rules'), // ai.ts:309
  s('aiadmin', 'v', 'GET', '/ai/automation/runs'), // ai.ts:352
  s('audit', 'v', 'GET', '/audit-log'), // audit-log.ts:53
  s('callcenter', 'v', 'GET', '/call-center/follow-ups'), // call-center.ts:39
  s('estimates', 'v', 'GET', `/canned-jobs/${ABSENT_ID}/lines`), // canned-jobs.ts:78
  s('callcenter', 'v', 'GET', '/support/chat/threads'), // chat.ts:48
  s('callcenter', 'v', 'GET', `/support/chat/threads/${ABSENT_ID}`), // chat.ts:66
  s('crm', 'v', 'GET', '/crm/reports/feedback-summary'), // crm-reports.ts
  s('crm', 'v', 'GET', '/crm/reviews'), // reviews.ts
  s('portalcustomer', 'v', 'GET', '/customer-app/marketplace'), // customer-app.ts:226
  s('invoices', 'v', 'GET', `/debit-notes/${ABSENT_ID}`), // debit-notes.ts:151
  s('invoices', 'v', 'GET', `/invoices/${ABSENT_ID}/debit-notes`), // debit-notes.ts:161
  s('invoices', 'v', 'GET', `/debit-notes/${ABSENT_ID}/credit-notes`), // debit-notes.ts:258
  s('estimates', 'v', 'GET', '/reports/declined-jobs'), // declined-jobs-report.ts:36
  s('jobcards', 'v', 'GET', `/delivery-signoffs/${ABSENT_ID}/signature`), // delivery.ts:82
  s('jobcards', 'v', 'GET', '/diagnostics/hub-summary'), // diagnostics-hub.ts:44
  s('estimates', 'v', 'GET', `/estimate-videos/${ABSENT_ID}/file`), // estimate-videos.ts:91
  s('estimates', 'v', 'GET', '/video-estimates'), // estimate-videos.ts:103
  s('estimates', 'v', 'GET', `/estimates/${ABSENT_ID}/lines`), // estimates.ts:87
  s('invoices', 'v', 'GET', '/invoices/summary'), // finance-reports.ts:77
  s('accounting', 'v', 'GET', '/accounting/tax/return'), // finance-reports.ts:137
  s('accounting', 'v', 'GET', '/accounting/reports/trial-balance'), // finance-reports.ts:154
  s('accounting', 'v', 'GET', '/accounting/reports/net-income-by-year'), // finance-reports.ts:193
  s('admin', 'v', 'GET', '/franchise/royalty-summary'), // franchise.ts:61
  s('hr', 'v', 'GET', '/hr/reports/timesheet-summary'), // hr-reports.ts:51
  s('jobcards', 'v', 'GET', `/inspection-media/${ABSENT_ID}/file`), // inspection.ts:132
  s('jobcards', 'v', 'GET', `/jobs/${ABSENT_ID}/health-check-report`), // inspection.ts:239
  s('inventory', 'v', 'GET', `/inventory/${ABSENT_ID}/movements`), // inventory.ts:162
  s('invoices', 'v', 'GET', `/invoices/${ABSENT_ID}/lines`), // invoices.ts:365
  s('payments', 'v', 'GET', `/invoices/${ABSENT_ID}/payments`), // invoices.ts:425
  s('invoices', 'v', 'GET', `/credit-notes/${ABSENT_ID}`), // invoices.ts:556
  s('invoices', 'v', 'GET', `/invoices/${ABSENT_ID}/credit-notes`), // invoices.ts:568
  s('invoices', 'v', 'GET', '/credit-notes'), // invoices.ts:595
  s('crm', 'v', 'GET', '/crm/loyalty/settings'), // loyalty.ts:82
  s('crm', 'v', 'GET', '/crm/loyalty/summary'), // loyalty.ts:98
  s('crm', 'v', 'GET', '/crm/loyalty/members'), // loyalty.ts:105
  s('crm', 'v', 'GET', `/crm/loyalty/customers/${ABSENT_ID}`), // loyalty.ts:113
  s('crm', 'v', 'GET', '/crm/automation/rules'), // marketing-automation.ts:94
  s('crm', 'v', 'GET', '/crm/automation/runs'), // marketing-automation.ts:136
  s('jobcards', 'v', 'GET', `/diagnostics/devices/${ABSENT_ID}/readings`), // obd.ts:97
  s('jobcards', 'v', 'GET', '/diagnostics/integrations'), // obd.ts:109
  { ...s('insurance', 'v', 'GET', '/insurance/claims/summary'), alsoRequires: INSURANCE_FILE_MODULE }, // product-reports.ts:29
  { ...s('insurance', 'v', 'GET', '/loans/summary'), alsoRequires: INSURANCE_FILE_MODULE }, // product-reports.ts:41
  s('crm', 'v', 'GET', '/crm/referrals'), // referrals.ts:48
  s('callcenter', 'v', 'GET', '/support/reports/queue-summary'), // support-reports.ts:45
  s('hr', 'v', 'GET', '/reports/technician-leaderboard'), // technician-leaderboard.ts:85
  s('jobcards', 'v', 'GET', '/towing/summary'), // towing.ts:37
  s('jobcards', 'v', 'GET', '/towing/route-plan'), // towing.ts:43
  s('vehicles', 'v', 'GET', '/vehicle-health'), // vehicle-health.ts:43
  s('vehicles', 'v', 'GET', '/vin/decodes/summary'), // vin.ts:95
  s('vehicles', 'v', 'GET', '/loaners/summary'), // workshop-ops/loaners.ts:196
  s('jobcards', 'v', 'GET', '/workshop/bays/board'), // workshop-ops/service-bays.ts:41
  s('estimates', 'v', 'GET', '/workshop/service-templates/summary'), // workshop-ops/service-templates.ts:27
  s('vehicles', 'v', 'GET', '/vehicles/tyres/summary'), // workshop-ops/tyres.ts:95
  s('jobcards', 'v', 'GET', '/workshop/checklists/summary'), // workshop-ops/vehicle-checklists.ts:197
  s('vehicles', 'v', 'GET', '/vehicle-storage/summary'), // workshop-ops/vehicle-storage.ts:182
  s('jobcards', 'v', 'GET', '/workshop/walkarounds/summary'), // workshop-ops/walkarounds.ts:151
  s('jobcards', 'v', 'GET', '/workshop/qc/results'), // workshop-ops/workshop-qc.ts:58
  s('jobcards', 'v', 'GET', `/workshop-photos/${ABSENT_ID}/file`), // workshop-ops/workshop-qc.ts:223
  s('jobcards', 'v', 'GET', '/reports/workshop'), // workshop-reports.ts:48
  s('admin', 'v', 'GET', '/zatca/status'), // zatca.ts:111
  s('invoices', 'v', 'GET', `/zatca/documents/invoice/${ABSENT_ID}`), // zatca.ts:218
  /* ── writes aimed at ABSENT_ID (side-effect-free past the gate) ────── */
  s('jobcards', 'e', 'POST', `/ai/damage-assessments/${ABSENT_ID}/discard`, {}), // ai.ts:300
  s('aiadmin', 'e', 'PATCH', `/ai/automation/rules/${ABSENT_ID}`, {}), // ai.ts:326
  s('aiadmin', 'd', 'DELETE', `/ai/automation/rules/${ABSENT_ID}`), // ai.ts:336
  s('aiadmin', 'e', 'POST', `/ai/automation/rules/${ABSENT_ID}/test`, {}), // ai.ts:344
  s('estimates', 'e', 'PATCH', `/canned-jobs/${ABSENT_ID}`, {}), // canned-jobs.ts:58
  s('callcenter', 'c', 'POST', `/support/chat/threads/${ABSENT_ID}/messages`, {}), // chat.ts:73
  s('callcenter', 'e', 'POST', `/support/chat/threads/${ABSENT_ID}/status`, {}), // chat.ts:85
  /* convert is dual-gated `crm:c` *then* `crm:e` (crm.ts:85-86); the matrix
   * grants the two together for every role today, so the `c` oracle holds. */
  s('crm', 'c', 'POST', `/crm/leads/${ABSENT_ID}/convert`, {}), // crm.ts:85
  s('crm', 'e', 'POST', `/crm/campaigns/${ABSENT_ID}/send`, {}), // crm.ts:112
  s('dashboard', 'e', 'PUT', `/dashboard-widgets/${ABSENT_ID}`, {}), // dashboard-widgets.ts:39
  s('invoices', 'e', 'POST', `/invoices/${ABSENT_ID}/debit-notes`, {}), // debit-notes.ts:134
  s('invoices', 'e', 'POST', `/debit-notes/${ABSENT_ID}/issue`, {}), // debit-notes.ts:177
  s('jobcards', 'e', 'POST', `/job-cards/${ABSENT_ID}/delivery-signoff`, {}), // delivery.ts:42
  s('estimates', 'a', 'POST', `/estimates/${ABSENT_ID}/reject`, {}), // estimates.ts:107
  s('customers', 'e', 'POST', `/fleets/${ABSENT_ID}/renew`, {}), // fleets.ts:68
  s('inventory', 'e', 'POST', `/inventory/${ABSENT_ID}/reservation`, {}), // inventory.ts:129
  s('inventory', 'e', 'DELETE', `/inventory/${ABSENT_ID}/reservation`), // inventory.ts:140
  s('invoices', 'c', 'POST', `/estimates/${ABSENT_ID}/invoice`, {}), // invoices.ts:313
  s('crm', 'e', 'POST', `/crm/loyalty/entries/${ABSENT_ID}/reverse`, {}), // loyalty.ts:139
  s('crm', 'e', 'PATCH', `/crm/automation/rules/${ABSENT_ID}`, {}), // marketing-automation.ts:125
  s('jobcards', 'e', 'POST', `/diagnostics/devices/${ABSENT_ID}/rescan`, {}), // obd.ts:68
  /* ── branch creation (bespoke; the collection's own create is skipped) ──
   *
   *  `POST /branches` is owned by `routes/branches.ts`, which gates it on
   *  `admin:c` — the same grant `POST /admin/staff` takes — because a branch
   *  is an organization-level fact rather than a directory row. The
   *  collection itself stays on `dashboard:v` for its reads and its edit.
   *
   *  The empty body answers 400 after the gate has passed (a branch needs a
   *  name), so a granted role writes nothing and a denied role is refused
   *  first — the same discipline as the `ABSENT_ID` rows above. */
  s('admin', 'c', 'POST', '/branches', {}), // branches.ts:121
  s('network', 'a', 'POST', `/parts-network/quotations/${ABSENT_ID}/accept`, {}), // parts-network.ts:77
  s('vehicles', 'e', 'POST', `/vin/decodes/${ABSENT_ID}/save-to-vehicle`, {}), // vin.ts:101
  s('vehicles', 'e', 'POST', `/loaners/agreements/${ABSENT_ID}/return`, {}), // workshop-ops/loaners.ts:123
  /* Moving a car between bays is the desk's: a technician is refused. */
  { ...s('jobcards', 'e', 'PUT', `/jobs/${ABSENT_ID}/bay`, {}), refusedRoles: ['technician'] }, // workshop-ops/service-bays.ts
  s('vehicles', 'e', 'POST', `/vehicle-storage/items/${ABSENT_ID}/release`, {}), // workshop-ops/vehicle-storage.ts:146
  s('jobcards', 'c', 'POST', `/appointments/${ABSENT_ID}/job-card`, {}), // workshop.ts:226
  s('invoices', 'e', 'POST', `/zatca/invoices/${ABSENT_ID}/cancel`, {}), // zatca.ts:232
  /* ── the RBAC matrix editor (bespoke; skipped by `collectionSurfaces`) ──
   *
   *  Gated on `admin` through **static** `PERMS` (`requireStaticPermission`),
   *  not through the tenant's own matrix — so this lab's oracle, `granted()`
   *  over `@salis/contract`, is exactly the right expectation here and stays
   *  right even for an org that has edited its matrix. That is the property
   *  worth probing: the one surface that must not be reachable by way of a
   *  row it itself writes.
   *
   *  The cell addressed in the path (`superadmin/test`) is a valid
   *  module/role pair that nothing seeds, so a granted role answers 404 (or
   *  400 on the empty write bodies) after the gate has passed, and nothing is
   *  mutated — the same discipline as `ABSENT_ID` above, which cannot be used
   *  here because these routes key on `(module, role)` rather than an id. */
  s('admin', 'v', 'GET', '/admin/rbac-matrix'), // rbac-matrix.ts:42
  s('admin', 'v', 'GET', '/admin/rbac-matrix/superadmin'), // rbac-matrix.ts:50
  s('admin', 'v', 'GET', '/admin/rbac-matrix/superadmin/test'), // rbac-matrix.ts:61
  s('admin', 'c', 'POST', '/admin/rbac-matrix', {}), // rbac-matrix.ts:73
  s('admin', 'e', 'PATCH', '/admin/rbac-matrix/superadmin/test', {}), // rbac-matrix.ts:90
  s('admin', 'd', 'DELETE', '/admin/rbac-matrix/superadmin/test'), // rbac-matrix.ts:108
  s('admin', 'e', 'POST', '/admin/rbac-matrix/bulk', {}), // rbac-matrix.ts:123
]

export function allSurfaces(): Surface[] {
  return [...collectionSurfaces(), ...BESPOKE_SURFACES, ...GENERATED_BESPOKE_SURFACES]
}

/* ─────────────────────────────────────────── deliberately-ungated surfaces */

/** Endpoints that carry **no** `requirePermission` on purpose: what every
 *  authenticated member of the org needs is not an administrative disclosure.
 *  They have no `(module, action)` cell to compare against `granted()`, so the
 *  expectation is a different shape — *no role* may see 403 `forbidden`,
 *  except the roles a documented scope guard refuses. A gate quietly growing
 *  onto one of these (or a scope guard quietly widening) fails the lab. */
interface UngatedSurface {
  label: string
  method: 'GET'
  url: string
  /** Roles the handler's own scope guard refuses (403 `forbidden`); every
   *  other role must get anything *but* that. */
  refusedRoles: readonly RoleId[]
}

const UNGATED_SURFACES: readonly UngatedSurface[] = [
  /* organization.ts:69 — "Deliberately no requirePermission (S0-T13)". */
  { label: 'GET /organization', method: 'GET', url: '/organization', refusedRoles: [] },
  /* security.ts:120 — ungated; `settings:v` only widens the count org-wide. */
  { label: 'GET /security/summary', method: 'GET', url: '/security/summary', refusedRoles: [] },
  /* org-settings.ts:145 — ungated shell read, but OUTSIDE_SCOPES (`self`,
   * `external`) are refused at org-settings.ts:147-149: a portal login is not
   * staff of the organization. Derived live from `scopeOf` so a matrix scope
   * change re-derives the expectation. */
  {
    label: 'GET /org-settings/effective',
    method: 'GET',
    url: '/org-settings/effective',
    refusedRoles: ROLE_IDS.filter((r) => scopeOf(r) === 'self' || scopeOf(r) === 'external'),
  },
]

interface UngatedResult {
  surface: UngatedSurface
  role: RoleId
  /** True when the outcome matched the expectation stated on the surface. */
  ok: boolean
  status: number
  code?: string
}

/* ─────────────────────────────────────────────────────────────── the probe */

interface Injected {
  status: number
  code?: string
}

async function inject(
  harness: Harness,
  surface: Pick<Surface, 'method' | 'url' | 'body'>,
  bearer: string,
): Promise<Injected> {
  const res = await harness.app.inject({
    method: surface.method,
    url: `${API_PREFIX}${surface.url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(surface.body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(surface.body === undefined ? {} : { payload: JSON.stringify(surface.body) }),
  })
  /* A 429 is never an RBAC answer — it means the rate limiter fired mid-sweep
   * and every subsequent verdict would be garbage. Fail the whole run loudly
   * rather than emit a report that reads green because denials turned into
   * `rate_limited`. `startLabHarness` lifts the ceiling so this should not
   * happen; if it does, the budget assumption is wrong and must be fixed. */
  if (res.statusCode === 429) {
    throw new Error(
      `Rate limited (429) while probing ${surface.method} ${surface.url}. ` +
        'Raise RATE_LIMIT_MAX before booting the harness (see startLabHarness).',
    )
  }
  let code: string | undefined
  try {
    code = (res.json() as { error?: { code?: string } })?.error?.code
  } catch {
    /* A 2xx list or a 204 delete carries no error envelope; that is itself the
     * signal that the gate allowed the request. */
  }
  return { status: res.statusCode, code }
}

/** The gate refused iff it answered 403 with the `forbidden` code. Everything
 *  else — a 2xx, a `not_found`, a `bad_request`, an `approval_required` (also
 *  403, but a *different* code, meaning the role had the authority and only the
 *  amount was too large) — means the permission check passed. */
function gateOutcome(injected: Injected): 'allowed' | 'denied' {
  return injected.status === 403 && injected.code === 'forbidden' ? 'denied' : 'allowed'
}

function verdictOf(expected: boolean, gate: 'allowed' | 'denied'): Verdict {
  if (expected) return gate === 'allowed' ? 'ALLOWED' : 'UNEXPECTED'
  return gate === 'denied' ? 'DENIED' : 'UNEXPECTED'
}

/* ───────────────────────────────────────────────────── isolation / IDOR pass */

async function firstId(
  harness: Harness,
  path: string,
  bearer: string,
): Promise<string | null> {
  const res = await harness.app.inject({
    method: 'GET',
    url: `${API_PREFIX}/${path}?pageSize=1`,
    headers: { authorization: `Bearer ${bearer}` },
  })
  if (res.statusCode !== 200) return null
  const rows = (res.json() as { rows?: { _id?: string }[] }).rows ?? []
  return rows[0]?._id ?? null
}

/** With a token that legitimately belongs to the *neighbour* org (and a stranger
 *  inside the home org), try to reach home-org records by their real ids. The
 *  boundary is upheld only if each attempt 404s — a 403 would itself confirm the
 *  record exists, and a 2xx would hand over data or accept a write across the
 *  tenant line. `superadmin` is excluded on purpose: it carries `scope:
 *  platform` by design and is the one role meant to cross tenants. */
async function runIsolation(harness: Harness): Promise<IsolationCheck[]> {
  const checks: IsolationCheck[] = []

  const homeOwner = await harness.token('owner')
  const homeCustomerId = await firstId(harness, 'customers', homeOwner)
  const homeInvoiceId = await firstId(harness, 'invoices', homeOwner)
  const homeJobId = await firstId(harness, 'jobs', homeOwner)

  if (!homeCustomerId || !homeInvoiceId || !homeJobId) {
    checks.push({
      name: 'seed sanity',
      ok: false,
      detail: `could not resolve seeded ids (customer=${homeCustomerId}, invoice=${homeInvoiceId}, job=${homeJobId}) — the isolation pass cannot run`,
    })
    return checks
  }

  const otherOrg = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }
  const otherOwner = await harness.token('owner', otherOrg)
  const otherAccountant = await harness.token('accountant', otherOrg)

  const call = (
    method: 'GET' | 'PATCH' | 'DELETE' | 'POST',
    url: string,
    bearer: string,
    body?: unknown,
  ) =>
    harness.app.inject({
      method,
      url: `${API_PREFIX}${url}`,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
    })

  /** A cross-boundary reach is safe only when it 404s. Any 2xx is a leak; a 403
   *  would leak existence too, so it is not treated as a pass. */
  const mustNotReach = async (
    name: string,
    method: 'GET' | 'PATCH' | 'DELETE' | 'POST',
    url: string,
    bearer: string,
    body?: unknown,
  ) => {
    const res = await call(method, url, bearer, body)
    const leaked = res.statusCode >= 200 && res.statusCode < 300
    checks.push({
      name,
      ok: res.statusCode === 404,
      detail: leaked
        ? `LEAK: ${method} ${url} returned ${res.statusCode} across the tenant boundary`
        : `${method} ${url} → ${res.statusCode} (${
            (res.json() as { error?: { code?: string } })?.error?.code ?? 'no code'
          })`,
    })
  }

  await mustNotReach(
    'neighbour owner cannot read a home customer by id',
    'GET',
    `/customers/${homeCustomerId}`,
    otherOwner,
  )
  await mustNotReach(
    'neighbour owner cannot edit a home customer by id',
    'PATCH',
    `/customers/${homeCustomerId}`,
    otherOwner,
    { name: 'Renamed across the tenant line' },
  )
  await mustNotReach(
    'neighbour owner cannot delete a home customer by id',
    'DELETE',
    `/customers/${homeCustomerId}`,
    otherOwner,
  )
  await mustNotReach(
    'neighbour owner cannot read a home invoice by id',
    'GET',
    `/invoices/${homeInvoiceId}`,
    otherOwner,
  )
  await mustNotReach(
    'neighbour accountant cannot read a home invoice by id',
    'GET',
    `/invoices/${homeInvoiceId}`,
    otherAccountant,
  )

  /* A stranger technician *inside* the home org: own-scope RLS must hide a job
   * card assigned to somebody else, by collection and by id. */
  const strangerTech = await harness.token('technician', {
    sub: '01JISOTECHNOBODYELSE00001',
  })
  await mustNotReach(
    'unassigned home technician cannot read a home job by id',
    'GET',
    `/jobs/${homeJobId}`,
    strangerTech,
  )

  /* The neighbour's list must not contain the home record, and the home list
   * must not contain the neighbour's — isolation on the collection route, not
   * only on the by-id route. */
  const neighbourList = await call('GET', '/customers?pageSize=200', otherOwner)
  const neighbourIds = ((neighbourList.json() as { rows?: { _id?: string }[] }).rows ?? []).map(
    (r) => r._id,
  )
  checks.push({
    name: 'neighbour owner list excludes the home customer',
    ok: !neighbourIds.includes(homeCustomerId),
    detail: neighbourIds.includes(homeCustomerId)
      ? `LEAK: home customer ${homeCustomerId} appeared in the neighbour's list`
      : `neighbour list carried ${neighbourIds.length} of its own rows, none of them the home record`,
  })

  /* A write that tries to plant a row into the neighbour's org must be refused
   * (400 on the server-owned `orgId`), never silently re-homed or accepted. */
  const planted = await call('POST', '/customers', homeOwner, {
    orgId: SEED.otherOrgId,
    name: 'Planted across the tenant line',
    phone: '+966 55 999 9999',
  })
  checks.push({
    name: 'home owner cannot create a row into the neighbour org',
    ok: planted.statusCode === 400,
    detail:
      planted.statusCode === 400
        ? 'POST /customers with a foreign orgId → 400 (refused)'
        : `LEAK/UNEXPECTED: POST /customers with a foreign orgId → ${planted.statusCode}`,
  })

  return checks
}

/* ─────────────────────────────────────────────────────────────── harness */

/** Boots the shared harness, but first lifts the per-`(org, ip)` rate-limit
 *  budget out of the way.
 *
 *  The lab fires well over a thousand requests, all from one injected address
 *  under one org, in a couple of seconds. Left at its 300/min default the limiter
 *  would answer `429 rate_limited` partway through — a *non-forbidden* status the
 *  gate classifier reads as "allowed", which would silently invert every denial
 *  after the budget ran out. Raising the ceiling here keeps the limiter itself
 *  under test elsewhere (`tests/*`) while letting this exhaustive sweep through.
 *  `loadEnv` never overwrites a value already in `process.env`, so this wins. */
export async function startLabHarness(): Promise<Harness> {
  /* Raise the ceiling only for the window in which the app reads it (during
   * `buildApp`), then put it back. The value is captured into the built app's
   * limiter, so restoring `process.env` afterwards leaves no trace for a later
   * suite in the same worker — the test files run sequentially and can share a
   * process, and one of them exercises the limiter at its real budget. */
  const prior = process.env.RATE_LIMIT_MAX
  process.env.RATE_LIMIT_MAX = '1000000'
  try {
    return await startHarness()
  } finally {
    if (prior === undefined) delete process.env.RATE_LIMIT_MAX
    else process.env.RATE_LIMIT_MAX = prior
  }
}

/* ─────────────────────────────────────────────────────────────── the run */

export async function runRbacLab(harness: Harness): Promise<LabReport> {
  const surfaces = allSurfaces()
  const cells: CellResult[] = []

  /* One token per role, reused across every surface. */
  const tokens = new Map<RoleId, string>()
  for (const role of ROLE_IDS) tokens.set(role, await harness.token(role))

  for (const surface of surfaces) {
    for (const role of ROLE_IDS) {
      const expected =
        grantedOn(surface.module, surface.alsoModules, surface.action, role) &&
        (!surface.alsoRequires || granted(surface.alsoRequires, surface.action, role)) &&
        !surface.refusedRoles?.includes(role)
      const injected = await inject(harness, surface, tokens.get(role) as string)
      const gate = gateOutcome(injected)
      cells.push({
        surface,
        role,
        expected,
        gate,
        verdict: verdictOf(expected, gate),
        status: injected.status,
        code: injected.code,
      })
    }
  }

  const unexpected = cells.filter((c) => c.verdict === 'UNEXPECTED')

  /* The deliberately-ungated pass. No `granted()` oracle: a refused role must
   * see exactly 403 `forbidden`; every other role must see anything but. */
  const ungated: UngatedResult[] = []
  for (const surface of UNGATED_SURFACES) {
    for (const role of ROLE_IDS) {
      const injected = await inject(
        harness,
        { method: surface.method, url: surface.url },
        tokens.get(role) as string,
      )
      const refused = injected.status === 403 && injected.code === 'forbidden'
      const expectRefusal = surface.refusedRoles.includes(role)
      ungated.push({
        surface,
        role,
        ok: expectRefusal ? refused : !refused,
        status: injected.status,
        code: injected.code,
      })
    }
  }
  const ungatedViolations = ungated.filter((u) => !u.ok)

  const isolation = await runIsolation(harness)
  const isolationBreaches = isolation.filter((c) => !c.ok)

  /* Which `(module, action)` cells does the matrix grant to *someone* that no
   * surface here probes? Recorded so the coverage gap is explicit. */
  const covered = new Set(surfaces.map((s) => `${s.module}:${s.action}`))
  const skipped: LabReport['skipped'] = []
  for (const module of MODULE_IDS) {
    for (const action of GRANT_ACTIONS) {
      const grantedToSomeone = ROLE_IDS.some((role) => granted(module, action, role))
      if (!grantedToSomeone) continue
      if (covered.has(`${module}:${action}`)) continue
      skipped.push({
        module,
        action,
        reason:
          action === 'x'
            ? 'module grants export (x) but exposes no collection to export from — the generic CSV route covers every collection, so what is left here are modules (reports, kiosk, execreports, the portals, audit, network) with no collection surface at all'
            : 'no gated server surface exists for this module/action',
      })
    }
  }

  return {
    cells,
    surfaces,
    unexpected,
    ungated,
    ungatedViolations,
    isolation,
    isolationBreaches,
    skipped,
    counts: {
      allowed: cells.filter((c) => c.verdict === 'ALLOWED').length,
      denied: cells.filter((c) => c.verdict === 'DENIED').length,
      unexpected: unexpected.length,
    },
  }
}

/* ───────────────────────────────────────────────────────────── formatting */

/** Three characters per role, in matrix order, for the grid header. */
const ROLE_ABBR: Record<RoleId, string> = {
  owner: 'own',
  superadmin: 'sup',
  manager: 'mgr',
  advisor: 'adv',
  technician: 'tec',
  qc: 'qc',
  parts: 'prt',
  accountant: 'acc',
  hr: 'hr',
  frontdesk: 'fdk',
  callcenter: 'cc',
  procurement: 'prc',
  supplier: 'spl',
  customer: 'cus',
  fleet_manager: 'flt',
  insurer_assessor: 'ins',
  test: 'tst',
}

const GLYPH: Record<Verdict, string> = { ALLOWED: '✓', DENIED: '·', UNEXPECTED: '✗' }

export function formatReport(report: LabReport): string {
  const out: string[] = []
  const pad = (s: string, n: number) => s.padEnd(n)
  const col = 4

  out.push('══════════════════════════════════════════════════════════════════')
  out.push(' SALIS AUTO — RBAC persona lab (§50)')
  out.push('══════════════════════════════════════════════════════════════════')
  out.push('')
  out.push(' legend:  ✓ allowed (matrix grants)   · denied (matrix withholds)   ✗ UNEXPECTED')
  out.push('')

  /* Aggregate to one row per (module, action): every surface sharing a cell
   * gates through the same `granted()` call, so they agree unless a route has
   * its own bug — in which case the row shows ✗ and the detail list below names
   * the offending surface. */
  const rowKeys = [...new Set(report.surfaces.map((s) => `${s.module} ${s.action}`))].sort()
  const cellsByKey = new Map<string, CellResult[]>()
  for (const c of report.cells) {
    const key = `${c.surface.module} ${c.surface.action}`
    const list = cellsByKey.get(key) ?? []
    list.push(c)
    cellsByKey.set(key, list)
  }

  const labelWidth = 26
  const header =
    pad('module : action', labelWidth) + ROLE_IDS.map((r) => pad(ROLE_ABBR[r], col)).join('')
  out.push(header)
  out.push('─'.repeat(header.length))

  for (const key of rowKeys) {
    const [module, action] = key.split(' ')
    const row = cellsByKey.get(key) ?? []
    const label = `${module} : ${action}`
    const cellsForRole = ROLE_IDS.map((role) => {
      const forRole = row.filter((c) => c.role === role)
      const verdict: Verdict = forRole.some((c) => c.verdict === 'UNEXPECTED')
        ? 'UNEXPECTED'
        : forRole[0]?.verdict ?? 'DENIED'
      return pad(GLYPH[verdict], col)
    })
    out.push(pad(label, labelWidth) + cellsForRole.join(''))
  }

  out.push('')
  out.push('── summary ─────────────────────────────────────────────────────────')
  out.push(
    ` cells probed : ${report.cells.length}   ` +
      `(${report.surfaces.length} surfaces × ${ROLE_IDS.length} roles)`,
  )
  out.push(
    ` ✓ allowed : ${report.counts.allowed}    · denied : ${report.counts.denied}    ✗ UNEXPECTED : ${report.counts.unexpected}`,
  )
  out.push('')

  if (report.unexpected.length) {
    out.push('── UNEXPECTED cells (server disagrees with the matrix) ──────────────')
    for (const c of report.unexpected) {
      const dir = c.expected
        ? 'matrix GRANTS but server REFUSED'
        : 'matrix WITHHOLDS but server ALLOWED'
      out.push(
        ` ✗ ${pad(c.role, 12)} ${pad(`${c.surface.module}:${c.surface.action}`, 22)} ${dir}`,
      )
      out.push(
        `     ${c.surface.label}  →  HTTP ${c.status}${c.code ? ` (${c.code})` : ''}`,
      )
    }
    out.push('')
  } else {
    out.push(' No UNEXPECTED cells: every probed gate agrees with the matrix.')
    out.push('')
  }

  out.push('── deliberately-ungated surfaces (no role may be forbidden) ─────────')
  for (const surface of UNGATED_SURFACES) {
    const rows = report.ungated.filter((u) => u.surface === surface)
    const bad = rows.filter((u) => !u.ok)
    out.push(
      ` ${bad.length ? '✗' : '✓'} ${pad(surface.label, 32)} ${rows.length} roles probed` +
        (surface.refusedRoles.length
          ? `, scope guard refuses: ${surface.refusedRoles.join(', ')}`
          : ''),
    )
    for (const u of bad) {
      out.push(`     ✗ ${u.role} → HTTP ${u.status}${u.code ? ` (${u.code})` : ''}`)
    }
  }
  out.push('')

  out.push('── tenant isolation / IDOR ──────────────────────────────────────────')
  for (const check of report.isolation) {
    out.push(` ${check.ok ? '✓' : '✗'} ${pad(check.name, 52)} ${check.detail}`)
  }
  out.push('')

  if (report.skipped.length) {
    out.push('── skipped (matrix grants it, but no gated surface exists to probe) ──')
    for (const s of report.skipped) {
      out.push(` – ${pad(`${s.module}:${s.action}`, 22)} ${s.reason}`)
    }
    out.push('')
  }

  const failed =
    report.unexpected.length > 0 ||
    report.isolationBreaches.length > 0 ||
    report.ungatedViolations.length > 0
  out.push('══════════════════════════════════════════════════════════════════')
  out.push(
    failed
      ? ` GATE: FAIL — ${report.unexpected.length} unexpected cell(s), ${report.isolationBreaches.length} isolation breach(es), ${report.ungatedViolations.length} ungated-surface violation(s)`
      : ' GATE: PASS — no unexpected cells, no isolation breaches, no ungated-surface violations',
  )
  out.push('══════════════════════════════════════════════════════════════════')
  out.push('')
  return out.join('\n')
}

/* ─────────────────────────────────────────────────────────────── entrypoint */

async function main(): Promise<void> {
  let harness: Harness
  try {
    harness = await startLabHarness()
  } catch (error) {
    process.stderr.write(
      '\nRBAC lab could not start: the harness failed to bring up PostgreSQL.\n' +
        'This lab talks to a real database on purpose — it cannot certify RBAC\n' +
        'against a mock. Start Postgres (see server/.env DATABASE_URL) and retry.\n\n' +
        `${(error as Error).stack ?? String(error)}\n`,
    )
    process.exit(1)
    return
  }

  /* The exit code is decided inside the try, but `process.exit` is deferred to
   * after `finally` has closed the pool — calling it inside the try would
   * terminate the event loop before `harness.close()` ran. */
  let code = 0
  try {
    const report = await runRbacLab(harness)
    process.stdout.write(formatReport(report))
    code =
      report.unexpected.length > 0 ||
      report.isolationBreaches.length > 0 ||
      report.ungatedViolations.length > 0
        ? 1
        : 0
  } catch (error) {
    process.stderr.write(`\nRBAC lab crashed:\n${(error as Error).stack ?? String(error)}\n`)
    code = 1
  } finally {
    await harness.close()
  }
  process.exit(code)
}

const invokedDirectly = process.argv[1]?.endsWith('rbac-lab.ts')
if (invokedDirectly) {
  void main()
}
