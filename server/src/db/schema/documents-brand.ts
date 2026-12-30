/** Documents and brand: templates, generated documents, brand profiles,
 *  branded documents and franchise units. */
import { sql } from 'drizzle-orm'
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'

// ── BLK-013 wave 2 · pack AH2 ──
/* Admin remainder: templates, documents, franchise units, workshop tools and
 * their checkout log, and the sales playbook. `drizzle/0046_admin_remainder.sql`
 * carries the constraints and policies; each table is tenant-owned under the
 * usual FORCE'd `p_tenant` / `r_branch` / `r_self`-deny set. */

/** Document and message templates (Templates screen). Org-owned — written with
 *  `branch_id` null so every branch reads the same wording. Placeholders are
 *  checked against the per-kind allowlist in `@salis/contract` on every write. */
export const documentTemplates = pgTable(
  'document_templates',
  {
    ...tenant,
    name: varchar('name', { length: 120 }).notNull(),
    /** `estimate` · `invoice` · `job-card` · `sms` · `whatsapp` · `email`. */
    kind: varchar('kind', { length: 16 }).notNull(),
    /** `ar` · `en`. */
    locale: varchar('locale', { length: 2 }).notNull(),
    /** Email only. */
    subject: varchar('subject', { length: 200 }),
    body: text('body').notNull(),
    /** `draft` · `active` · `archived`. */
    status: varchar('status', { length: 16 }).notNull().default('draft'),
  },
  (t) => ({
    namePerKind: uniqueIndex('document_templates_org_kind_locale_name_idx')
      .on(t.orgId, t.kind, t.locale, t.name)
      .where(sql`${t.deletedAt} is null`),
    byOrg: index('document_templates_org_idx').on(t.orgId, t.kind, t.status),
  }),
)

/** Uploaded documents (Document Management). The bytes live on disk through
 *  `storage/documents.ts`; this row is the metadata and the only way to them.
 *  `storage_key` is never presented to a client. */
export const documents = pgTable(
  'documents',
  {
    ...tenant,
    title: varchar('title', { length: 200 }).notNull(),
    category: varchar('category', { length: 24 }).notNull().default('other'),
    /** Optional link to the record the document is about. Both or neither. */
    entityType: varchar('entity_type', { length: 16 }),
    entityId: varchar('entity_id', { length: ULID_LENGTH }),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    /** The type the file's own signature proved, not the upload's label. */
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: varchar('sha256', { length: 64 }).notNull(),
    storageKey: varchar('storage_key', { length: 200 }).notNull(),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    byOrg: index('documents_org_idx').on(t.orgId, t.branchId, t.category),
    byEntity: index('documents_entity_idx').on(t.orgId, t.entityType, t.entityId),
  }),
)

// ── V5-02 · brand identity and the branded document archive ──
/* `drizzle/0122_brand_profiles.sql` carries the CHECKs, the append-only
 * triggers on the archive and the policies. The profile is org-owned (written
 * with a null branch); a branch's printable details are their own table. */

/** One brand per organization. Tenant colours here are for documents only —
 *  the app UI keeps the SALIS blue and orange tokens. */
export const brandProfiles = pgTable(
  'brand_profiles',
  {
    ...tenant,
    nameAr: varchar('name_ar', { length: 200 }).notNull(),
    nameEn: varchar('name_en', { length: 200 }).notNull(),
    taglineAr: varchar('tagline_ar', { length: 200 }),
    taglineEn: varchar('tagline_en', { length: 200 }),
    primaryColour: varchar('primary_colour', { length: 7 }).notNull(),
    accentColour: varchar('accent_colour', { length: 7 }).notNull(),
    textColour: varchar('text_colour', { length: 7 }).notNull(),
    fontFamily: varchar('font_family', { length: 8 }).notNull().default('sans'),
    baseFontPt: integer('base_font_pt').notNull().default(10),
    paper: varchar('paper', { length: 2 }).notNull().default('a4'),
    headerAlign: varchar('header_align', { length: 6 }).notNull().default('start'),
    /** Soft links to `documents` rows (PNG / JPEG / WebP, at most 1 MB). */
    logoDocumentId: varchar('logo_document_id', { length: ULID_LENGTH }),
    stampDocumentId: varchar('stamp_document_id', { length: ULID_LENGTH }),
    signatureDocumentId: varchar('signature_document_id', { length: ULID_LENGTH }),
    letterheadDocumentId: varchar('letterhead_document_id', { length: ULID_LENGTH }),
    signatoryNameAr: varchar('signatory_name_ar', { length: 120 }),
    signatoryNameEn: varchar('signatory_name_en', { length: 120 }),
    signatoryTitleAr: varchar('signatory_title_ar', { length: 120 }),
    signatoryTitleEn: varchar('signatory_title_en', { length: 120 }),
    footerNoteAr: varchar('footer_note_ar', { length: 400 }),
    footerNoteEn: varchar('footer_note_en', { length: 400 }),
    /** Per-kind placement of the optional blocks. Never a locked block. */
    layouts: jsonb('layouts').notNull().default(sql`'{}'::jsonb`),
  },
  (t) => ({
    onePerOrg: uniqueIndex('brand_profiles_org_idx').on(t.orgId).where(sql`${t.deletedAt} is null`),
  }),
)

