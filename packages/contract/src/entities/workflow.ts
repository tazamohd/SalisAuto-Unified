/** Workflow definitions and the runs that walk them (V5-09,
 *  `drizzle/0083_workflow_builder.sql` and `drizzle/0124_workflow_runs.sql`).
 *
 *  `workflow_builder` has held definitions since 0083, with `steps` kept
 *  deliberately schemaless: "the canvas has no fixed step shape yet, and a
 *  shape invented here would refuse the designs the future flow produces".
 *  That reasoning still stands, so the column stays `jsonb` with no CHECK
 *  over its contents. What changes here is that one shape — an ordered
 *  approval chain — now has a runner behind it, and so is pinned:
 *
 *   - The **database** keeps accepting any design, as before. A canvas that
 *     stores something else is stored, listed and edited exactly as it is.
 *   - The **runner** only walks a definition whose `steps` parse as
 *     `workflowSteps` below, and refuses the rest by name rather than
 *     half-running them. A workflow it cannot read is a workflow that does
 *     not run, which is visible, instead of one that silently approves.
 *
 *  So this file does not describe every workflow the builder may hold. It
 *  describes the only kind anything executes today.
 *
 *  ### What a run is
 *
 *  One subject (today only a requisition) walking one definition's steps in
 *  order. Each step names the role that decides it; a step is decided by a
 *  caller holding that role, under the same authority the single-step
 *  approval already enforces — the module's `a` grant, the role's SAR ceiling
 *  against the subject's amount, and the raiser never approving their own
 *  request. The chain adds *who must decide, and in what order*; it removes
 *  none of those three checks.
 *
 *  A run is opt-in and per organization: with no `active` definition for a
 *  subject kind, nothing starts a run and approval behaves exactly as it did
 *  before this file existed. That is deliberate — the chain is an escalation
 *  an organization chooses, not a migration it is subjected to.
 */
import { z } from 'zod'
import { roleId } from '../rbac'

/** What a definition can be run against. A definition with no `appliesTo` is
 *  a drawing: it is stored and listed, and nothing ever starts a run from it.
 *  Only `requisition` exists because only the requisition approval has been
 *  wired to the runner; adding a kind means wiring that subject's approve and
 *  reject routes, not just widening this list. */
export const workflowSubjectKind = z.enum(['requisition'])
export type WorkflowSubjectKind = z.infer<typeof workflowSubjectKind>

/** `draft` → `active` → `archived`, as 0083 described it descriptively. Now
 *  that definitions take writes it is enforced: only an `active` definition
 *  starts runs, and only one per subject kind may be active at a time, so
 *  "which chain applied" is never ambiguous. */
export const workflowStatus = z.enum(['draft', 'active', 'archived'])
export type WorkflowStatus = z.infer<typeof workflowStatus>

/** One step of an approval chain.
 *
 *  `approverRole` is an RBAC role, not a named person: a chain written against
 *  people breaks when someone leaves, and this repository's authority already
 *  lives in roles and their ceilings. The role must still hold the subject
 *  module's `a` grant for the step to be decidable — this names *which* of the
 *  roles that may approve has to approve here, and never grants authority a
 *  role does not have. */
export const workflowStep = z
  .object({
    /** Stable within one definition; what a decision records, so renaming a
     *  step's title never rewrites history. */
    key: z.string().trim().min(1).max(40),
    title: z.string().trim().min(1).max(200),
    titleAr: z.string().trim().min(1).max(200).optional(),
    approverRole: roleId,
  })
  .strict()
export type WorkflowStep = z.infer<typeof workflowStep>

/** The chain, in the order it is walked. Capped at ten because a run records
 *  one row per step and a chain longer than that is a process problem rather
 *  than a configuration one. Keys must be unique: a decision is recorded
 *  against its step key, and two steps sharing one makes the record
 *  unreadable. */
export const workflowSteps = z
  .array(workflowStep)
  .min(1)
  .max(10)
  .refine((steps) => new Set(steps.map((s) => s.key)).size === steps.length, {
    message: 'Each step needs its own key.',
  })
export type WorkflowSteps = z.infer<typeof workflowSteps>

/** Whether a stored definition is one the runner can walk. Used by the runner
 *  before it starts a run, and by the API when it presents a definition, so a
 *  screen can say "this one does not run" rather than implying it does. */
export function parseWorkflowSteps(
  steps: unknown,
): { ok: true; steps: WorkflowSteps } | { ok: false; reason: string } {
  const parsed = workflowSteps.safeParse(steps)
  if (parsed.success) return { ok: true, steps: parsed.data }
  const issue = parsed.error.issues[0]
  const where = issue?.path.length ? ` at ${issue.path.join('.')}` : ''
  return { ok: false, reason: `${issue?.message ?? 'not an approval chain'}${where}` }
}

