/** PDPL: the consent register, data-subject requests, and erasure (OC-03, N50).
 *
 *  **Two audiences, and the split is the access design.**
 *
 *  The staff half is gated by `compliance` — the module that already holds the
 *  obligations register and the waste-disposal records, so a tenant that has
 *  decided who answers for compliance has already decided who answers for this.
 *  Reading the queue needs `v`, moving a request needs `e`, carrying out an
 *  erasure needs `d` (the destructive grant: it is the one action here that
 *  cannot be undone), and setting the response period needs `c`.
 *
 *  The portal half is the subject's own right, and is gated exactly as the
 *  customer's inbox and notification preferences are
 *  (`routes/customer-notification-preferences.ts`): `portalcustomer:v` **and**
 *  the `self` scope. The scope is load-bearing, not belt-and-braces — a member
 *  of staff who happens to hold `portalcustomer:v` has a scope that is not
 *  narrowed by a customer, so RLS alone would hand them every customer's
 *  requests. They are refused with 403 instead.
 *
 *  **The subject is never in the body.** `POST /customer-app/privacy-requests`
 *  takes a type and the person's own words and nothing else: the subject is the
 *  authenticated customer. An endpoint that let a request name its own subject
 *  would let one customer ask for another customer's data, which is the single
 *  thing a data-subject endpoint must not permit.
 *
 *  **The register reads three sources and writes to one.** `ai_processing` is
 *  read from `ai_org_settings` (0041) and `marketing` from
 *  `marketing_consent_records` (0091); `consent_records` (0103) refuses both
 *  purposes at the database, so the register cannot become a second, staler
 *  answer to "did they consent". Every row says which source it came from.
 *
 *  **No deadline is computed from a constant.** A request's due date is
 *  `received_at + pdpl_request_settings.response_days`, and when that setting is
 *  unset the request carries **no due date at all** rather than a guessed one.
 *  Every response carries `counselConfirmationRequired: true`, so the screen and
 *  any report say the period must be confirmed with counsel because the server
 *  told them to, not because each remembered to.
 */
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  CONSENT_TEXT_VERSION,
  DATA_SUBJECT_REQUEST_OPEN_STATUSES,
  REUSED_CONSENT_PURPOSES,
  consentRecordCreate,
  dataSubjectRequestAdvance,
  dataSubjectRequestCreate,
  pdplSettingsPatch,
  type ConsentRegisterRow,
  type ConsentRegisterView,
  type ConsentSource,
  type DataSubjectRequestRow,
  type DataSubjectRequestStatus,
  type DataSubjectRequestsView,
  type ErasureReport,
  type PdplSettingsView,
} from '@salis/contract'
import { checkTransition } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import {
  aiOrgSettings,
  consentRecords,
  customers,
  dataSubjectRequests,
  marketingConsentRecords,
  organizations,
  pdplRequestSettings,
  users,
} from '../db/schema'
import type { Database } from '../db/client'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { anonymiseCustomer, customerExists } from '../pdpl/anonymise'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

export interface PdplDeps {
  db: Database
}

/** The scopes whose RLS view is narrower than the organization. An erasure
 *  refuses to run under one of these — see the guard in `PATCH
 *  /pdpl/requests/:id`. `platform` and `all` are the two that see the whole
 *  tenant, so everything else is narrowed. */
const NARROWED_SCOPES: readonly string[] = ['branch', 'own', 'self', 'assigned', 'external']

/* ───────────────────────────────────────────────────────────────── guards */

/** The portal grant *and* the self scope — the customer's own requests, never a
 *  staff member's view of every customer's. */
function requireSubject(principal: Principal): string {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden('Privacy requests belong to the data subject and are not readable by staff here.')
  }
  if (!principal.customerId) {
    throw forbidden('This account is not linked to a customer record.')
  }
  return principal.customerId
}

function parse<T>(
  schema: {
    safeParse(
      input: unknown,
    ):
      | { success: true; data: T }
      | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } }
  },
  body: unknown,
  fallback: string,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

