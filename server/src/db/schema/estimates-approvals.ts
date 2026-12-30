/** Estimates and customer approval: estimates and their lines, estimate
 *  videos, approval links, evidence and approval lines. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  doublePrecision,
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
import { money, quantity, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { estimateVersions } from './job-core'
import { discountCodes } from './marketing'
import { users } from './tenancy'

export const estimates = pgTable(
  'estimates',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    subtotalHalalas: money('subtotal_halalas').notNull().default(0),
    taxHalalas: money('tax_halalas').notNull().default(0),
    discountHalalas: money('discount_halalas').notNull().default(0),
    /** The discount code this estimate carries, when the discount came from
     *  one (MM-11). Null for a discount typed by hand. `discount_halalas`
     *  stays the field the totals are computed from either way: a promotion
     *  changes who decided the number, not how the arithmetic reads it. */
    discountCodeId: varchar('discount_code_id', { length: ULID_LENGTH }),
    totalHalalas: money('total_halalas').notNull().default(0),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    validUntil: timestamp('valid_until', { withTimezone: true }),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** The customer's OTP e-signature, persisted on the record rather than only
     *  in the audit trail (DF-007). This is the customer saying yes; the shop's
     *  own authorisation against the approval ceiling stays in `status` /
     *  `approvedBy`, so a code from a phone can never stand in for it. */
    customerSignedAt: timestamp('customer_signed_at', { withTimezone: true }),
    customerSignatureChannel: varchar('customer_signature_channel', { length: 16 }),
    customerSignatureChallengeId: varchar('customer_signature_challenge_id', {
      length: ULID_LENGTH,
    }),
    /** A `staff_on_behalf` signature (0187): the owner, manager or advisor who
     *  recorded that the customer accepted, the reason they wrote, and how the
     *  customer said yes (`in_person` · `phone` · `written` · `other`). A
     *  CHECK holds that the first two are set exactly when the channel is
     *  `staff_on_behalf`, so a signature by staff always names who and why. */
    customerSignedByUserId: varchar('customer_signed_by_user_id', { length: ULID_LENGTH }),
    customerSignatureNote: varchar('customer_signature_note', { length: 500 }),
    customerSignatureMethod: varchar('customer_signature_method', { length: 16 }),
    /** The on-behalf signer's display name when they signed (0187). */
    customerSignedByName: varchar('customer_signed_by_name', { length: 200 }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('estimates_org_code_idx').on(t.orgId, t.code),
    byOrg: index('estimates_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `invoices.estimate_id`, `estimate_lines` and `declined_jobs`. */
    orgScopedId: uniqueIndex('estimates_org_id_key').on(t.orgId, t.id),
    /* 0187: the staff member who signed on the customer's behalf is an
     *  account of this organization. */
    customerSignedBy: foreignKey({
      name: 'estimates_customer_signed_by_user_fk',
      columns: [t.orgId, t.customerSignedByUserId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
    /* ADR-009 Tier 1 (`drizzle/0188`): the code that set the discount in the approved total. A single-column key until `0188`. */
    discountCode: foreignKey({
      name: 'estimates_discount_code_fk',
      columns: [t.orgId, t.discountCodeId],
      foreignColumns: [discountCodes.orgId, discountCodes.id],
    }).onDelete('restrict'),
  }),
)

export const estimateLines = pgTable(
  'estimate_lines',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    description: varchar('description', { length: 300 }).notNull(),
    descriptionAr: varchar('description_ar', { length: 300 }),
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitPriceHalalas: money('unit_price_halalas').notNull(),
    partSku: varchar('part_sku', { length: 64 }),
    sort: integer('sort').notNull().default(0),
    /* ── Job core C1 (`drizzle/0228`) ──────────────────────────────────────
     * The version the line belongs to (null on a line the legacy estimate
     * route wrote), its type (`part | labour | paint`; null on a legacy line,
     * read as `kind`), and the payer's decision. `approvedHalalas` is set
     * exactly when the decision is `adjusted`; a reason is required for
     * `adjusted` and `rejected`. Rework is never billable. */
    versionId: varchar('version_id', { length: ULID_LENGTH }),
    lineType: varchar('line_type', { length: 16 }),
    payerDecision: varchar('payer_decision', { length: 12 }).notNull().default('pending'),
    approvedHalalas: money('approved_halalas'),
    decisionReason: text('decision_reason'),
    isRework: boolean('is_rework').notNull().default(false),
    recommendNextVisit: boolean('recommend_next_visit').notNull().default(false),
    photoCount: integer('photo_count').notNull().default(0),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('estimate_lines_org_id_key').on(t.orgId, t.id),
    byEstimate: index('estimate_lines_estimate_idx').on(t.orgId, t.estimateId),
    byVersion: index('estimate_lines_version_idx').on(t.orgId, t.versionId),
    versionRef: foreignKey({
      name: 'estimate_lines_version_fk',
      columns: [t.orgId, t.estimateId, t.versionId],
      foreignColumns: [estimateVersions.orgId, estimateVersions.estimateId, estimateVersions.id],
    }).onDelete('restrict'),
    /* ADR-009 Tier 1 (`drizzle/0137`): the approved total is the sum of these
     *  lines; an orphan line is money in no document. */
    estimate: foreignKey({
      name: 'estimate_lines_estimate_fk',
      columns: [t.orgId, t.estimateId],
      foreignColumns: [estimates.orgId, estimates.id],
    }).onDelete('restrict'),
  }),
)

