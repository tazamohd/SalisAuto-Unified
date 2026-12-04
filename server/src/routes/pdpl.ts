/** PDPL: the consent register and data-subject access/correction requests
 *  (OC-03, N50).
 *
 *  **Erasure is not here.** V5-04 / #152 owns it: `erasure_requests`, the
 *  `IdentityVerifier` port in front of it, the `DataClassEraser` port and the
 *  `DATA_CLASSES` taxonomy behind it, and its own admin screen. This file adds
 *  the consent half of OC-03 beside it and holds no erasure state, because two
 *  places that both record an erasure ask is the same defect the consent
 *  register refuses a few lines down.
 *
 *  **Two audiences, and the split is the access design.**
 *
 *  The staff half is gated by `compliance` — the module that already holds the
 *  obligations register and the waste-disposal records, so a tenant that has
 *  decided who answers for compliance has already decided who answers for this.
 *  Reading the queue needs `v`, moving a request needs `e`, and setting the
 *  response period needs `c`.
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
 *  would let one customer ask about another customer's data, which is the
 *  single thing a data-subject endpoint must not permit.
 *
 *  **The register reads three sources and writes to one.** `ai_processing` is
 *  read from `ai_org_settings` (0041) and `marketing` from
 *  `marketing_consent_records` (0091); `consent_records` (0124) refuses both
 *  purposes at the database, so the register cannot become a second, staler
 *  answer to "did they consent". Every row says which source it came from.
 *
 *  **No deadline is computed from a constant.** A request's due date is
 *  `received_at + pdpl_request_settings.response_days`, worked out in the
 *  tenant's own time zone, and when that setting is unset the request carries
 *  **no due date at all** rather than a guessed one. Every response carries
 *  `counselConfirmationRequired: true`, so the screen and any report say the
 *  period must be confirmed with counsel because the server told them to, not
 *  because each remembered to.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  CONSENT_TEXT_VERSION,
  DATA_SUBJECT_REQUEST_OPEN_STATUSES,
  REUSED_CONSENT_PURPOSES,
  consentRecordCreate,
  customerErasureRequestCreate,
  dataSubjectRequestAdvance,
  dataSubjectRequestCreate,
  pdplSettingsPatch,
  type ConsentRegisterRow,
  type ConsentRegisterView,
  type ConsentSource,
  type DataSubjectRequestRow,
  type DataSubjectRequestStatus,
  type DataSubjectRequestsView,
  type PdplSettingsView,
} from '@salis/contract'
import { checkTransition } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import {
  aiOrgSettings,
  consentRecords,
  customers,
  dataSubjectRequests,
  erasureRequests,
  marketingConsentRecords,
  organizations,
  pdplRequestSettings,
  users,
} from '../db/schema'
import type { Database } from '../db/client'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { orgTimeZone } from '../db/org-timezone'
import { badRequest, conflict, forbidden, notFound, ruleViolated, versionConflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

export interface PdplDeps {
  db: Database
}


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

/** `receivedAt + days`, as `YYYY-MM-DD` in the organization's own calendar, or
 *  null when there is no period.
 *
 *  Null is the honest answer and the only one this product is entitled to give
 *  until a tenant tells it the period: a due date invented here would be this
 *  system asserting a legal deadline, and it would be wrong silently.
 *
 *  **The addition happens in PostgreSQL, in the tenant's time zone.** Doing it
 *  in UTC from a JavaScript `Date` is off by a day for anything received after
 *  21:00 UTC, because that is already tomorrow in Riyadh — so a request taken
 *  late one evening would be recorded as due a day earlier than the workshop's
 *  own calendar says. `orgTimeZone` is the same helper the franchise and
 *  quality-control reports date their periods with. */