/** The address, phone, e-mail and hours the optional branch-details block
 *  prints for one branch (`branch_id` is that branch, never null). */
export const brandBranchDetails = pgTable(
  'brand_branch_details',
  {
    ...tenant,
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    addressAr: varchar('address_ar', { length: 300 }),
    addressEn: varchar('address_en', { length: 300 }),
    phone: varchar('phone', { length: 32 }),
    email: varchar('email', { length: 254 }),
    hoursAr: varchar('hours_ar', { length: 200 }),
    hoursEn: varchar('hours_en', { length: 200 }),
  },
  (t) => ({
    onePerBranch: uniqueIndex('brand_branch_details_branch_idx')
      .on(t.orgId, t.branchId)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** The archive: the finished document as it was drawn, with its hash and the
 *  brand version used. Append-only — the database refuses UPDATE, DELETE and
 *  TRUNCATE. */
export const brandedDocuments = pgTable(
  'branded_documents',
  {
    ...tenant,
    kind: varchar('kind', { length: 8 }).notNull(),
    locale: varchar('locale', { length: 2 }).notNull(),
    recordId: varchar('record_id', { length: ULID_LENGTH }).notNull(),
    recordCode: varchar('record_code', { length: 32 }).notNull(),
    templateId: varchar('template_id', { length: ULID_LENGTH }),
    title: varchar('title', { length: 200 }).notNull(),
    html: text('html').notNull(),
    sha256: varchar('sha256', { length: 64 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    brandVersion: integer('brand_version'),
  },
  (t) => ({
    byRecord: index('branded_documents_record_idx').on(t.orgId, t.kind, t.recordId, t.createdAt),
  }),
)

/** Franchise units (Franchise Management). `branch_id` is the franchised
 *  branch itself — never null here — so `r_branch` narrows a branch manager to
 *  their own unit, and the royalty base is that branch's own invoices. */
export const franchiseUnits = pgTable(
  'franchise_units',
  {
    ...tenant,
    /** The franchised branch itself, so NOT NULL here unlike the universal
     *  column (0046 declares it so; schema-parity holds the two together). */
    branchId: varchar('branch_id', { length: ULID_LENGTH }).notNull(),
    /** `FRN-0001`, assigned per tenant by `writers.ts`. */
    code: varchar('code', { length: 16 }).notNull(),
    franchiseeName: varchar('franchisee_name', { length: 200 }).notNull(),
    franchiseeContact: varchar('franchisee_contact', { length: 200 }),
    agreementStart: date('agreement_start').notNull(),
    agreementEnd: date('agreement_end'),
    /** Basis points: 500 = 5.00%. */
    royaltyRateBps: integer('royalty_rate_bps').notNull().default(0),
    feeHalalas: money('fee_halalas').notNull().default(0),
    /** `prospect` · `active` · `suspended` · `terminated`. */
    status: varchar('status', { length: 16 }).notNull().default('prospect'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('franchise_units_org_code_idx').on(t.orgId, t.code),
    oncePerBranch: uniqueIndex('franchise_units_org_branch_idx')
      .on(t.orgId, t.branchId)
      .where(sql`${t.deletedAt} is null`),
  }),
)
