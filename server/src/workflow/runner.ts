/** The workflow runner (V5-09) — what walks a `workflow_builder` definition.
 *
 *  0083 recorded definitions and said plainly that nothing ran them:
 *  `run_count` "stays 0 until a runner exists to increment it". This is that
 *  runner, and it is deliberately the smallest thing that can honestly be
 *  called one: an ordered chain of approval steps, each decided by a named
 *  role, over a subject that already has an approve and a reject route.
 *
 *  ### What it adds, and what it does not take away
 *
 *  A chain says *who must decide, and in what order*. It does not grant
 *  authority. Every step still passes the three checks the single-step
 *  approval already enforced, in the same order:
 *
 *    1. the module's `a` grant (the route's own `requirePermission`),
 *    2. the role's SAR ceiling against the subject's amount,
 *    3. the raiser never approves their own request.
 *
 *  So a chain can only ever make approval *harder*. A step naming a role that
 *  could not approve the amount alone cannot approve it as part of a chain
 *  either — it is refused at that step, by the same ceiling, with the same
 *  error. That is why there is no ceiling field on a step: a second ceiling
 *  beside the role's own is a second answer to one question.
 *
 *  ### Opt-in, per organization
 *
 *  With no `active` definition for a subject kind, `startRun` returns null and
 *  nothing else here is reached: approval behaves exactly as it did before
 *  this file existed. An organization that has not drawn a chain is not given
 *  one. This is what keeps the change safe to land — the default path is
 *  byte-for-byte the old path.
 *
 *  ### Why the snapshot
 *
 *  A run copies the chain it started on into `steps_snapshot`, and the
 *  subject's amount into `amount_halalas`. Editing the definition afterwards
 *  must not rewrite what a half-decided run is walking: inserting a step
 *  mid-run would otherwise un-approve a requisition that had already cleared
 *  the chain, and raising the amount would re-judge a ceiling that was already
 *  applied. The definition is configuration; a run is a record.
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  parseWorkflowSteps,
  workflowRunView,
  workflowSubjectKind,
  type WorkflowRunView,
  type WorkflowStep,
  type WorkflowSubjectKind,
} from '@salis/contract'
import type { ModuleId, RoleId } from '@salis/contract'
import { workflowBuilder, workflowRunSteps, workflowRuns } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { conflict, forbidden, ruleViolated } from '../http/errors'
import { granted, requireApproval, requireDifferentApprover } from '../security/permissions'

type RunRow = typeof workflowRuns.$inferSelect
type StepRow = typeof workflowRunSteps.$inferSelect

/** A run and its steps, as every caller here wants them. */
export interface RunView {
  run: RunRow
  steps: StepRow[]
}

/* The presented shape is `workflowRunView` in @salis/contract — not restated
 * here. The contract's docstring says the server builds it, and typing the
 * function as it is what makes that true: a local interface with
 * `status: string` would drift from the enum the moment a status is added. */

export function presentRun(view: RunView): WorkflowRunView {
  const { run, steps } = view
  /* Parsed, not cast. `status` and `decision` are `varchar` in the database,
   * so the driver hands back `string`; narrowing them with `as` would make the
   * enum decorative and let a value the CHECKs do not know about through to a
   * client. 0124's CHECKs mean a parse failure is a broken row rather than a
   * business state, so it throws — the same choice `currentStepOf` makes. */
  return workflowRunView.parse({
    id: run.id,
    workflowId: run.workflowId,
    status: run.status,
    pending: run.status === 'running',
    stepCount: run.stepCount,
    currentStepNumber: Math.min(run.currentStep + 1, run.stepCount),
    steps: steps.map((s) => ({
      index: s.stepIndex,
      key: s.stepKey,
      title: s.stepTitle,
      approverRole: s.approverRole,
      decision: s.decision,
      decidedBy: s.decidedBy ?? null,
      decidedAt: s.decidedAt ? new Date(s.decidedAt).toISOString() : null,
      reason: s.reason ?? null,
    })),
  })
}

/** The organization's active definition for a subject kind, or null.
 *
 *  Null covers three different situations, and the distinction matters to the
 *  caller only in that all three mean "no chain": no definition is active, the
 *  active one's `steps` are not an approval chain this runner can walk, or the
 *  tenant cannot see it under RLS. The second is reported through
 *  `activeChainProblem` so a screen can say the chain is unreadable rather
 *  than implying none was drawn. */
