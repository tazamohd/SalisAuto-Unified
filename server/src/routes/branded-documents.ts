/** The branded document engine (V5-02 · P0-12) — preview, print, download,
 *  archive and send an invoice, estimate or job card in the organization's
 *  brand, with the legally fixed blocks untouched.
 *
 *    POST /branded-documents/preview        draw a document (a real record, or a
 *                                           labelled sample) and return its HTML
 *    POST /branded-documents                archive: draw it and keep it, forever
 *    GET  /branded-documents                the archive, by kind / record
 *    GET  /branded-documents/:id/file       the archived HTML, as a download
 *    POST /branded-documents/:id/send       e-mail the archived copy
 *
 *  **Print and download are the same bytes as the preview.** The screen shows
 *  the returned HTML in a sandboxed frame, prints that frame, and saves that
 *  HTML; there is no second renderer to disagree with the first.
 *
 *  **The archive is what was handed over.** A row holds the finished,
 *  self-contained HTML (images inlined), its SHA-256 and the brand version it
 *  was drawn with, and the database refuses to change or remove it. An invoice
 *  is archived only once it has been issued: before that it has no tax point and
 *  no QR payload, and a draft is not a tax document.
 *
 *  **Who may.** The document's own module decides, as it does for the record:
 *  `invoices` / `estimates` / `jobcards`. Preview and download need `v`;
 *  archive and send need `c`. A portal customer is refused outright — a
 *  customer's copy comes from the portal, not from the staff engine.
 *
 *  **Send** goes through the configured e-mail sender. With none configured it
 *  answers 503 and says so; nothing is sent and nothing is recorded as sent.
 *  Many mail apps drop inline images, so an e-mailed copy can lose the logo;
 *  the archived file is the copy of record.
 */
import { createHash } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  brandedDocumentRequest,
  brandedDocumentSend,
  LOCKED_LABELS,
  renderBrandedDocument,
  sampleBrandedData,
  type BrandedDocumentArchiveRow,
  type BrandedDocumentPreview,
  type BrandedKind,
  type BrandedLocale,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { brandedDocuments, organizations } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import type { Env } from '../env'
import { badRequest, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import type { EmailSender } from '../integrations/email'
import { requirePermission } from '../security/permissions'
import type { DocumentStore } from '../storage/documents'
import {
  loadAssets,
  loadBranchDetails,
  loadProfile,
  loadRecord,
  loadSampleTemplateBody,
  loadTemplateBody,
  type AssembledRecord,
} from '../branding/assemble'
import type { RouteDeps } from './collections'

export interface BrandedDocumentDeps extends RouteDeps {
  documentStore: DocumentStore
  email: EmailSender
  env: Pick<Env, 'VAT_RATE_BPS'>
}

const MODULE_FOR_KIND: Readonly<Record<BrandedKind, string>> = {
  invoice: 'invoices',
  estimate: 'estimates',
  'job-card': 'jobcards',
}

const KINDS: readonly BrandedKind[] = ['invoice', 'estimate', 'job-card']
const NON_STAFF_SCOPES: readonly string[] = ['self', 'external']

function staffOnly(principal: Principal): void {
  if (NON_STAFF_SCOPES.includes(principal.scope)) {
    throw forbidden('Branded documents are produced by staff. A customer opens their copy from the portal.')
  }
}

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: Array<string | number> }> } } }, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

const todayInRiyadh = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

interface Drawn {
  preview: BrandedDocumentPreview
  record: AssembledRecord | null
  brandVersion: number | null
  orgName: string
}

/** Draws one document inside an open tenant transaction. */
async function draw(
  tx: Tx,
  deps: BrandedDocumentDeps,
  principal: Principal,
  request: { kind: BrandedKind; locale: BrandedLocale; record?: string; templateId?: string; sample?: boolean },
): Promise<Drawn> {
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
  const [org] = await tx.select({ name: organizations.name, nameAr: organizations.nameAr }).from(organizations).where(eq(organizations.id, principal.orgId)).limit(1)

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
    orgName: (locale === 'ar' ? org?.nameAr : null) ?? org?.name ?? '',
  }
}

const titleOf = (kind: BrandedKind, locale: BrandedLocale, code: string) => `${LOCKED_LABELS.title[kind][locale]} ${code}`

function present(row: typeof brandedDocuments.$inferSelect): BrandedDocumentArchiveRow {
  return {
    id: row.id,
    kind: row.kind as BrandedKind,
    locale: row.locale as BrandedLocale,
    recordCode: row.recordCode,
    title: row.title,
    sha256: row.sha256,
    brandVersion: row.brandVersion,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  }
}

