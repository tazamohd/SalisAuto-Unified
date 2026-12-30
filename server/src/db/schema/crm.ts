/** CRM: leads, opportunities, campaigns, segments, tasks, public leads,
 *  feedback, sales targets and playbook, and the call centre. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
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
import { appointments } from './appointments'
import { customers } from './customers-vehicles'

export const leads = pgTable(
  'leads',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    company: varchar('company', { length: 200 }),
    valueHalalas: money('value_halalas').notNull().default(0),
    source: varchar('source', { length: 64 }),
    stage: varchar('stage', { length: 32 }).notNull().default('new'),
    leadDate: date('lead_date'),
    score: integer('score'),
    /** Set once the lead is converted (F-027). Its presence makes the convert
     *  action idempotent: a replay returns this opportunity rather than
     *  creating a second one. */
    convertedOpportunityId: varchar('converted_opportunity_id', { length: ULID_LENGTH }),
  },
  (t) => ({ byStage: index('leads_stage_idx').on(t.orgId, t.stage) }),
)

export const opportunities = pgTable('opportunities', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  company: varchar('company', { length: 200 }),
  valueHalalas: money('value_halalas').notNull().default(0),
  stage: varchar('stage', { length: 32 }).notNull(),
  probabilityPct: integer('probability_pct'),
  closeDate: date('close_date'),
  ownerName: varchar('owner_name', { length: 200 }),
})

export const campaigns = pgTable(
  'campaigns',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    type: varchar('type', { length: 24 }).notNull(),
    status: varchar('status', { length: 24 }).notNull(),
    startDate: date('start_date'),
    endDate: date('end_date'),
    reach: integer('reach').notNull().default(0),
    opens: integer('opens').notNull().default(0),
    clicks: integer('clicks').notNull().default(0),
    conversions: integer('conversions').notNull().default(0),
    budgetHalalas: money('budget_halalas').notNull().default(0),
    spentHalalas: money('spent_halalas').notNull().default(0),
    /** When `POST /crm/campaigns/:id/send` last dispatched this campaign to its
     *  provider, and whether that dispatch came from the mock transport. Neither
     *  column claims a recipient was reached — this deployment resolves no
     *  audience for a campaign, so a dispatch confirms the provider accepted the
     *  request, nothing about delivery. */
    lastDispatchedAt: timestamp('last_dispatched_at', { withTimezone: true }),
    lastDispatchMock: boolean('last_dispatch_mock'),
    /* ── BOARD-030 (`drizzle/0227`): a campaign the job sends ── */
    /** `campaignAudience` in the contract. Null on a campaign sent by hand. */
    audience: jsonb('audience'),
    message: text('message'),
    /** When it goes. Null means the job never touches this campaign. */
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    /** Why it did not go: `unavailable`, the provider has no such channel. */
    failure: varchar('failure', { length: 24 }),
  },
  (t) => ({
    orgScopedId: uniqueIndex('campaigns_org_id_key').on(t.orgId, t.id),
    byScheduled: index('campaigns_scheduled_idx').on(t.orgId, t.scheduledAt).where(sql`${t.scheduledAt} is not null`),
  }),
)

/** One message of a campaign to one customer (0227): what lets a long send stop
 *  and go on without writing to anybody twice, and what a later booking is
 *  counted against. No number and no text are kept. */
