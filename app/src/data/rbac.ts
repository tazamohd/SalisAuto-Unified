/** The RBAC engine, ported 1:1 from `gms-data.js`.
 *
 *  The backend must run the identical rules — the frontend hides and disables,
 *  the API layer re-checks on every request (README §3). Keep this file and the
 *  server's authorization module in lockstep. */
import {
  ROLES,
  PERMS,
  SCREEN_MODULE,
  RBAC_UNGATED,
  FIELD_RULES,
  SOD,
} from './generated/rbac'
import { NAV } from './generated/nav'
import { journeyNav } from './nav-journey'
import { ORGANIZATION_KIND_HOME, type OrganizationKind } from './organization-kinds'
import type { Action, NavGroup, Role, RoleId, SodRule } from './types'

export { ROLES, PERMS, SCREEN_MODULE, RBAC_UNGATED, FIELD_RULES, SOD }

export const DEFAULT_ROLE: RoleId = 'owner'

/** What an unrecognised role gets: a name to render and no authority at all.
 *
 *  F-006. `roleMeta` used to fall back to `ROLES[0]` — the owner — so an
 *  unknown id inherited an unlimited approval ceiling and the owner's labels,
 *  while `can()` beside it failed closed. That was unreachable only for as long
 *  as the role came from `isRoleId`-guarded localStorage. It stops being
 *  unreachable the moment a role arrives in a JWT claim, which is exactly what
 *  `SessionProvider` now reads.
 *
 *  A `limit` of `0` is "may not approve"; `null` would have been "no ceiling",
 *  which is the value the old fallback handed out. The scope is the narrowest
 *  one there is. The id is deliberately not one of the fourteen, so `can()`
 *  finds no row and denies every module — the two halves now agree instead of
 *  disagreeing in the dangerous direction. */
export const UNKNOWN_ROLE: Role = Object.freeze({
  id: 'unknown',
  label: 'Unknown role',
  ar: 'دور غير معروف',
  icon: 'ShieldAlert',
  demo: { name: 'Unknown', ar: 'غير معروف', email: '' },
  scope: 'self',
  limit: 0,
  // A token reference rather than a literal: the fourteen real roles carry hex
  // colours because the design bundle assigns them, but an unknown role has no
  // brand colour to claim, and `color` is only ever used in an inline style
  // where a CSS variable resolves the same way.
  color: 'var(--text-muted)',
})

/** The metadata for `id`, or a locked-down role if there is no such id.
 *
 *  Fails closed. Callers that need to know the difference should ask
 *  `isRoleId` first rather than inspecting the result. */
export function roleMeta(id: string): Role {
  return (ROLES as readonly Role[]).find((r) => r.id === id) ?? UNKNOWN_ROLE
}

export function isRoleId(id: string | null | undefined): id is RoleId {
  return !!id && ROLES.some((r) => r.id === id)
}

/** Does `role` hold `action` on `module`?
 *
 *  `grants` is the role's **effective** row — module → granted letters — as the
 *  server resolved it for this tenant and handed back on `GET /auth/me`
 *  (`entitlements.modules`). When present it is the authority, so a tenant's
 *  `rbac_matrix` override (a module granted, or revoked to `''`) is honoured by
 *  the UI exactly as the API enforces it. When absent — demo mode, or a check
 *  for a role other than the signed-in one, e.g. the RBAC spec screen — the
 *  shipped static `PERMS` table answers, unchanged. A module missing from
 *  `grants` is denied: an effective empty/absent grant is a deny. */
export function can(
  module: string,
  action: Action,
  role: string,
  grants?: Readonly<Record<string, string>>,
): boolean {
  if (grants) return (grants[module] ?? '').includes(action)
  return (PERMS[module]?.[role] ?? '').includes(action)
}

/** The modules that *are* a portal, as opposed to the ones a portal reads from.
 *
 *  `PORTAL_SURFACE` and the grant table answer different questions, and the
 *  customer role is where the difference started to matter. Its portal reads
 *  `vehicles`, `appointments`, `invoices`, `jobs` and `estimates`, so it holds
 *  `v` on those modules — otherwise every request 403s and the screen renders
 *  error alerts, which is exactly what it did. But those modules also carry the
 *  workshop's own screens, and a grant that exists so a portal's data loads is
 *  not a licence to open the staff screen behind it. */