export function registerBrandedDocumentRoutes(app: FastifyInstance, deps: BrandedDocumentDeps): void {
  app.post('/branded-documents/preview', async (request) => {
    const principal = principalOf(request)
    staffOnly(principal)
    const input = parse(brandedDocumentRequest, request.body)
    requirePermission(principal, MODULE_FOR_KIND[input.kind], 'v')
    const drawn = await withTenant(deps.db, principal, (tx) => draw(tx, deps, principal, input))
    return drawn.preview
  })

  app.post('/branded-documents', async (request, reply) => {
    const principal = principalOf(request)
    staffOnly(principal)
    const input = parse(brandedDocumentRequest, request.body)
    if (input.sample) throw badRequest('A sample is not archived.', 'sample')
    requirePermission(principal, MODULE_FOR_KIND[input.kind], 'c')

    const row = await withTenant(deps.db, principal, async (tx) => {
      const drawn = await draw(tx, deps, principal, input)
      const record = drawn.record as AssembledRecord
      if (input.kind === 'invoice' && !record.issued) {
        throw ruleViolated('A draft invoice is not a tax document and is not archived. Issue it first.', 'record')
      }
      const html = drawn.preview.html
      const [created] = await tx
        .insert(brandedDocuments)
        .values({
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
        .returning()
      if (!created) throw notFound('Branded document')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'branded_document',
        entityId: created.id,
        after: { ...created, html: undefined },
        ...metaOf(request),
      })
      return created
    })
    reply.code(201)
    return present(row)
  })

  app.get('/branded-documents', async (request) => {
    const principal = principalOf(request)
    staffOnly(principal)
    const query = (request.query ?? {}) as { kind?: string; record?: string }
    const kind = KINDS.find((k) => k === query.kind)
    if (query.kind && !kind) throw badRequest('Unknown document kind.', 'kind')
    requirePermission(principal, kind ? MODULE_FOR_KIND[kind] : 'admin', 'v')
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx
        .select()
        .from(brandedDocuments)
        .where(
          and(
            isNull(brandedDocuments.deletedAt),
            kind ? eq(brandedDocuments.kind, kind) : undefined,
            query.record ? eq(brandedDocuments.recordCode, query.record) : undefined,
          ),
        )
        .orderBy(desc(brandedDocuments.createdAt))
        .limit(100),
    )
    return { rows: rows.map(present) }
  })

  async function archived(principal: Principal, id: string, action: 'v' | 'c') {
    staffOnly(principal)
    const row = await withTenant(deps.db, principal, async (tx) => {
      const [found] = await tx
        .select()
        .from(brandedDocuments)
        .where(and(eq(brandedDocuments.id, id), isNull(brandedDocuments.deletedAt)))
        .limit(1)
      return found
    })
    if (!row) throw notFound('Branded document')
    requirePermission(principal, MODULE_FOR_KIND[row.kind as BrandedKind], action)
    return row
  }

  app.get('/branded-documents/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    const { id } = request.params as { id: string }
    const row = await archived(principal, id, 'v')
    const name = `${row.recordCode}.html`.replace(/[^\w.-]/g, '_')
    reply.header('content-type', 'text/html; charset=utf-8')
    reply.header('content-disposition', `attachment; filename="${name}"`)
    reply.header('x-content-type-options', 'nosniff')
    reply.header('content-security-policy', "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox")
    reply.header('cache-control', 'private, no-store')
    return reply.send(row.html)
  })

  app.post('/branded-documents/:id/send', async (request, reply) => {
    const principal = principalOf(request)
    const { id } = request.params as { id: string }
    const input = parse(brandedDocumentSend, request.body)
    const row = await archived(principal, id, 'c')
    const locale = input.locale ?? (row.locale as BrandedLocale)

    const to =
      input.to ??
      (await withTenant(deps.db, principal, async (tx) => {
        const record = await loadRecord(tx, principal.orgId, row.kind as BrandedKind, row.recordId, locale, deps.env.VAT_RATE_BPS, todayInRiyadh())
        return record.customerEmail
      }))
    if (!to) throw badRequest('The customer has no email on record. Give an address to send to.', 'to')

    const [org] = await withTenant(deps.db, principal, (tx) =>
      tx.select({ name: organizations.name, nameAr: organizations.nameAr }).from(organizations).where(eq(organizations.id, principal.orgId)).limit(1),
    )
    const sent = await deps.email.send({
      to,
      locale,
      template: {
        kind: 'branded-document',
        orgName: (locale === 'ar' ? org?.nameAr : null) ?? org?.name ?? '',
        title: row.title,
        documentHtml: row.html,
      },
    })
    await withTenant(deps.db, principal, (tx) =>
      writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'branded_document',
        entityId: row.id,
        after: { command: 'send', locale, mock: sent.mock, to: to.replace(/^(.).*@/, '$1***@') },
        ...metaOf(request),
      }),
    )
    reply.code(202)
    return { sent: true, mock: sent.mock, locale }
  })
}