export const approvalLines = pgTable('approval_lines', {
  ...tenant,
  seq: integer('seq').notNull(),
  item: varchar('item', { length: 300 }).notNull(),
  itemAr: varchar('item_ar', { length: 300 }),
  qty: doublePrecision('qty').notNull().default(1),
  unitPriceHalalas: money('unit_price_halalas').notNull().default(0),
  kind: varchar('kind', { length: 16 }),
  urgency: varchar('urgency', { length: 16 }),
  note: text('note'),
  noteAr: text('note_ar'),
})

/** One per customer-approval session.
 *
 *  The customer reaches the approval page through a single-use link — a URL
 *  that contains an opaque, hashed bearer token. The link is bound at issuance
 *  to a specific estimate `version` so a re-issued revision cannot be approved
 *  on a stale token; it expires (24h default); and it dies the moment a `/sign`
 *  call consumes it. Subsequent reads of a used token are 410, not "still
 *  good".
 *
 *  Like `otp_challenges`, the plaintext token is never written: only its SHA-256
 *  digest. The plaintext is returned once at issuance, lives in the customer's
 *  SMS/email, and is gone. */
export const approvalLinks = pgTable(
  'approval_links',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    /** The estimate `version` locked at issue time. The public route refuses a
     *  sign against an estimate whose `version` has moved past this — the
     *  advisor must re-issue. */
    estimateVersion: integer('estimate_version').notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    /** SHA-256 of the opaque token. The plaintext lives only in the issuance
     *  response and the customer's inbox. */
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Null until a `/sign` call succeeds. Stamped with the action that closed
     *  the link — `approve`, `reject`, `request_changes`. */
    usedAt: timestamp('used_at', { withTimezone: true }),
    consumedByAction: varchar('consumed_by_action', { length: 24 }),
    /** Most recent reminder SMS sent (24h link, 8h cadence, capped at 2). */
    lastReminderAt: timestamp('last_reminder_at', { withTimezone: true }),
    reminderCount: integer('reminder_count').notNull().default(0),
    /** The OTP challenge that proved the link belonged to the customer. Bound
     *  here so a `/sign` cannot reuse a challenge issued against a different
     *  estimate. */
    signatureChallengeId: varchar('signature_challenge_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    tokenPerOrg: uniqueIndex('approval_links_token_idx').on(t.orgId, t.tokenHash),
    byEstimate: index('approval_links_estimate_idx').on(t.orgId, t.estimateId, t.usedAt),
    /** Partial index — the reminder worker only scans active rows. */
    activeByExpiresAt: index('approval_links_active_idx')
      .on(t.expiresAt)
      .where(sql`used_at IS NULL`),
  }),
)

/** The evidence a customer-side approval leaves behind. Append-only; the
 *  trigger from 0011 applies so it cannot be edited after capture.
 *
 *  Both the drawn SVG path and the typed full-name surface use the same row —
 *  one of `signatureSvgPath` / `fullName` is set, `signatureShape` says which.
 *  The audit log carries a digest of the path and the originating IP/user-agent;
 *  the row itself holds the artifact for replay.
 *
 *  `approvalLinkId` names the one-time link the customer signed through, or is
 *  NULL when they signed while signed in — at the counter or in the portal,
 *  with no link (0175). Such a row still carries `challengeId`: the one-time
 *  code that proved the phone stands in for the token. */
export const approvalEvidence = pgTable(
  'approval_evidence',
  {
    ...tenant,
    approvalLinkId: varchar('approval_link_id', { length: ULID_LENGTH }),
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    estimateVersion: integer('estimate_version').notNull(),
    /** `'drawn'` — `signatureSvgPath` carries the path. `'typed'` —
     *  `fullName` carries the customer's name and `consent: true` was ticked. */
    signatureShape: varchar('signature_shape', { length: 16 }).notNull(),
    signatureSvgPath: text('signature_svg_path'),
    fullName: varchar('full_name', { length: 200 }),
    /** `'approve'` · `'reject'` · `'request_changes'`. */
    action: varchar('action', { length: 24 }).notNull(),
    acceptedLineIds: jsonb('accepted_line_ids').$type<string[] | null>(),
    reason: text('reason'),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    /** Idempotency: the OTP challenge that authorised the sign. */
    challengeId: varchar('challenge_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byLink: index('approval_evidence_link_idx').on(t.orgId, t.approvalLinkId),
    byEstimate: index('approval_evidence_estimate_idx').on(t.orgId, t.estimateId),
  }),
)

/** Video Estimates — a walkthrough clip on an estimate. The bytes live in the
 *  A1 media store; `storageKey` is never returned to a client, which reads
 *  `GET /estimate-videos/:id/file` instead. */
export const estimateVideos = pgTable(
  'estimate_videos',
  {
    ...tenant,
    estimateId: varchar('estimate_id', { length: ULID_LENGTH }).notNull(),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    caption: varchar('caption', { length: 300 }),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({ byEstimate: index('estimate_videos_estimate_idx').on(t.orgId, t.estimateId) }),
)