const PORTAL_SURFACE: readonly string[] = [
  'portalcustomer',
  'portaltech',
  'portalsupplier',
  'portalprocure',
  'portalfleet',
  'portalinsurer',
]

/** The workshop's own roles: everyone but the outside parties (supplier,
 *  customer, fleet manager, insurer assessor). */
const INTERNAL_ROLES: readonly string[] = ROLES.filter((r) => r.scope !== 'self' && r.scope !== 'external').map((r) => r.id)

/** Screens narrower than any module grant: only these roles may open them,
 *  on top of the module check. Kept for the rare case where the matrix cannot
 *  say it — no module is held by exactly one role — and mirrored in
 *  `scripts/build-registry.mjs` so the registry names the same roles.
 *
 *  Backup / Data-Backup: restore-drill results are the tenant's own owner's.
 *  Their module (`superadmin`) is also held by the platform operator, who spans
 *  every tenant, and by the all-access `test` account; the server refuses both
 *  (`routes/backup-drills.ts`, and `r_not_platform` in `drizzle/0045`). */
export const SCREEN_ROLES: Readonly<Record<string, readonly string[]>> = {
  Backup: ['owner'],
  'Data-Backup': ['owner'],
  /* The customer's parts approval is the customer's own answer: staff roles
   * hold `portalcustomer:v` for support, but a staff session has no business
   * approving a customer's parts. */
  'Parts-Approval': ['customer'],
  /* The workshop's parts desk and receiving sit on `procurement`, which the
   * supplier also views: no outside party opens them. */
  'Parts-Desk': INTERNAL_ROLES,
  'Parts-Receiving': INTERNAL_ROLES,
  /* The fleet manager's own portal: the fleet decides, in its portal, and
   * garage staff never see these screens. `test` is the all-access QA login. */
  'Fleet-Manager-Home': ['fleet_manager', 'test'],
  'Fleet-Manager-Approvals': ['fleet_manager', 'test'],
  'Fleet-Manager-Statement': ['fleet_manager', 'test'],
  /* The insurer assessor decides the insurer's lines (I2); the policyholder
   * tracks their own claim (I4). No workshop role opens either. */
  'Insurer-Review': ['insurer_assessor', 'test'],
  'Customer-Claim-Tracker': ['customer'],
}

/** Screens that need view on a second module beside their own: the server
 *  refuses the insurance workspace (claims, incidents, providers, policies,
 *  loans, settlements and the insurer-settlement close) to a session without
 *  `accounting` view. The job-card
 *  claim screens are not listed; they need `insurance` alone. Mirrored in
 *  `scripts/build-registry.mjs`. */
export const SCREEN_ALSO_VIEWS: Readonly<Record<string, string>> = {
  'Insurance-Claims': 'accounting',
  'Claim-Settlement': 'accounting',
  ClaimDetail: 'accounting',
  ClaimSubmit: 'accounting',
  'Insurance-Settlement': 'accounting',
}

/** The design-reference pages: fixture content, no tenant data, no module to
 *  gate on. They are the only screens allowed to exist without a
 *  `SCREEN_MODULE` entry — everything else is refused (S3-2, fail closed).
 *  Enumerated rather than pattern-matched so a new unmapped screen fails
 *  `canScreen` (and `scripts/audit-unmapped-screens.mjs --check`) instead of
 *  quietly inheriting reference-page access. */
