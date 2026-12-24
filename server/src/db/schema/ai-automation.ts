/** AI and automation: agents, conversations, threads and outputs, pending
 *  actions, automation rules and the workflow builder. */
import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'

export const aiAgents = pgTable('ai_agents', {
  ...tenant,
  name: varchar('name', { length: 160 }).notNull(),
  role: varchar('role', { length: 120 }),
  model: varchar('model', { length: 120 }),
  status: varchar('status', { length: 24 }).notNull(),
  tasks: integer('tasks').notNull().default(0),
  successRateLabel: varchar('success_rate_label', { length: 16 }),
  icon: varchar('icon', { length: 64 }),
})

export const conversations = pgTable('conversations', {
  ...tenant,
  title: varchar('title', { length: 300 }).notNull(),
  userName: varchar('user_name', { length: 200 }),
  messageCount: integer('message_count').notNull().default(0),
  conversationDate: date('conversation_date'),
  tokensLabel: varchar('tokens_label', { length: 24 }),
})

/* ------------------------------------------ AI platform (batch 8, 0041) ----
 *
 * `drizzle/0041_ai_platform.sql` is the source of truth for the policies;
 * these definitions only type the columns. See `docs/AI_GOVERNANCE.md`. */

/** Per-org AI switch. Default OFF; enabling requires the PDPL consent columns
 *  (a CHECK refuses `enabled` without them). */
export const aiOrgSettings = pgTable('ai_org_settings', {
  ...tenant,
  enabled: boolean('enabled').notNull().default(false),
  pdplOptIn: boolean('pdpl_opt_in').notNull().default(false),
  consentBy: varchar('consent_by', { length: ULID_LENGTH }),
  consentAt: timestamp('consent_at', { withTimezone: true }),
  subProcessor: varchar('sub_processor', { length: 120 }),
  subProcessorRegion: varchar('sub_processor_region', { length: 64 }),
  model: varchar('model', { length: 64 }).notNull(),
  monthlyTokenBudget: integer('monthly_token_budget').notNull().default(200000),
  /** The automation engine's org kill switch. Default OFF. */
  automationEnabled: boolean('automation_enabled').notNull().default(false),
  /** Org-wide model usage for the Riyadh month named by `tokensPeriod`
   *  (`YYYY-MM`). Counted on this branch-less row, not summed from
   *  branch-narrowed `ai_outputs`, so every branch sees the org's spend. */
  tokensPeriod: varchar('tokens_period', { length: 7 }),
  tokensUsed: bigint('tokens_used', { mode: 'number' }).notNull().default(0),
}, (t) => ({
  orgUnique: uniqueIndex('ai_org_settings_org_idx').on(t.orgId),
}))

