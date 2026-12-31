/** Vehicle and driver documents, and the verification hook (GV-02, N01/N03).
 *
 *  Four named actions, and nothing else:
 *
 *    - GET  /vehicle-driver-documents            the documents on one subject
 *    - POST /vehicle-driver-documents            record a document by hand
 *    - POST /vehicle-driver-documents/:id/verify a staff member's own check
 *    - POST /vehicle-driver-documents/:id/verify-official
 *                                               the official check — refused
 *
 *  **The last one is the point of the task.** It exists, it is routed, and it
 *  answers with an explicit `GovAccessNotConfigured` (503) carrying a
 *  localized message: no government access is configured, so no authority has
 *  been asked and no result has been invented. The check runs through the
 *  `DocumentVerifier` port (`gov/ports/document-verifier.ts`), so the day an
 *  adapter for an authority exists, it is registered and this route runs it
 *  without changing.
 *
 *  Everything else stays manual, and is recorded as such: a document is
 *  entered by a person, and a person may mark it `verified` or `failed` with
 *  a note. The note is required by the contract and by the table's CHECK, so
 *  an unexplained "verified" cannot be written.
 *
 *  **Gated on the `vehicles` module** — read `v`, create `c`, verify `e`; a
 *  driver's own papers (licence, iqama) need `e` to read or record as well.
 *  There is no `drivers` module yet (the driver record is MM-01's work), so
 *  the driver's papers ride the same grant as the vehicle's; the open question
 *  is in `docs/gov-access/vehicle-driver-documents.md`.
 *
 *  Every write is audited: the act and its evidence land in the same
 *  transaction, so a document cannot read as verified without a trail saying
 *  who checked it and why.
 *
 *  The rules live in `modules/document-verification/document-verification.service.ts`
 *  and the queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  documentVerificationRequest,
  manualDocumentVerification,
  vehicleDriverDocumentCreate,
  type VehicleDriverDocumentRow,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, forbidden } from '../http/errors'
import { hasPermission, requirePermission } from '../security/permissions'
import { registerDefaultDocumentVerifiers } from '../gov/adapters/registry'
import * as documents from '../modules/document-verification/document-verification.service'
import type { ManualDecision } from '../modules/document-verification/document-verification.service'
import type { RouteDeps } from './collections'

const MODULE = 'vehicles'

/** Refuses the portal scopes outright.
 *
 *  A customer holds `vc` on `vehicles` (they add their own car), so the module
 *  grant alone would let a portal login reach these routes — and the RLS
 *  `r_self` policy would then refuse the write with a database error rather
 *  than an answer. The rule is stated instead: these documents are the
 *  workshop's records, read and checked by its staff. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Vehicle and driver documents are a workshop staff view.',
      ar: 'مستندات المركبات والسائقين مخصصة لموظفي الورشة.',
    })
  }
}

export function registerDocumentVerificationRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* The adapters this build ships with. Registered at route setup, so a test
   * can replace one and put it back. */
  registerDefaultDocumentVerifiers()

  /* ------------------------------------------------ the documents on a subject */
  app.get('/vehicle-driver-documents', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const query = (request.query ?? {}) as { vehicleId?: string; customerId?: string }
    const vehicleId = query.vehicleId?.trim() || null
    const customerId = query.customerId?.trim() || null
    if (vehicleId && customerId) {
      throw badRequest('Give one subject to read: a vehicle or a driver, not both.', 'vehicleId')
    }
    if (customerId) requirePermission(principal, MODULE, 'e')

    return withTenant(deps.db, principal, (tx) =>
      documents.listDocuments(tx, principal, vehicleId, customerId, hasPermission(principal, MODULE, 'e')),
    )
  })

  /* ------------------------------------------------------- record a document */
  app.post('/vehicle-driver-documents', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'c')
    const parsed = vehicleDriverDocumentCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid document.', issue?.path.join('.'))
    }
    const input = parsed.data
    if (input.subject === 'driver') requirePermission(principal, MODULE, 'e')
    documents.checkDocumentSubject(input)

    const created = await withTenant(deps.db, principal, (tx) =>
      documents.recordDocument(tx, principal, input, metaOf(request)),
    )

    reply.code(201)
    return created
  })

  /* --------------------------------------------------------- run a check */
  const runVerification = async (
    request: FastifyRequest,
    forcedSource: 'manual' | 'gov_api' | null,
  ): Promise<VehicleDriverDocumentRow> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const parsed = documentVerificationRequest.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid verification.', issue?.path.join('.'))
    }
    const source = forcedSource ?? parsed.data.source ?? 'manual'

    /* The manual check is strict about its two fields: a decision and a
     * reason. The gov check has no fields of its own — it asks an authority. */
    let decision: ManualDecision | null = null
    if (source === 'manual') {
      const manual = manualDocumentVerification.safeParse(parsed.data)
      if (!manual.success) {
        const issue = manual.error.issues[0]
        throw badRequest(issue?.message ?? 'Invalid verification.', issue?.path.join('.'))
      }
      decision = manual.data
    }

    const id = (request.params as { id: string }).id
    return withTenant(deps.db, principal, (tx) =>
      documents.verifyDocument(tx, principal, id, source, decision, metaOf(request)),
    )
  }

  /* The staff member's own check. Audited, and a note is required. */
  app.post('/vehicle-driver-documents/:id/verify', async (request) => {
    return runVerification(request, null)
  })

  /* The official check. Today the registry holds no adapter for it, so this
   * answers with the explicit refusal — 503, `external_dependency_unavailable`,
   * and both languages of the reason. It is routed so that the day an
   * authority is reachable, the adapter is registered and this route runs it
   * without changing a line here. */
  app.post('/vehicle-driver-documents/:id/verify-official', async (request) => {
    return runVerification(request, 'gov_api')
  })
}
