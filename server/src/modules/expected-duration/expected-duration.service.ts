/** Expected duration on a job card, and the comeback link (CC-02): the
 *  per-garage role gate on assigning (D-094), the prefill the assigning screen
 *  offers, and linking a second visit to the job it redoes.
 *
 *  `assertMayAssign` and `expectedDurationFor` are also what the assign path in
 *  `routes/workshop.ts` hands the workshop service, so the number the screen
 *  prefilled and the number an omitted duration auto-fills to come from one
 *  place. Queries live in `expected-duration.repository.ts`; the grants
 *  (`jobcards:v`, `jobcards:e`) are checked by the route.
 *
 *  The arithmetic is `suggestedExpectedMinutes`/`medianMinutes` in
 *  `@salis/contract/rules` — the same module the leaderboard divides with, and
 *  the only place either formula is written.
 */
import { expectedDurationAdvice, isOwnWorkScope, type ExpectedSource, type RoleId } from '@salis/contract'
import { SUGGESTION_MIN_SAMPLES, suggestedExpectedMinutes } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { readOrgDecision } from '../../services/org-decisions'
import * as repo from './expected-duration.repository'
import type { JobCardRow } from './expected-duration.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The garage's answer to "who may assign a job and set its expected
 *  duration?" (D-094), or `null` when it has not answered.
 *
 *  `null` is not a default: it means the decision is open, and the caller then
 *  behaves exactly as it did before CC-02 — `jobcards:e` alone governs. A
 *  silent default of "everyone" would be a least-privilege claim nobody made,
 *  and "owner only" would break every garage on upgrade. */
async function readAssignRoles(tx: Tx, orgId: string): Promise<RoleId[] | null> {
  return readOrgDecision(tx, orgId, 'workshop.expectedDurationRoles')
}

/** Whether `principal`'s role is allowed to assign, given the garage's list.
 *  No role bypasses the list, including `owner`: an owner who leaves
 *  themselves off it has not locked themselves out — they hold `settings:e`
 *  and can change the list — whereas a bypass would make the setting
 *  decorative for the one role most likely to be audited. */
function roleMayAssign(role: RoleId, allowed: readonly RoleId[] | null): boolean {
  return allowed === null || allowed.includes(role)
}

/** Enforces the role gate on the assign path, and nothing else: it throws or it
 *  returns. The list itself is read with `readAssignRoles` where a caller needs
 *  to show it. */
export async function assertMayAssign(tx: Tx, principal: Principal): Promise<void> {
  const allowed = await readAssignRoles(tx, principal.orgId)
  if (!roleMayAssign(principal.role, allowed)) {
    throw forbidden({
      en: 'This workshop restricts who may assign a job card and set its expected duration, and your role is not on that list.',
      ar: 'تحدّد هذه الورشة من يحق له إسناد بطاقة العمل وتحديد مدتها المتوقعة، ودورك ليس منهم.',
    })
  }
}

/** The standard job time for a service, or `null` when no active canned job
 *  declares one. */
async function readStandardMinutes(tx: Tx, service: string): Promise<number | null> {
  const row = await repo.findStandardMinutes(tx, service)
  return row?.standardMinutes ?? null
}

/** The net times of this garage's completed jobs of one service, one entry per
 *  job card. */
async function readNetMinutesHistory(tx: Tx, service: string): Promise<number[]> {
  const rows = await repo.listNetMinutesPerJob(tx, service)
  return rows.map((row) => Number(row.net))
}

/** What the garage would prefill an expected duration with, and why.
 *
 *  Auto-fill is the garage's decision (D-095). Switched on, the suggestion
 *  wins where there is one, because that is what switching it on asks for;
 *  switched off or unconfigured, the canned job's standard time is offered and
 *  the suggestion is still reported beside it so the garage can see what its
 *  own history says before deciding. Null prefill means "nobody has stated a
 *  duration for this work yet" — the screen asks for one rather than guessing. */
