/** Branded documents: drawing an invoice, estimate or job card in the
 *  organization's brand, archiving the drawn copy, reading the archive, and
 *  the pieces a send needs (recipient, sender name, audit row).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows; the route presents them. Queries live in
 *  `branded-documents.repository.ts`; the record, brand profile, assets and
 *  templates come from `branding/assemble.ts`. The staff-only check and the
 *  per-kind grants are made by the route, `routes/branded-documents.ts`, which
 *  also explains what the archive is and why it is immutable.
 */
import { createHash } from 'node:crypto'
import { ulid } from 'ulid'
import {
  LOCKED_LABELS,
  renderBrandedDocument,
  sampleBrandedData,
  type BrandedDocumentPreview,
  type BrandedKind,
  type BrandedLocale,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import {
  loadAssets,
  loadBranchDetails,
  loadProfile,
  loadRecord,
  loadSampleTemplateBody,
  loadTemplateBody,
  type AssembledRecord,
} from '../../branding/assemble'
import type { Principal, Tx } from '../../db/tenant'
import type { Env } from '../../env'
import type { RequestMeta } from '../../http/context'
import { notFound, ruleViolated } from '../../http/errors'
import type { DocumentStore } from '../../storage/documents'
import * as repo from './branded-documents.repository'
import type { BrandedDocumentRow } from './branded-documents.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** What drawing a document needs from the app beyond the transaction. */
export interface DrawDeps {
  documentStore: DocumentStore
  env: Pick<Env, 'VAT_RATE_BPS'>
}

export interface DrawRequest {
  kind: BrandedKind
  locale: BrandedLocale
  record?: string
  templateId?: string
  sample?: boolean
}

const todayInRiyadh = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

const titleOf = (kind: BrandedKind, locale: BrandedLocale, code: string) => `${LOCKED_LABELS.title[kind][locale]} ${code}`

/** The organization's display name in the given locale ('' when unknown). */
function nameIn(org: { name: string; nameAr: string | null } | undefined, locale: BrandedLocale): string {
  return (locale === 'ar' ? org?.nameAr : null) ?? org?.name ?? ''
}

interface Drawn {
  preview: BrandedDocumentPreview
  record: AssembledRecord | null
  brandVersion: number | null
  orgName: string
}

/** Draws one document inside an open tenant transaction. */
async function draw(tx: Tx, deps: DrawDeps, principal: Principal, request: DrawRequest): Promise<Drawn> {
  const { kind, locale } = request
  const sample = request.sample === true
  const profile = await loadProfile(tx, principal.orgId)
  const assets = await loadAssets(tx, deps.documentStore, principal.orgId, profile)

  let record: AssembledRecord | null = null
  let data = sampleBrandedData(kind, locale)
  if (!sample) {
    record = await loadRecord(tx, principal.orgId, kind, request.record as string, locale, deps.env.VAT_RATE_BPS, todayInRiyadh())
    data = record.data
  }
  if (request.templateId) {
    data = {
      ...data,
      bodyText: sample
        ? await loadSampleTemplateBody(tx, kind, locale, request.templateId)
        : await loadTemplateBody(tx, kind, locale, request.templateId, (record as AssembledRecord).values),
    }
  }

  const branchId = record?.branchId ?? principal.branchId
  const branch = await loadBranchDetails(tx, principal.orgId, branchId)
  const rendered = renderBrandedDocument({ kind, locale, profile, branch, assets, data, sample })
  const org = await repo.findOrgNames(tx, principal.orgId)

  return {
    preview: {
      kind,
      locale,
      sample,
      html: rendered.html,
      lockedBlocks: rendered.lockedBlocks,
      emptyBlocks: rendered.emptyBlocks,
      recordCode: record?.recordCode ?? null,
    },
    record,
    brandVersion: profile?.version ?? null,
    orgName: nameIn(org, locale),
  }
}

/** A real record or a labelled sample, drawn and returned — nothing kept. */
export async function preview(tx: Tx, deps: DrawDeps, principal: Principal, input: DrawRequest): Promise<BrandedDocumentPreview> {
  const drawn = await draw(tx, deps, principal, input)
  return drawn.preview
}

/** Draws the document and keeps it. An invoice is archived only once issued. */
export async function archive(
  tx: Tx,
  deps: DrawDeps,
  principal: Principal,
  input: DrawRequest,
  meta: AuditMeta = {},
): Promise<BrandedDocumentRow> {
  const drawn = await draw(tx, deps, principal, input)
  const record = drawn.record as AssembledRecord
  if (input.kind === 'invoice' && !record.issued) {
    throw ruleViolated('A draft invoice is not a tax document and is not archived. Issue it first.', 'record')
  }
  const html = drawn.preview.html
  const created = await repo.insertDocument(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: record.branchId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
    kind: input.kind,
    locale: input.locale,
    recordId: record.recordId,
    recordCode: record.recordCode,
    templateId: input.templateId ?? null,
    title: titleOf(input.kind, input.locale, record.recordCode),
    html,
    sha256: createHash('sha256').update(html).digest('hex'),
    sizeBytes: Buffer.byteLength(html),
    brandVersion: drawn.brandVersion,
  })
  if (!created) throw notFound('Branded document')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'branded_document',
    entityId: created.id,
    after: { ...created, html: undefined },
    ...meta,
  })
  return created
}

export function listArchive(tx: Tx, filter: { kind?: BrandedKind; recordCode?: string }): Promise<BrandedDocumentRow[]> {
  return repo.listDocuments(tx, filter)
}

/** One archived document, or 404. */
export async function archivedDocument(tx: Tx, id: string): Promise<BrandedDocumentRow> {
  const row = await repo.findDocument(tx, id)
  if (!row) throw notFound('Branded document')
  return row
}

/** The e-mail address on the archived document's record, if any. */
export async function recordEmail(
  tx: Tx,
  deps: DrawDeps,
  principal: Principal,
  row: BrandedDocumentRow,
  locale: BrandedLocale,
): Promise<string | null> {
  const record = await loadRecord(tx, principal.orgId, row.kind as BrandedKind, row.recordId, locale, deps.env.VAT_RATE_BPS, todayInRiyadh())
  return record.customerEmail
}

/** The name the e-mail is sent under. */
export async function senderName(tx: Tx, principal: Principal, locale: BrandedLocale): Promise<string> {
  return nameIn(await repo.findOrgNames(tx, principal.orgId), locale)
}

/** Records a send — the address masked to its first letter and domain. */
export async function recordSend(
  tx: Tx,
  principal: Principal,
  row: BrandedDocumentRow,
  sent: { locale: BrandedLocale; mock: boolean; to: string },
  meta: AuditMeta = {},
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'branded_document',
    entityId: row.id,
    after: { command: 'send', locale: sent.locale, mock: sent.mock, to: sent.to.replace(/^(.).*@/, '$1***@') },
    ...meta,
  })
}