/* ─────────────────────────────────────────────────────────── the due date */

/** This tenant's response period, or null when nobody has configured one. */
async function responseDaysOf(tx: Tx, orgId: string): Promise<number | null> {
  const [row] = await tx
    .select({ responseDays: pdplRequestSettings.responseDays })
    .from(pdplRequestSettings)
    .where(and(eq(pdplRequestSettings.orgId, orgId), isNull(pdplRequestSettings.deletedAt)))
    .limit(1)
  return row?.responseDays ?? null
}

/** `receivedAt + days`, as `YYYY-MM-DD`, or null when there is no period.
 *
 *  Null is the honest answer and the only one this product is entitled to give
 *  until a tenant tells it the period: a due date invented here would be this
 *  system asserting a legal deadline, and it would be wrong silently. */
function dueOnFrom(receivedAt: Date, days: number | null): string | null {
  if (days === null) return null
  const due = new Date(receivedAt.getTime())
  due.setUTCDate(due.getUTCDate() + days)
  return due.toISOString().slice(0, 10)
}

/* ───────────────────────────────────────────────────────────── presenters */

function presentRequest(
  row: typeof dataSubjectRequests.$inferSelect,
  subjectLabel: string | null,
  handledByName: string | null,
): DataSubjectRequestRow {
  return {
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    subjectKind: row.subjectKind as DataSubjectRequestRow['subjectKind'],
    subjectId: row.subjectId,
    subjectLabel,
    type: row.type as DataSubjectRequestRow['type'],
    status: row.status as DataSubjectRequestStatus,
    detail: row.detail,
    receivedAt: new Date(row.receivedAt).toISOString(),
    dueOn: row.dueOn ?? null,
    handledBy: row.handledBy ?? null,
    handledByName,
    outcomeNote: row.outcomeNote ?? null,
    erasureReport: (row.erasureReport as ErasureReport | null) ?? null,
  }
}