export const SIGNED_IN_ONLY: readonly string[] = [
  'FlowSpec',
  'Index',
  'RBACSpec',
  'UI.ActivityFeed',
  'UI.AdvancedFilters',
  'UI.Attachments',
  'UI.CalendarView',
  'UI.CardView',
  'UI.Charts',
  'UI.Comments',
  'UI.EmptyStates',
  'UI.ExportCenter',
  'UI.FormValidation',
  'UI.ImportCenter',
  'UI.KanbanView',
  'UI.ListView',
  'UI.LoadingStates',
  'UI.MapView',
  'UI.MediaGallery',
  'UI.Messages',
  'UI.Modals.Actions',
  'UI.Modals.Capture',
  'UI.Modals.CRUD',
  'UI.Modals.Data',
  'UI.Modals.Lifecycle',
  'UI.Modals.Status',
  'UI.TableView',
  'UI.TimelineView',
]

/** May `role` open `screen`?
 *
 *  Fail closed (S3-2): a screen with no `SCREEN_MODULE` entry is refused —
 *  170 routes once rode the old open default, Role-Management and
 *  General-Ledger among them. The only exceptions are the enumerated
 *  `SIGNED_IN_ONLY` reference pages, and even those are staff-only: `self`
 *  and `external` principals are refused because RBACSpec renders the whole
 *  permission matrix, which is not a customer's or supplier's to read.
 *
 *  A `self`-scoped role is confined to its portal on top of the module check.
 *  Scope is the discriminator rather than a role list because it is the same
 *  fact the server narrows rows by: `self` means "this principal is one record,
 *  not one branch", and a principal like that has no staff screen to be on.
 *  `own` (technician) is deliberately untouched — it holds operational modules
 *  the workshop expects it to work in.
 *
 *  This hides and disables; it is not the boundary. The API re-checks the
 *  module on every request, and `drizzle/0014`'s `r_self` policies decide which
 *  rows come back. A customer who types `/job-cards` into the address bar is
 *  turned away here, and would have seen only their own row if they weren't. */
/** Screens gated on the **static** matrix rather than the effective one.
 *
 *  These are the surfaces that administer access itself, and their server
 *  routes are gated the same way (`requireStaticPermission`, see
 *  `server/src/routes/rbac-matrix.ts` and `routes/access-policy.ts`). The
 *  server's reason is that an edited grant must not buy the authority to edit
 *  grants. The client's reason is the mirror image of it, and it is a lockout
 *  rather than an escalation: a tenant that switches to the `assigned` model
 *  has, at that instant, assigned nobody anything — so an editor gated on the
 *  effective matrix disappears for the very administrator who just flipped the
 *  switch, and the only way back is a cURL request.
 *
 *  Found by running it, not by reasoning about it: the API let the owner undo
 *  the change and the screen would not show them the button.
 *
 *  Hiding is still all this does. The server re-checks, statically, and
 *  refuses anyone whose role the shipped table does not call an
 *  administrator. */
export const STATICALLY_GATED_SCREENS: readonly string[] = ['RolesPermissions']

export function canScreen(screen: string, role: string, grants?: Readonly<Record<string, string>>): boolean {
  const module = SCREEN_MODULE[screen]
  if (!module) {
    if (!SIGNED_IN_ONLY.includes(screen)) return false
    const scope = roleMeta(role).scope
    return scope !== 'self' && scope !== 'external'
  }
  const effective = STATICALLY_GATED_SCREENS.includes(screen) ? undefined : grants
  if (!can(module, 'v', role, effective)) return false
  const also = SCREEN_ALSO_VIEWS[screen]
  if (also && !can(also, 'v', role, effective)) return false
  const only = SCREEN_ROLES[screen]
  if (only && !only.includes(role)) return false
  return roleMeta(role).scope !== 'self' || PORTAL_SURFACE.includes(module)
}

/** Screens a tenant can switch off, by screen family → `feature_flags.feature_key`.
 *
 *  A family is the screen and its dotted sub-screens (`PartsNetwork`,
 *  `PartsNetwork.Orders`). Only screens whose destination *is* the feature are
 *  listed. `videoEstimates` and `barcodeScanner` are not here because they are
 *  capabilities inside a screen rather than screens of their own;
 *  `predictiveMaintenance` is not here because no screen is unambiguously it.
 *
 *  The server holds the same pairing for the API (`FEATURE_ROUTES` in
 *  `server/src/routes/feature-flags.ts`). */
