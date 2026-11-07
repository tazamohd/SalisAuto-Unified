/** Per-user access: the three models, and the grants that feed two of them.
 *
 *  The matrix in `rbac.ts` answers "what may a *role* do". That is the whole
 *  story today: two advisors see exactly the same screens, because the only
 *  thing the system knows about either of them is the word `advisor`. These
 *  types add the missing axis — what may *this person* do — and a switch that
 *  says how much authority that axis carries.
 *
 *  Three models, because "only what they're assigned" means different things
 *  to different operators and the choice belongs to the tenant, not to us:
 *
 *  - **`role`** — today's behaviour, and as of 2026-11-07 the **only active
 *    model** (`ACTIVE_ACCESS_MODELS` below). The role decides everything;
 *    per-user grants are stored but inert. This stays the default: turning a
 *    new access model on by upgrading is how a workshop arrives one morning to
 *    find half its staff locked out.
 *  - **`role_user`** — the role is the baseline, and a per-user grant *edits*
 *    it: an override may widen a cell or narrow it, including to nothing.
 *    Good when most of a role's holders are alike and one or two are not.
 *  - **`assigned`** — the user's grants are the entitlement in full. A module
 *    nobody assigned is denied however generous the role is; the role is left
 *    deciding only which actions a granted module carries by default. Good
 *    when access is handed out per person and the role is a job title.
 *
 *  A grant is authoritative in both directions: it may widen as readily as it
 *  narrows, and nothing bounds it by what the role already held. That is the
 *  point of a per-user axis — an assignment that could only ever subtract
 *  would not be an assignment. The control is on the write side instead: only
 *  a principal holding `admin` in the **static** matrix may write one, so an
 *  edited grant can never buy the authority to edit grants, and every write is
 *  audited with actor, target, before and after.
 */
import { z } from 'zod'
import { appRow } from './common'
import { rbacActions, rbacModule, rbacRole } from './rbac-matrix'

export const accessModel = z.enum(['role', 'role_user', 'assigned'])
export type AccessModel = z.infer<typeof accessModel>

/** The access models this release runs. **Role-based access only.**
 *
 *  The enum above is the full vocabulary — three models, each with a resolver
 *  (`server/src/security/user-access.ts`) and a stored policy row — and this
 *  list is the switch that says which of them a tenant may actually run. The
 *  decision (2026-11-07) is RBAC alone: the role is the whole answer, per-user
 *  grants are stored but inert, and the two grant-bearing models are kept in
 *  the vocabulary so an existing `org_access_policy` row still parses and a
 *  later release can turn one on by adding it here — nowhere else.
 *
 *  Three places read this and nothing else does:
 *
 *  - the server's policy loader coerces a stored inactive model to the shipped
 *    default, so a tenant that chose `assigned` before the switch runs as
 *    `role` from the next request on, with no row rewritten;
 *  - `PATCH /admin/access-policy` refuses an inactive model with
 *    `INACTIVE_ACCESS_MODEL_MESSAGE` in both languages;
 *  - the Access policy panel renders an inactive model disabled and says so,
 *    and hides the grant editor while no active model would honour a grant.
 *
 *  Branch confinement is not an access model and is not governed by this
 *  list: it narrows what a role may *see*, not what it may do, and stays
 *  available on its own switch. */
export const ACTIVE_ACCESS_MODELS = ['role'] as const satisfies readonly AccessModel[]
export type ActiveAccessModel = (typeof ACTIVE_ACCESS_MODELS)[number]

export function isAccessModelActive(model: AccessModel): model is ActiveAccessModel {
  return (ACTIVE_ACCESS_MODELS as readonly AccessModel[]).includes(model)
}

/** Whether any active model reads per-user grants. While it is false the
 *  grant table is a record and not an entitlement, and the editor says so. */
export const GRANTS_IN_FORCE = (ACTIVE_ACCESS_MODELS as readonly AccessModel[]).some((m) => m !== 'role')

/** The refusal `PATCH /admin/access-policy` answers with for a model this
 *  release does not run. Both languages, because the reason is the whole
 *  answer — there is nothing the administrator can do about it from here. */
export const INACTIVE_ACCESS_MODEL_MESSAGE = {
  en: 'Only role-based access is active in this release. Per-user access models are not available.',
  ar: 'الوصول المبني على الأدوار هو النموذج الوحيد المُفعَّل في هذه النسخة. نماذج الوصول لكل مستخدم غير متاحة.',
} as const

/** How far branch confinement reaches.
 *
 *  `off` is the shipped behaviour: a role whose scope is `all` sees the whole
 *  organization, and its branch narrowing is app-layer only (the S4-3 risk
 *  acceptance in the activation ledger). The other two make the confinement
 *  real at the database, by narrowing the principal's scope so the `r_branch`
 *  RESTRICTIVE policy — which already exists and already bites for every
 *  narrower scope — starts applying to them too.
 *
 *  - `staff` confines every role except `owner` and `superadmin`, so a
 *    multi-branch operator still has somebody who can see across branches.
 *  - `all` confines the owner as well. `superadmin` is never confined by
 *    either setting: its scope is `platform`, it is the cross-tenant console,
 *    and a branch-confined platform administrator is not a safer system — it
 *    is a broken one.
 */
export const branchConfinement = z.enum(['off', 'staff', 'all'])
export type BranchConfinement = z.infer<typeof branchConfinement>

export const orgAccessPolicyUpdate = z.object({
  accessModel: accessModel.optional(),
  branchConfinement: branchConfinement.optional(),
})
export type OrgAccessPolicyUpdate = z.infer<typeof orgAccessPolicyUpdate>

export const orgAccessPolicyRow = appRow({
  accessModel,
  branchConfinement,
})
export type OrgAccessPolicyRow = z.infer<typeof orgAccessPolicyRow>

/** The policy a tenant runs under when it has never set one. Both fields are
 *  the shipped behaviour, so an existing deployment that upgrades changes
 *  nothing until somebody chooses otherwise. */
export const DEFAULT_ACCESS_POLICY: { accessModel: AccessModel; branchConfinement: BranchConfinement } = {
  accessModel: 'role',
  branchConfinement: 'off',
}

/** One per-user cell: what this person may do on this module.
 *
 *  `actions` is the same six-letter alphabet the matrix uses, and the empty
 *  string is meaningful rather than absent — it is how `role_user` revokes a
 *  module the role grants. A row that does not exist is not a revocation; it
 *  is silence, which the model interprets (baseline under `role_user`, denied
 *  under `assigned`). */
export const userAccessGrantCreate = z.object({
  userId: z.string().min(1).max(64),
  module: rbacModule,
  actions: rbacActions.default(''),
  /** Why this person has this grant. Shown in the admin list and copied into
   *  the audit entry, because a bare matrix of overrides is unreadable six
   *  months later. */
  reason: z.string().trim().max(500).optional(),
})
export type UserAccessGrantCreate = z.infer<typeof userAccessGrantCreate>

export const userAccessGrantUpdate = z.object({
  actions: rbacActions,
  reason: z.string().trim().max(500).optional(),
})
export type UserAccessGrantUpdate = z.infer<typeof userAccessGrantUpdate>

export const userAccessGrantRow = appRow({
  userId: z.string(),
  module: rbacModule,
  actions: z.string(),
  reason: z.string().nullable(),
  /** Denormalised for the admin list, so showing "who has overrides" does not
   *  need a join the client has to assemble. */
  userName: z.string().nullable(),
  userRole: rbacRole.nullable(),
})
export type UserAccessGrantRow = z.infer<typeof userAccessGrantRow>
