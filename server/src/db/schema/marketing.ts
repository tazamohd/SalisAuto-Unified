/** Marketing: loyalty, referrals, marketing automation, consent records and
 *  discount codes. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { customers } from './customers-vehicles'

/** Every marketing-consent decision a customer has made, and the PDPL evidence
 *  for it (MM-08). Append-only in the database — statement-level triggers refuse
 *  UPDATE, DELETE and TRUNCATE — because a consent that can be edited evidences
 *  nothing. `policyVersion` is the notice wording the decision was taken
 *  against, and `locale` the language it was read in, so a record answers
 *  "consent to which text, in which language", not only "consent, at some
 *  point". `r_self` narrows a customer to their own history. */
export const marketingConsentRecords = pgTable(
  'marketing_consent_records',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `email` · `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    /** `granted` · `withdrawn`. */
    decision: varchar('decision', { length: 16 }).notNull(),
    policyVersion: varchar('policy_version', { length: 16 }).notNull(),
    /** `ar` · `en`. */
    locale: varchar('locale', { length: 8 }).notNull(),
    /** `portal_toggle` — where the decision was taken. */
    source: varchar('source', { length: 24 }).notNull().default('portal_toggle'),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): who gave the consent.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'marketing_consent_records_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    latest: index('marketing_consent_records_latest_idx').on(t.orgId, t.customerId, t.channel, t.createdAt),
  }),
)

// ── BLK-013 wave 2 · pack AG ──
/* CRM / loyalty (`drizzle/0044_crm_loyalty.sql`). The migration carries the
 * CHECK constraints, the ledger guard trigger and the append-only triggers;
 * these definitions are the typed view of the same tables. */

/** One row per organization: how many halalas of paid spend earn one point.
 *  An org with no row has no program configured, and earning refuses. */
export const loyaltySettings = pgTable(
  'loyalty_settings',
  {
    ...tenant,
    earnHalalasPerPoint: money('earn_halalas_per_point').notNull(),
  },
  (t) => ({ orgUnique: uniqueIndex('loyalty_settings_org_idx').on(t.orgId) }),
)

/** Tiers by lifetime points earned; a customer holds the highest tier whose
 *  threshold they meet. */
export const loyaltyTiers = pgTable(
  'loyalty_tiers',
  {
    ...tenant,
    name: varchar('name', { length: 64 }).notNull(),
    minLifetimePoints: integer('min_lifetime_points').notNull(),
  },
  (t) => ({ thresholdUnique: uniqueIndex('loyalty_tiers_org_threshold_idx').on(t.orgId, t.minLifetimePoints) }),
)

/** The points ledger. **Append-only in the database** — UPDATE, DELETE and
 *  TRUNCATE are refused by statement triggers, and the app role holds neither
 *  grant. A balance is `SUM(points)` and is stored nowhere. `kind`:
 *  `earn` (> 0, from a paid invoice or a referral reward), `redeem` (< 0),
 *  `reversal` (negates exactly one earlier entry, at most once), `adjust`
 *  (staff correction, either sign). The insert guard locks the customer and
 *  refuses any entry that would leave the balance below zero. */
export const loyaltyEntries = pgTable(
  'loyalty_entries',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull(),
    points: integer('points').notNull(),
    /** `invoice` · `referral` · `staff`. */
    source: varchar('source', { length: 16 }).notNull(),
    /** The paid spend an invoice earn was computed from; null otherwise. */
    spendHalalas: money('spend_halalas'),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    reversesEntryId: varchar('reverses_entry_id', { length: ULID_LENGTH }),
    note: text('note'),
  },
  (t) => ({
    byCustomer: index('loyalty_entries_customer_idx').on(t.orgId, t.customerId, t.createdAt),
    /* ADR-009 (`drizzle/0188`): a legal target for the entries and referrals
     *  that name one. */
    orgScopedId: uniqueIndex('loyalty_entries_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0188`): whose points balance this entry moves
     *  — a liability owed to that customer, so the reference carries money.
     *  A single-column key until `0188`.
     *
     *  `invoice_id` is NOT declared here, and is enforced by `0188` in SQL
     *  alone: `invoices` lives in `./invoicing`, which imports
     *  `./estimates-approvals`, which needs `discountCodes` from this file.
     *  Importing `./invoicing` here would close that cycle, and Drizzle
     *  evaluates a table's config eagerly, so the cycle is a load-time
     *  ReferenceError rather than a lint. The constraint exists either way;
     *  only this file's description of it is short. */
    customer: foreignKey({
      name: 'loyalty_entries_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    /* Self-reference: the entry this one reverses, whose points it negates. */
    reverses: foreignKey({
      name: 'loyalty_entries_reverses_entry_fk',
      columns: [t.orgId, t.reversesEntryId],
      foreignColumns: [t.orgId, t.id],
    }).onDelete('restrict'),
  }),
)

