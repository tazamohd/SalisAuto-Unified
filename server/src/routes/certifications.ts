/** Staff certificates.
 *
 *    GET   /certifications/types                  hr:v
 *    POST  /certifications/types                  hr:c
 *    PATCH /certifications/types/:id              hr:e
 *    GET   /certifications/records                hr:v  (?employeeId | ?technicianId)
 *    POST  /certifications/records                hr:c
 *    PATCH /certifications/records/:id            hr:e
 *    POST  /certifications/records/:id/revoke     hr:e
 *    POST  /certifications/documents?employeeId   hr:c  (multipart "file")
 *    GET   /certifications/records/:id/file       hr:v
 *    GET   /certifications/mine                   identity: the caller's own
 *
 *  `mine` needs no module grant, like `/performance-reviews/mine`: a
 *  technician holds no `hr` and still reads their own. A customer or supplier
 *  has no employee record and is refused.
 */
import type { FastifyInstance } from 'fastify'
import type { z } from 'zod'
import {
  DOCUMENT_MAX_BYTES,
  certificateTypeCreate,
  certificateTypeUpdate,
  employeeCertificateCreate,
  employeeCertificateRevoke,
  employeeCertificateUpdate,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as certifications from '../modules/certifications/certifications.service'
import type { DocumentStore } from '../storage/documents'

export interface CertificationRouteDeps extends RouteDeps {
  documentStore: DocumentStore
}

const MODULE = 'hr'

function refuseNonStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Certificates are for staff accounts.',
      ar: 'الشهادات متاحة لحسابات الموظفين فقط.',
    })
  }
}

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

export function registerCertificationRoutes(app: FastifyInstance, deps: CertificationRouteDeps): void {
  const staff = (request: Parameters<typeof principalOf>[0], action: 'v' | 'c' | 'e') => {
    const principal = principalOf(request)
    refuseNonStaff(principal)
    requirePermission(principal, MODULE, action)
    return principal
  }

  app.get('/certifications/types', async (request) => {
    const principal = staff(request, 'v')
    return withTenant(deps.db, principal, async (tx) => ({ rows: await certifications.listTypes(tx, principal) }))
  })

  app.post('/certifications/types', async (request, reply) => {
    const principal = staff(request, 'c')
    const input = parse(certificateTypeCreate, request.body)
    const row = await withTenant(deps.db, principal, (tx) =>
      certifications.createType(tx, principal, input, metaOf(request)),
    )
    return reply.code(201).send(row)
  })

  app.patch('/certifications/types/:id', async (request) => {
    const principal = staff(request, 'e')
    const input = parse(certificateTypeUpdate, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) =>
      certifications.updateType(tx, principal, id, input, metaOf(request)),
    )
  })

  app.get('/certifications/records', async (request) => {
    const principal = staff(request, 'v')
    const { employeeId, technicianId } = request.query as { employeeId?: string; technicianId?: string }
    return withTenant(deps.db, principal, async (tx) =>
      technicianId
        ? certifications.certificatesOfTechnician(tx, principal, technicianId)
        : { linked: true, rows: await certifications.listCertificates(tx, principal, employeeId) },
    )
  })

  app.post('/certifications/records', async (request, reply) => {
    const principal = staff(request, 'c')
    const input = parse(employeeCertificateCreate, request.body)
    const row = await withTenant(deps.db, principal, (tx) =>
      certifications.recordCertificate(tx, principal, input, metaOf(request)),
    )
    return reply.code(201).send(row)
  })

  app.patch('/certifications/records/:id', async (request) => {
    const principal = staff(request, 'e')
    const input = parse(employeeCertificateUpdate, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) =>
      certifications.updateCertificate(tx, principal, id, input, metaOf(request)),
    )
  })

  app.post('/certifications/records/:id/revoke', async (request) => {
    const principal = staff(request, 'e')
    const { reason } = parse(employeeCertificateRevoke, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) =>
      certifications.revokeCertificate(tx, principal, id, reason, metaOf(request)),
    )
  })

  app.post('/certifications/documents', async (request, reply) => {
    const principal = staff(request, 'c')
    const { employeeId } = request.query as { employeeId?: string }
    if (!employeeId) throw badRequest('An employee is required.', 'employeeId')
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
    const filed = await withTenant(deps.db, principal, (tx) =>
      certifications.fileDocument(
        tx,
        principal,
        deps.documentStore,
        employeeId,
        { name: file.filename, mimeType: file.mimetype, bytes },
        metaOf(request),
      ),
    )
    return reply.code(201).send(filed)
  })

  app.get('/certifications/records/:id/file', async (request, reply) => {
    const principal = staff(request, 'v')
    const { id } = request.params as { id: string }
    const document = await withTenant(deps.db, principal, (tx) =>
      certifications.certificateDocument(tx, principal, id),
    )
    const stream = await deps.documentStore.read(document.storageKey, document.orgId)
    reply.header('content-type', document.mimeType)
    reply.header(
      'content-disposition',
      `attachment; filename="${document.fileName.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(document.fileName)}`,
    )
    reply.header('x-content-type-options', 'nosniff')
    reply.header('cache-control', 'private, no-store')
    return reply.send(stream)
  })

  app.get('/certifications/mine', async (request) => {
    const principal = principalOf(request)
    refuseNonStaff(principal)
    return withTenant(deps.db, principal, (tx) => certifications.ownCertificates(tx, principal))
  })
}