function resolvePrefill(input: {
  standardMinutes: number | null
  suggestedMinutes: number | null
  autoFill: boolean | null
}): { prefill: number | null; prefillSource: ExpectedSource | null } {
  if (input.autoFill === true && input.suggestedMinutes !== null) {
    return { prefill: input.suggestedMinutes, prefillSource: 'suggested' }
  }
  if (input.standardMinutes !== null) {
    return { prefill: input.standardMinutes, prefillSource: 'standard' }
  }
  return { prefill: null, prefillSource: null }
}

/** Everything the assign path and the advice route both need about one
 *  service's expected duration. One function, so the number the screen
 *  prefilled and the number an omitted duration auto-fills to are the same
 *  number computed the same way. */
export async function expectedDurationFor(
  tx: Tx,
  principal: Principal,
  service: string,
): Promise<{
  standardMinutes: number | null
  suggestedMinutes: number | null
  sampleCount: number
  autoFill: boolean | null
  prefill: number | null
  prefillSource: ExpectedSource | null
}> {
  const [standardMinutes, history, autoFill] = await Promise.all([
    readStandardMinutes(tx, service),
    readNetMinutesHistory(tx, service),
    readOrgDecision(tx, principal.orgId, 'workshop.expectedDurationAutoFill'),
  ])
  const suggestedMinutes = suggestedExpectedMinutes(history)
  return {
    standardMinutes,
    suggestedMinutes,
    sampleCount: history.length,
    autoFill,
    ...resolvePrefill({ standardMinutes, suggestedMinutes, autoFill }),
  }
}

async function loadJobCard(tx: Tx, ref: string): Promise<JobCardRow> {
  const row = await repo.findJobCardByRef(tx, ref)
  if (!row) throw notFound('Job card')
  return row
}

/** The prefill and the two sources behind it for one job card. `mayAssign`
 *  tells the screen whether to offer the field at all; the route that writes
 *  it is still the boundary. */
export async function adviceForJob(tx: Tx, principal: Principal, ref: string) {
  const job = await loadJobCard(tx, ref)
  const [advice, allowedRoles] = await Promise.all([
    expectedDurationFor(tx, principal, job.service),
    readAssignRoles(tx, principal.orgId),
  ])
  return expectedDurationAdvice.parse({
    service: job.service,
    standardMinutes: advice.standardMinutes,
    suggestedMinutes: advice.suggestedMinutes,
    sampleCount: advice.sampleCount,
    minSamples: SUGGESTION_MIN_SAMPLES,
    autoFill: advice.autoFill,
    prefill: advice.prefill,
    prefillSource: advice.prefillSource,
    mayAssign: !isOwnWorkScope(principal.scope) && roleMayAssign(principal.role, allowedRoles),
    allowedRoles,
  })
}

/** Links job card `ref` as the comeback of `target`, or unlinks it with `null`.
 *
 *  The target is resolved under the caller's own RLS context, so a job card
 *  in another organization reads as absent — 404, never 403, because a 403
 *  would confirm the record exists, which is the fact isolation protects.
 *  `null` unlinks a link made in error; the audit row keeps both ends. */
export async function linkComeback(
  tx: Tx,
  principal: Principal,
  ref: string,
  target: string | null,
  meta: AuditMeta = {},
): Promise<JobCardRow> {
  const before = await loadJobCard(tx, ref)

  if (target !== null) {
    if (target === before.id) {
      throw ruleViolated('A job card cannot be the comeback for itself.', 'redoesJobCardId')
    }
    /* Existence is checked here as well as by the FK so the caller gets
     * "no such job card" instead of a foreign-key violation — and because
     * the FK cannot tell a row in another tenant from a row that is not
     * there, while RLS can. */
    const original = await repo.findLiveJobCardId(tx, target)
    if (!original) throw notFound('Job card')
  }

  const after = await repo.updateRedoesJobCard(tx, before.id, before.version, target, principal.userId)
  if (!after) throw conflict('This job changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    /* An `update` of the job card, not an action of its own: linking a
     * comeback changes one column, and the before/after payload below says
     * which. A new `AuditAction` name would also need the audit table's
     * own CHECK widened, for no more information than this carries. */
    action: 'update',
    entity: 'job_card',
    entityId: after.id,
    before: { redoesJobCardId: before.redoesJobCardId },
    after: { redoesJobCardId: after.redoesJobCardId },
    ...meta,
  })
  return after
}
