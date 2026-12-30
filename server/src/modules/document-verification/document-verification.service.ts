/** Vehicle and driver documents (GV-02, N01/N03): listing a subject's
 *  documents, recording one by hand, and running a check on it through the
 *  `DocumentVerifier` port.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `document-verification.repository.ts`. Who may call what — staff only, and
 *  the `vehicles` grant — is checked in the route before any of this runs; the
 *  "why" is written at the top of `routes/document-verification.ts`.
 *
 *  Every write is audited in the same transaction as the act, so a document
 *  cannot read as verified without a trail saying who checked it and why.
 */
import { ulid } from 'ulid'
import {
  GOV_ACCESS_NOT_CONFIGURED_MESSAGE,
  subjectForDocumentType,
  type OfficialVerificationAvailability,
  type VehicleDriverDocumentCreate,
  type VehicleDriverDocumentRow,
  type VehicleDriverDocumentType,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, externalDependencyUnavailable, notFound } from '../../http/errors'
/* OC-02: `reference_number` is sealed at rest. Imported under an alias
 * because `context` is already a local name on the verification path. */
import { context as sealContext, openStored, sealOrNull } from '../../security/encrypted-fields'
import { documentVerifierFor, unavailableDocumentVerifiers } from '../../gov/adapters/registry'
import {
  GovAccessNotConfigured,
  type DocumentVerificationContext,
  type DocumentVerificationOutcome,
  type DocumentVerificationTarget,
} from '../../gov/ports/document-verifier'
import * as repo from './document-verification.repository'
import type { DocumentRow } from './document-verification.repository'

export type { DocumentRow } from './document-verification.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'vehicle_driver_document'

/** A staff member's own decision on a manual check: an outcome and its reason. */
export type ManualDecision = { outcome: 'verified' | 'failed'; note: string; referenceNumber?: string | null }

/* ─────────────────────────────────────────────────────────── presenters */

/** What a row looks like on the way out, in the contract's shape. */
export function presentDocument(row: DocumentRow): VehicleDriverDocumentRow {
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
 *  error; it is turned into the contract's `external_dependency_unavailable`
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

/* ────────────────────────────────────────────────────────────── lookups */

/** Reads one document inside the caller's RLS context. A document in another
 *  tenant is a 404, exactly like a document that does not exist. */
async function loadDocument(tx: Tx, id: string): Promise<DocumentRow> {
  const row = await repo.findDocument(tx, id)
  if (!row) throw notFound('Document')
  return row
}

/** Confirms the subject exists in the caller's tenant. Without this, a
 *  document could be filed against an id that names nothing, and a list for
 *  that id would come back empty with no explanation. */
async function requireSubject(tx: Tx, subject: string, subjectId: string): Promise<void> {
  if (subject === 'vehicle') {
    const hit = await repo.findLiveVehicle(tx, subjectId)
    if (!hit) throw notFound('Vehicle')
    return
  }
  const hit = await repo.findLiveCustomer(tx, subjectId)
  if (!hit) throw notFound('Driver record')
}

/* ─────────────────────────────────────────────────── the documents on a subject */

/** `driverPapers` false leaves out every document that belongs to a person. */
export async function listDocuments(
  tx: Tx,
  principal: Principal,
  vehicleId: string | null,
  customerId: string | null,
  driverPapers: boolean,
) {
  if (vehicleId) await requireSubject(tx, 'vehicle', vehicleId)
  if (customerId) await requireSubject(tx, 'driver', customerId)

  const rows = await repo.listDocuments(
    tx,
    principal,
    vehicleId
      ? { subject: 'vehicle', subjectId: vehicleId }
      : customerId
        ? { subject: 'driver', subjectId: customerId }
        : driverPapers
          ? null
          : { subject: 'vehicle' },
  )

  const documents = rows.map(presentDocument)
  const byStatus = { unverified: 0, verified: 0, failed: 0 }
  for (const doc of documents) byStatus[doc.verificationStatus] += 1

  return {
    subject: vehicleId ? ('vehicle' as const) : customerId ? ('driver' as const) : null,
    subjectId: vehicleId ?? customerId,
    documents,
    byStatus,
    officialVerification: officialAvailability(),
  }
}

/* ──────────────────────────────────────────────────────── record a document */

/** The type says which half it belongs to. A registration filed against a
 *  driver would verify the wrong thing while looking right on screen. Checked
 *  by the route before a transaction is opened. */
export function checkDocumentSubject(input: VehicleDriverDocumentCreate): void {
  const expected = subjectForDocumentType(input.documentType)
  if (expected !== input.subject) {
    throw badRequest(
      `A ${input.documentType} document belongs to a ${expected}, not a ${input.subject}.`,
      'documentType',
    )
  }
}

export async function recordDocument(
  tx: Tx,
  principal: Principal,
  input: VehicleDriverDocumentCreate,
  meta: AuditMeta = {},
): Promise<VehicleDriverDocumentRow> {
  await requireSubject(tx, input.subject, input.subjectId)

  const existing = await repo.findDocumentOfType(tx, input.subject, input.subjectId, input.documentType)
  if (existing) {
    throw conflict(`This ${input.subject} already has a ${input.documentType} document on record.`)
  }

  const id = ulid()
  const row = await repo.insertDocument(tx, {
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
  if (!row) throw notFound('Document')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: ENTITY,
    entityId: id,
    after: row,
    ...meta,
  })

  const stored = await loadDocument(tx, id)
  return presentDocument(stored)
}

/* ─────────────────────────────────────────────────────────────── run a check */

/** Runs one check through the `DocumentVerifier` registered for `source` and
 *  records its outcome. `decision` is the staff member's own verdict on a
 *  manual check; the gov check has none — it asks an authority. */
export async function verifyDocument(
  tx: Tx,
  principal: Principal,
  id: string,
  source: 'manual' | 'gov_api',
  decision: ManualDecision | null,
  meta: AuditMeta = {},
): Promise<VehicleDriverDocumentRow> {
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

  const updated = await repo.updateDocument(tx, before.id, {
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
  if (!updated) throw notFound('Document')

  /* The act and its evidence land together. The note is the reason, and it
   * is why the audit row can answer "on what basis" years later. */
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: before.id,
    before: presentDocument(before),
    after: presentDocument(await loadDocument(tx, before.id)),
    reason: outcome.note,
    ...meta,
  })

  return presentDocument(await loadDocument(tx, before.id))
}