export function registerPdplRoutes(app: FastifyInstance, deps: PdplDeps): void {
  /* ══════════════════════════════════════════════════════ consent register */

  /** The whole register, from all three sources.
   *
   *  Staff-only and read-only: there is no endpoint here that writes an
   *  `ai_processing` or a `marketing` decision, because those are written where
   *  they are taken — the AI settings screen and the customer's own portal
   *  toggle. A register that could write them would be a second way to grant a
   *  consent, which is exactly the forgery MM-08 built its database guard to
   *  prevent. */
  app.get('/pdpl/consent-register', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')

    const rows = await withTenant(deps.db, principal, async (tx) => {
      const out: ConsentRegisterRow[] = []

      /* ── purpose one: ai_processing, read from ai_org_settings (0041) ── */
      const [ai] = await tx
        .select({
          pdplOptIn: aiOrgSettings.pdplOptIn,
          consentAt: aiOrgSettings.consentAt,
          consentBy: aiOrgSettings.consentBy,
          updatedAt: aiOrgSettings.updatedAt,
        })
        .from(aiOrgSettings)
        .where(and(eq(aiOrgSettings.orgId, principal.orgId), isNull(aiOrgSettings.deletedAt)))
        .limit(1)

      const [org] = await tx
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, principal.orgId))
        .limit(1)

      /* The purpose is reported whether or not a settings row exists. A tenant
       * that has never opened the AI screen has not consented, and saying so is
       * the register's job — omitting the purpose would read as "not asked"
       * where the truth is "not granted".
       *
       * `ai_settings.ts` clears `consentAt` when AI is turned off, so a row with
       * the opt-in false and no consent timestamp is a withdrawal, and
       * `updatedAt` is when it happened. The source table records no notice
       * version, which the register states as null rather than inventing one. */
      const aiGranted = Boolean(ai?.pdplOptIn && ai.consentAt !== null)
      out.push({
        subjectKind: 'organization',
        subjectId: principal.orgId,
        subjectLabel: org?.name ?? null,
        purpose: 'ai_processing',
        channel: 'platform',
        textVersion: null,
        grantedAt: aiGranted && ai?.consentAt ? new Date(ai.consentAt).toISOString() : null,
        /* A withdrawal has a date only when there is a row to read it from;
         * never having consented is not a withdrawal and carries no timestamp. */
        withdrawnAt: !aiGranted && ai ? new Date(ai.updatedAt).toISOString() : null,
        source: 'ai_settings',
        origin: 'ai_org_settings',
        active: aiGranted,
      })

      /* ── purpose two: marketing, read from marketing_consent_records (0091) ──
       *
       * The table is append-only and newest-first is the live answer, so the
       * first row seen for a customer × channel is the one that counts. */
      const marketing = await tx
        .select({
          customerId: marketingConsentRecords.customerId,
          channel: marketingConsentRecords.channel,
          decision: marketingConsentRecords.decision,
          policyVersion: marketingConsentRecords.policyVersion,
          source: marketingConsentRecords.source,
          createdAt: marketingConsentRecords.createdAt,
        })
        .from(marketingConsentRecords)
        .where(eq(marketingConsentRecords.orgId, principal.orgId))
        .orderBy(desc(marketingConsentRecords.createdAt), desc(marketingConsentRecords.id))

      const seen = new Set<string>()
      const names = await labelCustomers(
        tx,
        principal.orgId,
        marketing.map((row) => row.customerId),
      )
      for (const row of marketing) {
        const key = `${row.customerId}:${row.channel}`
        if (seen.has(key)) continue
        seen.add(key)
        const granted = row.decision === 'granted'
        const at = new Date(row.createdAt).toISOString()
        out.push({
          subjectKind: 'customer',
          subjectId: row.customerId,
          subjectLabel: names.get(row.customerId) ?? null,
          purpose: 'marketing',
          channel: row.channel as ConsentRegisterRow['channel'],
          textVersion: row.policyVersion,
          grantedAt: granted ? at : null,
          withdrawnAt: granted ? null : at,
          source: row.source as ConsentSource,
          origin: 'marketing_consent_records',
          active: granted,
        })
      }

      /* ── the purposes this register stores itself (0103) ── */
      const stored = await tx
        .select()
        .from(consentRecords)
        .where(eq(consentRecords.orgId, principal.orgId))
        .orderBy(desc(consentRecords.createdAt), desc(consentRecords.id))

      const storedSeen = new Set<string>()
      const staffNames = await labelUsers(
        tx,
        principal.orgId,
        stored.filter((row) => row.subjectKind === 'employee').map((row) => row.subjectId),
      )
      const storedCustomerNames = await labelCustomers(
        tx,
        principal.orgId,
        stored.filter((row) => row.subjectKind === 'customer').map((row) => row.subjectId),
      )
      for (const row of stored) {
        const key = `${row.subjectKind}:${row.subjectId}:${row.purpose}:${row.channel}`
        if (storedSeen.has(key)) continue
        storedSeen.add(key)
        out.push({
          subjectKind: row.subjectKind as ConsentRegisterRow['subjectKind'],
          subjectId: row.subjectId as ConsentRegisterRow['subjectId'],
          subjectLabel:
            row.subjectKind === 'employee'
              ? staffNames.get(row.subjectId) ?? null
              : row.subjectKind === 'customer'
                ? storedCustomerNames.get(row.subjectId) ?? null
                : org?.name ?? null,
          purpose: row.purpose as ConsentRegisterRow['purpose'],
          channel: row.channel as ConsentRegisterRow['channel'],
          textVersion: row.textVersion,
          grantedAt: row.grantedAt ? new Date(row.grantedAt).toISOString() : null,
          withdrawnAt: row.withdrawnAt ? new Date(row.withdrawnAt).toISOString() : null,
          source: row.source as ConsentSource,
          origin: 'consent_records',
          active: row.grantedAt !== null,
        })
      }

      return out
    })

    return {
      rows,
      textVersion: CONSENT_TEXT_VERSION,
      reusedPurposes: [...REUSED_CONSENT_PURPOSES],
      counselConfirmationRequired: true,
    } satisfies ConsentRegisterView
  })

  /** Record a decision for a purpose this register stores.
   *
   *  The contract refuses `ai_processing` and `marketing` here, and so does the
   *  database — two independent refusals for the same reason, because the
   *  invariant is worth more than one of them. */
  app.post('/pdpl/consent-records', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'c')
    const input = parse(consentRecordCreate, request.body, 'Invalid consent record.')

    const row = await withTenant(deps.db, principal, async (tx) => {
      /* The subject is resolved under RLS before the insert, so a foreign
       * tenant's subject and a missing one get the same 404 — `consent_records`
       * carries no foreign key on `subject_id` because the column is
       * polymorphic (0103). */
      await requireSubjectExists(tx, principal.orgId, input.subjectKind, input.subjectId)

      const now = new Date()
      const [created] = await tx
        .insert(consentRecords)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          subjectKind: input.subjectKind,
          subjectId: input.subjectId,
          purpose: input.purpose,
          channel: input.channel,
          textVersion: CONSENT_TEXT_VERSION,
          grantedAt: input.granted ? now : null,
          withdrawnAt: input.granted ? null : now,
          source: input.source,
          note: input.note ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!created) throw badRequest('Could not record the consent decision.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'consent_record',
        entityId: created.id,
        after: {
          subjectKind: created.subjectKind,
          subjectId: created.subjectId,
          purpose: created.purpose,
          channel: created.channel,
          textVersion: created.textVersion,
          granted: input.granted,
          source: created.source,
        },
        reason: input.granted ? 'consent recorded' : 'consent withdrawal recorded',
        ...metaOf(request),
      })
      return created
    })

    /* The vocabulary fields come from the parsed input rather than from the
     * row, because the input is already narrowed to the enums the view
     * declares; re-widening them through the varchar columns and casting back
     * would be the same values with the type checking removed. */
    return {
      subjectKind: input.subjectKind,
      subjectId: input.subjectId,
      subjectLabel: null,
      purpose: input.purpose,
      channel: input.channel,
      textVersion: row.textVersion,
      grantedAt: row.grantedAt ? new Date(row.grantedAt).toISOString() : null,
      withdrawnAt: row.withdrawnAt ? new Date(row.withdrawnAt).toISOString() : null,
      source: input.source,
      origin: 'consent_records',
      active: row.grantedAt !== null,
    } satisfies ConsentRegisterRow
  })

  /* ══════════════════════════════════════════════ the response period */

  app.get('/pdpl/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')

    const row = await withTenant(deps.db, principal, async (tx) => {
      const [found] = await tx
        .select()
        .from(pdplRequestSettings)
        .where(and(eq(pdplRequestSettings.orgId, principal.orgId), isNull(pdplRequestSettings.deletedAt)))
        .limit(1)
      return found
    })

    return {
      responseDays: row?.responseDays ?? null,
      updatedAt: row ? new Date(row.updatedAt).toISOString() : null,
      counselConfirmationRequired: true,
    } satisfies PdplSettingsView
  })

  /** Set, change or clear the response period.
   *
   *  Clearing it back to null is allowed deliberately: a tenant that learns its
   *  previous figure was wrong should be able to withdraw it rather than having
   *  to replace it with another guess. Requests already raised keep the due date
   *  they were given, together with the period it was computed from, so the
   *  record of what was promised at the time survives a change of mind. */
  app.patch('/pdpl/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'c')
    const input = parse(pdplSettingsPatch, request.body, 'Invalid PDPL settings.')

    const row = await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(pdplRequestSettings)
        .where(and(eq(pdplRequestSettings.orgId, principal.orgId), isNull(pdplRequestSettings.deletedAt)))
        .limit(1)

      if (existing) {
        if (existing.responseDays === input.responseDays) return existing
        const [updated] = await tx
          .update(pdplRequestSettings)
          .set({ responseDays: input.responseDays, updatedBy: principal.userId })
          .where(eq(pdplRequestSettings.id, existing.id))
          .returning()
        if (!updated) throw badRequest('Could not save the response period.')
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'pdpl_request_settings',
          entityId: updated.id,
          before: { responseDays: existing.responseDays },
          after: { responseDays: updated.responseDays },
          reason: 'PDPL response period changed',
          ...metaOf(request),
        })
        return updated
      }

      const [created] = await tx
        .insert(pdplRequestSettings)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          responseDays: input.responseDays,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!created) throw badRequest('Could not save the response period.')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'pdpl_request_settings',
        entityId: created.id,
        after: { responseDays: created.responseDays },
        reason: 'PDPL response period set',
        ...metaOf(request),
      })
      return created
    })

    return {
      responseDays: row.responseDays ?? null,
      updatedAt: new Date(row.updatedAt).toISOString(),
      counselConfirmationRequired: true,
    } satisfies PdplSettingsView
  })

  /* ══════════════════════════════════════════ the staff queue */

  app.get('/pdpl/requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')

    const { rows, responseDays } = await withTenant(deps.db, principal, async (tx) => {
      const found = await tx
        .select()
        .from(dataSubjectRequests)
        .where(and(eq(dataSubjectRequests.orgId, principal.orgId), isNull(dataSubjectRequests.deletedAt)))
        .orderBy(desc(dataSubjectRequests.createdAt))
      const customerNames = await labelCustomers(
        tx,
        principal.orgId,
        found.filter((row) => row.subjectKind === 'customer').map((row) => row.subjectId),
      )
      const staffNames = await labelUsers(tx, principal.orgId, [
        ...found.filter((row) => row.subjectKind === 'employee').map((row) => row.subjectId),
        ...found.map((row) => row.handledBy).filter((id): id is string => id !== null),
      ])
      return {
        rows: found.map((row) =>
          presentRequest(
            row,
            row.subjectKind === 'customer'
              ? customerNames.get(row.subjectId) ?? null
              : staffNames.get(row.subjectId) ?? null,
            row.handledBy ? staffNames.get(row.handledBy) ?? null : null,
          ),
        ),
        responseDays: await responseDaysOf(tx, principal.orgId),
      }
    })

    return { rows, responseDays, counselConfirmationRequired: true } satisfies DataSubjectRequestsView
  })

  /** Move a request along the lifecycle.
   *
   *  `d` rather than `e` when the move is an erasure's completion: that one
   *  overwrites personal fields across sixteen tables and cannot be undone, so
   *  it is gated by the destructive grant rather than the ordinary edit one.
   *  Every other move needs `e`.
   *
   *  The anonymiser runs **inside this transaction**, so a request that reaches
   *  `completed` and an erasure that was carried out are the same event: there
   *  is no window in which the record says done and the data says otherwise. */
  app.patch('/pdpl/requests/:id', async (request) => {
    const principal = principalOf(request)
    const { id } = request.params as { id: string }
    const input = parse(dataSubjectRequestAdvance, request.body, 'Invalid request update.')

    const result = await withTenant(deps.db, principal, async (tx) => {
      const [existing] = await tx
        .select()
        .from(dataSubjectRequests)
        .where(
          and(
            eq(dataSubjectRequests.orgId, principal.orgId),
            eq(dataSubjectRequests.id, id),
            isNull(dataSubjectRequests.deletedAt),
          ),
        )
        .limit(1)
      if (!existing) throw notFound('Privacy request')

      const completingErasure = existing.type === 'erasure' && input.status === 'completed'
      /* The grant is chosen by what the move actually does, not by the route:
       * completing an erasure destroys personal data, so it needs `d`. */
      requirePermission(principal, 'compliance', completingErasure ? 'd' : 'e')

      const failure = checkTransition('dataSubjectRequest', existing.status, input.status, {
        allowSame: false,
      })
      if (failure) throw ruleViolated(failure.message, failure.field)

      let report: ErasureReport | null = null
      if (completingErasure) {
        /* The anonymiser runs under the caller's own RLS view, so a principal
         * whose scope is narrowed to one branch would reach only the rows in
         * that branch — anonymising the customer's job cards at their branch,
         * leaving their estimates at another, and reporting success. A partial
         * erasure that looks complete is worse than a refusal, so a narrowed
         * scope is refused here.
         *
         * No role ships with both `compliance:d` and a branch scope (`owner`
         * and `test` hold `d`, and both are scope `all`), but the RBAC matrix
         * is tenant-editable: a tenant can grant `d` to `manager`, which is
         * branch-scoped. This is the guard for that, not for today's table. */
        if (NARROWED_SCOPES.includes(principal.scope)) {
          throw forbidden(
            'An erasure must be carried out by an account that can see the whole organization: a branch-narrowed account would anonymise only part of this person’s records and report it as complete.',
          )
        }
        if (existing.subjectKind !== 'customer') {
          /* Only the customer anonymiser exists today. Saying so is the right
           * answer: silently marking an employee's erasure complete would be
           * this product claiming to have done work it has not written. */
          throw ruleViolated(
            'Only a customer erasure can be carried out automatically; this subject must be handled by hand and the request closed with the outcome stated.',
            'status',
          )
        }
        report = await anonymiseCustomer(tx, principal.orgId, existing.subjectId)
      }

      const [updated] = await tx
        .update(dataSubjectRequests)
        .set({
          status: input.status,
          outcomeNote: input.outcomeNote ?? existing.outcomeNote,
          handledBy: principal.userId,
          erasureReport: report ?? existing.erasureReport,
          updatedBy: principal.userId,
        })
        .where(eq(dataSubjectRequests.id, existing.id))
        .returning()
      if (!updated) throw badRequest('Could not update the request.')

      /* The audit entry names the move and the outcome, and for an erasure the
       * table-by-table report — so the audit log says what was destroyed, which
       * is the one record an erasure must leave behind. */
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'data_subject_request',
        entityId: updated.id,
        before: { status: existing.status },
        after: {
          status: updated.status,
          type: updated.type,
          outcomeNote: updated.outcomeNote,
          erased: report ? report.anonymised.filter((entry) => entry.rows > 0).map((entry) => entry.table) : null,
        },
        reason: completingErasure
          ? 'erasure carried out under a data-subject request'
          : 'data-subject request moved',
        ...metaOf(request),
      })

      return updated
    })

    return presentRequest(result, null, principal.name ?? null)
  })

  /* ══════════════════════════════════════════ the subject's own requests */

  app.get('/customer-app/privacy-requests', async (request) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)

    const { rows, responseDays } = await withTenant(deps.db, principal, async (tx) => {
      const found = await tx
        .select()
        .from(dataSubjectRequests)
        .where(
          and(
            eq(dataSubjectRequests.orgId, principal.orgId),
            eq(dataSubjectRequests.subjectKind, 'customer'),
            eq(dataSubjectRequests.subjectId, customerId),
            isNull(dataSubjectRequests.deletedAt),
          ),
        )
        .orderBy(desc(dataSubjectRequests.createdAt))
      /* The subject is the caller, so their own name is not re-read and
       * returned to them, and `handledBy` is deliberately not resolved to a
       * name: which member of staff is handling a request is the workshop's
       * internal business, not part of the answer the subject is owed. */
      return {
        rows: found.map((row) => presentRequest(row, null, null)),
        responseDays: await responseDaysOf(tx, principal.orgId),
      }
    })

    /* The subject is told the period as well as their own due date: 0103 lets a
     * portal login read `pdpl_request_settings` and never write it, so they
     * learn when to expect an answer without being able to change it. Null here
     * means the tenant has not configured one, which is the same truthful "no
     * deadline is asserted" the staff queue reports. */
    return { rows, responseDays, counselConfirmationRequired: true } satisfies DataSubjectRequestsView
  })

  app.post('/customer-app/privacy-requests', async (request, reply) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)
    const input = parse(dataSubjectRequestCreate, request.body, 'Invalid privacy request.')

    const row = await withTenant(deps.db, principal, async (tx) => {
      /* One open request of a kind per subject. The unique partial index in
       * 0103 is the real guarantee — it holds under a double submit, which a
       * read-then-write here would not — and this read exists to turn that race
       * into a sentence rather than a constraint-violation page. */
      const open = await tx
        .select({ id: dataSubjectRequests.id })
        .from(dataSubjectRequests)
        .where(
          and(
            eq(dataSubjectRequests.orgId, principal.orgId),
            eq(dataSubjectRequests.subjectKind, 'customer'),
            eq(dataSubjectRequests.subjectId, customerId),
            eq(dataSubjectRequests.type, input.type),
            inArray(dataSubjectRequests.status, [...DATA_SUBJECT_REQUEST_OPEN_STATUSES]),
            isNull(dataSubjectRequests.deletedAt),
          ),
        )
        .limit(1)
      if (open.length > 0) {
        throw conflict('You already have a request of this kind open. The workshop is working on it.')
      }

      const days = await responseDaysOf(tx, principal.orgId)
      const receivedAt = new Date()

      const [created] = await tx
        .insert(dataSubjectRequests)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          subjectKind: 'customer',
          subjectId: customerId,
          type: input.type,
          status: 'received',
          detail: input.detail,
          receivedAt,
          dueOn: dueOnFrom(receivedAt, days),
          responseDaysApplied: days,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!created) throw badRequest('Could not record the request.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'data_subject_request',
        entityId: created.id,
        after: {
          type: created.type,
          status: created.status,
          dueOn: created.dueOn,
          responseDaysApplied: created.responseDaysApplied,
        },
        reason: 'data subject raised a privacy request',
        ...metaOf(request),
      })
      return created
    })

    reply.code(201)
    return presentRequest(row, null, null)
  })
}

