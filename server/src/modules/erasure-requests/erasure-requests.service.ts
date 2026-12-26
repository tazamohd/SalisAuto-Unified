/** Erasure requests: the rules for the data-subject erasure flow (OC-03) —
 *  logging a request, matching it to a customer, verifying the requester's
 *  identity, refusing it, and the checks that fence the erasure itself.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the request as the screens read it. Queries live in
 *  `erasure-requests.repository.ts`; the erasure engine (preview and execute)
 *  is `retention/erasure-request-service.ts`, called from here unchanged. Who
 *  may call what — staff only, `admin:v` / `admin:e`, and `admin:x` for the
 *  erasure — is decided in the route before any of this runs; why is written
 *  at the top of `routes/erasure-requests.ts`.
 */
import type { FastifyBaseLogger } from 'fastify'
import { ulid } from 'ulid'
import {
  canTransitionErasureRequest,
  DATA_CLASSES,
  IDENTITY_NOT_CONFIGURED_MESSAGE,
  type ConsentSnapshot,
  type ErasureRequestChannel,
  type ErasureRequestCreate,
  type ErasureRequestDetail,
  type ErasureRequestIdentify,
  type ErasureRequestItemRow,
  type ErasureRequestRefuse,
  type ErasureRequestRow,
  type ErasureRequestStatus,
  type ErasureRequestVerifyIdentity,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import {
  badRequest,
  conflict,
  externalDependencyUnavailable,
  notFound,
  validationFailed,
} from '../../http/errors'
import { identityVerifierFor, unavailableIdentityVerifiers } from '../../gov/adapters/registry'
import {
  GovAccessNotConfigured,
  IDENTITY_VERIFICATION_DOC,
  IDENTITY_VERIFICATION_INTEGRATION,
  type IdentitySubject,
  type IdentityVerificationContext,
  type IdentityVerificationOutcome,
} from '../../gov/ports/identity-verifier'
import { purgeErasedFiles } from '../../retention/erased-files'
import type { MediaStore } from '../../storage/media'
import { executeErasure, previewErasure, type ExecuteResult } from '../../retention/erasure-request-service'
import * as repo from './erasure-requests.repository'
import type { RequestDbRow } from './erasure-requests.repository'

export type { RequestDbRow } from './erasure-requests.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'erasure_request'

/** How many requests the queue returns. A workshop receives these one at a
 *  time; fifty is more history than any screen shows at once, and bounded so
 *  the response cannot grow without limit. */
const QUEUE_LIMIT = 50

/** The marketing channels the product has — the same three
 *  `marketing_consent_records.channel` admits. Listed so the consent snapshot
 *  can report "no decision on record" for a channel, which is a different
 *  fact from a withdrawal and must not be rendered as one. */
const MARKETING_CHANNELS = ['email', 'sms', 'whatsapp'] as const

/* ─────────────────────────────────────────────────────────── presenting */

export function present(row: RequestDbRow, items: ErasureRequestItemRow[]): ErasureRequestRow {
  return {
    _id: row.id,
    _version: row.version,
    _createdAt: row.createdAt.toISOString(),
    _updatedAt: row.updatedAt.toISOString(),
    customerId: row.customerId,
    customerName: row.customerName,
    requesterName: row.requesterName,
    requesterContact: row.requesterContact,
    channel: row.channel as ErasureRequestChannel,
    receivedAt: row.receivedAt.toISOString(),
    status: row.status as ErasureRequestStatus,
    requestNote: row.requestNote,
    identityVerifiedAt: row.identityVerifiedAt ? row.identityVerifiedAt.toISOString() : null,
    identityVerifiedBy: row.identityVerifiedBy,
    identityVerifiedByName: row.verifiedByName,
    identityVerificationSource: row.identityVerificationSource,
    identityVerificationNote: row.identityVerificationNote,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    refusedAt: row.refusedAt ? row.refusedAt.toISOString() : null,
    refusalReason: row.refusalReason,
    items,
  }
}

/* ─────────────────────────────────────────────────────────────── reads */

/** Reads one request inside the caller's RLS context. Another tenant's
 *  request is a 404, exactly like one that does not exist. */
export async function loadRequest(tx: Tx, id: string): Promise<RequestDbRow> {
  const row = await repo.findRequest(tx, id)
  if (!row) throw notFound('Erasure request')
  return row
}

async function loadItems(tx: Tx, requestIds: string[]): Promise<Map<string, ErasureRequestItemRow[]>> {
  const byRequest = new Map<string, ErasureRequestItemRow[]>()
  if (requestIds.length === 0) return byRequest
  const rows = await repo.listItems(tx, requestIds)
  for (const row of rows) {
    const list = byRequest.get(row.requestId) ?? []
    list.push({
      dataClass: row.dataClass as ErasureRequestItemRow['dataClass'],
      outcome: row.outcome as ErasureRequestItemRow['outcome'],
      rowsAffected: row.rowsAffected,
      reason: row.reason,
    })
    byRequest.set(row.requestId, list)
  }
  /* Taxonomy order, so the response reads the same way every time rather than
   * in whatever order the rows came back. */
  const order = new Map(DATA_CLASSES.map((entry, index) => [entry.id, index]))
  for (const list of byRequest.values()) {
    list.sort((a, b) => (order.get(a.dataClass) ?? 0) - (order.get(b.dataClass) ?? 0))
  }
  return byRequest
}

/** One request re-read and presented with its items. */
async function presentOne(tx: Tx, id: string): Promise<ErasureRequestRow> {
  const row = await loadRequest(tx, id)
  const items = await loadItems(tx, [id])
  return present(row, items.get(id) ?? [])
}

/** The subject's consent state, read from the records that already evidence it
 *  (MM-08's append-only consent log and the notification preferences) rather
 *  than from a second store this task would have had to invent.
 *
 *  Shown beside the request because consent and erasure are the same
 *  conversation: somebody asking to be erased has usually also withdrawn
 *  consent, and a workshop handling the request needs to see both. */
async function consentSnapshotFor(tx: Tx, customerId: string): Promise<ConsentSnapshot> {
  const latest = await repo.listConsentRecords(tx, customerId)

  const seen = new Map<string, (typeof latest)[number]>()
  for (const row of latest) {
    /* Ordered newest first, so the first row per channel is the standing
     * decision. The log is append-only — a change of mind is a new row — so
     * "latest" is the only correct reading of it. */
    if (!seen.has(row.channel)) seen.set(row.channel, row)
  }

  const prefs = await repo.listNotificationPreferences(tx, customerId)

  return {
    customerId,
    marketing: MARKETING_CHANNELS.map((channel) => {
      const row = seen.get(channel)
      return {
        channel,
        /* Null, not 'withdrawn'. No decision and a decision to refuse are
         * different facts, and marketing treats only a grant as permission. */
        decision: row?.decision ?? null,
        decidedAt: row ? row.createdAt.toISOString() : null,
        policyVersion: row?.policyVersion ?? null,
      }
    }),
    notificationPreferencesSet: prefs.length,
    notificationPreferencesOff: prefs.filter((pref) => !pref.enabled).length,
  }
}

/** Whether the official identity check can be run — computed from the adapter
 *  registry, so the server and not the screen decides. */
function officialIdentityCheck(): ErasureRequestDetail['officialIdentityCheck'] {
  return {
    available: !unavailableIdentityVerifiers().includes('gov_api'),
    port: 'IdentityVerifier',
    integration: IDENTITY_VERIFICATION_INTEGRATION,
    message: IDENTITY_NOT_CONFIGURED_MESSAGE,
    doc: IDENTITY_VERIFICATION_DOC,
  }
}

/** The queue, with each request's items. */
export async function queue(tx: Tx): Promise<{ requests: ErasureRequestRow[] }> {
  const rows = await repo.listRequests(tx, QUEUE_LIMIT)
  const items = await loadItems(
    tx,
    rows.map((row) => row.id),
  )
  return {
    requests: rows.map((row) => present(row, items.get(row.id) ?? [])),
  }
}

/** The request, the erasure preview and the consent state. */
export async function detail(tx: Tx, id: string): Promise<ErasureRequestDetail> {
  const row = await loadRequest(tx, id)
  const items = await loadItems(tx, [id])

  /* No subject, no preview and no consent: there is nothing to say about
   * a person nobody has identified yet, and inventing an empty snapshot
   * would read as "this customer has consented to nothing". */
  const preview = row.customerId ? await previewErasure(tx, row.customerId) : null
  const consent = row.customerId ? await consentSnapshotFor(tx, row.customerId) : null

  return {
    request: present(row, items.get(id) ?? []),
    preview,
    consent,
    officialIdentityCheck: officialIdentityCheck(),
  }
}

/* ─────────────────────────────────────────────────────────────── rules */

/** Moves the status, refusing a transition the lifecycle does not allow.
 *
 *  A 409 rather than a 400: the request is in a state that makes the action
 *  meaningless (verifying an identity on a completed request, erasing twice),
 *  and the caller's body was fine. */
function requireTransition(from: string, to: ErasureRequestStatus): void {
  if (!canTransitionErasureRequest(from as ErasureRequestStatus, to)) {
    throw conflict(`An erasure request that is ${from} cannot become ${to}.`)
  }
}

/** Confirms the customer exists in the caller's tenant. Without this a request
 *  could be matched to an id that names nothing, and the preview would come
 *  back empty with no explanation — which reads as "we hold no data about this
 *  person", the most dangerous wrong answer this feature can give. */
async function requireCustomer(tx: Tx, customerId: string): Promise<void> {
  const hit = await repo.findCustomerId(tx, customerId)
  if (!hit) throw notFound('Customer')
}

/* ───────────────────────────────────────────────────────────── writes */

/** Logs a request. Returns the stored row, before presenting. */
export async function create(
  tx: Tx,
  principal: Principal,
  body: ErasureRequestCreate,
  meta: AuditMeta = {},
): Promise<RequestDbRow> {
  if (body.customerId) await requireCustomer(tx, body.customerId)

  const id = ulid()
  await repo.insertRequest(tx, {
    id,
    orgId: principal.orgId,
    /* Organization-wide, never per branch: the person asked the workshop,
     * and the erasure crosses every branch's rows. */
    branchId: null,
    customerId: body.customerId ?? null,
    requesterName: body.requesterName,
    requesterContact: body.requesterContact,
    channel: body.channel,
    status: body.customerId ? 'identity_pending' : 'received',
    requestNote: body.requestNote?.trim() ? body.requestNote.trim() : null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: ENTITY,
    entityId: id,
    after: { channel: body.channel, customerId: body.customerId ?? null },
    reason: 'data-subject erasure request logged',
    ...meta,
  })

  return loadRequest(tx, id)
}

/** Matches the request to a customer record. */
export async function identify(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ErasureRequestIdentify,
  meta: AuditMeta = {},
): Promise<ErasureRequestRow> {
  const existing = await loadRequest(tx, id)
  if (existing.status === 'completed' || existing.status === 'refused') {
    throw conflict(`An erasure request that is ${existing.status} cannot be re-matched.`)
  }
  await requireCustomer(tx, body.customerId)

  /* Re-matching clears any identity verification. The verification said
   * "this requester is the person in THAT record"; pointed at a different
   * record it says nothing, and leaving it in place would let a request
   * verified against one customer erase another. */
  const changingSubject = existing.customerId !== null && existing.customerId !== body.customerId
  await repo.updateRequest(tx, id, {
    customerId: body.customerId,
    status: existing.identityVerifiedAt && !changingSubject ? existing.status : 'identity_pending',
    ...(changingSubject
      ? {
          identityVerifiedAt: null,
          identityVerifiedBy: null,
          identityVerificationSource: null,
          identityVerificationNote: null,
        }
      : {}),
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: id,
    before: { customerId: existing.customerId },
    after: { customerId: body.customerId, identityReset: changingSubject },
    reason: changingSubject
      ? 'erasure request re-matched to a different customer; identity verification cleared'
      : 'erasure request matched to a customer',
    ...meta,
  })

  return presentOne(tx, id)
}

/** The request about to be verified, with its matched subject. Refuses a
 *  request whose status does not allow verification, or that is not matched. */
async function loadForVerification(
  tx: Tx,
  id: string,
): Promise<{ existing: RequestDbRow; customerId: string; subject: { name: string; phone: string | null } }> {
  const existing = await loadRequest(tx, id)
  requireTransition(existing.status, 'identity_verified')
  if (!existing.customerId) {
    throw badRequest(
      'Match the request to a customer record first: an identity check needs a record to check against.',
      'customerId',
    )
  }
  const subject = await repo.findSubject(tx, existing.customerId)
  if (!subject) throw notFound('Customer')
  return { existing, customerId: existing.customerId, subject }
}

/** A staff member's own identity check. */
export async function verifyIdentity(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ErasureRequestVerifyIdentity,
  meta: AuditMeta = {},
): Promise<ErasureRequestRow> {
  const { existing, customerId, subject } = await loadForVerification(tx, id)

  const outcome = await identityVerifierFor('manual').verify(
    subjectOf(id, existing, subject),
    { note: body.note },
    contextOf(principal),
  )
  return recordVerification(tx, id, customerId, outcome, principal, meta)
}

/** The official identity check — the government boundary. */
export async function verifyIdentityOfficially(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<ErasureRequestRow> {
  /* Loaded first, so a request that does not exist gets a 404 rather than
   * a 503 that implies it might. */
  const { existing, customerId, subject } = await loadForVerification(tx, id)

  try {
    /* The same call the manual route makes, with one difference: the
     * decision is **null**, because there is nobody here to decide — the
     * point of an official check is that the authority decides. Written
     * as a real lookup and a real call so that the day an adapter is
     * registered, this route runs it without being edited. Today
     * `gov_api` is not registered, so the lookup throws. */
    const outcome = await identityVerifierFor('gov_api').verify(
      subjectOf(id, existing, subject),
      null,
      contextOf(principal),
    )
    return await recordVerification(tx, id, customerId, outcome, principal, meta)
  } catch (error) {
    if (error instanceof GovAccessNotConfigured) {
      throw externalDependencyUnavailable(error.messageEn, {
        en: error.messageEn,
        ar: error.messageAr,
      })
    }
    throw error
  }
}

/** The subject an `IdentityVerifier` is handed. Built in one place so the
 *  manual and the official path cannot describe the same request differently. */
function subjectOf(
  requestId: string,
  existing: RequestDbRow,
  subject: { name: string; phone: string | null },
): IdentitySubject {
  return {
    requestId,
    requesterName: existing.requesterName,
    requesterContact: existing.requesterContact,
    customerId: existing.customerId!,
    customerName: subject.name,
    customerPhone: subject.phone,
  }
}

function contextOf(principal: Principal): IdentityVerificationContext {
  return {
    actorId: principal.userId,
    actorName: principal.name ?? null,
    requestedAt: new Date().toISOString(),
  }
}

/** Writes the verification and its audit row, and returns the request.
 *
 *  Shared by both verification paths: whichever adapter established the
 *  identity, what gets recorded — the time, the source, the note, the actor —
 *  must be the same set of facts, or a reader a year later cannot compare two
 *  requests. */
async function recordVerification(
  tx: Tx,
  id: string,
  customerId: string,
  outcome: IdentityVerificationOutcome,
  principal: Principal,
  meta: AuditMeta,
): Promise<ErasureRequestRow> {
  await repo.updateRequest(tx, id, {
    status: 'identity_verified',
    identityVerifiedAt: new Date(outcome.verifiedAt),
    identityVerifiedBy: principal.userId,
    identityVerificationSource: outcome.source,
    identityVerificationNote: outcome.note,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: ENTITY,
    entityId: id,
    after: { identityVerificationSource: outcome.source, customerId },
    reason: 'erasure request identity verified',
    ...meta,
  })

  return presentOne(tx, id)
}

/** Refuses the request, with a reason. */
export async function refuse(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ErasureRequestRefuse,
  meta: AuditMeta = {},
): Promise<ErasureRequestRow> {
  const existing = await loadRequest(tx, id)
  requireTransition(existing.status, 'refused')

  await repo.updateRequest(tx, id, {
    status: 'refused',
    refusedAt: new Date(),
    refusedBy: principal.userId,
    refusalReason: body.reason,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'reject',
    entity: ENTITY,
    entityId: id,
    after: { status: 'refused' },
    reason: body.reason,
    ...meta,
  })

  return presentOne(tx, id)
}

/* ──────────────────────────────────────────────────────────── the erasure */

/** Runs the erasure for a request already loaded by the caller, after the
 *  checks that fence it. The erasure opens its own transaction (in
 *  `executeErasure`), so this takes the database rather than a `tx`; the
 *  route loads the request before and re-reads it after.
 *
 *  The order of these three is deliberate, because each answers a
 *  different question and the caller needs the most specific one.
 *
 *  A finished request is a 409 first: "this is already done" is the whole
 *  story, and saying "no verified identity" about a request that was
 *  refused months ago would send someone looking for the wrong problem.
 *  Then the identity and the subject, as 422s that say what is missing —
 *  the lifecycle check alone would answer those with a bare "cannot become
 *  completed", which is true and useless. The transition check stays last
 *  as the backstop that catches any state these two do not. */
export async function runErasure(
  db: Database,
  mediaStore: MediaStore,
  principal: Principal,
  existing: RequestDbRow,
  log?: FastifyBaseLogger,
): Promise<ExecuteResult> {
  if (existing.status === 'completed' || existing.status === 'refused') {
    throw conflict(`An erasure request that is ${existing.status} cannot be run again.`)
  }
  if (!existing.identityVerifiedAt) {
    throw validationFailed(
      'This request has no verified identity. Erasing on an unverified request is how the wrong person’s data gets deleted.',
      'identityVerifiedAt',
    )
  }
  if (!existing.customerId) {
    throw validationFailed('This request is not matched to a customer record.', 'customerId')
  }
  requireTransition(existing.status, 'completed')

  const result = await executeErasure({
    db,
    principal,
    requestId: existing.id,
    subjectId: existing.customerId,
    log,
  })
  /* After the commit; a file that cannot be deleted now is retried nightly. */
  await purgeErasedFiles({ db, principal, mediaStore, log, customerId: existing.customerId })
  return result
}

/** The request after its erasure, with the erasure's totals. */
export async function erasureOutcome(
  tx: Tx,
  id: string,
  result: ExecuteResult,
): Promise<{ request: ErasureRequestRow; rowsErased: number; classesFailed: number }> {
  return {
    request: await presentOne(tx, id),
    rowsErased: result.rowsErased,
    classesFailed: result.classesFailed,
  }
}