/** The organization's active row for a subject kind, whether or not the runner
 *  can read its steps. One loader for both readers below: they ask different
 *  questions of the same row, and two copies of this WHERE clause would be two
 *  definitions of "the active chain". */
async function activeRow(
  tx: Tx,
  subjectKind: WorkflowSubjectKind,
  orgId: string,
): Promise<{ id: string; title: string; steps: unknown } | null> {
  const [row] = await tx
    .select({ id: workflowBuilder.id, title: workflowBuilder.title, steps: workflowBuilder.steps })
    .from(workflowBuilder)
    .where(
      and(
        /* Explicit, not left to RLS. `p_tenant` is `app_scope() = 'platform'
         * OR org_id = app_org()`, so a platform-scoped principal sees every
         * organization's definitions — and this query takes `limit(1)` with no
         * ordering, so it would pick an arbitrary one and run another
         * organization's approval chain against this requisition. The subject
         * names the organization whose policy applies; nothing else does.
         * Reported as a Major by CodeRabbit review on this PR. */
        eq(workflowBuilder.orgId, orgId),
        isNull(workflowBuilder.deletedAt),
        eq(workflowBuilder.status, 'active'),
        eq(workflowBuilder.appliesTo, subjectKind),
      ),
    )
    .limit(1)
  return row ?? null
}

async function activeDefinition(
  tx: Tx,
  subjectKind: WorkflowSubjectKind,
  orgId: string,
): Promise<{ id: string; steps: WorkflowStep[] } | null> {
  const row = await activeRow(tx, subjectKind, orgId)
  if (!row) return null
  const parsed = parseWorkflowSteps(row.steps)
  /* An active definition the runner cannot read does not run. Refusing here —
   * rather than walking the steps it does recognise — is the difference
   * between "this chain is not executable" and a chain that approves early
   * because the step it could not parse was dropped. */
  if (!parsed.ok) return null
  return { id: row.id, steps: parsed.steps }
}

/** Why the active definition is not runnable, for a caller that wants to say
 *  so out loud. Null when there is no active definition at all, or when the
 *  active one is fine. */
export async function activeChainProblem(
  tx: Tx,
  subjectKind: WorkflowSubjectKind,
  orgId: string,
): Promise<string | null> {
  const row = await activeRow(tx, subjectKind, orgId)
  if (!row) return null
  const parsed = parseWorkflowSteps(row.steps)
  return parsed.ok ? null : `"${row.title}" is active but its steps are not an approval chain: ${parsed.reason}`
}

/** The run currently deciding a subject, with its steps, or null.
 *
 *  `orgId` is the subject's own organization, and it is in the predicate
 *  rather than left to RLS for two reasons. The boundary one: `p_tenant` is
 *  `app_scope() = 'platform' OR org_id = app_org()`, so a platform-scoped
 *  reader is not narrowed by the policy at all. The one that actually bites:
 *  both indexes on `workflow_runs` lead with `org_id`
 *  (`workflow_runs_subject_idx`, `workflow_runs_live_subject_idx`), so
 *  omitting it skips the leading column and the planner falls back to a scan.
 *  Measured on 50k runs as the app role, `runsForSubject` below was a
 *  sequential scan at 12.3 ms and 2,942 buffers; with the predicate it is an
 *  index scan at 0.118 ms and 6 buffers. RLS stays the boundary — this is a
 *  predicate added beside it, never instead of it. */
export async function liveRun(
  tx: Tx,
  subjectKind: WorkflowSubjectKind,
  subjectId: string,
  orgId: string,
  opts: { forUpdate?: boolean } = {},
): Promise<RunView | null> {
  const base = tx
    .select()
    .from(workflowRuns)
    .where(
      and(
        eq(workflowRuns.orgId, orgId),
        isNull(workflowRuns.deletedAt),
        eq(workflowRuns.subjectKind, subjectKind),
        eq(workflowRuns.subjectId, subjectId),
        eq(workflowRuns.status, 'running'),
      ),
    )
    .limit(1)
  const [run] = opts.forUpdate ? await base.for('update') : await base
  if (!run) return null
  return { run, steps: await stepsOf(tx, run.id, orgId) }
}

/** The live runs for many subjects at once, keyed by subject id.
 *
 *  The approval queue needs this: calling `liveRun` per row made two queries
 *  per pending requisition, so a queue of fifty cost a hundred round trips to
 *  answer one request. This is two, whatever the queue's length. Subjects with
 *  no live run are simply absent from the map, which is the common case while
 *  no organization has drawn a chain. */
