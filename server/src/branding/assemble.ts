/** Assembles a branded document from the system of record (V5-02).
 *
 *  This is the only place a record, a brand profile and a template meet. It
 *  *reads*; it writes nothing. What it hands the pure renderer in
 *  `@salis/contract` (`renderBrandedDocument`) is:
 *
 *  - **locked data** — number, issue time, seller identity, buyer, lines,
 *    totals, the stored ZATCA QR payload — all read from the invoice /
 *    estimate / job card and the organization, never from the brand profile
 *    or a template. On an issued invoice the seller VAT number is the one
 *    frozen on the invoice at issue (`invoices.seller_vat_number`), not
 *    today's organization number, exactly as the existing print does.
 *  - **brand data** — the profile, the branch's printable details and the
 *    logo / stamp / signature / letterhead as `data:` URIs read from the
 *    stored documents, so an archived copy keeps drawing the way it was drawn
 *    after the logo is later replaced.
 *  - **template wording** — a saved template's body with its `{{placeholders}}`
 *    filled from the same record. A name the record has no value for prints
 *    "—", never the braces.
 *
 *  Nothing here recomputes a total or a QR payload. A figure the document
 *  prints is a figure the record holds.
 */
import { and, asc, eq, isNull, sql, type AnyColumn } from 'drizzle-orm'
import {
  BRAND_IMAGE_MAX_BYTES,
  BRAND_IMAGE_MIME,
  brandLayouts,
  checkTemplatePlaceholders,
  formatSar,
  renderTemplate,
  sampleBrandedData,
  TEMPLATE_SAMPLE_VALUES,
  type BrandBranchView,
  type BrandedAssets,
  type BrandedDocumentData,
  type BrandedKind,
  type BrandedLocale,
  type BrandProfileView,
  type TemplateKind,
} from '@salis/contract'
import {
  branches,
  brandBranchDetails,
  brandProfiles,
  customers,
  documents,
  documentTemplates,
  estimateLines,
  estimates,
  invoiceLines,
  invoices,
  jobCards,
  organizations,
  users,
  vehicles,
} from '../db/schema'
import type { Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import type { DocumentStore } from '../storage/documents'

type ProfileRow = typeof brandProfiles.$inferSelect

export function presentProfile(row: ProfileRow): BrandProfileView {
  const layouts = brandLayouts.safeParse(row.layouts)
  return {
    id: row.id,
    version: row.version,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    taglineAr: row.taglineAr,
    taglineEn: row.taglineEn,
    primaryColour: row.primaryColour,
    accentColour: row.accentColour,
    textColour: row.textColour,
    fontFamily: row.fontFamily as BrandProfileView['fontFamily'],
    baseFontPt: row.baseFontPt,
    paper: row.paper as BrandProfileView['paper'],
    headerAlign: row.headerAlign as BrandProfileView['headerAlign'],
    logoDocumentId: row.logoDocumentId,
    stampDocumentId: row.stampDocumentId,
    signatureDocumentId: row.signatureDocumentId,
    letterheadDocumentId: row.letterheadDocumentId,
    signatoryNameAr: row.signatoryNameAr,
    signatoryNameEn: row.signatoryNameEn,
    signatoryTitleAr: row.signatoryTitleAr,
    signatoryTitleEn: row.signatoryTitleEn,
    footerNoteAr: row.footerNoteAr,
    footerNoteEn: row.footerNoteEn,
    layouts: layouts.success ? layouts.data : {},
  }
}

export async function loadProfile(tx: Tx, orgId: string): Promise<BrandProfileView | null> {
  const [row] = await tx
    .select()
    .from(brandProfiles)
    .where(and(eq(brandProfiles.orgId, orgId), isNull(brandProfiles.deletedAt)))
    .limit(1)
  return row ? presentProfile(row) : null
}

export async function loadBranchDetails(tx: Tx, orgId: string, branchId: string | null): Promise<BrandBranchView | null> {
  if (!branchId) return null
  const [row] = await tx
    .select({ details: brandBranchDetails, name: branches.name })
    .from(brandBranchDetails)
    .innerJoin(branches, eq(branches.id, brandBranchDetails.branchId))
    .where(and(eq(brandBranchDetails.orgId, orgId), eq(brandBranchDetails.branchId, branchId), isNull(brandBranchDetails.deletedAt)))
    .limit(1)
  if (!row) return null
  const d = row.details
  return {
    branchId,
    branchName: row.name,
    addressAr: d.addressAr,
    addressEn: d.addressEn,
    phone: d.phone,
    email: d.email,
    hoursAr: d.hoursAr,
    hoursEn: d.hoursEn,
  }
}

async function bytesOf(store: DocumentStore, storageKey: string, orgId: string): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of await store.read(storageKey, orgId)) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  return Buffer.concat(chunks)
}

