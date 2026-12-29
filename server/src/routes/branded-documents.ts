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
 *
 *  The rules live in `modules/branded-documents/branded-documents.service.ts`
 *  and the queries in its repository; this file parses, checks the grants and
 *  presents.
 */
import type { FastifyInstance } from 'fastify'
import {
  brandedDocumentRequest,
  brandedDocumentSend,
  fieldHidden,
  type BrandedDocumentArchiveRow,
  type BrandedKind,
  type BrandedLocale,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import type { Env } from '../env'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import type { EmailSender } from '../integrations/email'
import { requirePermission } from '../security/permissions'
import type { DocumentStore } from '../storage/documents'
import * as branded from '../modules/branded-documents/branded-documents.service'
import type { BrandedDocumentRow } from '../modules/branded-documents/branded-documents.repository'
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
/** Documents that print what the customer is charged. */
const PRICED_KINDS: readonly BrandedKind[] = ['invoice', 'estimate']

function staffOnly(principal: Principal): void {
  if (NON_STAFF_SCOPES.includes(principal.scope)) {
    throw forbidden({
      en: 'Branded documents are produced by staff. A customer opens their copy from the portal.',
      ar: 'يُصدر الموظفون هذه المستندات، ويفتح العميل نسخته من البوابة.',
    })
  }
}

/** The document's own module, and the prices printed in it. A finished page
 *  cannot have a figure taken out of it, so a role the prices are hidden from
 *  is refused the document rather than given one without them. */
function requireDocument(principal: Principal, kind: BrandedKind, action: 'v' | 'c'): void {
  requirePermission(principal, MODULE_FOR_KIND[kind], action)
  if (!PRICED_KINDS.includes(kind) || !fieldHidden('Estimate prices', principal.role)) return
  throw forbidden({
    en: 'This document shows prices, which are hidden for your role. Ask the service advisor for a copy.',
    ar: 'يعرض هذا المستند أسعارًا مخفية عن دورك. اطلب نسخة من مستشار الخدمة.',
  })
}

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } } }, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

function present(row: BrandedDocumentRow): BrandedDocumentArchiveRow {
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
    requireDocument(principal, input.kind, 'v')
    return withTenant(deps.db, principal, (tx) => branded.preview(tx, deps, principal, input))
  })

  app.post('/branded-documents', async (request, reply) => {
    const principal = principalOf(request)
    staffOnly(principal)
    const input = parse(brandedDocumentRequest, request.body)
    if (input.sample) throw badRequest('A sample is not archived.', 'sample')
    requireDocument(principal, input.kind, 'c')

    const row = await withTenant(deps.db, principal, (tx) => branded.archive(tx, deps, principal, input, metaOf(request)))
    reply.code(201)
    return present(row)
  })

  app.get('/branded-documents', async (request) => {
    const principal = principalOf(request)
    staffOnly(principal)
    const query = (request.query ?? {}) as { kind?: string; record?: string }
    const kind = KINDS.find((k) => k === query.kind)
    if (query.kind && !kind) throw badRequest('Unknown document kind.', 'kind')
    if (kind) requireDocument(principal, kind, 'v')
    else requirePermission(principal, 'admin', 'v')
    const rows = await withTenant(deps.db, principal, (tx) =>
      branded.listArchive(tx, { kind, recordCode: query.record }),
    )
    return { rows: rows.map(present) }
  })

  async function archived(principal: Principal, id: string, action: 'v' | 'c') {
    staffOnly(principal)
    const row = await withTenant(deps.db, principal, (tx) => branded.archivedDocument(tx, id))
    requireDocument(principal, row.kind as BrandedKind, action)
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
      (await withTenant(deps.db, principal, (tx) => branded.recordEmail(tx, deps, principal, row, locale)))
    if (!to) throw badRequest('The customer has no email on record. Give an address to send to.', 'to')

    const orgName = await withTenant(deps.db, principal, (tx) => branded.senderName(tx, principal, locale))
    const sent = await deps.email.send({
      to,
      locale,
      template: {
        kind: 'branded-document',
        orgName,
        title: row.title,
        documentHtml: row.html,
      },
    })
    await withTenant(deps.db, principal, (tx) =>
      branded.recordSend(tx, principal, row, { locale, mock: sent.mock, to }, metaOf(request)),
    )
    reply.code(202)
    return { sent: true, mock: sent.mock, locale }
  })
}
