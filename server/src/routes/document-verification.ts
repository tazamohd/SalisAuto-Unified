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
 *  **Gated on the `vehicles` module** — read `v`, create `c`, verify `e`.
 *  There is no `drivers` module yet (the driver record is MM-01's work), so
 *  the driver's papers ride the same grant as the vehicle's; the open question
 *  is in `docs/gov-access/vehicle-driver-documents.md`.
 *
 *  Every write is audited: the act and its evidence land in the same
 *  transaction, so a document cannot read as verified without a trail saying
 *  who checked it and why.
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  documentVerificationRequest,
  GOV_ACCESS_NOT_CONFIGURED_MESSAGE,
  manualDocumentVerification,
  subjectForDocumentType,
  vehicleDriverDocumentCreate,
  type OfficialVerificationAvailability,
  type VehicleDriverDocumentRow,
  type VehicleDriverDocumentType,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { customers, vehicleDriverDocuments, vehicles } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, conflict, externalDependencyUnavailable, forbidden, notFound } from '../http/errors'
import { requirePermission } from '../security/permissions'
/* OC-02: `reference_number` is sealed at rest. Imported under an alias
 * because `context` is already a local name on the verification path. */
import { context as sealContext, openStored, sealOrNull } from '../security/encrypted-fields'
import { documentVerifierFor, registerDefaultDocumentVerifiers, unavailableDocumentVerifiers } from '../gov/adapters/registry'
import {
  GovAccessNotConfigured,
  type DocumentVerificationContext,
  type DocumentVerificationOutcome,
  type DocumentVerificationTarget,
} from '../gov/ports/document-verifier'
import type { RouteDeps } from './collections'

const MODULE = 'vehicles'
const ENTITY = 'vehicle_driver_document'

/** What a row looks like on the way out, in the contract's shape. */
interface DocumentRow {
  id: string
  subject: string
  subjectId: string
  documentType: string
  referenceNumber: string | null
  issuedOn: string | null
  expiresOn: string | null
  verificationStatus: string
  verificationSource: string | null
  verifiedAt: Date | null
  verifiedBy: string | null
  verificationNote: string | null
  notes: string | null
  vehiclePlate: string | null
  driverName: string | null
  createdAt: Date
  updatedAt: Date
  version: number
}

function present(row: DocumentRow): VehicleDriverDocumentRow {
  return {
    _id: row.id,
    _version: row.version,
    _createdAt: row.createdAt.toISOString(),
    _updatedAt: row.updatedAt.toISOString(),
    subject: row.subject as VehicleDriverDocumentRow['subject'],
    subjectId: row.subjectId,
    /* A plate for a car, the holder's name for a person. Denormalised for the
     * list, never accepted as input. */
    subjectLabel: row.vehiclePlate ?? row.driverName ?? '—',
    documentType: row.documentType as VehicleDriverDocumentType,
    /* Sealed at rest (OC-02); opened for the roles already permitted to read
     * the document. */
    referenceNumber: openStored(row.referenceNumber, sealContext('vehicle_driver_documents', 'reference_number')),
    issuedOn: row.issuedOn,
    expiresOn: row.expiresOn,
    verificationStatus: row.verificationStatus as VehicleDriverDocumentRow['verificationStatus'],
    verificationSource: row.verificationSource as VehicleDriverDocumentRow['verificationSource'],
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    verifiedBy: row.verifiedBy,
    verificationNote: row.verificationNote,
    notes: row.notes,
  }
}

/** The official check's availability, computed from the adapter registry — the
 *  server, not the screen, decides whether it can be run. */
function officialAvailability(): OfficialVerificationAvailability {
  const available = !unavailableDocumentVerifiers().includes('gov_api')
  return {
    available,
    port: 'DocumentVerifier',
    integration: 'vehicle_driver_documents',
    code: 'external_dependency_unavailable',
    message: GOV_ACCESS_NOT_CONFIGURED_MESSAGE,
    doc: 'docs/gov-access/vehicle-driver-documents.md',
  }
}

/** The refusal, as the client sees it. `GovAccessNotConfigured` is our own
 *  error; the route turns it into the contract's `external_dependency_unavailable`
 *  (503) with both languages attached. */
function govNotConfigured(cause: unknown): Error {
  if (cause instanceof GovAccessNotConfigured) {
    return externalDependencyUnavailable(cause.messageEn, {
      en: cause.messageEn,
      ar: cause.messageAr,
    })
  }
  return cause as Error
}

/** Reads one document inside the caller's RLS context. A document in another
 *  tenant is a 404, exactly like a document that does not exist. */
