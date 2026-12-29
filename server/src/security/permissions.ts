/** Server-side authorization — the actual boundary.
 *
 *  The client's `app/src/data/rbac.ts` hides and disables; it decides what a
 *  screen shows. This decides what happens. Both read the same matrix
 *  (`packages/contract/src/rbac.ts`) and `tests/authz-matrix.test.ts` asserts
 *  the two tables are *identical*, not merely similar.
 *
 *  Two corrections live here rather than in the contract package, which this
 *  agent does not own; both are recorded in the report:
 *
 *  - the grant alphabet has six letters and `x` is **export**, not delete
 *    (`./actions.ts`), and
 *  - approval needs authority *and* ceiling, not the ceiling alone
 *    (`./approvals.ts`, finding F-002).
 */
import { fieldHidden } from '@salis/contract'
import { checkSelfApproval } from '@salis/contract/rules'
import { approvalRequired, forbidden } from '../http/errors'
import type { Principal } from '../db/tenant'
import { granted, type GrantAction, type ModuleId } from './actions'
import { approvalDecision, canApprove } from './approvals'
import { grantRefused } from './grant-refusal'

export { GRANT_ACTIONS, describeAction, granted, isGrantAction } from './actions'
export type { GrantAction } from './actions'
export { approvalDecision, canApprove, ceilingHalalas } from './approvals'

/** Throws unless `principal` holds `action` on `module`.
 *
 *  Authorizes against the principal's **effective** matrix: static `PERMS`
 *  with this tenant's own `rbac_matrix` cells overlaid, resolved once per
 *  request by the authentication hook and carried on the principal. Every one
 *  of the ~330 call sites therefore became DB-backed without changing a
 *  single signature — which is the point. An async guard would have had to be
 *  threaded through 92 files, and the sites it was missed in would have gone
 *  on enforcing the static table while looking migrated.
 *
 *  A principal with no resolved matrix falls back to static `PERMS`. */
export function requirePermission(
  principal: Principal,
  module: ModuleId | string,
  action: GrantAction,
): void {
  if (!granted(module, action, principal.role, principal.permissionMatrix)) {
    throw grantRefused(principal.role, action, module)
  }
}

export function hasPermission(
  principal: Principal,
  module: ModuleId | string,
  action: GrantAction,
): boolean {
  return granted(module, action, principal.role, principal.permissionMatrix)
}

/** Throws unless `principal` holds `action` on `module` in the **static**
 *  `PERMS` table, ignoring this tenant's `rbac_matrix` overrides.
 *
 *  Used by exactly one caller — the matrix editor itself
 *  (`routes/rbac-matrix.ts`) — and deliberately so. Two reasons, both about
 *  the editor being the thing that controls its own lock:
 *
 *  1. **Lockout.** If the editor were gated by the matrix it edits, saving
 *     `admin: ''` for `owner` would be irreversible: no role would hold `e` on
 *     `admin` any more, so no one could ever undo it. Not a hypothetical — it
 *     is one checkbox on the RolesPermissions screen. Static authority means
 *     `owner`/`superadmin` can always get back in.
 *  2. **Escalation.** Otherwise one write that grants `admin: vcedax` to a
 *     lesser role hands that role permanent control of every other grant in
 *     the tenant. Keeping the gate static bounds matrix authority to the roles
 *     that shipped with it.
 *
 *  So matrix rows govern all other authorization, and `PERMS` alone governs
 *  who may write matrix rows. `tests/rbac-matrix-enforcement.test.ts` pins
 *  both halves, including that an override cannot widen access to the editor. */
export function requireStaticPermission(
  principal: Principal,
  module: ModuleId | string,
  action: GrantAction,
): void {
  if (!granted(module, action, principal.role)) {
    throw grantRefused(principal.role, action, module)
  }
}

/** Throws unless `principal` may approve `amountHalalas` on `module`.
 *
 *  Above the ceiling the answer is *escalate*, not *deny outright* — the
 *  message says so, because a screen that only says "forbidden" sends the user
 *  to ask an administrator for a permission that would not help. Without the
 *  `a` grant at all it really is a refusal, and the message says that instead. */
export function requireApproval(
  principal: Principal,
  amountHalalas?: number,
  module: ModuleId | string = 'approvals',
): void {
  const decision = approvalDecision(principal.role, amountHalalas, module, principal.permissionMatrix)
  if (decision.allowed) return
  if (decision.reason === 'authority') {
    throw grantRefused(principal.role, 'a', module, decision.message)
  }
  throw approvalRequired(
    decision.message ?? "That amount is above this role's approval ceiling.",
    decision.messages,
  )
}

