/** Platform operations: feature flags, support tickets, system health,
 *  backup drills, the audit log, idempotency keys, external integrations and
 *  the innovation registers. */
import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'

/** An integration this organization could be, or is, connected to (V5-03,
 *  drizzle/0106).
 *
 *  One row per provider per tenant, and one status model for all of them:
 *  `not_connected` · `needs_credentials` · `sandbox` · `live`, computed only
 *  by `integrationStatusFor` in the contract and held to that by the table's
 *  `integrations_live_needs_health_check` CHECK — neither `sandbox` nor
 *  `live` is writable without a credential set on record and a health check
 *  that passed in that mode.
 *
 *  `credentialsSealed` is AES-256-GCM ciphertext from `security/secretbox.ts`
 *  and never leaves the server: no presenter returns it, and the route reads
 *  it back only to list which declared field names are on record. */
export const integrations = pgTable(
  'integrations',
  {
    ...tenant,
    name: varchar('name', { length: 160 }).notNull(),
    nameAr: varchar('name_ar', { length: 160 }),
    category: varchar('category', { length: 64 }),
    icon: varchar('icon', { length: 64 }),
    status: varchar('status', { length: 24 }).notNull(),
    detail: text('detail'),
    detailAr: text('detail_ar'),
    /** The catalog key (`INTEGRATION_CATALOG`). Nullable: a row carrying a key
     *  the catalog does not list is served by the `integrations` collection as
     *  before and is not shown by the Center. */
    providerKey: varchar('provider_key', { length: 64 }),
    credentialsSealed: text('credentials_sealed'),
    /** SHA-256 of the sealed set's field names and values — what a screen
     *  compares to notice a credential changed, without seeing one. */
    credentialsDigest: varchar('credentials_digest', { length: 64 }),
    credentialsUpdatedAt: timestamp('credentials_updated_at', { withTimezone: true }),
    /** The field NAMES the sealed set holds. Names are not secrets, and the
     *  list read needs them to say what is missing without decrypting. */
    credentialKeys: jsonb('credential_keys').$type<string[]>(),
    /** The last health check. Null until one has been run — which is why a
     *  fresh credential set is `needs_credentials` and not `sandbox`. */
    healthOk: boolean('health_ok'),
    healthMode: varchar('health_mode', { length: 16 }),
    healthCheckedAt: timestamp('health_checked_at', { withTimezone: true }),
    healthDetail: text('health_detail'),
    healthDetailAr: text('health_detail_ar'),
    /** The workshop's request that this integration sync. A request, not a
     *  promise: an integration that is not live syncs nothing. */
    syncEnabled: boolean('sync_enabled').notNull().default(false),
    lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
    lastSyncOutcome: varchar('last_sync_outcome', { length: 16 }),
    /* ── card payment per workshop (`drizzle/0212`), `card_gateway` only ── */
    /** The owner has turned card payment on. */
    cardPaymentsEnabled: boolean('card_payments_enabled').notNull().default(false),
    /** Changes when the keys move to another account, not when they rotate. */
    cardAccountRef: varchar('card_account_ref', { length: ULID_LENGTH }),
    /** `credentials_digest` of the keys the gateway last accepted. */
    cardCheckedDigest: varchar('card_checked_digest', { length: 64 }),
    /** The gateway's webhook verification code, for the owner to enter there. */
    webhookCode: varchar('webhook_code', { length: 12 }),
    webhookCodeAt: timestamp('webhook_code_at', { withTimezone: true }),
    webhookReceivedAt: timestamp('webhook_received_at', { withTimezone: true }),
  },
  (t) => ({
    /** One row per provider per tenant: a second would give one integration
     *  two statuses, which is what this task removes. */
    byProvider: uniqueIndex('integrations_org_provider_idx')
      .on(t.orgId, t.providerKey)
      .where(sql`${t.providerKey} IS NOT NULL AND ${t.deletedAt} IS NULL`),
  }),
)

/** The audit trail behind an integration's status (V5-03, drizzle/0106).
 *
 *  Append-only. One row per act — a credential saved or cleared, a health
 *  check, a sync toggled or run — with the status before and after, so a
 *  status that reads `live` can be traced to the check that said so. It
 *  carries no credential value and no provider response body: an outcome and
 *  a reason in both languages. */