async function loadDocument(tx: Tx, id: string): Promise<DocumentRow> {
  const [row] = await tx
    .select({
      id: vehicleDriverDocuments.id,
      subject: vehicleDriverDocuments.subject,
      subjectId: vehicleDriverDocuments.subjectId,
      documentType: vehicleDriverDocuments.documentType,
      referenceNumber: vehicleDriverDocuments.referenceNumber,
      issuedOn: vehicleDriverDocuments.issuedOn,
      expiresOn: vehicleDriverDocuments.expiresOn,
      verificationStatus: vehicleDriverDocuments.verificationStatus,
      verificationSource: vehicleDriverDocuments.verificationSource,
      verifiedAt: vehicleDriverDocuments.verifiedAt,
      verifiedBy: vehicleDriverDocuments.verifiedBy,
      verificationNote: vehicleDriverDocuments.verificationNote,
      notes: vehicleDriverDocuments.notes,
      vehiclePlate: vehicles.plate,
      driverName: customers.name,
      createdAt: vehicleDriverDocuments.createdAt,
      updatedAt: vehicleDriverDocuments.updatedAt,
      version: vehicleDriverDocuments.version,
    })
    .from(vehicleDriverDocuments)
    .leftJoin(
      vehicles,
      and(eq(vehicles.id, vehicleDriverDocuments.subjectId), eq(vehicleDriverDocuments.subject, 'vehicle')),
    )
    .leftJoin(
      customers,
      and(eq(customers.id, vehicleDriverDocuments.subjectId), eq(vehicleDriverDocuments.subject, 'driver')),
    )
    .where(and(eq(vehicleDriverDocuments.id, id), isNull(vehicleDriverDocuments.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Document')
  return row as DocumentRow
}

/** Confirms the subject exists in the caller's tenant. Without this, a
 *  document could be filed against an id that names nothing, and a list for
 *  that id would come back empty with no explanation. */
async function requireSubject(tx: Tx, subject: string, subjectId: string): Promise<void> {
  if (subject === 'vehicle') {
    const [hit] = await tx
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(and(eq(vehicles.id, subjectId), isNull(vehicles.deletedAt)))
      .limit(1)
    if (!hit) throw notFound('Vehicle')
    return
  }
  const [hit] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, subjectId), isNull(customers.deletedAt)))
    .limit(1)
  if (!hit) throw notFound('Driver record')
}