export const SCREEN_FEATURE: Readonly<Record<string, string>> = {
  AIAssistant: 'aiChatbot',
  PartsNetwork: 'partsMarketplace',
  CustomerPortal: 'customerPortal',
}

/** Is this screen's feature explicitly switched off for the tenant?
 *
 *  Only a stored `false` says so. A flag with no row means *not configured*
 *  (the table has no default on purpose), so the screen keeps the behaviour it
 *  already had. This hides and redirects; the API refuses independently. */
export function featureOff(screen: string | null, flags?: Readonly<Record<string, boolean>>): boolean {
  if (!screen) return false
  const family = screen.split('.')[0] ?? screen
  const feature = SCREEN_FEATURE[family]
  return feature !== undefined && flags?.[feature] === false
}

/** The generated nav regrouped by the working day (`nav-journey.ts`), so the
 *  groups a role sees follow the job rather than the design bundle's
 *  departments. Same items, each exactly once. */
const JOURNEY_NAV: readonly NavGroup[] = journeyNav(NAV)

/** Sidebar for a role. Items the role can't view are removed entirely, and a
 *  group with nothing left in it disappears too — screens never grey out
 *  (chat decision: "Hide it entirely"). */
export function navFor(
  role: string,
  nav: readonly NavGroup[] = JOURNEY_NAV,
  grants?: Readonly<Record<string, string>>,
  flags?: Readonly<Record<string, boolean>>,
): NavGroup[] {
  return nav
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          (!item.screen || canScreen(item.screen, role, grants)) && !featureOff(item.screen, flags),
      ),
    }))
    .filter((group) => group.items.length > 0)
}

/** Field rules that fire nowhere, and the decision taken about them.
 *
 *  F-005. A rule only does work when a role can *reach the screen* and also
 *  appears in the rule's hidden list. For "Branch P&L" every hidden role is
 *  already turned away by the `execreports` module gate, so each is redirected
 *  to `/unauthorized` long before a field is rendered. ("Employee salary" was
 *  in the same position until D-1 hid pay from the manager, who holds `hr:v`;
 *  it is live now.)
 *
 *  The decision, taken rather than deferred: **it stays, labelled as defence
 *  in depth, and it is not counted as redaction.** Moving it to a reachable
 *  gate would mean widening `execreports` to roles the matrix deliberately
 *  excludes, which trades a rule that does nothing for a module grant that
 *  does something wrong.
 *
 *  What makes that more than a note is on the server: `GLOBAL_REDACTIONS` in
 *  `server/src/security/permissions.ts` applies the rule to **every** row on
 *  its way out, keyed on the row keys those values would arrive under, so the
 *  day a report carries `netProfitHalalas` the rule starts firing without
 *  anyone remembering to wire it up — and `server/tests/authz-matrix.test.ts`
 *  pins that behaviour so it cannot rot back to decoration.
 *
 *  `fieldHidden` answers for it exactly as it does for the others. This list
 *  exists so that a reader counting working redactions does not count it. */
export const DEFENCE_IN_DEPTH_FIELDS: readonly string[] = ['Branch P&L']

/** Does this rule guard a surface any of its hidden roles can actually open? */
export function fieldRuleIsLive(field: string): boolean {
  return !DEFENCE_IN_DEPTH_FIELDS.includes(field)
}

/** Field-level redaction — hide the value, don't just disable the input. */
export function fieldHidden(field: string, role: string): boolean {
  const rule = FIELD_RULES.find((f) => f.field === field)
  return !!rule && rule.hidden.includes(role)
}

/** Approval ceiling in SAR. `null` = unlimited, `0` = cannot approve at all. */
export function approvalLimit(role: string): number | null {
  return roleMeta(role).limit
}

/** Approval rights are derived, never stored: any role with a non-zero limit
 *  implicitly gets `approvals: "va"`. Encoding it here keeps the matrix and the
 *  Approval Inbox from ever disagreeing (README §11). */
