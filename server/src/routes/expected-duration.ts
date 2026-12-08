/** Expected duration on a job card, and the comeback link behind the rework
 *  and quality KPIs (CC-02, checklist W3).
 *
 *  Three things live here:
 *
 *   - `assertMayAssign` — the per-garage role gate (D-094) the assign route in
 *     `workshop.ts` calls. It is here rather than there so CC-02 adds two
 *     lines to that file instead of a block.
 *   - `GET /jobs/:id/expected-duration` — what the assigning screen prefills
 *     with: the canned job's standard time, the garage's own median net time,
 *     and which of the two (if either) auto-fills.
 *   - `PUT /jobs/:id/comeback` — links a second visit to the job it redoes.
 *
 *  ─── The suggestion is the garage's own history, not a benchmark ──────────
 *
 *  After at least three completed jobs of the same service, the median of
 *  their CC-01 net times is offered. A median, not a mean: one job that waited
 *  overnight for a part would drag a mean into a duration nobody should be
 *  held to — and if that pause was rejected it is *inside* the net time by
 *  CC-01's rule, so the outlier is real and the median is what ignores it.
 *  Below three samples no number is produced, and the response says how many
 *  more jobs are needed rather than offering the median of one job as history.
 *
 *  The arithmetic is `suggestedExpectedMinutes`/`medianMinutes` in
 *  `@salis/contract/rules` — the same module the leaderboard divides with, and
 *  the only place either formula is written.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  expectedDurationAdvice,
  jobComebackBody,
  type ExpectedSource,
  type RoleId,
} from '@salis/contract'
import { SUGGESTION_MIN_SAMPLES, suggestedExpectedMinutes } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { cannedJobs, jobCards, jobTimeEntries } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { withTenant } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { collectionByKey } from '../registry'
import { presentRow, type RouteDeps } from './collections'
import { readOrgDecision } from '../services/org-decisions'

function def() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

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
    throw forbidden(
      'This workshop restricts who may assign a job card and set its expected duration, and your role is not on that list.',
    )
  }
}

/** The standard job time for a service: the `standard_minutes` of the active
 *  canned job that declares itself the garage's standard bundle for it.
 *
 *  At most one row can match (`canned_jobs_standard_service_idx`), so this is
 *  a lookup and not a choice. Read under the caller's own RLS context, so a
 *  branch-scoped package another branch owns is simply not there. */
async function readStandardMinutes(tx: Tx, service: string): Promise<number | null> {
  const [row] = await tx
    .select({ standardMinutes: cannedJobs.standardMinutes })
    .from(cannedJobs)
    .where(
      and(
        eq(cannedJobs.service, service),
        eq(cannedJobs.active, true),
        isNull(cannedJobs.deletedAt),
        sql`${cannedJobs.standardMinutes} is not null`,
      ),
    )
    .limit(1)
  return row?.standardMinutes ?? null
}

/** The net times of this garage's completed jobs of one service, one entry per
 *  job card.
 *
 *  Summed per job because a job can be timed more than once (a technician
 *  stops and later starts a new timer on it — CC-01 never reopens a stopped
 *  one), and the suggestion is about how long the *job* took. Only stopped
 *  timers with a recorded `net_minutes` count: a running timer has no net time
 *  yet, and treating it as zero would pull every suggestion down. */
async function readNetMinutesHistory(tx: Tx, service: string): Promise<number[]> {
  const rows = (await tx.execute(sql`
    select coalesce(sum(${jobTimeEntries.netMinutes}), 0)::int as net
    from ${jobCards}
    join ${jobTimeEntries}
      on ${jobTimeEntries.jobCardId} = ${jobCards.id} and ${jobTimeEntries.orgId} = ${jobCards.orgId}
    where ${jobCards.deletedAt} is null
      and ${jobTimeEntries.deletedAt} is null
      and ${jobCards.service} = ${service}
      and ${jobCards.status} in ('completed', 'delivered')
      and ${jobTimeEntries.status} = 'stopped'
      and ${jobTimeEntries.netMinutes} is not null
    group by ${jobCards.id}
    having coalesce(sum(${jobTimeEntries.netMinutes}), 0) > 0
  `)) as unknown as { net: number | string }[]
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

async function loadJobCard(tx: Tx, ref: string) {
  const [row] = await tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${ref} or ${jobCards.code} = ${ref})`))
    .limit(1)
  if (!row) throw notFound('Job card')
  return row
}

export function registerExpectedDurationRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /** `GET /jobs/:id/expected-duration` — the prefill and the two sources
   *  behind it. A read of the job card, so `jobcards:v`; `mayAssign` tells the
   *  screen whether to offer the field at all, and the route that writes it is
   *  still the boundary. */
  app.get('/jobs/:id/expected-duration', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const job = await loadJobCard(tx, id)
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
        mayAssign: roleMayAssign(principal.role, allowedRoles),
        allowedRoles,
      })
    })
  })

  /** `PUT /jobs/:id/comeback` — this job card redoes that one.
   *
   *  An edit of the job card (`jobcards:e`), not an approval: recording that a
   *  car came back is a clerical fact, and gating it on an approval would make
   *  the rework figure depend on somebody being available to approve bad news.
   *
   *  The target is resolved under the caller's own RLS context, so a job card
   *  in another organization reads as absent — 404, never 403, because a 403
   *  would confirm the record exists, which is the fact isolation protects.
   *  `null` unlinks a link made in error; the audit row keeps both ends. */
  app.put('/jobs/:id/comeback', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = jobComebackBody.safeParse(request.body)
    if (!parsed.success) {
      throw badRequest('Expected { redoesJobCardId } — a job card id, or null to unlink.', 'redoesJobCardId')
    }
    const { id } = request.params as { id: string }
    const target = parsed.data.redoesJobCardId

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadJobCard(tx, id)

      if (target !== null) {
        if (target === before.id) {
          throw ruleViolated('A job card cannot be the comeback for itself.', 'redoesJobCardId')
        }
        /* Existence is checked here as well as by the FK so the caller gets
         * "no such job card" instead of a foreign-key violation — and because
         * the FK cannot tell a row in another tenant from a row that is not
         * there, while RLS can. */
        const [original] = await tx
          .select({ id: jobCards.id })
          .from(jobCards)
          .where(and(eq(jobCards.id, target), isNull(jobCards.deletedAt)))
          .limit(1)
        if (!original) throw notFound('Job card')
      }

      const [after] = await tx
        .update(jobCards)
        .set({ redoesJobCardId: target, updatedBy: principal.userId })
        .where(and(eq(jobCards.id, before.id), eq(jobCards.version, before.version)))
        .returning()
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
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })
}