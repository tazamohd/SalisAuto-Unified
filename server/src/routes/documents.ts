/** Document Management (BLK-013) — the upload and the download.
 *
 *  `Document-Management` showed an honest gap naming a `documentManagement`
 *  collection that did not exist. The collection is now `documents`
 *  (`registry.ts`: list, detail, PATCH of the filing, soft DELETE); this file
 *  holds the two things the generic router cannot do, the same split
 *  `routes/inspection.ts` makes for DVHC evidence:
 *
 *  - `POST /documents/upload` — multipart, the only place a document's bytes can
 *    enter. The type is **proved from the file's signature**
 *    (`storage/documents.ts`), the size is capped at `DOCUMENT_MAX_BYTES`, and
 *    an optional linked record is resolved under the caller's RLS before the
 *    link is written. Metadata travels on the query string, for the reason
 *    `documentUploadQuery` gives.
 *  - `GET /documents/:id/file` — the only path to the bytes, gated exactly like
 *    the row (RLS + `admin:v`), served as an attachment with `nosniff` so a
 *    browser never re-interprets a stored file as something else.
 *
 *  Gated on `admin` — owner/superadmin `vcedax`, manager `v` — the module the
 *  sibling Templates screen already carries. No grant moves.
 */
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { DOCUMENT_MAX_BYTES, documentUploadQuery } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { documents } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findOne } from '../query'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import type { DocumentStore } from '../storage/documents'
import { resolveLinkedEntity } from '../writers/admin-writers'
import { presentRow, type RouteDeps } from './collections'

export interface DocumentRouteDeps extends RouteDeps {
  documentStore: DocumentStore
}

const MODULE = 'admin'

function documentsDef() {
  const found = collectionByKey('documents')
  if (!found) throw new Error('collection "documents" is not registered')
  return found
}

/** A file name safe to echo in a header: the base name only, no path, no
 *  quotes or control characters, bounded. */
function safeFileName(raw: string | undefined): string {
  const base = (raw ?? '').split(/[\\/]/).pop() ?? ''
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, '').trim().slice(0, 255)
  return cleaned || 'document'
}

export function registerDocumentRoutes(app: FastifyInstance, deps: DocumentRouteDeps): void {
  app.post('/documents/upload', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = documentUploadQuery.safeParse(request.query ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid document details.', issue?.path.join('.'))
    }
    const meta = parsed.data

    const file = await request.file({ limits: { fileSize: DOCUMENT_MAX_BYTES + 1, files: 1 } })
    if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')
    let bytes: Buffer
    try {
      bytes = await file.toBuffer()
    } catch (cause) {
      if ((cause as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') {
        throw badRequest(`A document may not exceed ${Math.round(DOCUMENT_MAX_BYTES / (1024 * 1024))} MB.`, 'file')
      }
      throw cause
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const entityId =
        meta.entityType && meta.entityId
          ? await resolveLinkedEntity(tx, principal, meta.entityType, meta.entityId)
          : null

      /* Proved and written only once the link is known good, so a refused
       * upload leaves nothing on disk. */
      const saved = await deps.documentStore.save({
        orgId: principal.orgId,
        declaredMime: file.mimetype,
        bytes,
      })

      try {
        const [row] = await tx
          .insert(documents)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            title: meta.title,
            category: meta.category,
            entityType: meta.entityType ?? null,
            entityId,
            fileName: safeFileName(file.filename),
            mimeType: saved.mimeType,
            sizeBytes: saved.sizeBytes,
            sha256: saved.sha256,
            storageKey: saved.storageKey,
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
          /* The row minus its storage key: the audit log is readable by
           * `audit:v` roles that hold no `admin` grant. */
          after: { ...row, storageKey: undefined },
          ...metaOf(request),
        })
        return presentRow(documentsDef(), principal, row as unknown as Record<string, unknown>)
      } catch (cause) {
        await deps.documentStore.remove(saved.storageKey)
        throw cause
      }
    })

    reply.code(201)
    return created
  })

  app.get('/documents/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) => findOne(tx, documentsDef(), id))
    const stream = await deps.documentStore.read(String(row.storageKey), String(row.orgId))
    const name = String(row.fileName)
    reply.header('content-type', String(row.mimeType))
    reply.header(
      'content-disposition',
      `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    )
    reply.header('x-content-type-options', 'nosniff')
    reply.header('cache-control', 'private, no-store')
    return reply.send(stream)
  })
}
