/** Data-subject erasure requests — OC-03 (consent and erasure).
 *
 *  Seven named actions, and nothing else:
 *
 *    - GET  /erasure-requests                      the queue
 *    - POST /erasure-requests                      log one
 *    - GET  /erasure-requests/:id                  the request, the preview, the consent state
 *    - POST /erasure-requests/:id/identify         match it to a customer record
 *    - POST /erasure-requests/:id/verify-identity  a staff member's own check
 *    - POST /erasure-requests/:id/verify-identity-official
 *                                                  the official check — refused
 *    - POST /erasure-requests/:id/execute          run the erasure
 *    - POST /erasure-requests/:id/refuse           refuse, with a reason
 *
 *  **`verify-identity-official` is the government boundary.** It exists, it is
 *  routed, and it answers an explicit 503 carrying a localized message: no
 *  access to an authority is configured, so nobody has been asked and no
 *  result has been invented. It runs through the `IdentityVerifier` port
 *  (`gov/ports/identity-verifier.ts`, register row G-01), so the day an
 *  adapter exists it is registered and this route runs it unchanged.
 *
 *  **`execute` is the irreversible one, and it is fenced four times.** The
 *  route checks the status, checks the identity verification, checks a subject
 *  is matched, and requires `admin:x` rather than `admin:e`; the CHECK in
 *  `0104_erasure_requests.sql` refuses a completed row missing any of the
 *  first three. Four fences for one action, because the failure being
 *  prevented is erasing a third party's data on the word of whoever wrote in,
 *  and nobody can put that back.
 *
 *  **Gated on the `admin` module**, like retention: read `v`, write `e`, and
 *  `x` for the erasure itself. That puts the queue in front of `owner`,
 *  `superadmin` and `manager`, the handling in front of `owner` and
 *  `superadmin`, and the irreversible act behind the one grant letter that is
 *  not `e` — so "can edit the admin area" is not by itself "can erase a
 *  customer". The portal scopes are refused outright before the grant is even
 *  read, for the reason `document-verification.ts` states.
 *
 *  Every write is audited, in the same transaction as the act.
 */
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  canTransitionErasureRequest,
  DATA_CLASSES,
  erasureRequestCreate,
  erasureRequestIdentify,
  erasureRequestRefuse,
  erasureRequestVerifyIdentity,
  IDENTITY_NOT_CONFIGURED_MESSAGE,
  type ConsentSnapshot,
  type ErasureRequestChannel,
  type ErasureRequestDetail,
  type ErasureRequestItemRow,
  type ErasureRequestRow,
  type ErasureRequestStatus,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import {
  customerNotificationPreferences,
  customers,
  erasureRequestItems,
  erasureRequests,
  marketingConsentRecords,
  users,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import {
  badRequest,
  conflict,
  externalDependencyUnavailable,
  forbidden,
  notFound,
  validationFailed,
} from '../http/errors'
import { requirePermission } from '../security/permissions'
import {
  identityVerifierFor,
  registerDefaultIdentityVerifiers,
  unavailableIdentityVerifiers,
} from '../gov/adapters/registry'
import {
  GovAccessNotConfigured,
  IDENTITY_VERIFICATION_DOC,
  IDENTITY_VERIFICATION_INTEGRATION,
  type IdentitySubject,
  type IdentityVerificationContext,
  type IdentityVerificationOutcome,
} from '../gov/ports/identity-verifier'
import { executeErasure, previewErasure } from '../retention/erasure-request-service'
import type { RouteDeps } from './collections'

const MODULE = 'admin'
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

interface RequestDbRow {
  id: string
  customerId: string | null
  requesterName: string
  requesterContact: string
  channel: string
  receivedAt: Date
  status: string
  requestNote: string | null
  identityVerifiedAt: Date | null
  identityVerifiedBy: string | null
  identityVerificationSource: string | null
  identityVerificationNote: string | null
  completedAt: Date | null
  refusedAt: Date | null
  refusalReason: string | null
  createdAt: Date
  updatedAt: Date
  version: number
  customerName: string | null
  verifiedByName: string | null
}

function present(row: RequestDbRow, items: ErasureRequestItemRow[]): ErasureRequestRow {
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

const selection = {
  id: erasureRequests.id,
  customerId: erasureRequests.customerId,
  requesterName: erasureRequests.requesterName,
  requesterContact: erasureRequests.requesterContact,
  channel: erasureRequests.channel,
  receivedAt: erasureRequests.receivedAt,
  status: erasureRequests.status,
  requestNote: erasureRequests.requestNote,
  identityVerifiedAt: erasureRequests.identityVerifiedAt,
  identityVerifiedBy: erasureRequests.identityVerifiedBy,
  identityVerificationSource: erasureRequests.identityVerificationSource,
  identityVerificationNote: erasureRequests.identityVerificationNote,
  completedAt: erasureRequests.completedAt,
  refusedAt: erasureRequests.refusedAt,
  refusalReason: erasureRequests.refusalReason,
  createdAt: erasureRequests.createdAt,
  updatedAt: erasureRequests.updatedAt,
  version: erasureRequests.version,
  customerName: customers.name,
  verifiedByName: users.name,
}

/** Reads one request inside the caller's RLS context. Another tenant's
 *  request is a 404, exactly like one that does not exist.
 *
 *  Both joins are left joins: the customer may not be matched yet (and after a
 *  completed erasure its name is anonymised, which is the feature working),
 *  and the verifying user may since have been removed while the verification
 *  remains a fact. */
async function loadRequest(tx: Tx, id: string): Promise<RequestDbRow> {
  const [row] = await tx
    .select(selection)
    .from(erasureRequests)
    .leftJoin(customers, eq(customers.id, erasureRequests.customerId))
    .leftJoin(users, eq(users.id, erasureRequests.identityVerifiedBy))
    .where(and(eq(erasureRequests.id, id), isNull(erasureRequests.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Erasure request')
  return row as RequestDbRow
}

async function loadItems(tx: Tx, requestIds: string[]): Promise<Map<string, ErasureRequestItemRow[]>> {
  const byRequest = new Map<string, ErasureRequestItemRow[]>()
  if (requestIds.length === 0) return byRequest
  const rows = await tx
    .select()
    .from(erasureRequestItems)
    .where(and(inArray(erasureRequestItems.requestId, requestIds), isNull(erasureRequestItems.deletedAt)))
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

/** The subject's consent state, read from the records that already evidence it
 *  (MM-08's append-only consent log and the notification preferences) rather
 *  than from a second store this task would have had to invent.
 *
 *  Shown beside the request because consent and erasure are the same
 *  conversation: somebody asking to be erased has usually also withdrawn
 *  consent, and a workshop handling the request needs to see both. */
async function consentSnapshotFor(tx: Tx, customerId: string): Promise<ConsentSnapshot> {
  const latest = await tx
    .select({
      channel: marketingConsentRecords.channel,
      decision: marketingConsentRecords.decision,
      policyVersion: marketingConsentRecords.policyVersion,
      createdAt: marketingConsentRecords.createdAt,
    })
    .from(marketingConsentRecords)
    .where(
      and(eq(marketingConsentRecords.customerId, customerId), isNull(marketingConsentRecords.deletedAt)),
    )
    .orderBy(desc(marketingConsentRecords.createdAt))

  const seen = new Map<string, (typeof latest)[number]>()
  for (const row of latest) {
    /* Ordered newest first, so the first row per channel is the standing
     * decision. The log is append-only — a change of mind is a new row — so
     * "latest" is the only correct reading of it. */
    if (!seen.has(row.channel)) seen.set(row.channel, row)
  }

  const prefs = await tx
    .select({ enabled: customerNotificationPreferences.enabled })
    .from(customerNotificationPreferences)
    .where(
      and(
        eq(customerNotificationPreferences.customerId, customerId),
        isNull(customerNotificationPreferences.deletedAt),
      ),
    )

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

/** Refuses the portal scopes outright. A request record holds the staff's
 *  verification note and the per-class refusals — the workshop's own handling
 *  of the matter, not the requester's to read mid-flight. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('Erasure requests are an administrative view.')
  }
}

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

export function registerErasureRequestRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* The adapters this build ships with. Registered at route setup, so a test
   * can replace one and put it back. */
  registerDefaultIdentityVerifiers()

  /* ------------------------------------------------------------------ queue */
  app.get('/erasure-requests', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select(selection)
        .from(erasureRequests)
        .leftJoin(customers, eq(customers.id, erasureRequests.customerId))
        .leftJoin(users, eq(users.id, erasureRequests.identityVerifiedBy))
        .where(isNull(erasureRequests.deletedAt))
        .orderBy(desc(erasureRequests.receivedAt))
        .limit(QUEUE_LIMIT)

      const items = await loadItems(
        tx,
        rows.map((row) => row.id),
      )
      return {
        requests: rows.map((row) => present(row as RequestDbRow, items.get(row.id) ?? [])),
      }
    })
  })

  /* ------------------------------------------------------------- log one */
  app.post('/erasure-requests', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const body = erasureRequestCreate.parse(request.body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      if (body.customerId) await requireCustomer(tx, body.customerId)

      const id = ulid()
      await tx.insert(erasureRequests).values({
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
      })

      return loadRequest(tx, id)
    })

    reply.code(201)
    return present(created, [])
  })

  /* ------------------------------------------------------------- detail */
  app.get('/erasure-requests/:id', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'v')

    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx): Promise<ErasureRequestDetail> => {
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
    })
  })

  /* ---------------------------------------------------- match to a record */
  app.post('/erasure-requests/:id/identify', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const body = erasureRequestIdentify.parse(request.body)

    return withTenant(deps.db, principal, async (tx) => {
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
      await tx
        .update(erasureRequests)
        .set({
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
        .where(eq(erasureRequests.id, id))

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
      })

      const row = await loadRequest(tx, id)
      const items = await loadItems(tx, [id])
      return present(row, items.get(id) ?? [])
    })
  })

  /* ------------------------------------------- a staff member's own check */
  app.post('/erasure-requests/:id/verify-identity', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const body = erasureRequestVerifyIdentity.parse(request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const existing = await loadRequest(tx, id)
      requireTransition(existing.status, 'identity_verified')
      if (!existing.customerId) {
        throw badRequest(
          'Match the request to a customer record first: an identity check needs a record to check against.',
          'customerId',
        )
      }

      const [subject] = await tx
        .select({ name: customers.name, phone: customers.phone })
        .from(customers)
        .where(and(eq(customers.id, existing.customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!subject) throw notFound('Customer')

      const outcome = await identityVerifierFor('manual').verify(
        subjectOf(id, existing, subject),
        { note: body.note },
        contextOf(principal),
      )
      return recordVerification(tx, id, existing.customerId, outcome, principal)
    })
  })

  /* ------------------------------------- the official check — the boundary */
  app.post('/erasure-requests/:id/verify-identity-official', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* Loaded first, so a request that does not exist gets a 404 rather than
       * a 503 that implies it might. */
      const existing = await loadRequest(tx, id)
      requireTransition(existing.status, 'identity_verified')
      if (!existing.customerId) {
        throw badRequest(
          'Match the request to a customer record first: an identity check needs a record to check against.',
          'customerId',
        )
      }
      const [subject] = await tx
        .select({ name: customers.name, phone: customers.phone })
        .from(customers)
        .where(and(eq(customers.id, existing.customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!subject) throw notFound('Customer')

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
        return await recordVerification(tx, id, existing.customerId, outcome, principal)
      } catch (error) {
        if (error instanceof GovAccessNotConfigured) {
          throw externalDependencyUnavailable(error.messageEn, {
            en: error.messageEn,
            ar: error.messageAr,
          })
        }
        throw error
      }
    })
  })

  /* ----------------------------------------------------- run the erasure */
  app.post('/erasure-requests/:id/execute', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    /* `x`, not `e`. The erasure is irreversible, so it sits behind a grant
     * letter that "can edit the admin area" does not carry on its own. */
    requirePermission(principal, MODULE, 'x')

    const { id } = request.params as { id: string }

    const existing = await withTenant(deps.db, principal, (tx) => loadRequest(tx, id))

    /* The order of these three is deliberate, because each answers a
     * different question and the caller needs the most specific one.
     *
     * A finished request is a 409 first: "this is already done" is the whole
     * story, and saying "no verified identity" about a request that was
     * refused months ago would send someone looking for the wrong problem.
     * Then the identity and the subject, as 422s that say what is missing —
     * the lifecycle check alone would answer those with a bare "cannot become
     * completed", which is true and useless. The transition check stays last
     * as the backstop that catches any state these two do not. */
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
      db: deps.db,
      principal,
      requestId: id,
      subjectId: existing.customerId,
      log: request.log,
    })

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadRequest(tx, id)
      const items = await loadItems(tx, [id])
      return {
        request: present(row, items.get(id) ?? []),
        rowsErased: result.rowsErased,
        classesFailed: result.classesFailed,
      }
    })
  })

  /* --------------------------------------------------------------- refuse */
  app.post('/erasure-requests/:id/refuse', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, MODULE, 'e')

    const { id } = request.params as { id: string }
    const body = erasureRequestRefuse.parse(request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const existing = await loadRequest(tx, id)
      requireTransition(existing.status, 'refused')

      await tx
        .update(erasureRequests)
        .set({
          status: 'refused',
          refusedAt: new Date(),
          refusedBy: principal.userId,
          refusalReason: body.reason,
          updatedBy: principal.userId,
        })
        .where(eq(erasureRequests.id, id))

      await writeAudit(tx, {
        actor: principal,
        action: 'reject',
        entity: ENTITY,
        entityId: id,
        after: { status: 'refused' },
        reason: body.reason,
      })

      const row = await loadRequest(tx, id)
      const items = await loadItems(tx, [id])
      return present(row, items.get(id) ?? [])
    })
  })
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
): Promise<ErasureRequestRow> {
  await tx
    .update(erasureRequests)
    .set({
      status: 'identity_verified',
      identityVerifiedAt: new Date(outcome.verifiedAt),
      identityVerifiedBy: principal.userId,
      identityVerificationSource: outcome.source,
      identityVerificationNote: outcome.note,
      updatedBy: principal.userId,
    })
    .where(eq(erasureRequests.id, id))

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: ENTITY,
    entityId: id,
    after: { identityVerificationSource: outcome.source, customerId },
    reason: 'erasure request identity verified',
  })

  const row = await loadRequest(tx, id)
  const items = await loadItems(tx, [id])
  return present(row, items.get(id) ?? [])
}

/** Confirms the customer exists in the caller's tenant. Without this a request
 *  could be matched to an id that names nothing, and the preview would come
 *  back empty with no explanation — which reads as "we hold no data about this
 *  person", the most dangerous wrong answer this feature can give. */
async function requireCustomer(tx: Tx, customerId: string): Promise<void> {
  const [hit] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  if (!hit) throw notFound('Customer')
}