export const referralCodes = pgTable(
  'referral_codes',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    code: varchar('code', { length: 16 }).notNull(),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('referral_codes_org_id_key').on(t.orgId, t.id),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose referral code.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'referral_codes_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'), codePerOrg: uniqueIndex('referral_codes_org_code_idx').on(t.orgId, t.code) }),
)

/** Who referred whom. `rewarded` ⇔ `rewardEntryId` names the loyalty ledger
 *  entry that paid the reward. */
export const referrals = pgTable(
  'referrals',
  {
    ...tenant,
    referralCodeId: varchar('referral_code_id', { length: ULID_LENGTH }).notNull(),
    referrerCustomerId: varchar('referrer_customer_id', { length: ULID_LENGTH }).notNull(),
    referredCustomerId: varchar('referred_customer_id', { length: ULID_LENGTH }).notNull(),
    /** `pending` · `rewarded` · `cancelled`. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    rewardEntryId: varchar('reward_entry_id', { length: ULID_LENGTH }),
    rewardedAt: timestamp('rewarded_at', { withTimezone: true }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `referral_code_id`. */
    referralCode: foreignKey({
      name: 'referrals_referral_code_fk',
      columns: [t.orgId, t.referralCodeId],
      foreignColumns: [referralCodes.orgId, referralCodes.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `reward_entry_id`. */
    rewardEntry: foreignKey({
      name: 'referrals_reward_entry_fk',
      columns: [t.orgId, t.rewardEntryId],
      foreignColumns: [loyaltyEntries.orgId, loyaltyEntries.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): who was referred.
     *  A single-column key until `0189`. */
    referredCustomer: foreignKey({
      name: 'referrals_referred_customer_fk',
      columns: [t.orgId, t.referredCustomerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): who referred them.
     *  A single-column key until `0189`. */
    referrerCustomer: foreignKey({
      name: 'referrals_referrer_customer_fk',
      columns: [t.orgId, t.referrerCustomerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'), byStatus: index('referrals_org_status_idx').on(t.orgId, t.status) }),
)

export const marketingAutomationRules = pgTable(
  'marketing_automation_rules',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    /** `service_due` · `after_visit` · `birthday` · `inactive_days`. */
    trigger: varchar('trigger', { length: 24 }).notNull(),
    /** The trigger's one parameter; null only for `birthday`. */
    triggerDays: integer('trigger_days'),
    channel: varchar('channel', { length: 16 }).notNull(),
    template: text('template').notNull(),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('marketing_automation_rules_org_id_key').on(t.orgId, t.id), byOrg: index('marketing_automation_rules_org_idx').on(t.orgId, t.enabled) }),
)

/** What one run of a rule did. Append-only. No status claims a delivery. */
export const marketingAutomationRuns = pgTable(
  'marketing_automation_runs',
  {
    ...tenant,
    ruleId: varchar('rule_id', { length: ULID_LENGTH }).notNull(),
    status: varchar('status', { length: 24 }).notNull(),
    matched: integer('matched').notNull(),
    dispatched: integer('dispatched').notNull(),
    mock: boolean('mock').notNull().default(false),
    detail: text('detail'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `rule_id`. */
    rule: foreignKey({
      name: 'marketing_automation_runs_rule_fk',
      columns: [t.orgId, t.ruleId],
      foreignColumns: [marketingAutomationRules.orgId, marketingAutomationRules.id],
    }).onDelete('restrict'), byRule: index('marketing_automation_runs_rule_idx').on(t.orgId, t.ruleId, t.createdAt) }),
)

/* ── MM-11 · Promotions and discount codes (N32) ── */

/** One discount code an organization runs.
 *
 *  Org-level, never per branch (`branch_id IS NULL`): a promotion is advertised
 *  across the whole company and a customer who uses it at one branch must not
 *  find it unknown at another, which is what a branch-scoped code would mean.
 *
 *  **`redeemed_count` is a counter the insert guard owns.** It is not a figure
 *  a route writes and not one a report recomputes: `drizzle/0097`'s guard
 *  trigger takes the row lock, refuses a redemption past `max_redemptions`, and
 *  only then increments — so two advisors applying the last remaining use of a
 *  code at the same instant cannot both win, whichever order they reach the
 *  database in. The CHECK constraint below restates the cap as a declared
 *  invariant, so even a write that skipped the trigger cannot leave the counter
 *  above the cap.
 *
 *  `max_redemptions` null is unlimited; `max_per_customer` null is unlimited
 *  for one customer. Both are real limits only when set — a very large number
 *  standing in for "unlimited" would silently become a limit the day somebody
 *  raised it. */
export const discountCodes = pgTable(
  'discount_codes',
  {
    ...tenant,
    /** Normalized on the way in: trimmed, upper-cased, spaces and dashes
     *  stripped. Unique per organization. */
    code: varchar('code', { length: 24 }).notNull(),
    label: varchar('label', { length: 200 }).notNull(),
    labelAr: varchar('label_ar', { length: 200 }),
    /** `percent` · `fixed`. */
    kind: varchar('kind', { length: 16 }).notNull(),
    /** Basis points when `kind` is `percent` (1500 = 15 %), halalas when it is
     *  `fixed`. */
    value: integer('value').notNull(),
    /** The most one document may be discounted by this code, whatever the value
     *  works out to. Null = no ceiling. */
    maxDiscountHalalas: money('max_discount_halalas'),
    /** The subtotal a document must reach before this code applies. Null = any. */
    minSubtotalHalalas: money('min_subtotal_halalas'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    /** Total redemptions across the organization. Null = unlimited. */
    maxRedemptions: integer('max_redemptions'),
    /** Redemptions one customer may hold. Null = unlimited. */
    maxPerCustomer: integer('max_per_customer'),
    /** Live redemptions, counted by the insert guard. */
    redeemedCount: integer('redeemed_count').notNull().default(0),
    /** `active` · `paused`. Pausing stops new redemptions and changes nothing
     *  about what the code already did. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('discount_codes_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('discount_codes_org_idx').on(t.orgId, t.status),
    /* ADR-009 (`drizzle/0188`): a legal target for the redemptions, estimates
     *  and invoices that name a code. */
    orgScopedId: uniqueIndex('discount_codes_org_id_key').on(t.orgId, t.id),
  }),
)

/** One use of a discount code, against the document that carries it.
 *
 *  The table exists so "how many times was this used" stays answerable after
 *  the code is taken back off a document: releasing stamps `released_at`
 *  rather than deleting the row, so the history of an offer survives a
 *  mistyped code at the counter.
 *
 *  Exactly one of `estimate_id` / `invoice_id` is set — the CHECK in
 *  `drizzle/0097` says so, and the two partial unique indexes below say that a
 *  document carries at most one live code. The counter on `discount_codes` is
 *  what the cap is checked against, so these indexes are about correctness of
 *  the document, not about the cap.
 *
 *  `discount_halalas` is stored, not recomputed: a percentage re-evaluated
 *  against a later subtotal would rewrite what the customer was actually
 *  charged. */
export const discountCodeRedemptions = pgTable(
  'discount_code_redemptions',
  {
    ...tenant,
    discountCodeId: varchar('discount_code_id', { length: ULID_LENGTH }).notNull(),
    /** Null for a walk-in: no per-customer cap can count a customer who does not
     *  exist, and the total cap still applies. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }),
    invoiceId: varchar('invoice_id', { length: ULID_LENGTH }),
    discountHalalas: money('discount_halalas').notNull(),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }).notNull().defaultNow(),
    /** Set when the code is taken back off its document. A live redemption is
     *  one with no `released_at`, and only live ones count against a cap. */
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releasedBy: varchar('released_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byCode: index('discount_code_redemptions_code_idx').on(t.orgId, t.discountCodeId),
    /* ADR-009 Tier 1 (`drizzle/0188`): the code that set the discount taken
     *  off. A single-column key until `0188`. */
    discountCode: foreignKey({
      name: 'discount_code_redemptions_discount_code_fk',
      columns: [t.orgId, t.discountCodeId],
      foreignColumns: [discountCodes.orgId, discountCodes.id],
    }).onDelete('restrict'),
    /* The per-customer cap is counted through this index on every apply. */
    byCustomer: index('discount_code_redemptions_customer_idx').on(
      t.orgId,
      t.discountCodeId,
      t.customerId,
    ),
    oncePerEstimate: uniqueIndex('discount_code_redemptions_estimate_once_idx')
      .on(t.orgId, t.estimateId)
      .where(sql`${t.estimateId} is not null and ${t.releasedAt} is null`),
    oncePerInvoice: uniqueIndex('discount_code_redemptions_invoice_once_idx')
      .on(t.orgId, t.invoiceId)
      .where(sql`${t.invoiceId} is not null and ${t.releasedAt} is null`),
  }),
)
/* ── end MM-11 ── */