export const campaignMessages = pgTable(
  'campaign_messages',
  {
    ...tenant,
    campaignId: varchar('campaign_id', { length: ULID_LENGTH }),
    /** `CAMPAIGN_AUTOMATIONS` in the contract; exactly one of the two is set. */
    automation: varchar('automation', { length: 24 }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** The booking a reminder is about, and only a reminder's. */
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    channel: varchar('channel', { length: 16 }).notNull(),
    /** `waiting` · `sending` · `sent` (the provider took it) · `refused` ·
     *  `skipped` (no longer to be sent) · `unknown` (the job stopped between
     *  handing it over and hearing back, so it is never tried again). */
    status: varchar('status', { length: 16 }).notNull().default('waiting'),
    mock: boolean('mock').notNull().default(false),
    sentAt: timestamp('sent_at', { withTimezone: true }),
  },
  (t) => ({
    campaign: foreignKey({
      name: 'campaign_messages_campaign_fk',
      columns: [t.orgId, t.campaignId],
      foreignColumns: [campaigns.orgId, campaigns.id],
    }).onDelete('restrict'),
    customer: foreignKey({
      name: 'campaign_messages_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    appointment: foreignKey({
      name: 'campaign_messages_appointment_fk',
      columns: [t.orgId, t.appointmentId],
      foreignColumns: [appointments.orgId, appointments.id],
    }).onDelete('restrict'),
    once: uniqueIndex('campaign_messages_once_idx')
      .on(t.orgId, t.campaignId, t.customerId)
      .where(sql`${t.campaignId} is not null`),
    perBooking: uniqueIndex('campaign_messages_booking_idx')
      .on(t.orgId, t.appointmentId)
      .where(sql`${t.appointmentId} is not null and ${t.status} <> 'skipped'`),
    byCustomer: index('campaign_messages_customer_idx').on(t.orgId, t.customerId, t.sentAt),
    waiting: index('campaign_messages_waiting_idx')
      .on(t.orgId, t.id)
      .where(sql`${t.status} in ('waiting','sending')`),
    source: check('campaign_messages_source_chk', sql`(${t.campaignId} is null) <> (${t.automation} is null)`),
    automationKind: check(
      'campaign_messages_automation_chk',
      sql`${t.automation} in ('service_due','booking_reminder','win_back')`,
    ),
    booking: check(
      'campaign_messages_booking_chk',
      sql`(${t.appointmentId} is not null) = (${t.automation} is not distinct from 'booking_reminder')`,
    ),
    channelKind: check('campaign_messages_channel_chk', sql`${t.channel} in ('sms','whatsapp')`),
    statusKind: check(
      'campaign_messages_status_chk',
      sql`${t.status} in ('waiting','sending','sent','refused','skipped','unknown')`,
    ),
    sent: check('campaign_messages_sent_chk', sql`(${t.status} = 'sent') = (${t.sentAt} is not null)`),
  }),
)

/** One row per organization (0227): the campaigns that send themselves, all off
 *  to begin with, and what the job needs to find its work. The only table the
 *  job may read across organizations. */
export const campaignSettings = pgTable(
  'campaign_settings',
  {
    ...tenant,
    serviceDueOn: boolean('service_due_on').notNull().default(false),
    bookingReminderOn: boolean('booking_reminder_on').notNull().default(false),
    winBackOn: boolean('win_back_on').notNull().default(false),
    /** The organization's own calendar day of the last daily run. */
    lastDailyOn: date('last_daily_on'),
    /** When the next message or campaign is due; null when none is waiting. */
    nextSendAt: timestamp('next_send_at', { withTimezone: true }),
  },
  (t) => ({ perOrg: uniqueIndex('campaign_settings_org_idx').on(t.orgId) }),
)

export const segments = pgTable('segments', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  /** A snapshot of how many customers matched at `countedAt`. Legacy rows hold
   *  a number somebody typed, with no `countedAt`. */
  memberCount: integer('member_count').notNull().default(0),
  /** Legacy free text. New segments leave it null and carry `criteria`. */
  rules: text('rules'),
  lastUpdatedLabel: varchar('last_updated_label', { length: 64 }),
  /* ── V5-SEG (`drizzle/0130_customer_segments.sql`) ── */
  /** The structured filter (`segmentCriteria` in the contract), validated on
   *  every write. Null on a legacy segment. */
  criteria: jsonb('criteria'),
  /** When `memberCount` was last computed from the data. */
  countedAt: timestamp('counted_at', { withTimezone: true }),
})

export const crmTasks = pgTable(
  'crm_tasks',
  {
    ...tenant,
    title: varchar('title', { length: 300 }).notNull(),
    assignedTo: varchar('assigned_to', { length: 200 }),
    dueDate: date('due_date'),
    priority: varchar('priority', { length: 16 }).notNull().default('medium'),
    status: varchar('status', { length: 16 }).notNull().default('todo'),
    type: varchar('type', { length: 24 }),
    /** The review a call is about (`drizzle/0226`). Server-set only, by
     *  `POST /crm/reviews/:id/call`; null on every other task. */
    feedbackId: varchar('feedback_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    feedbackFk: foreignKey({
      name: 'crm_tasks_org_feedback_fk',
      columns: [t.orgId, t.feedbackId],
      foreignColumns: [customerFeedback.orgId, customerFeedback.id],
    }).onDelete('restrict'),
    /** One live call per review. */
    oneCallPerReview: uniqueIndex('crm_tasks_feedback_idx')
      .on(t.orgId, t.feedbackId)
      .where(sql`${t.feedbackId} is not null and ${t.deletedAt} is null`),
  }),
)