async function dueOnFrom(
  tx: Tx,
  orgId: string,
  receivedAt: Date,
  days: number | null,
): Promise<string | null> {
  if (days === null) return null
  const zone = await orgTimeZone(tx, orgId)
  const rows = (await tx.execute(sql`
    select to_char(
             ((${receivedAt.toISOString()}::timestamptz at time zone ${zone})::date
                + make_interval(days => ${days})),
             'YYYY-MM-DD') as due`)) as unknown as { due: string }[]
  return rows[0]?.due ?? null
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
        /* **No date is invented for the withdrawal.** `ai_org_settings` records
         * when consent was GIVEN (`consent_at`) and clears it when AI is turned
         * off; it records nowhere when it was withdrawn. `updated_at` is not
         * that date — `bump_version()` moves it on every later edit, so a
         * budget or model change would be presented as the moment the tenant
         * withdrew. So the register reports the withdrawal as undated rather
         * than dating it from a column that means something else, and
         * `active: false` is the part that is actually known. */
        withdrawnAt: null,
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
        /* Oldest due date first, with the undated last and receipt time as the
         * tie-break — the order `data_subject_requests_queue_idx` exists for.
         * Newest-first buried the request that needed answering soonest under
         * every later submission, and the screen does not re-sort. */
        .orderBy(
          sql`${dataSubjectRequests.dueOn} asc nulls last`,
          asc(dataSubjectRequests.receivedAt),
        )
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
   *  Needs `compliance:e`. There is no destructive variant here any more:
   *  erasure is V5-04 / #152's flow, and the moves this route makes are
   *  reversible records of who did what.
   *
   *  **The read takes a row lock.** Two members of staff acting on the same
   *  request would otherwise each validate the same stored status and the later
   *  write would silently overwrite the earlier one — one closing it
   *  `completed` and the other `refused`, leaving a request whose recorded
   *  outcome is whichever transaction committed last. `FOR UPDATE` serialises
   *  them, and the loser then validates against the status the winner left and
   *  is refused by the transition table. The caller may also send `_version`
   *  to claim the row it read, which turns a stale screen into a 409 rather
   *  than a surprise. */
  app.patch('/pdpl/requests/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'e')
    const { id } = request.params as { id: string }
    const input = parse(dataSubjectRequestAdvance, request.body, 'Invalid request update.')

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* `SELECT … FOR UPDATE` rather than a plain read: see the header. */
      const locked = (await tx.execute(sql`
        select * from "data_subject_requests"
         where "org_id" = ${principal.orgId}
           and "id" = ${id}
           and "deleted_at" is null
         for update`)) as unknown as (typeof dataSubjectRequests.$inferSelect)[]
      const existing = locked[0]
      if (!existing) throw notFound('Privacy request')

      /* An optimistic-concurrency claim, when the client sends one. The lock
       * above already makes the write safe; this makes a stale screen say so. */
      if (input._version !== undefined && input._version !== existing.version) {
        throw versionConflict()
      }

      const failure = checkTransition('dataSubjectRequest', existing.status, input.status, {
        allowSame: false,
      })
      if (failure) throw ruleViolated(failure.message, failure.field)

      const [updated] = await tx
        .update(dataSubjectRequests)
        .set({
          status: input.status,
          outcomeNote: input.outcomeNote ?? existing.outcomeNote,
          handledBy: principal.userId,
          updatedBy: principal.userId,
        })
        .where(eq(dataSubjectRequests.id, existing.id))
        .returning()
      if (!updated) throw badRequest('Could not update the request.')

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
        },
        reason: 'data-subject request moved',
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

  /** The subject withdraws their own request.
   *
   *  The lifecycle has always allowed `withdrawn` from every live state, and
   *  nothing exposed it: the portal could only create and read, and staff had
   *  to choose between leaving a request open forever and closing it `refused`
   *  — which says the workshop declined something the person had dropped. So
   *  the person who raised it can withdraw it, and `refused` goes back to
   *  meaning what it says.
   *
   *  No outcome note is asked of them. The contract requires one for a terminal
   *  status, and this supplies it: the fact that the subject withdrew the
   *  request *is* the outcome, and making someone explain why they changed
   *  their mind about their own data would be a strange thing to require. */
  app.post('/customer-app/privacy-requests/:id/withdraw', async (request) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, async (tx) => {
      /* Locked for the same reason the staff route locks: a withdrawal racing a
       * member of staff closing the same request must not overwrite them. */
      const locked = (await tx.execute(sql`
        select * from "data_subject_requests"
         where "org_id" = ${principal.orgId}
           and "id" = ${id}
           and "subject_kind" = 'customer'
           and "subject_id" = ${customerId}
           and "deleted_at" is null
         for update`)) as unknown as (typeof dataSubjectRequests.$inferSelect)[]
      const existing = locked[0]
      /* RLS would hide another customer's request anyway; the explicit subject
       * predicate means a wrong id is a 404 rather than a silent no-op. */
      if (!existing) throw notFound('Privacy request')

      const failure = checkTransition('dataSubjectRequest', existing.status, 'withdrawn', {
        allowSame: false,
      })
      if (failure) throw ruleViolated(failure.message, failure.field)

      const [updated] = await tx
        .update(dataSubjectRequests)
        .set({
          status: 'withdrawn',
          outcomeNote: 'Withdrawn by the data subject.',
          updatedBy: principal.userId,
        })
        .where(eq(dataSubjectRequests.id, existing.id))
        .returning()
      if (!updated) throw badRequest('Could not withdraw the request.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'data_subject_request',
        entityId: updated.id,
        before: { status: existing.status },
        after: { status: updated.status, type: updated.type },
        reason: 'data subject withdrew their own privacy request',
        ...metaOf(request),
      })
      return updated
    })

    return presentRequest(row, null, null)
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
          dueOn: await dueOnFrom(tx, principal.orgId, receivedAt, days),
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

  /* ── the subject files their own erasure request (customer app) ──
   *
   *  "Delete account" in the customer app lands here rather than hard-deleting
   *  rows from the client: the request enters the same `erasure_requests` flow
   *  the staff queue works (`routes/erasure-requests.ts`, V5-04's eraser port
   *  behind it), with the subject stamped from the principal and never from
   *  the body — the same refusal shape `dataSubjectRequestCreate` encodes.
   *
   *  It stops at "request submitted". `r_self_file` (0169) lets the subject
   *  INSERT a request naming themselves and nothing more — no read mid-flight
   *  (0105's unanswered access question), no update, no delete — so the
   *  response carries the received status and no promise about the answer. The
   *  request starts `identity_pending`, the state a staff-logged request with
   *  a known customer starts in: the workshop establishes identity through the
   *  `IdentityVerifier` port before anything is erased, exactly as it would
   *  have if the person had asked in person. */
  app.post('/customer-app/erasure-requests', async (request, reply) => {
    const principal = principalOf(request)
    const customerId = requireSubject(principal)
    const input = parse(customerErasureRequestCreate, request.body, 'Invalid erasure request.')

    const row = await withTenant(deps.db, principal, async (tx) => {
      /* The subject record, read under the caller's own RLS so a foreign
       * tenant's customer and a missing one give the same 404. The name and
       * contact are stamped from this row — "the person who wrote in" stays
       * what the record holds, never something the request body asserts. */
      const [subject] = await tx
        .select({ name: customers.name, phone: customers.phone, email: customers.email })
        .from(customers)
        .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!subject) throw notFound('Customer')

      const id = ulid()
      const receivedAt = new Date()
      /* Organization-wide, never per branch — the person asked the workshop,
       * and the erasure crosses every branch's rows (0105). */
      await tx
        .insert(erasureRequests)
        .values({
          id,
          orgId: principal.orgId,
          branchId: null,
          customerId,
          requesterName: subject.name,
          /* One contact, as the column holds one: the email when the record
           * has one, else the number the workshop calls. The linked
           * `customers` row carries both either way. */
          requesterContact: subject.email ?? subject.phone,
          channel: 'portal',
          status: 'identity_pending',
          requestNote: input.note?.trim() ? input.note.trim() : null,
          receivedAt,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'erasure_request',
        entityId: id,
        after: { channel: 'portal', customerId, status: 'identity_pending' },
        reason: 'data subject filed an erasure request from the customer app',
        ...metaOf(request),
      })

      return { id, status: 'identity_pending' as const, receivedAt: receivedAt.toISOString() }
    })

    reply.code(201)
    return row
  })
}

/* ──────────────────────────────────────────────────────────────── helpers */

/** Customer names for a set of ids, read under the caller's RLS.
 *
 *  The name is returned as stored, including V5-04's own marker: a customer its
 *  `customer_contact` class has anonymised reads `Erased customer`, which is
 *  already the truthful thing to show and needs no special case here.
 *
 *  A missing entry means the reader cannot see that customer rather than that
 *  the customer has no name — these request and consent rows are org-level, but
 *  `customers` rows carry a branch, so a branch-narrowed reader can see a
 *  request whose subject they cannot name. The screens say "no name shown",
 *  which is true either way. */
async function labelCustomers(tx: Tx, orgId: string, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select({ id: customers.id, name: customers.name })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), inArray(customers.id, unique)))
  return new Map(rows.map((row) => [row.id, row.name] as const))
}

/** Whether the customer exists in this tenant, read under the caller's RLS so a
 *  foreign tenant's customer and a missing one give the same answer. */
async function customerExists(tx: Tx, orgId: string, customerId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return Boolean(row)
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