/* ──────────────────────────────────────────────────────────────── helpers */

/** Customer names for a set of ids, read under the caller's RLS.
 *
 *  An anonymised customer is reported as **null rather than as the redaction
 *  marker**: the screens then show a translated "no name shown" label instead
 *  of printing `[erased]` where a person's name goes, which is the difference
 *  between a screen that says what happened and one that looks broken.
 *
 *  Null has a second cause, which is why the screens' label does not claim the
 *  first: these request and consent rows are org-level, but `customers` rows
 *  carry a branch, so a branch-narrowed reader can see a request whose subject
 *  they cannot name. "Erased" would be a lie in that case, so neither the
 *  server nor the screen asserts it — whether a person was erased is read from
 *  the request's own type and status, which are always visible. */
async function labelCustomers(tx: Tx, orgId: string, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select({ id: customers.id, name: customers.name, anonymisedAt: customers.anonymisedAt })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), inArray(customers.id, unique)))
  return new Map(
    rows.filter((row) => row.anonymisedAt === null).map((row) => [row.id, row.name] as const),
  )
}

async function labelUsers(tx: Tx, orgId: string, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.orgId, orgId), inArray(users.id, unique)))
  return new Map(rows.map((row) => [row.id, row.name] as const))
}

/** 404 unless the subject exists in this tenant, read under the caller's RLS so
 *  a foreign tenant's subject and a missing one are indistinguishable. */
async function requireSubjectExists(
  tx: Tx,
  orgId: string,
  kind: string,
  subjectId: string,
): Promise<void> {
  if (kind === 'organization') {
    if (subjectId !== orgId) throw notFound('Organization')
    return
  }
  if (kind === 'customer') {
    if (!(await customerExists(tx, orgId, subjectId))) throw notFound('Customer')
    return
  }
  const [found] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.orgId, orgId), eq(users.id, subjectId), isNull(users.deletedAt)))
    .limit(1)
  if (!found) throw notFound('Employee')
}