export const integrationEvents = pgTable(
  'integration_events',
  {
    ...tenant,
    providerKey: varchar('provider_key', { length: 64 }).notNull(),
    /** `credentials_saved` · `credentials_cleared` · `health_check` ·
     *  `sync_enabled` · `sync_disabled` · `sync_run`. */
    kind: varchar('kind', { length: 24 }).notNull(),
    /** `ok` · `refused` · `failed`. `refused` is the common one: an
     *  integration with no adapter refuses, and the refusal is recorded. */
    outcome: varchar('outcome', { length: 16 }).notNull(),
    statusBefore: varchar('status_before', { length: 24 }),
    statusAfter: varchar('status_after', { length: 24 }).notNull(),
    detail: text('detail').notNull(),
    detailAr: text('detail_ar').notNull(),
    /** Who did it. Null for a scheduled run. */
    actorId: varchar('actor_id', { length: ULID_LENGTH }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byOrg: index('integration_events_org_idx').on(t.orgId, t.branchId),
    byProvider: index('integration_events_provider_idx').on(t.orgId, t.providerKey, t.occurredAt),
  }),
)

/** The plan catalogue (0088) — a platform product, so no tenant columns.
 *
 *  Ships empty. `maxUsers`, `maxBranches` and `monthlyPriceHalalas` are
 *  nullable and NULL means *unknown*, not unlimited and not free: what a plan
 *  costs and how many seats it carries are product facts, and neither the
 *  migration nor this file invents them. `scripts/seed.ts` inserts the two
 *  codes the seed's own organizations already use.
 *
 *  `code` is what `organizations.plan` stores, unique among rows that are not
 *  soft-deleted. Reads are open to every internal scope, because the
 *  subscription screen has to name the plan its org is on; writes are
 *  platform-only, and the customer-portal and supplier scopes read nothing. */
/** Per-tenant feature toggles (0089) — one row per (organization, key).
 *
 *  Nothing reads this yet. It is the store a toggle needs, not the gate:
 *  wiring a key into the sidebar or a route handler is a change to that
 *  sidebar and that handler.
 *
 *  `enabled` has no default on purpose. A row always states its value, so an
 *  absent row means *not configured* rather than on or off, and a reader falls
 *  through to the behaviour the feature already has. A `DEFAULT true` would
 *  make a missing row silently grant the feature, which is backwards for a
 *  column whose job is to withhold one.
 *
 *  `featureKey` is unconstrained text by design: the six headline keys
 *  (`aiChatbot`, `predictiveMaintenance`, `partsMarketplace`, `videoEstimates`,
 *  `barcodeScanner`, `customerPortal`) are not the whole set — workflow,
 *  payment-gateway and integration preferences live here too — so a CHECK
 *  naming six would refuse the seventh. 0089 does check that the key is
 *  trimmed and non-empty, since it is looked up by exact string.
 *
 *  `source` is `plan` (the org's `saasPlans` row implies it) or `override`
 *  (set for this organization specifically), so a resolver can tell an
 *  inherited default from a deliberate exception.
 *
 *  `branchId` stays null: a flag belongs to the organization, and the standard
 *  `r_branch` policy admits a null branch, so a branch-scoped principal can
 *  still read what their garage has. */
export const featureFlags = pgTable(
  'feature_flags',
  {
    ...tenant,
    featureKey: varchar('feature_key', { length: 64 }).notNull(),
    enabled: boolean('enabled').notNull(),
    source: varchar('source', { length: 16 }).notNull(),
    /** Per-feature settings, e.g. which external catalogues a marketplace
     *  lookup should query. Null when the key needs none. */
    config: jsonb('config').$type<Record<string, unknown> | null>(),
  },
  (t) => ({
    keyPerOrg: uniqueIndex('feature_flags_org_key_idx')
      .on(t.orgId, t.featureKey)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('feature_flags_org_idx').on(t.orgId, t.branchId),
  }),
)

export const supportTickets = pgTable('support_tickets', {
  ...tenant,
  subject: varchar('subject', { length: 300 }).notNull(),
  body: text('body'),
  priority: varchar('priority', { length: 16 }).notNull().default('low'),
  status: varchar('status', { length: 16 }).notNull().default('open'),
  assignedTo: varchar('assigned_to', { length: ULID_LENGTH }),
  thread: jsonb('thread').$type<unknown[]>().notNull().default([]),
})

export const systemHealth = pgTable('system_health', {
  id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
  ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
  uptimePct: doublePrecision('uptime_pct'),
  queueDepth: integer('queue_depth'),
  errorRatePct: doublePrecision('error_rate_pct'),
  dbSizeGb: doublePrecision('db_size_gb'),
  activeSessions: integer('active_sessions'),
  notes: text('notes'),
})