export function canApprove(
  role: string,
  amountSar?: number,
  module = 'approvals',
  grants?: Readonly<Record<string, string>>,
): boolean {
  // Authority and ceiling are separate questions, and the matrix is explicit
  // that they are: `qc` holds approve on jobcards with a ceiling of zero — it
  // passes quality, it does not release money — while `superadmin` has an
  // unlimited ceiling and approve only on ai, admin and settings, because a
  // platform administrator administers the platform rather than approving a
  // tenant's purchase orders.
  //
  // Reading the ceiling alone answered yes for superadmin on every business
  // document, which is both a tenant-boundary violation and a disagreement with
  // the Approval Inbox, since that screen reads the matrix. Both must hold.
  if (!can(module, 'a', role, grants)) return false
  const limit = approvalLimit(role)
  if (limit === 0) return amountSar === undefined // authority without a money ceiling, e.g. QC
  if (limit === null) return true
  return amountSar === undefined || amountSar <= limit
}

/** Where a role lands after sign-in (README §4). */
const LOGIN_DESTINATION: Partial<Record<RoleId, string>> = {
  supplier: '/supplier-portal',
  fleet_manager: '/fleet-manager',
  insurer_assessor: '/insurer-portal/review',
  customer: '/customer-portal',
  technician: '/technician-portal',
  superadmin: '/super-admin',
  callcenter: '/call-center',
  procurement: '/procurement-portal',
}

/** Where a signed-in account lands. The role decides for the portal roles;
 *  an `owner` lands on the dashboard unless their organization registered as
 *  something other than a garage, in which case the screen that kind of
 *  business exists for (`ORGANIZATION_KIND_HOME`) — a fleet operator's first
 *  screen is the fleet, not a workshop's bays. */
export function destinationFor(role: string, organizationKind?: OrganizationKind | null): string {
  const byRole = LOGIN_DESTINATION[role as RoleId]
  if (byRole) return byRole
  if (organizationKind && organizationKind !== 'garage') return ORGANIZATION_KIND_HOME[organizationKind]
  return '/dashboard'
}

// ── Segregation of duties ────────────────────────────────────────────────────

/** The SOD table pairs *activities*, not roles: "Perform repair" must not be
 *  done by whoever will "Pass quality check". That is a question about people
 *  and records — did this actor perform the counterpart on this job? — and the
 *  permission matrix cannot answer it. Four of the six pairs are held on both
 *  sides by a single role (owner, manager, advisor, accountant, procurement),
 *  so a role check cannot express the control at all.
 *
 *  Until a record carries who performed each step, screens use a role proxy and
 *  say so. The proxy is wrong in both directions: it blocks every technician,
 *  including one who never touched the job, and it lets a manager who performed
 *  the repair sign off their own work.
 *
 *  The real check belongs on the server, over the audit log, which already
 *  records actor, action, entity and entityId for exactly this purpose:
 *
 *      the actor who performed activity A on entity X
 *      may not perform the counterpart activity B on entity X
 *
 *  `sodViolation` implements that and is ready for the first caller with the
 *  data; `sodRuleFor` lets a screen name its activity instead of hardcoding a
 *  role, so the table is load-bearing rather than documentation. */

/** The rule pairing this activity with its counterpart, if the table has one. */
export function sodRuleFor(activity: string): SodRule | undefined {
  return SOD.find((rule) => rule.a === activity || rule.b === activity)
}

/** The activity that must not share a holder with this one. */
export function sodCounterpart(activity: string): string | undefined {
  const rule = sodRuleFor(activity)
  if (!rule) return undefined
  return rule.a === activity ? rule.b : rule.a
}

/** Whether `actor` performing `activity` would breach segregation of duties,
 *  given who performed what on this record already. `history` is the record's
 *  audit trail — the actor identity must be the *user*, not the role, because
 *  two managers are two people and the control is about one person doing both. */
export function sodViolation(
  activity: string,
  actor: string,
  history: readonly { activity: string; actor: string }[]
): SodRule | undefined {
  const counterpart = sodCounterpart(activity)
  if (!counterpart) return undefined
  const conflicted = history.some(
    (entry) => entry.activity === counterpart && entry.actor === actor
  )
  return conflicted ? sodRuleFor(activity) : undefined
}