export function mayApprove(
  principal: Principal,
  amountHalalas?: number,
  module: ModuleId | string = 'approvals',
): boolean {
  return canApprove(principal.role, amountHalalas, module, principal.permissionMatrix)
}

/** The Arabic half of `checkSelfApproval`'s message. */
const SELF_APPROVAL_AR = 'لا يمكن لمن أنشأ هذا الطلب أن يعتمده أيضًا. يجب أن يعتمده شخص آخر.'

/** Segregation of duties: the person who raised something may not approve it.
 *
 *  This is the *submitter* half of the control, answerable from a column on the
 *  record. The general form — "whoever performed activity A on this record may
 *  not perform its counterpart" — needs the audit trail and lives in `./sod.ts`. */
export function requireDifferentApprover(
  principal: Principal,
  submittedByUserId: string | null,
): void {
  const failure = checkSelfApproval({
    actorUserId: principal.userId,
    submittedByUserId,
  })
  if (failure) throw forbidden({ en: failure.message, ar: SELF_APPROVAL_AR })
}

/** What decides whether a role is given a field: a named `FIELD_RULES` entry,
 *  or a grant the caller must hold in this organization's own matrix. */
export type FieldGate =
  | { ruleField: string; needs?: never; needsAny?: never }
  | { needs: { module: ModuleId; action: GrantAction }; ruleField?: never; needsAny?: never }
  /** Any one of these `module:action` grants is enough. */
  | { needsAny: readonly `${ModuleId}:${GrantAction}`[]; ruleField?: never; needs?: never }

export type RedactionRule = FieldGate & { rowKeys: readonly string[] }

/** Whether the principal holds at least one of the `module:action` grants. */
export function holdsAny(principal: Principal, grants: readonly `${ModuleId}:${GrantAction}`[]): boolean {
  return grants.some((grant) => {
    const [module, action] = grant.split(':') as [ModuleId, GrantAction]
    return hasPermission(principal, module, action)
  })
}

export function withheld(principal: Principal, gate: FieldGate): boolean {
  if (gate.needsAny) return !holdsAny(principal, gate.needsAny)
  return gate.needs
    ? !hasPermission(principal, gate.needs.module, gate.needs.action)
    : fieldHidden(gate.ruleField, principal.role)
}

/** Redactions that apply to **every** presented row, whatever collection it
 *  came from.
 *
 *  F-005. The keys a pay figure or a branch P&L figure arrives under are
 *  redacted globally rather than per collection, so a new payload carrying
 *  `salaryHalalas` or `netProfitHalalas` is covered without anyone wiring it
 *  up. "Employee salary" is live: it hides pay from the `manager`, who holds
 *  `hr:v` (D-1, option B). "Branch P&L" hides only from roles the module gate
 *  already turns away, so it is **defence in depth, not working redaction**,
 *  and is recorded as such in `DEFENCE_IN_DEPTH_FIELDS` below and in
 *  `app/src/data/rbac.ts`. `tests/authz-fields.test.ts` fails if a collection
 *  emits one of these keys, so the coverage cannot rot quietly either.
 */
export const GLOBAL_REDACTIONS: readonly RedactionRule[] = [
  {
    ruleField: 'Employee salary',
    rowKeys: [
      'salary',
      'salaryHalalas',
      'basicSalaryHalalas',
      'grossPayHalalas',
      'netPayHalalas',
      'allowancesHalalas',
      'deductionsHalalas',
    ],
  },
  {
    ruleField: 'Branch P&L',
    rowKeys: [
      'branchPnl',
      'branchProfitHalalas',
      'grossProfitHalalas',
      'netProfitHalalas',
      'operatingProfitHalalas',
      'ebitdaHalalas',
    ],
  },
]

/** The global rules that guard nothing today, named so nobody counts them as
 *  redaction that works. */
export const DEFENCE_IN_DEPTH_FIELDS: readonly string[] = ['Branch P&L']

/** Field-level redaction. Applied on the way out, so a redacted field is never
 *  serialised — hiding it in CSS would still have put it on the wire. */
export function redact<T extends Record<string, unknown>>(
  principal: Principal,
  row: T,
  rules: readonly RedactionRule[] = [],
): T {
  let result = row
  for (const rule of [...rules, ...GLOBAL_REDACTIONS]) {
    if (!withheld(principal, rule)) continue
    for (const key of rule.rowKeys) {
      if (!(key in result)) continue
      if (result === row) result = { ...row }
      ;(result as Record<string, unknown>)[key] = null
    }
  }
  return result
}