/** Refuses the portal scopes outright.
 *
 *  A customer holds `vc` on `vehicles` (they add their own car), so the module
 *  grant alone would let a portal login reach these routes — and the RLS
 *  `r_self` policy would then refuse the write with a database error rather
 *  than an answer. The rule is stated instead: these documents are the
 *  workshop's records, read and checked by its staff. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('Vehicle and driver documents are a workshop staff view.')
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

    return withTenant(deps.db, principal, async (tx) => {
      if (vehicleId) await requireSubject(tx, 'vehicle', vehicleId)
      if (customerId) await requireSubject(tx, 'driver', customerId)

      const conditions = [isNull(vehicleDriverDocuments.deletedAt)]
      if (vehicleId) {
        conditions.push(eq(vehicleDriverDocuments.subject, 'vehicle'), eq(vehicleDriverDocuments.subjectId, vehicleId))
      } else if (customerId) {
        conditions.push(eq(vehicleDriverDocuments.subject, 'driver'), eq(vehicleDriverDocuments.subjectId, customerId))
      }

      const rows = (await tx
        .select({
          id: vehicleDriverDocuments.id,
          subject: vehicleDriverDocuments.subject,
          subjectId: vehicleDriverDocuments.subjectId,
          documentType: vehicleDriverDocuments.documentType,
          referenceNumber: vehicleDriverDocuments.referenceNumber,
          issuedOn: vehicleDriverDocuments.issuedOn,
          expiresOn: vehicleDriverDocuments.expiresOn,
          verificationStatus: vehicleDriverDocuments.verificationStatus,
          verificationSource: vehicleDriverDocuments.verificationSource,
          verifiedAt: vehicleDriverDocuments.verifiedAt,
          verifiedBy: vehicleDriverDocuments.verifiedBy,
          verificationNote: vehicleDriverDocuments.verificationNote,
          notes: vehicleDriverDocuments.notes,
          vehiclePlate: vehicles.plate,
          driverName: customers.name,
          createdAt: vehicleDriverDocuments.createdAt,
          updatedAt: vehicleDriverDocuments.updatedAt,
          version: vehicleDriverDocuments.version,
        })
        .from(vehicleDriverDocuments)
        .leftJoin(
          vehicles,
          and(eq(vehicles.id, vehicleDriverDocuments.subjectId), eq(vehicleDriverDocuments.subject, 'vehicle')),
        )
        .leftJoin(
          customers,
          and(eq(customers.id, vehicleDriverDocuments.subjectId), eq(vehicleDriverDocuments.subject, 'driver')),
        )
        .where(and(...conditions))
        .orderBy(vehicleDriverDocuments.subject, vehicleDriverDocuments.documentType)) as DocumentRow[]

      const documents = rows.map(present)
      const byStatus = { unverified: 0, verified: 0, failed: 0 }
      for (const doc of documents) byStatus[doc.verificationStatus] += 1

      return {
        subject: vehicleId ? ('vehicle' as const) : customerId ? ('driver' as const) : null,
        subjectId: vehicleId ?? customerId,
        documents,
        byStatus,
        officialVerification: officialAvailability(),
      }
    })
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

    /* The type says which half it belongs to. A registration filed against a
     * driver would verify the wrong thing while looking right on screen. */
    const expected = subjectForDocumentType(input.documentType)
    if (expected !== input.subject) {
      throw badRequest(
        `A ${input.documentType} document belongs to a ${expected}, not a ${input.subject}.`,
        'documentType',
      )
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      await requireSubject(tx, input.subject, input.subjectId)

      const [existing] = await tx
        .select({ id: vehicleDriverDocuments.id })
        .from(vehicleDriverDocuments)
        .where(
          and(
            eq(vehicleDriverDocuments.subject, input.subject),
            eq(vehicleDriverDocuments.subjectId, input.subjectId),
            eq(vehicleDriverDocuments.documentType, input.documentType),
          ),
        )
        .limit(1)
      if (existing) {
        throw conflict(`This ${input.subject} already has a ${input.documentType} document on record.`)
      }

      const id = ulid()
      const [row] = await tx
        .insert(vehicleDriverDocuments)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          subject: input.subject,
          subjectId: input.subjectId,
          documentType: input.documentType,
          referenceNumber: sealOrNull(input.referenceNumber ?? null, sealContext('vehicle_driver_documents', 'reference_number')),
          issuedOn: input.issuedOn ?? null,
          expiresOn: input.expiresOn ?? null,
          notes: input.notes ?? null,
          /* A new document is unverified, with no source behind it: nobody has
           * checked it yet. */
          verificationStatus: 'unverified',
          verificationSource: null,
          verifiedAt: null,
          verifiedBy: null,
          verificationNote: null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Document')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: ENTITY,
        entityId: id,
        after: row,
        ...metaOf(request),
      })

      const stored = await loadDocument(tx, id)
      return present(stored)
    })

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
    let decision: { outcome: 'verified' | 'failed'; note: string; referenceNumber?: string | null } | null = null
    if (source === 'manual') {
      const manual = manualDocumentVerification.safeParse(parsed.data)
      if (!manual.success) {
        const issue = manual.error.issues[0]
        throw badRequest(issue?.message ?? 'Invalid verification.', issue?.path.join('.'))
      }
      decision = manual.data
    }

    return withTenant(deps.db, principal, async (tx) => {
      const id = (request.params as { id: string }).id
      const before = await loadDocument(tx, id)

      const target: DocumentVerificationTarget = {
        documentId: before.id,
        documentType: before.documentType,
        /* Plaintext deliberately: the port exists to check this number
         * against an authority, and cannot check a ciphertext. It goes no
         * further than the adapter — nothing on this path logs it. */
        referenceNumber: openStored(before.referenceNumber, sealContext('vehicle_driver_documents', 'reference_number')),
        subject: before.subject,
        subjectId: before.subjectId,
        subjectLabel: before.vehiclePlate ?? before.driverName ?? '—',
      }
      const context: DocumentVerificationContext = {
        actorId: principal.userId,
        actorName: principal.name ?? null,
        requestedAt: new Date().toISOString(),
      }

      let outcome: DocumentVerificationOutcome
      try {
        const verifier = documentVerifierFor(source)
        outcome = await verifier.verify(target, decision, context)
      } catch (cause) {
        /* The refusal, as the client sees it. */
        throw govNotConfigured(cause)
      }

      const [updated] = await tx
        .update(vehicleDriverDocuments)
        .set({
          verificationStatus: outcome.status,
          verificationSource: outcome.source,
          verifiedAt: new Date(outcome.verifiedAt),
          verifiedBy: principal.userId,
          verificationNote: outcome.note,
          /* `outcome.referenceNumber` is plaintext from the verifier and is
           * sealed here; `before.referenceNumber` is already the stored
           * envelope and is kept as it is. Sealing the latter again would
           * double-wrap it. */
          referenceNumber:
            outcome.referenceNumber == null
              ? before.referenceNumber
              : sealOrNull(outcome.referenceNumber, sealContext('vehicle_driver_documents', 'reference_number')),
          updatedBy: principal.userId,
        })
        .where(eq(vehicleDriverDocuments.id, before.id))
        .returning()
      if (!updated) throw notFound('Document')

      /* The act and its evidence land together. The note is the reason, and it
       * is why the audit row can answer "on what basis" years later. */
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: before.id,
        before: present(before),
        after: present(await loadDocument(tx, before.id)),
        reason: outcome.note,
        ...metaOf(request),
      })

      return present(await loadDocument(tx, before.id))
    })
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