const definitionFields = {
  title: z.string().trim().min(1).max(200),
  nameAr: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  steps: workflowSteps,
  appliesTo: workflowSubjectKind.optional(),
}

/** A new definition is always a draft: `status` is not accepted here, because
 *  activating a chain is a decision about a live process, and it goes through
 *  the same edit that any other status change does.
 *
 *  Not `.strict()`, and not by oversight: these two go through the generic
 *  collection router, which reads the row's expected version from `_version`
 *  in the body (or the `if-match-version` header) *beside* the validated
 *  fields. A strict schema would refuse that key, so every optimistic-
 *  concurrency write would 400. The same reason `departmentCreate` and the
 *  other generic-collection schemas are plain objects. */
export const workflowCreate = z.object(definitionFields)
export type WorkflowCreate = z.infer<typeof workflowCreate>

/** No `version` field: it is server-owned, and the router refuses a body that
 *  names it outright (`rejectServerOwnedKeys`). The expected version travels
 *  as `_version` or the `if-match-version` header. */
export const workflowUpdate = z.object({
  title: definitionFields.title.optional(),
  nameAr: definitionFields.nameAr.nullable().optional(),
  description: definitionFields.description.nullable().optional(),
  steps: workflowSteps.optional(),
  appliesTo: workflowSubjectKind.nullable().optional(),
  status: workflowStatus.optional(),
})
export type WorkflowUpdate = z.infer<typeof workflowUpdate>

/** The definition state machine. Archiving is one-way: a chain that has run
 *  is history, and reviving it would make "which definition decided this run"
 *  depend on when the question is asked. */
export const WORKFLOW_TRANSITIONS: Readonly<Record<WorkflowStatus, readonly WorkflowStatus[]>> = {
  draft: ['active', 'archived'],
  active: ['draft', 'archived'],
  archived: [],
}

export function canWorkflowTransition(from: WorkflowStatus, to: WorkflowStatus): boolean {
  return WORKFLOW_TRANSITIONS[from].includes(to)
}

/** A run's own state. `running` is the only state in which a step can be
 *  decided; the other two are settled and keep the run as a record.
 *
 *  There is deliberately no `cancelled`. A run ends when its subject is
 *  decided, and the only wired subject cannot leave the state its run was
 *  started for: `REQUISITION_STATUS_TRANSITIONS` sends `submitted` to
 *  `approved` or `rejected` and nowhere else, so there is no return-to-draft
 *  to cancel a run for and no re-submission to start a second one. A status
 *  nothing can reach would read like a case that had been handled. Wiring a
 *  subject whose lifecycle *can* retract a submission means adding it then,
 *  together with the code that sets it. */
export const workflowRunStatus = z.enum(['running', 'approved', 'rejected'])
export type WorkflowRunStatus = z.infer<typeof workflowRunStatus>

/** What one step's record says happened. `pending` rows are written when the
 *  run starts, so the chain is visible in full — decided and not yet decided —
 *  from the moment it begins, rather than appearing a step at a time. */
export const workflowStepDecision = z.enum(['pending', 'approved', 'rejected', 'skipped'])
export type WorkflowStepDecision = z.infer<typeof workflowStepDecision>

/** One step of a run as the API presents it. */
export const workflowRunStepView = z.object({
  index: z.number().int().min(0),
  key: z.string(),
  title: z.string(),
  approverRole: z.string(),
  decision: workflowStepDecision,
  decidedBy: z.string().nullable(),
  decidedAt: z.string().nullable(),
  reason: z.string().nullable(),
})
export type WorkflowRunStepView = z.infer<typeof workflowRunStepView>

/** A run as the API presents it, beside the subject it is deciding.
 *
 *  Shared rather than declared twice: the server builds it in
 *  `workflow/runner.ts` and the requisition screens read it to tell an
 *  intermediate signature from a final one. `pending` is the field that
 *  matters to a client — true means the subject's own status has deliberately
 *  not moved yet, so "approved" is the wrong thing to say. A client that
 *  ignores it reports a half-signed request as approved, which is what the
 *  review of this work caught. */
export const workflowRunView = z.object({
  id: z.string(),
  workflowId: z.string(),
  status: workflowRunStatus,
  pending: z.boolean(),
  stepCount: z.number().int().min(1),
  currentStepNumber: z.number().int().min(1),
  steps: z.array(workflowRunStepView),
})
export type WorkflowRunView = z.infer<typeof workflowRunView>
