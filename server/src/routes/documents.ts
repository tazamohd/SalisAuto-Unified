/** Document Management uploads and downloads (BLK-013 wave 2, pack AH).
 *
 *  The metadata is an ordinary collection (`documents` in `registry.ts`: list,
 *  `PATCH`, soft delete through the generic router, gated on `admin`). The two
 *  things the generic router cannot do live here:
 *
 *  - `POST /documents/upload` — the only way bytes enter. Multipart, one file.
 *    The declared type must be in `DOCUMENT_MIME_TYPES` **and** the file's own
 *    leading bytes must match it (a `%PDF-` header for a PDF, the JPEG/PNG/WebP
 *    signatures for images), so a renamed executable is refused rather than
 *    stored under a trusted type. Capped at `DOCUMENT_MAX_BYTES`. The SHA-256
 *    of the bytes is recorded so a download can be checked against what was
 *    uploaded. There is no virus scanner in this codebase — the inspection
 *    media path has none either — so the type allowlist, the signature check
 *    and serving every download as an attachment with `nosniff` are the
 *    controls, and the screen does not claim a scan.
 *  - `GET /documents/:id/file` — the only path to the bytes, gated on
 *    `admin:v` and resolved through the RLS-scoped row, so another
 *    organization's document id is a 404, never a 403.
 *
 *  Metadata travels on the query string rather than as multipart fields:
 *  `request.file()` only reliably sees fields that arrive before the file part
 *  (the same reason `POST /inspection-findings/:id/media` does this).
 */
import { createHash } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { DOCUMENT_MAX_BYTES, DOCUMENT_MIME_TYPES, documentUploadMeta, type DocumentMimeType } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { randomCode } from '../compliance-writers'
import { documents } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { findOne } from '../query'
import { requirePermission } from '../security/permissions'
import type { MediaStore } from '../storage/media'
import { presentRow, type RouteDeps } from './collections'

export interface DocumentRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

function documentsDef() {
  const found = collectionByKey('documents')
  if (!found) throw new Error('collection "documents" is not registered')
  return found
}

/** Does `bytes` start the way a file of `mimeType` must? */
export function matchesSignature(mimeType: DocumentMimeType, bytes: Buffer): boolean {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b)
  switch (mimeType) {
    case 'application/pdf':
      return bytes.subarray(0, 5).toString('latin1') === '%PDF-'
    case 'image/jpeg':
      return starts(0xff, 0xd8, 0xff)
    case 'image/png':
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
    case 'image/webp':
      return bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP'
    default:
      return false
  }
}

/** A filename safe to put in a `content-disposition` header. */
function safeFilename(name: string | null, code: string, mimeType: string): string {
  const ext = mimeType === 'application/pdf' ? 'pdf' : mimeType.split('/')[1] ?? 'bin'
  const base = (name ?? '').replace(/[^\w.\- ]+/g, '_').trim().slice(0, 120)
  return base.length > 0 ? base : `${code}.${ext}`
}

export function registerDocumentRoutes(app: FastifyInstance, deps: DocumentRouteDeps): void {
  app.post('/documents/upload', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'c')

    const meta = documentUploadMeta.safeParse(request.query ?? {})
    if (!meta.success) {
      const issue = meta.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid document details.', issue?.path.join('.'))
    }

    const file = await request.file()
    if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')
    const mimeType = file.mimetype as DocumentMimeType
    if (!(DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeType)) {
      throw badRequest(`"${file.mimetype}" is not an accepted document type (PDF, JPEG, PNG or WebP).`, 'file')
    }
    const bytes = await file.toBuffer()
    if (bytes.byteLength === 0) throw badRequest('The uploaded file is empty.', 'file')
    if (bytes.byteLength > DOCUMENT_MAX_BYTES) {
      throw badRequest(`A document may not exceed ${Math.round(DOCUMENT_MAX_BYTES / (1024 * 1024))} MB.`, 'file')
    }
    if (!matchesSignature(mimeType, bytes)) {
      throw badRequest('The file’s contents do not match its declared type.', 'file')
    }
    const sha256 = createHash('sha256').update(bytes).digest('hex')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const { storageKey, sizeBytes } = await deps.mediaStore.save({ orgId: principal.orgId, mimeType, bytes })
      const [row] = await tx
        .insert(documents)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          code: randomCode('DOC'),
          title: meta.data.title,
          category: meta.data.category,
          storageKey,
          mimeType,
          sizeBytes,
          sha256,
          originalName: file.filename ? file.filename.slice(0, 255) : null,
          expiresOn: meta.data.expiresOn ?? null,
          uploadedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Document')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'document',
        entityId: row.id,
        after: { ...row, storageKey: undefined },
        ...metaOf(request),
      })
      return presentRow(documentsDef(), principal, row as unknown as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  app.get('/documents/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'admin', 'v')
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) => findOne(tx, documentsDef(), id))
    const stream = await deps.mediaStore.read(String(row.storageKey))
    const filename = safeFilename((row.originalName as string | null) ?? null, String(row.code), String(row.mimeType))
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', `attachment; filename="${filename}"`)
    reply.header('x-content-type-options', 'nosniff')
    reply.header('cache-control', 'private, no-store')
    reply.header('x-document-sha256', String(row.sha256))
    return reply.send(stream)
  })
}