/** Org-authored prompt templates. Immutable: an edit is a new version row. */
export const aiPromptTemplates = pgTable('ai_prompt_templates', {
  ...tenant,
  templateKey: varchar('template_key', { length: 64 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull(),
  templateVersion: integer('template_version').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  body: text('body').notNull(),
}, (t) => ({
  versionUnique: uniqueIndex('ai_prompt_templates_org_key_locale_version_idx').on(t.orgId, t.templateKey, t.locale, t.templateVersion),
}))

export const aiThreads = pgTable('ai_threads', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull().default('en'),
}, (t) => ({
  byUser: index('ai_threads_user_idx').on(t.orgId, t.userId, t.updatedAt),
}))

export const aiMessages = pgTable('ai_messages', {
  ...tenant,
  threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  role: varchar('role', { length: 16 }).notNull(),
  content: text('content').notNull(),
  outputId: varchar('output_id', { length: ULID_LENGTH }),
}, (t) => ({
  byThread: index('ai_messages_thread_idx').on(t.orgId, t.threadId, t.createdAt),
}))

/** Every model output. Append-only at the policy level. */
export const aiOutputs = pgTable('ai_outputs', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  surface: varchar('surface', { length: 24 }).notNull(),
  subjectRef: varchar('subject_ref', { length: 64 }),
  templateId: varchar('template_id', { length: 96 }).notNull(),
  model: varchar('model', { length: 64 }).notNull(),
  locale: varchar('locale', { length: 2 }).notNull(),
  content: text('content').notNull(),
  stopReason: varchar('stop_reason', { length: 24 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  aiGenerated: boolean('ai_generated').notNull().default(true),
}, (t) => ({
  byCreated: index('ai_outputs_org_created_idx').on(t.orgId, t.createdAt),
}))

/** A write the assistant drafted and a human has not yet decided on. */
export const aiPendingActions = pgTable('ai_pending_actions', {
  ...tenant,
  userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
  threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
  tool: varchar('tool', { length: 64 }).notNull(),
  method: varchar('method', { length: 8 }).notNull(),
  path: varchar('path', { length: 300 }).notNull(),
  body: jsonb('body').notNull(),
  summary: text('summary').notNull(),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  resultStatus: integer('result_status'),
  resultRef: varchar('result_ref', { length: 64 }),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (t) => ({
  byThread: index('ai_pending_actions_thread_idx').on(t.orgId, t.threadId),
}))

export const automationRules = pgTable('automation_rules', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  event: varchar('event', { length: 48 }).notNull(),
  conditions: jsonb('conditions').notNull().default(sql`'[]'::jsonb`),
  action: varchar('action', { length: 16 }).notNull(),
  actionParams: jsonb('action_params').notNull().default(sql`'{}'::jsonb`),
  enabled: boolean('enabled').notNull().default(false),
}, (t) => ({
  byEvent: index('automation_rules_event_idx').on(t.orgId, t.event, t.enabled),
}))

/** The automation outbox (0178): one durable row per triggering write,
 *  committed before the response that acknowledges the write, and drained by
 *  a recoverable worker. `claimedUntil` is the lease that lets two API
 *  replicas claim disjoint events and lets a crashed claim expire on its
 *  own. */
export const automationEvents = pgTable('automation_events', {
  ...tenant,
  event: varchar('event', { length: 48 }).notNull(),
  subjectId: varchar('subject_id', { length: 64 }).notNull(),
  /** `pending` — due; `done` — every rule has run or been refused; `failed`
   *  — the evaluation kept throwing and recovery gave up (`lastError`). */
  status: varchar('status', { length: 12 }).notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  claimedUntil: timestamp('claimed_until', { withTimezone: true }),
  /** Why a `failed` row was given up on: the evaluation's own error. */
  lastError: text('last_error'),
}, (t) => ({
  byDue: index('automation_events_due_idx').on(t.status, t.createdAt),
  byOrgCreated: index('automation_events_org_created_idx').on(t.orgId, t.createdAt),
}))

export const automationRuns = pgTable('automation_runs', {
  ...tenant,
  ruleId: varchar('rule_id', { length: ULID_LENGTH }).notNull(),
  event: varchar('event', { length: 48 }).notNull(),
  subjectRef: varchar('subject_ref', { length: 64 }),
  action: varchar('action', { length: 16 }).notNull(),
  outcome: varchar('outcome', { length: 16 }).notNull(),
  detail: text('detail'),
  /** The outbox row this run evaluated, when it came through the outbox.
   *  Unique with `rule_id` (0178): one run per (event, rule) is what makes a
   *  redelivered event idempotent — a rule cannot act twice on one event. */
  eventId: varchar('event_id', { length: ULID_LENGTH }),
}, (t) => ({
  byCreated: index('automation_runs_org_created_idx').on(t.orgId, t.createdAt),
  byEventRule: uniqueIndex('automation_runs_event_rule_idx')
    .on(t.eventId, t.ruleId)
    .where(sql`event_id IS NOT NULL`),
}))

/** Workflow Builder — visual workflow designer definitions.
 *  One row per workflow (Job Card Lifecycle, Invoice Approval, etc.). */
export const workflowBuilder = pgTable('workflow_builder', {
  ...tenant,
  title: varchar('title', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  description: text('description'),
  /** Schemaless by design (0083), and still so after 0124 gave one shape a
   *  runner: the canvas may hold designs this server does not execute. The
   *  contract's `workflowSteps` describes the shape that runs, and
   *  `workflow/runner.ts` refuses the others by name rather than part-running
   *  them. */
  steps: jsonb('steps').notNull().default(sql`'[]'::jsonb`),
  status: varchar('status', { length: 32 }).notNull().default('draft'),
  /** What this definition runs against (`workflowSubjectKind`), or null for a
   *  stored drawing that never starts a run — which is every row written
   *  before 0124. At most one `active` definition per kind per organization
   *  (0124's partial unique index). */
  appliesTo: varchar('applies_to', { length: 32 }),
  /** Incremented by the runner when a run starts (0124). Before that nothing
   *  could run, so a 0 meant "nothing can"; now it means "not yet run". */
  runCount: integer('run_count').notNull().default(0),
}, (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('workflow_builder_org_id_key').on(t.orgId, t.id), byOrg: index('workflow_builder_org_idx').on(t.orgId, t.branchId) }))

/** One subject walking one definition's steps in order (V5-09, `drizzle/0124`).
 *
 *  `stepsSnapshot` is the chain as it stood when the run started. Editing or
 *  archiving the definition afterwards must not rewrite what a half-decided
 *  run is walking, nor what a settled one says happened — without the
 *  snapshot, inserting a step mid-run would silently un-approve a requisition
 *  that had already cleared the chain.
 *
 *  `amountHalalas` is likewise the subject's amount as it stood at the start:
 *  it is what each step's approval ceiling is checked against, so the figure
 *  that authority was judged on has to be the figure the record keeps.
 *
 *  `currentStep` indexes `stepsSnapshot` while the run is `running`, and
 *  equals `stepCount` once every step has been decided. */
export const workflowRuns = pgTable('workflow_runs', {
  ...tenant,
  workflowId: varchar('workflow_id', { length: ULID_LENGTH }).notNull(),
  subjectKind: varchar('subject_kind', { length: 32 }).notNull(),
  subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
  /** The subject's human code (`REQ-0007`), copied so a run reads as a record
   *  without a join to a table the reader may not be able to see. */
  subjectReference: varchar('subject_reference', { length: 64 }).notNull(),
  stepsSnapshot: jsonb('steps_snapshot').notNull(),
  stepCount: integer('step_count').notNull(),
  currentStep: integer('current_step').notNull().default(0),
  status: varchar('status', { length: 16 }).notNull().default('running'),
  amountHalalas: money('amount_halalas').notNull(),
  startedBy: varchar('started_by', { length: ULID_LENGTH }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  /** Set with, and only with, a settled `status` (0124's CHECK). */
  settledAt: timestamp('settled_at', { withTimezone: true }),
}, (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `workflow_id`. */
    workflow: foreignKey({
      name: 'workflow_runs_workflow_fk',
      columns: [t.orgId, t.workflowId],
      foreignColumns: [workflowBuilder.orgId, workflowBuilder.id],
    }).onDelete('restrict'),
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('workflow_runs_org_id_key').on(t.orgId, t.id),
  byOrg: index('workflow_runs_org_idx').on(t.orgId, t.branchId, t.status),
  bySubject: index('workflow_runs_subject_idx').on(t.orgId, t.subjectKind, t.subjectId),
}))

/** One row per step of a run, all written when the run starts, so the whole
 *  chain — decided and not yet decided — is visible from the first moment. A
 *  decision fills in `decision`, `decidedBy` and `decidedAt`; it never inserts
 *  or removes a row, so the record of what the chain was cannot drift from the
 *  record of what was decided. `skipped` is what the steps after a rejection
 *  become: decided by the run ending rather than by a person, so they carry a
 *  time and no decider. */
export const workflowRunSteps = pgTable('workflow_run_steps', {
  ...tenant,
  runId: varchar('run_id', { length: ULID_LENGTH }).notNull(),
  stepIndex: integer('step_index').notNull(),
  stepKey: varchar('step_key', { length: 40 }).notNull(),
  stepTitle: varchar('step_title', { length: 200 }).notNull(),
  approverRole: varchar('approver_role', { length: 32 }).notNull(),
  decision: varchar('decision', { length: 16 }).notNull().default('pending'),
  decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  reason: text('reason'),
}, (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `run_id`. */
    run: foreignKey({
      name: 'workflow_run_steps_run_fk',
      columns: [t.orgId, t.runId],
      foreignColumns: [workflowRuns.orgId, workflowRuns.id],
    }).onDelete('restrict'),
  byRunIndex: uniqueIndex('workflow_run_steps_run_index_idx').on(t.runId, t.stepIndex),
  byOrg: index('workflow_run_steps_org_idx').on(t.orgId, t.branchId),
}))

/** Workflow Builder canvas documents (D-26, MVP-14/BLK-013).
 *
 *  Distinct from `workflow_builder` on purpose. That table holds the runnable
 *  approval chains the runner walks (`steps` pinned by `workflowSteps`, one
 *  `active` per subject kind, not deletable because runs reference them).
 *  This one is the screen's save-anything store: `definition` is whatever the
 *  canvas drew, stored and returned exactly as sent — the survives-reload
 *  contract `tests/workflow-definitions.test.ts` pins. Nothing executes a row
 *  of this table, so it is freely deletable and its `status` is a label
 *  (`Draft`/`Active`/`Archived`), not a lifecycle the runner reads. */
export const workflowDefinitions = pgTable('workflow_definitions', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  description: text('description'),
  status: varchar('status', { length: 16 }).notNull().default('Draft'),
  definition: jsonb('definition').notNull().default({}),
}, (t) => ({ byOrg: index('workflow_definitions_org_idx').on(t.orgId, t.branchId) }))
/* ── end pack AH1 ── */