/** Resolves one brand image id to a `data:` URI, or null when it is unset, was
 *  deleted, or is no longer an acceptable image. A broken asset must not break
 *  a tax document: the optional block simply has nothing to show. */
async function assetUri(tx: Tx, store: DocumentStore, orgId: string, id: string | null): Promise<string | null> {
  if (!id) return null
  const [row] = await tx
    .select({ mimeType: documents.mimeType, sizeBytes: documents.sizeBytes, storageKey: documents.storageKey })
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.orgId, orgId), isNull(documents.deletedAt)))
    .limit(1)
  if (!row || !BRAND_IMAGE_MIME.includes(row.mimeType) || row.sizeBytes > BRAND_IMAGE_MAX_BYTES) return null
  try {
    const bytes = await bytesOf(store, row.storageKey, orgId)
    return `data:${row.mimeType};base64,${bytes.toString('base64')}`
  } catch {
    return null
  }
}

export async function loadAssets(
  tx: Tx,
  store: DocumentStore,
  orgId: string,
  profile: BrandProfileView | null,
): Promise<BrandedAssets> {
  if (!profile) return { logo: null, stamp: null, signature: null, letterhead: null }
  const [logo, stamp, signature, letterhead] = await Promise.all([
    assetUri(tx, store, orgId, profile.logoDocumentId),
    assetUri(tx, store, orgId, profile.stampDocumentId),
    assetUri(tx, store, orgId, profile.signatureDocumentId),
    assetUri(tx, store, orgId, profile.letterheadDocumentId),
  ])
  return { logo, stamp, signature, letterhead }
}

/** What an editor needs to know before it accepts an asset id: the id names a
 *  live image of an acceptable type and size in this organization. */
export async function assertBrandImage(tx: Tx, orgId: string, id: string, field: string): Promise<void> {
  const [row] = await tx
    .select({ mimeType: documents.mimeType, sizeBytes: documents.sizeBytes })
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.orgId, orgId), isNull(documents.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Document')
  if (!BRAND_IMAGE_MIME.includes(row.mimeType)) {
    throw badRequest('A brand image must be a PNG, JPEG or WebP file.', field)
  }
  if (row.sizeBytes > BRAND_IMAGE_MAX_BYTES) {
    throw badRequest(`A brand image may not exceed ${BRAND_IMAGE_MAX_BYTES / (1024 * 1024)} MB.`, field)
  }
}

/* ── the record ────────────────────────────────────────────────────────── */