/** Public marketing intake (F-025). A raw, unauthenticated web submission —
 *  it carries a contact channel and a message and has earned no score or
 *  pipeline stage, which is why it is its own table rather than a row in the
 *  qualified `leads` pipeline. Every submission lands in one configured org
 *  (`PUBLIC_LEAD_ORG_ID`); the caller never chooses tenancy. */
export const publicLeads = pgTable(
  'public_leads',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    email: varchar('email', { length: 254 }),
    phone: varchar('phone', { length: 32 }),
    company: varchar('company', { length: 200 }),
    message: text('message'),
    source: varchar('source', { length: 64 }),
    /** Intake triage status: `new` until the row is promoted into the CRM
     *  `leads` pipeline, then `promoted`. */
    status: varchar('status', { length: 16 }).notNull().default('new'),
    /** The visitor agreed to be contacted about this request (CAP-WEBSITE).
     *
     *  The evidence of consent, kept on the row rather than in the request
     *  log: a marketing contact may only be worked once the agreement is on
     *  the record, and the promotion into the CRM pipeline is gated on it. */
    consentGiven: boolean('consent_given').notNull().default(false),
    /** When the agreement was given (server clock, timestamptz). */
    consentAt: timestamp('consent_at', { withTimezone: true }),
    /** The policy the visitor agreed to — the version the form showed. */
    consentPolicy: varchar('consent_policy', { length: 64 }),
    /** The CRM lead this intake was promoted into (CAP-WEBSITE).
     *
     *  Set once and never twice: its presence is what makes a replayed
     *  promotion a no-op that returns the same lead, exactly as
     *  `leads.converted_opportunity_id` does for the lead→opportunity
     *  conversion. */
    promotedLeadId: varchar('promoted_lead_id', { length: ULID_LENGTH }),
    /** When the promotion happened. */
    promotedAt: timestamp('promoted_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('public_leads_org_idx').on(t.orgId, t.status),
    /** One CRM lead per intake, enforced by the database rather than by the
     *  route's good manners. */
    byPromotedLead: index('public_leads_promoted_lead_idx').on(t.promotedLeadId),
  }),
)

/** Customer feedback (F-027). A rating and optional comment against a job card
 *  / customer, tenant-scoped like everything else. */
export const customerFeedback = pgTable(
  'customer_feedback',
  {
    ...tenant,
    rating: integer('rating').notNull(),
    comment: text('comment'),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }),
    /** Who captured the rating (`drizzle/0074`): `staff` — the CRM capture
     *  form through the generic `/customer-feedback` writer, which may record
     *  several against one job — or `portal`, the customer's own review from
     *  `POST /portal/customer/reviews`, which is one per job. Server-set only:
     *  `feedbackCreate` has no such key, so a client cannot claim either. */
    source: varchar('source', { length: 16 }).notNull().default('staff'),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('customer_feedback_org_id_key').on(t.orgId, t.id),
    byOrg: index('customer_feedback_org_idx').on(t.orgId, t.branchId),
    /** One live portal review per job, enforced where concurrent submissions
     *  cannot both pass a check-then-insert. Scoped to `portal` because staff
     *  capture is not bound by that rule. */
    portalReviewPerJob: uniqueIndex('customer_feedback_portal_job_idx')
      .on(t.jobCardId)
      .where(sql`${t.source} = 'portal' and ${t.jobCardId} is not null and ${t.deletedAt} is null`),
  }),
)

/** Sales targets (V5-10) — a revenue goal per organization per period. Only
 *  the goal is stored; the achievement it is compared against is derived from
 *  non-draft invoices over the same period whenever it is read
 *  (`routes/sales-targets.ts`), the same plan-vs-actual discipline as
 *  `budgets`. Organization-owned, so `branch_id` is null. */