export async function liveRunsFor(
  tx: Tx,
  subjectKind: WorkflowSubjectKind,
  subjectIds: readonly string[],
  orgId: string,
): Promise<Map<string, RunView>> {
  const out = new Map<string, RunView>()
  if (subjectIds.length === 0) return out

  const runs = await tx
    .select()
    .from(workflowRuns)
    .where(
      and(
        eq(workflowRuns.orgId, orgId),
        isNull(workflowRuns.deletedAt),
        eq(workflowRuns.subjectKind, subjectKind),
        eq(workflowRuns.status, 'running'),
        inArray(workflowRuns.subjectId, [...subjectIds]),
      ),
    )
  if (runs.length === 0) return out

  const steps = await tx
    .select()
    .from(workflowRunSteps)
    .where(
      and(
        eq(workflowRunSteps.orgId, orgId),
        isNull(workflowRunSteps.deletedAt),
        inArray(
          workflowRunSteps.runId,
          runs.map((r) => r.id),
        ),
      ),
    )
    .orderBy(asc(workflowRunSteps.stepIndex))

  const byRun = new Map<string, StepRow[]>()
  for (const step of steps) {
    const bucket = byRun.get(step.runId) ?? []
    bucket.push(step)
    byRun.set(step.runId, bucket)
  }
  for (const run of runs) out.set(run.subjectId, { run, steps: byRun.get(run.id) ?? [] })
  return out
}

/** Every run for a subject in the order they ran, oldest first — the settled
 *  ones included, because "who approved this, and when" is the question a
 *  record exists to answer, and a history reads forwards. */
export async function runsForSubject(
  tx: Tx,
  subjectKind: WorkflowSubjectKind,
  subjectId: string,
  orgId: string,
): Promise<RunView[]> {
  const runs = await tx
    .select()
    .from(workflowRuns)
    .where(
      and(
        eq(workflowRuns.orgId, orgId),
        isNull(workflowRuns.deletedAt),
        eq(workflowRuns.subjectKind, subjectKind),
        eq(workflowRuns.subjectId, subjectId),
      ),
    )
    .orderBy(asc(workflowRuns.startedAt))
  if (runs.length === 0) return []

  /* One query for every run's steps rather than one per run. A subject
   * normally has a single run, so this is not the N+1 `liveRunsFor` exists to
   * kill — but the same shape, and the sibling helper's own comment argues
   * against writing it the other way. */
  const steps = await tx
    .select()
    .from(workflowRunSteps)
    .where(
      and(
        eq(workflowRunSteps.orgId, orgId),
        isNull(workflowRunSteps.deletedAt),
        inArray(
          workflowRunSteps.runId,
          runs.map((r) => r.id),
        ),
      ),
    )
    .orderBy(asc(workflowRunSteps.stepIndex))
  const byRun = new Map<string, StepRow[]>()
  for (const step of steps) {
    const bucket = byRun.get(step.runId) ?? []
    bucket.push(step)
    byRun.set(step.runId, bucket)
  }
  return runs.map((run) => ({ run, steps: byRun.get(run.id) ?? [] }))
}

async function stepsOf(tx: Tx, runId: string, orgId: string): Promise<StepRow[]> {
  return tx
    .select()
    .from(workflowRunSteps)
    .where(
      and(
        eq(workflowRunSteps.orgId, orgId),
        isNull(workflowRunSteps.deletedAt),
        eq(workflowRunSteps.runId, runId),
      ),
    )
    .orderBy(asc(workflowRunSteps.stepIndex))
}

export interface StartRunInput {
  subjectKind: WorkflowSubjectKind
  subjectId: string
  /** The subject's own organization. The run and its steps are stamped with
   *  this, never with the caller's: for a platform-scoped principal the two
   *  differ, and a run filed under the wrong organization is invisible to the
   *  tenant it belongs to and visible to one it does not. */
  orgId: string
  /** The subject's human code, copied onto the run. */
  subjectReference: string
  /** The subject's branch, so a branch-scoped approver sees the run for a
   *  requisition they can already see. */
  branchId: string | null
  /** What each step's ceiling is checked against, frozen at the start. */
  amountHalalas: number
}