const STATUS_LABEL: Readonly<Record<string, { ar: string; en: string }>> = {
  draft: { ar: 'مسودة', en: 'Draft' },
  pending_clearance: { ar: 'بانتظار الاعتماد', en: 'Pending clearance' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
  unpaid: { ar: 'غير مدفوعة', en: 'Unpaid' },
  partial: { ar: 'مدفوعة جزئيًا', en: 'Partly paid' },
  paid: { ar: 'مدفوعة', en: 'Paid' },
  overdue: { ar: 'متأخرة', en: 'Overdue' },
  cancelled: { ar: 'ملغاة', en: 'Cancelled' },
  credited: { ar: 'مُرتجعة', en: 'Credited' },
  sent: { ar: 'مرسل', en: 'Sent' },
  approved: { ar: 'معتمد', en: 'Approved' },
  expired: { ar: 'منتهي', en: 'Expired' },
}
const statusLabel = (status: string, locale: BrandedLocale): string => STATUS_LABEL[status]?.[locale] ?? status

export interface AssembledRecord {
  recordId: string
  recordCode: string
  /** The branch the document belongs to; selects the printable details. */
  branchId: string | null
  /** A customer e-mail on file, for "send". */
  customerEmail: string | null
  /** The invoice has been issued (has a tax point). Always true for the
   *  other kinds. */
  issued: boolean
  data: BrandedDocumentData
  /** Values for the template's placeholders, by name. */
  values: Record<string, string>
}

const idOrCode = (id: AnyColumn, code: AnyColumn, ref: string) => sql`(${id} = ${ref} or ${code} = ${ref})`
const dateOnly = (iso: Date | string | null): string => (iso ? new Date(iso).toISOString().slice(0, 10) : '—')

async function sellerOf(tx: Tx, orgId: string, branchId: string | null, vatOverride: string | null) {
  const [org] = await tx
    .select({ name: organizations.name, nameAr: organizations.nameAr, vatNumber: organizations.vatNumber, crNumber: organizations.crNumber })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  if (!org) throw notFound('Organization')
  const [branch] = branchId
    ? await tx
        .select({ name: branches.name, address: branches.address, city: branches.city })
        .from(branches)
        .where(and(eq(branches.id, branchId), eq(branches.orgId, orgId)))
        .limit(1)
    : []
  const address = [branch?.address, branch?.city].filter((v): v is string => Boolean(v)).join(', ')
  return {
    orgName: org.name,
    branchName: branch?.name ?? org.name,
    seller: {
      nameAr: org.nameAr ?? org.name,
      nameEn: org.name,
      vatNumber: vatOverride ?? org.vatNumber,
      crNumber: org.crNumber,
      address: address || null,
    },
  }
}

async function customerEmailOf(tx: Tx, customerId: string | null): Promise<string | null> {
  if (!customerId) return null
  const [row] = await tx.select({ email: customers.email }).from(customers).where(eq(customers.id, customerId)).limit(1)
  return row?.email ?? null
}

async function vehicleOf(tx: Tx, vehicleId: string | null) {
  if (!vehicleId) return null
  const [row] = await tx
    .select({ plate: vehicles.plate, makeModel: vehicles.makeModel, mileageKm: vehicles.mileageKm })
    .from(vehicles)
    .where(eq(vehicles.id, vehicleId))
    .limit(1)
  return row ?? null
}

export async function loadRecord(
  tx: Tx,
  orgId: string,
  kind: BrandedKind,
  ref: string,
  locale: BrandedLocale,
  vatRateBps: number,
  today: string,
): Promise<AssembledRecord> {
  const money = (halalas: number) => formatSar(halalas)

  if (kind === 'invoice') {
    const [inv] = await tx
      .select()
      .from(invoices)
      .where(and(isNull(invoices.deletedAt), idOrCode(invoices.id, invoices.code, ref)))
      .limit(1)
    if (!inv) throw notFound('Invoice')
    const lines = await tx.select().from(invoiceLines).where(and(eq(invoiceLines.invoiceId, inv.id), isNull(invoiceLines.deletedAt))).orderBy(asc(invoiceLines.sort))
    const who = await sellerOf(tx, orgId, inv.branchId, inv.sellerVatNumber)
    const vehicle = await vehicleOf(tx, inv.vehicleId)
    return {
      recordId: inv.id,
      recordCode: inv.code,
      branchId: inv.branchId,
      customerEmail: await customerEmailOf(tx, inv.customerId),
      issued: inv.issuedAt !== null,
      data: {
        number: inv.code,
        issuedAt: inv.issuedAt ? inv.issuedAt.toISOString() : null,
        statusLabel: statusLabel(inv.status, locale),
        seller: who.seller,
        buyer: { name: inv.customerName, vatNumber: inv.buyerVatNumber },
        vehicle: null,
        lines: lines.map((l) => ({ description: l.description, descriptionAr: l.descriptionAr, qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
        totals: {
          subtotalHalalas: inv.subtotalHalalas,
          discountHalalas: inv.discountHalalas,
          taxHalalas: inv.taxHalalas,
          totalHalalas: inv.totalHalalas,
        },
        vatRateBps,
        qrPayload: inv.qrCode,
        bodyText: null,
      },
      values: {
        'org.name': who.orgName,
        'org.vatNumber': who.seller.vatNumber ?? '—',
        'branch.name': who.branchName,
        'customer.name': inv.customerName,
        today,
        'invoice.number': inv.code,
        'invoice.subtotal': money(inv.subtotalHalalas),
        'invoice.vat': money(inv.taxHalalas),
        'invoice.total': money(inv.totalHalalas),
        'invoice.dueDate': dateOnly(inv.dueDate),
        'vehicle.plate': vehicle?.plate ?? '—',
      },
    }
  }

  if (kind === 'estimate') {
    const [est] = await tx
      .select()
      .from(estimates)
      .where(and(isNull(estimates.deletedAt), idOrCode(estimates.id, estimates.code, ref)))
      .limit(1)
    if (!est) throw notFound('Estimate')
    const lines = await tx.select().from(estimateLines).where(and(eq(estimateLines.estimateId, est.id), isNull(estimateLines.deletedAt))).orderBy(asc(estimateLines.sort))
    const who = await sellerOf(tx, orgId, est.branchId, null)
    const vehicle = await vehicleOf(tx, est.vehicleId)
    return {
      recordId: est.id,
      recordCode: est.code,
      branchId: est.branchId,
      customerEmail: await customerEmailOf(tx, est.customerId),
      issued: true,
      data: {
        number: est.code,
        issuedAt: est.createdAt.toISOString(),
        statusLabel: statusLabel(est.status, locale),
        seller: who.seller,
        buyer: { name: est.customerName, vatNumber: null },
        vehicle: null,
        lines: lines.map((l) => ({ description: l.description, descriptionAr: l.descriptionAr, qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
        totals: {
          subtotalHalalas: est.subtotalHalalas,
          discountHalalas: est.discountHalalas,
          taxHalalas: est.taxHalalas,
          totalHalalas: est.totalHalalas,
        },
        vatRateBps,
        qrPayload: null,
        bodyText: null,
      },
      values: {
        'org.name': who.orgName,
        'branch.name': who.branchName,
        'customer.name': est.customerName,
        today,
        'estimate.number': est.code,
        'estimate.total': money(est.totalHalalas),
        'estimate.validUntil': dateOnly(est.validUntil),
        'vehicle.plate': vehicle?.plate ?? '—',
        'vehicle.makeModel': vehicle?.makeModel ?? est.vehicleLabel,
      },
    }
  }

  const [job] = await tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), idOrCode(jobCards.id, jobCards.code, ref)))
    .limit(1)
  if (!job) throw notFound('Job card')
  const who = await sellerOf(tx, orgId, job.branchId, null)
  const vehicle = await vehicleOf(tx, job.vehicleId)
  const [tech] = job.assignedTechId
    ? await tx.select({ name: users.name, nameAr: users.nameAr }).from(users).where(eq(users.id, job.assignedTechId)).limit(1)
    : []
  return {
    recordId: job.id,
    recordCode: job.code,
    branchId: job.branchId,
    customerEmail: await customerEmailOf(tx, job.customerId),
    issued: true,
    data: {
      number: job.code,
      issuedAt: job.createdAt.toISOString(),
      statusLabel: statusLabel(job.status, locale),
      seller: who.seller,
      buyer: { name: job.customerName, vatNumber: null },
      vehicle: vehicle ? `${vehicle.makeModel} — ${vehicle.plate}` : job.vehicleLabel,
      lines: [],
      totals: { subtotalHalalas: 0, discountHalalas: 0, taxHalalas: 0, totalHalalas: 0 },
      vatRateBps,
      qrPayload: null,
      bodyText: null,
    },
    values: {
      'org.name': who.orgName,
      'branch.name': who.branchName,
      'customer.name': job.customerName,
      today,
      'job.code': job.code,
      'job.status': job.status,
      'vehicle.plate': vehicle?.plate ?? '—',
      'vehicle.makeModel': vehicle?.makeModel ?? job.vehicleLabel,
      'vehicle.mileage': vehicle ? String(vehicle.mileageKm) : '—',
      'technician.name': (locale === 'ar' ? tech?.nameAr : null) ?? tech?.name ?? '—',
    },
  }
}

/** The template's wording with its placeholders filled. Refuses a template of
 *  another kind or language: its names were checked against a different kind's
 *  allowlist, and a document printed in the wrong language is a defect. */
export async function loadTemplateBody(
  tx: Tx,
  kind: BrandedKind,
  locale: BrandedLocale,
  templateId: string,
  values: Readonly<Record<string, string>>,
): Promise<string> {
  const [tpl] = await tx
    .select({ kind: documentTemplates.kind, locale: documentTemplates.locale, body: documentTemplates.body, status: documentTemplates.status })
    .from(documentTemplates)
    .where(and(eq(documentTemplates.id, templateId), isNull(documentTemplates.deletedAt)))
    .limit(1)
  if (!tpl) throw notFound('Template')
  if (tpl.kind !== kind) throw badRequest(`That is a ${tpl.kind} template, not a ${kind} one.`, 'templateId')
  if (tpl.locale !== locale) {
    throw badRequest(`That template is written in ${tpl.locale === 'ar' ? 'Arabic' : 'English'}.`, 'templateId')
  }
  if (tpl.status === 'archived') throw badRequest('That template is archived.', 'templateId')
  return fill(kind as TemplateKind, tpl.body, values)
}

/** Fills every allowlisted name from `values`; a name with no value prints "—". */
function fill(kind: TemplateKind, body: string, values: Readonly<Record<string, string>>): string {
  const check = checkTemplatePlaceholders(kind, body)
  const filled: Record<string, string> = {}
  for (const name of check.used) filled[name] = values[name] ?? '—'
  return renderTemplate(body, filled)
}

/** A sample body for the preview of a saved template: its text with the
 *  contract's bracketed sample values, never a real record's. */
export async function loadSampleTemplateBody(
  tx: Tx,
  kind: BrandedKind,
  locale: BrandedLocale,
  templateId: string,
): Promise<string> {
  return loadTemplateBody(tx, kind, locale, templateId, TEMPLATE_SAMPLE_VALUES[locale])
}

export { sampleBrandedData }