/** Append-only. A trigger refuses UPDATE and DELETE, so an application user
 *  cannot edit history even holding the application role. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH }),
    branchId: varchar('branch_id', { length: ULID_LENGTH }),
    actorId: varchar('actor_id', { length: ULID_LENGTH }),
    actorRole: varchar('actor_role', { length: 32 }),
    action: varchar('action', { length: 40 }).notNull(),
    entity: varchar('entity', { length: 64 }).notNull(),
    entityId: varchar('entity_id', { length: 64 }),
    before: jsonb('before'),
    after: jsonb('after'),
    reason: text('reason'),
    /** `api` · `seed` · `job` · `import` — how the change arrived. */
    source: varchar('source', { length: 24 }).notNull().default('api'),
    requestId: varchar('request_id', { length: 64 }),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    /** The operator who actually performed the act, when it was performed
     *  while impersonating (OC-07). Null otherwise — which is every row
     *  written outside an impersonation, so `impersonator_id IS NOT NULL` is
     *  exactly the set of acts support took wearing somebody else's identity.
     *
     *  `actorId` keeps its meaning: the identity the act was attributed to.
     *  Both halves are needed, and overwriting either would lose a question
     *  the log is asked — "what did this user's account do" and "what did this
     *  operator do" are not the same review. */
    impersonatorId: varchar('impersonator_id', { length: ULID_LENGTH }),
    impersonatorRole: varchar('impersonator_role', { length: 32 }),
    /** The `impersonation_sessions` row, so a reviewer goes from one audited
     *  act to the reason the whole session was authorised under. Not a foreign
     *  key: `audit_log` references nothing by design — a log whose insert can
     *  fail on another table's state is a log that stops recording. */
    impersonationId: varchar('impersonation_id', { length: ULID_LENGTH }),
    ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byEntity: index('audit_entity_idx').on(t.orgId, t.entity, t.entityId),
    byTs: index('audit_ts_idx').on(t.orgId, t.ts),
    /* OC-07: "everything support did while acting as somebody". Partial, so it
     * costs nothing on the ordinary rows. */
    byImpersonator: index('audit_impersonator_idx')
      .on(t.impersonatorId, t.ts)
      .where(sql`impersonator_id IS NOT NULL`),
  }),
)

/** A replayed `Idempotency-Key` returns the stored response and creates no
 *  second business effect. */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    orgId: varchar('org_id', { length: ULID_LENGTH }).notNull(),
    key: varchar('key', { length: 128 }).notNull(),
    endpoint: varchar('endpoint', { length: 160 }).notNull(),
    /** Digest of the request body: the same key with a different body is a bug
     *  on the caller's side, and is refused rather than silently replayed. */
    requestHash: varchar('request_hash', { length: 64 }).notNull(),
    responseStatus: integer('response_status').notNull(),
    responseBody: jsonb('response_body'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    unique: uniqueIndex('idempotency_org_key_idx').on(t.orgId, t.key, t.endpoint),
  }),
)

/** Restore-drill results (`docs/BACKUP_RESTORE.md` §4 step 9). Append-only:
 *  statement-level triggers refuse UPDATE, DELETE and TRUNCATE. */
export const backupDrillResults = pgTable(
  'backup_drill_results',
  {
    ...tenant,
    drilledAt: timestamp('drilled_at', { withTimezone: true }).notNull(),
    performedBy: varchar('performed_by', { length: ULID_LENGTH }).notNull(),
    performedByName: varchar('performed_by_name', { length: 200 }),
    backupLabel: varchar('backup_label', { length: 120 }).notNull(),
    restoreTarget: varchar('restore_target', { length: 200 }).notNull(),
    durationSeconds: integer('duration_seconds').notNull(),
    rowsVerified: bigint('rows_verified', { mode: 'number' }).notNull(),
    /** `pass` · `fail`. */
    outcome: varchar('outcome', { length: 8 }).notNull(),
    notes: text('notes'),
  },
  (t) => ({
    byOrg: index('backup_drill_results_org_idx').on(t.orgId, t.drilledAt),
  }),
)

// ── BLK-013 wave 2 · pack AH1: no-backend screens ──

/** Emerging Technologies — blockchain history, drone inspection, quantum pricing,
 *  and other innovation modules tracked from concept to fully integrated. */
export const emergingTechnologies = pgTable('emerging_technologies', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  category: varchar('category', { length: 64 }),
  status: varchar('status', { length: 32 }).notNull().default('concept'),
  recordCount: integer('record_count').notNull().default(0),
  integrationStatus: varchar('integration_status', { length: 32 }).notNull().default('planning'),
}, (t) => ({ byOrg: index('emerging_technologies_org_idx').on(t.orgId, t.branchId) }))

/** NextGen Technologies — neural diagnostics, metaverse showroom, drone fleet,
 *  quantum encryption, and other pipeline innovations. */
export const nextGenTechnologies = pgTable('next_gen_technologies', {
  ...tenant,
  name: varchar('name', { length: 200 }).notNull(),
  nameAr: varchar('name_ar', { length: 200 }),
  category: varchar('category', { length: 64 }),
  status: varchar('status', { length: 32 }).notNull().default('concept'),
  recordCount: integer('record_count').notNull().default(0),
  integrationStatus: varchar('integration_status', { length: 32 }).notNull().default('planning'),
}, (t) => ({ byOrg: index('next_gen_technologies_org_idx').on(t.orgId, t.branchId) }))