export const salesTargets = pgTable(
  'sales_targets',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    periodStart: date('period_start').notNull(),
    periodEnd: date('period_end').notNull(),
    targetHalalas: money('target_halalas').notNull(),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('sales_targets_org_code_idx').on(t.orgId, t.code),
    orgPeriod: uniqueIndex('sales_targets_org_period_idx').on(
      t.orgId,
      t.periodStart,
      t.periodEnd,
    ),
  }),
)

/** Sales playbook entries (Sales Guide). Org-owned (`branch_id` null). No win
 *  rate or conversion column: nothing records which advice closed which sale. */
export const salesPlaybookEntries = pgTable(
  'sales_playbook_entries',
  {
    ...tenant,
    title: varchar('title', { length: 200 }).notNull(),
    category: varchar('category', { length: 16 }).notNull().default('other'),
    body: text('body').notNull(),
    locale: varchar('locale', { length: 2 }).notNull(),
    position: integer('position').notNull().default(0),
    published: boolean('published').notNull().default(false),
    publishedAt: timestamp('published_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('sales_playbook_entries_org_idx').on(t.orgId, t.locale, t.position),
  }),
)

/* ── BLK-013 pack R: call center ── */

/** Call logs (BLK-013 pack R) — the calls a call-center agent has handled, as
 *  the agent records them. Read and written by the Agent Console
 *  (`CallCenter.tsx`) and listed by `CallCenterLogs.tsx`; `drizzle/0037` is the
 *  migration, and its header is the long form of this comment.
 *
 *  A record an agent logs, not a telephony feed: there is no queue, no active
 *  call, no recording and no wait/handle time here, because nothing in this
 *  system is connected to a PBX that could measure them, and a column somebody
 *  typed them into would be a fabricated KPI.
 *
 *  Server-owned, never input: `code` (CALL-YYYY-NNNN from
 *  `nextDocumentCode`), `agentId`/`agentName` (the principal),
 *  `durationSeconds` (ended − started), every `*Name`/`*Label`/`jobCode`
 *  snapshot (read from the linked row), and `resolvedAt`/`resolvedBy` (from the
 *  transition). Fixed at creation: `direction`, `phone`, `startedAt`, the agent.
 *
 *  `status` is the lifecycle (`logged` → `follow_up_required` → `resolved`,
 *  guarded by `checkTransition('callLog', …)`); `disposition` is the telephony
 *  result (answered, voicemail, …) and has no lifecycle. The link columns are
 *  same-org by the writer's RLS-scoped lookup — see the migration for why not
 *  by composite foreign key. Gated on `callcenter`. */
export const callLogs = pgTable(
  'call_logs',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    /** `inbound` · `outbound`. */
    direction: varchar('direction', { length: 8 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    /** `answered` · `no_answer` · `voicemail` · `busy` · `wrong_number` · `other`. */
    disposition: varchar('disposition', { length: 16 }).notNull().default('answered'),
    /** `logged` · `follow_up_required` · `resolved`. */
    status: varchar('status', { length: 24 }).notNull().default('logged'),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 200 }),
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    appointmentLabel: varchar('appointment_label', { length: 64 }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    jobCode: varchar('job_code', { length: 32 }),
    agentId: varchar('agent_id', { length: ULID_LENGTH }).notNull(),
    agentName: varchar('agent_name', { length: 200 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** Null when no end time was logged — an unknown duration, not zero. */
    durationSeconds: integer('duration_seconds'),
    notes: text('notes'),
    /** A calendar date, not an instant: "call them back on Tuesday". */
    followUpDue: date('follow_up_due'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: varchar('resolved_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    codePerOrg: uniqueIndex('call_logs_org_code_idx').on(t.orgId, t.code),
    byOrg: index('call_logs_org_idx').on(t.orgId, t.branchId, t.status),
    followUps: index('call_logs_follow_up_idx')
      .on(t.orgId, t.status, t.followUpDue)
      .where(sql`${t.deletedAt} is null`),
    byStarted: index('call_logs_started_idx').on(t.orgId, t.startedAt),
    byCustomer: index('call_logs_customer_idx').on(t.orgId, t.customerId),
    byAgent: index('call_logs_agent_idx').on(t.orgId, t.agentId),
  }),
)
/* ── end pack R ── */