/** Starts a run if the organization has an active, runnable chain for this
 *  subject kind; returns null if it has not, which is the unchanged path.
 *
 *  Called from the subject's submit route, inside its transaction, so the
 *  submission and the run it starts are one write. The partial unique index
 *  `workflow_runs_live_subject_idx` is what makes "at most one live run per
 *  subject" true under concurrency rather than only in this function. */
export async function startRun(
  tx: Tx,
  principal: Principal,
  input: StartRunInput,
): Promise<RunView | null> {
  const definition = await activeDefinition(tx, input.subjectKind, input.orgId)
  if (!definition) return null

  const runId = ulid()
  const [run] = await tx
    .insert(workflowRuns)
    .values({
      id: runId,
      orgId: input.orgId,
      branchId: input.branchId,
      workflowId: definition.id,
      subjectKind: input.subjectKind,
      subjectId: input.subjectId,
      subjectReference: input.subjectReference,
      stepsSnapshot: definition.steps,
      stepCount: definition.steps.length,
      currentStep: 0,
      status: 'running',
      amountHalalas: input.amountHalalas,
      startedBy: principal.userId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!run) throw new Error('workflow run insert returned nothing')

  /* The whole chain is written now, pending, so it is visible in full from the
   * first moment rather than appearing a step at a time. */
  await tx.insert(workflowRunSteps).values(
    definition.steps.map((step, index) => ({
      id: ulid(),
      orgId: input.orgId,
      branchId: input.branchId,
      runId,
      stepIndex: index,
      stepKey: step.key,
      stepTitle: step.title,
      approverRole: step.approverRole,
      decision: 'pending' as const,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )

  /* `run_count` becomes a real figure here. Incremented rather than recounted
   * so it survives a run row being removed, and because a count(*) over runs
   * would be a different number — how many runs still exist, not how many
   * times the workflow has been started. */
  await tx
    .update(workflowBuilder)
    .set({ runCount: sql`${workflowBuilder.runCount} + 1`, updatedBy: principal.userId })
    .where(eq(workflowBuilder.id, definition.id))

  return { run, steps: await stepsOf(tx, runId, input.orgId) }
}

/** What approving one step did. `finished` true means the chain is complete
 *  and the caller should settle the subject — the runner never writes the
 *  subject's own status, because the subject's route owns its lifecycle and
 *  its audit row. */
export interface StepOutcome {
  view: RunView
  finished: boolean
}

/** Decides the current step as approved.
 *
 *  Refuses, before writing anything:
 *   - a caller whose role is not the one this step names (403);
 *   - an amount above that role's ceiling, and a caller who raised the subject
 *     (the same two checks, from the same helpers, as the single-step path);
 *   - a run that is not running (409).
 */
export async function approveStep(
  tx: Tx,
  principal: Principal,
  view: RunView,
  module: ModuleId,
  reason: string | null,
): Promise<StepOutcome> {
  const { run } = view
  if (run.status !== 'running') throw conflict('This approval chain is already settled.')

  const step = currentStepOf(view)
  requireCurrentApprover(principal, step)
  requireUndecidedBy(principal, view, step)

  /* The same authority as a single-step approval, against the amount the run
   * froze at the start, in the same order the estimate and requisition
   * approvals use: ceiling, then segregation of duties. */
  requireApproval(principal, run.amountHalalas, module)
  requireDifferentApprover(principal, run.startedBy)

  await tx
    .update(workflowRunSteps)
    .set({
      decision: 'approved',
      decidedBy: principal.userId,
      decidedAt: sql`now()`,
      reason,
      updatedBy: principal.userId,
    })
    .where(eq(workflowRunSteps.id, step.id))

  const next = run.currentStep + 1
  const finished = next >= run.stepCount
  const [after] = await tx
    .update(workflowRuns)
    .set({
      currentStep: next,
      ...(finished
        ? { status: 'approved' as const, settledAt: sql`now()` as unknown as Date }
        : {}),
      updatedBy: principal.userId,
    })
    .where(and(eq(workflowRuns.id, run.id), eq(workflowRuns.version, run.version)))
    .returning()
  if (!after) throw conflict('This approval chain changed since you loaded it.')

  return { view: { run: after, steps: await stepsOf(tx, after.id, after.orgId) }, finished }
}

/** Rejects the run at its current step. The remaining steps become `skipped` —
 *  decided by the run ending rather than by a person, so they carry a time and
 *  no decider — which keeps the chain readable as "rejected here, and these
 *  were never reached" instead of leaving them pending forever beside a
 *  settled run.
 *
 *  One rejection ends the chain: a chain exists to add approvers, not to make
 *  a refusal need seconding.
 *
 *  Only the step's role is required here — deliberately no ceiling and no
 *  segregation-of-duties check. The single-step reject route enforces neither
 *  (it asks for `procurement:a` and a reason, nothing more), and a chain's job
 *  is to say *who* decides and *in what order*, not to change what a rejection
 *  costs. Adding a ceiling here would mean a junior approver could approve
 *  nothing and also refuse nothing, leaving a request stuck at their step with
 *  no move available to them; adding the submitter check would stop a raiser
 *  withdrawing their own request, which they can do today. Both would be new
 *  rules smuggled in behind a feature about ordering. If this organization
 *  wants a ceiling on refusals, that is a change to both paths at once.
 *
 *  `module` is therefore unused, and kept in the signature so the subject's
 *  route reads the same for both decisions and so adding a rule later does not
 *  change every caller. */
export async function rejectRun(
  tx: Tx,
  principal: Principal,
  view: RunView,
  _module: ModuleId,
  reason: string,
): Promise<RunView> {
  const { run } = view
  if (run.status !== 'running') throw conflict('This approval chain is already settled.')

  const step = currentStepOf(view)
  requireCurrentApprover(principal, step)

  await tx
    .update(workflowRunSteps)
    .set({
      decision: 'rejected',
      decidedBy: principal.userId,
      decidedAt: sql`now()`,
      reason,
      updatedBy: principal.userId,
    })
    .where(eq(workflowRunSteps.id, step.id))

  for (const later of view.steps) {
    if (later.stepIndex <= step.stepIndex) continue
    await tx
      .update(workflowRunSteps)
      .set({ decision: 'skipped', decidedAt: sql`now()`, updatedBy: principal.userId })
      .where(eq(workflowRunSteps.id, later.id))
  }

  const [after] = await tx
    .update(workflowRuns)
    .set({
      status: 'rejected',
      settledAt: sql`now()`,
      updatedBy: principal.userId,
    })
    .where(and(eq(workflowRuns.id, run.id), eq(workflowRuns.version, run.version)))
    .returning()
  if (!after) throw conflict('This approval chain changed since you loaded it.')

  return { run: after, steps: await stepsOf(tx, after.id, after.orgId) }
}

/** The step a running run is waiting on. A run whose `current_step` does not
 *  address a written step is a broken record rather than a business state —
 *  0124's CHECK and unique index make it unreachable — so this throws rather
 *  than inventing a step to decide. */
function currentStepOf(view: RunView): StepRow {
  const step = view.steps.find((s) => s.stepIndex === view.run.currentStep)
  if (!step) {
    throw new Error(
      `workflow run ${view.run.id} is at step ${view.run.currentStep} but has no such step row`,
    )
  }
  return step
}

/** One person may not stand in for two signatures of the same chain.
 *
 *  A step names a role, not a person, and `workflowSteps` requires unique step
 *  keys but says nothing about repeated roles — so a chain of two `accountant`
 *  steps was satisfiable by one accountant clicking twice. The run then
 *  settled `approved` with the same name on both steps, and a two-step chain
 *  gave exactly the control a one-step chain gives while appearing to give
 *  more. That "appears to do something it does not" is this feature's
 *  recurring failure, and the reason the check is here rather than argued
 *  away. Reported as a Major (CWE-863) by CodeRabbit review on this PR.
 *
 *  It is enforced per run rather than per definition, so a chain naming one
 *  role twice is still legitimate — it asks for two *different* holders of
 *  that role, which is what an organization drawing it most likely meant. The
 *  cost is that such a chain cannot be completed where only one person holds
 *  the role; the refusal says so, which is better than a second signature
 *  that is the first one again. */
function requireUndecidedBy(principal: Principal, view: RunView, step: StepRow): void {
  const already = view.steps.find(
    (s) => s.stepIndex < step.stepIndex && s.decidedBy === principal.userId,
  )
  if (already) {
    const en =
      `You already decided "${already.stepTitle}" on this request. Another holder of the ` +
      `${step.approverRole} role has to decide "${step.stepTitle}".`
    throw forbidden({
      en,
      ar:
        `سبق أن اتخذت القرار في «${already.stepTitle}» لهذا الطلب. ` +
        `يجب أن يتخذ القرار في «${step.stepTitle}» شخص آخر يحمل الدور المطلوب.`,
    })
  }
}

function requireCurrentApprover(principal: Principal, step: StepRow): void {
  if (principal.role !== (step.approverRole as RoleId)) {
    throw forbidden({
      en: `"${step.stepTitle}" is decided by the ${step.approverRole} role, not ${principal.role}.`,
      ar: `القرار في «${step.stepTitle}» يعود إلى دور آخر غير دورك.`,
    })
  }
}

/** The caller's standing on a run's current step, for a queue that has to say
 *  whether the button will work before it is pressed. Mirrors what
 *  `approveStep` enforces, so the two cannot disagree (F-002) — a queue that
 *  offers an approval the server then refuses is the bug this answers. */
export function stepStanding(
  principal: Principal,
  view: RunView,
): { isCurrentApprover: boolean; approverRole: string; stepTitle: string; stepNumber: number } {
  const step = view.steps.find((s) => s.stepIndex === view.run.currentStep) ?? null
  /* Holding the role is not enough: a caller who already signed an earlier
   * step of this run is refused by `approveStep`, so the queue must not offer
   * them the button either (F-002 — the queue's answer and the server's have
   * to be the same answer). */
  const alreadySigned =
    step != null &&
    view.steps.some((s) => s.stepIndex < step.stepIndex && s.decidedBy === principal.userId)
  return {
    isCurrentApprover: step != null && principal.role === step.approverRole && !alreadySigned,
    approverRole: step?.approverRole ?? '',
    stepTitle: step?.stepTitle ?? '',
    stepNumber: Math.min(view.run.currentStep + 1, view.run.stepCount),
  }
}

/** Which module's approval authority decides a subject kind's steps. A chain
 *  names *which* of the roles that may approve has to approve where, so the
 *  module here is the one the subject's own approve route gates on. */
export const MODULE_FOR_SUBJECT: Readonly<Record<WorkflowSubjectKind, ModuleId>> = {
  requisition: 'procurement',
}

/** Refuses a definition that cannot be activated: the runner must be able to
 *  walk it, it must say what it applies to, and every step must name a role
 *  that can actually decide it. Called by the writer when a definition is
 *  moved to `active`, or edited while active, so an unusable chain is refused
 *  at configuration time rather than discovered at the first submission.
 *
 *  The third check is the one that keeps a run from stranding its subject.
 *  A step naming a role without the subject module's `a` grant — `technician`,
 *  `qc`, `frontdesk` — is a dead end in both directions: the approve route
 *  refuses that role outright, and `requireCurrentApprover` refuses everyone
 *  who *does* hold approval authority, so the requisition can never leave
 *  `submitted` and nothing short of editing the tenant's permission matrix
 *  frees it. "A chain can only make approval harder" was the design claim;
 *  making it impossible is a different thing, and this is where it is caught.
 *  Reported as a P1 by Codex review on this PR.
 *
 *  `matrix` is the tenant's own RBAC matrix when the caller has one, so an
 *  organization that has granted a role approval authority of its own is
 *  judged on that rather than on the static defaults. It is a check at
 *  configuration time: a matrix edited afterwards can still strand a run, and
 *  that is a matrix change to notice, not something this can promise against. */
export function assertActivatable(
  row: { steps: unknown; appliesTo: string | null },
  matrix?: Readonly<Record<string, Readonly<Record<string, string>>>>,
): void {
  if (!row.appliesTo) {
    throw ruleViolated(
      'A workflow must say what it applies to before it can be activated.',
      'appliesTo',
    )
  }
  const parsed = parseWorkflowSteps(row.steps)
  if (!parsed.ok) {
    throw ruleViolated(
      `This workflow's steps are not an approval chain the runner can walk: ${parsed.reason}`,
      'steps',
    )
  }
  const kind = workflowSubjectKind.safeParse(row.appliesTo)
  if (!kind.success) {
    throw ruleViolated(`Nothing runs workflows for "${row.appliesTo}".`, 'appliesTo')
  }
  const module = MODULE_FOR_SUBJECT[kind.data]
  for (const step of parsed.steps) {
    if (!granted(module, 'a', step.approverRole, matrix)) {
      throw ruleViolated(
        `"${step.title}" names the ${step.approverRole} role, which cannot approve ${module} — ` +
          'a requisition on that step could never be decided. Name a role that holds approval ' +
          'authority, or grant it to this one first.',
        'steps',
      )
    }
  }
}
