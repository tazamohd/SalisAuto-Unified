import { boolean, foreignKey, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { estimates } from './estimates-approvals'
import { jobCards } from './jobs'
import { users } from './tenancy'

/* ── Job core C1/C2 (`drizzle/0227`): estimate versions, payer decisions, QC
 *  rounds. ── */

/** One version of an estimate (job core C1, `drizzle/0227`): v1 is the
 *  estimate as first sent, a later non-supplementary version is a revision
 *  that supersedes it, and a `supplementary` version is extra work found during
 *  repair — always a new payer decision, whatever the amount. `backfilled`
 *  marks the v1 rows 0227 wrote for estimates that predate job core.
 *  `estimates.version` is unrelated: it is the optimistic lock. */
export const estimateVersions = pgTable(
  'estimate_versions',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    versionNo: integer('version_no').notNull(),
    supplementary: boolean('supplementary').notNull().default(false),
    status: varchar('status', { length: 20 }).notNull().default('draft'),
    note: text('note'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    backfilled: boolean('backfilled').notNull().default(false),
  },
  (t) => ({
    orgScopedId: uniqueIndex('estimate_versions_org_id_key').on(t.orgId, t.id),
    estimateScopedId: uniqueIndex('estimate_versions_estimate_id_key').on(t.orgId, t.estimateId, t.id),
    versionNo: uniqueIndex('estimate_versions_no_idx').on(t.orgId, t.estimateId, t.versionNo),
    byJob: index('estimate_versions_job_idx').on(t.orgId, t.jobCardId),
    estimate: foreignKey({
      name: 'estimate_versions_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
    jobCard: foreignKey({
      name: 'estimate_versions_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
  }),
)

/** Who decided which lines of a version, when, and through which channel
 *  (job core C1, `drizzle/0227`; HANDOFF §4 rule 8). Append-only by trigger. */
export const estimateApprovals = pgTable(
  'estimate_approvals',
  {
    ...tenant,
    versionId: varchar('version_id', { length: ULID_LENGTH }).notNull(),
    lineIds: jsonb('line_ids').$type<string[]>().notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    channel: varchar('channel', { length: 8 }).notNull(),
    note: text('note'),
  },
  (t) => ({
    byVersion: index('estimate_approvals_version_idx').on(t.orgId, t.versionId, t.at),
    versionRef: foreignKey({
      name: 'estimate_approvals_version_fk',
      columns: [t.orgId, t.versionId],
      foreignColumns: [estimateVersions.orgId, estimateVersions.id],
    }).onDelete('restrict'),
    user: foreignKey({
      name: 'estimate_approvals_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/** One QC attempt on a job card (job core C2, `drizzle/0227`): six fixed
 *  items in `qc_round_items`; `passed` only at six out of six. */
export const qcRounds = pgTable(
  'qc_rounds',
  {
    ...tenant,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }).notNull(),
    roundNo: integer('round_no').notNull(),
    passed: boolean('passed').notNull(),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    orgScopedId: uniqueIndex('qc_rounds_org_id_key').on(t.orgId, t.id),
    roundNo: uniqueIndex('qc_rounds_job_round_idx').on(t.orgId, t.jobCardId, t.roundNo),
    jobCard: foreignKey({
      name: 'qc_rounds_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    recorder: foreignKey({
      name: 'qc_rounds_recorded_by_fk',
      columns: [t.orgId, t.recordedBy],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
  }),
)

/** One item's result in a QC round. The key is one of the six (CHECK). */
export const qcRoundItems = pgTable(
  'qc_round_items',
  {
    ...tenant,
    roundId: varchar('round_id', { length: ULID_LENGTH }).notNull(),
    itemKey: varchar('item_key', { length: 32 }).notNull(),
    pass: boolean('pass').notNull(),
    reason: text('reason'),
  },
  (t) => ({
    itemKey: uniqueIndex('qc_round_items_key_idx').on(t.orgId, t.roundId, t.itemKey),
    round: foreignKey({
      name: 'qc_round_items_round_fk',
      columns: [t.orgId, t.roundId],
      foreignColumns: [qcRounds.orgId, qcRounds.id],
    }).onDelete('restrict'),
  }),
)
