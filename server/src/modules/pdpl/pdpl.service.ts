/** PDPL: the rules for the consent register and data-subject requests
 *  (OC-03, N50).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `pdpl.repository.ts`. Who may call what — the `compliance` grants for
 *  staff, `portalcustomer:v` plus the `self` scope for the subject — is
 *  decided in the route before any of this runs; a use case that acts for
 *  the subject is handed the subject's customer id, never one from a body.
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
 *  **no due date at all** rather than a guessed one.
 */
import { ulid } from 'ulid'
import {
  CONSENT_TEXT_VERSION,
  type ConsentRecordCreate,
  type ConsentRegisterRow,
  type ConsentSource,
  type CustomerErasureRequestCreate,
  type DataSubjectRequestAdvance,
  type DataSubjectRequestCreate,
  type PdplSettingsPatch,
} from '@salis/contract'
import { checkTransition } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import { orgTimeZone } from '../../db/org-timezone'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated, versionConflict } from '../../http/errors'
import * as repo from './pdpl.repository'
import type { ConsentRecord, DataSubjectRequestRecord, PdplSettingsRecord } from './pdpl.repository'

export type { ConsentRecord, DataSubjectRequestRecord, PdplSettingsRecord } from './pdpl.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** A request with the names a staff reader may see beside it. */
export interface LabelledRequest {
  row: DataSubjectRequestRecord
  subjectLabel: string | null
  handledByName: string | null
}

/* ─────────────────────────────────────────────────────────── the due date */

/** This tenant's response period, or null when nobody has configured one. */
async function responseDaysOf(tx: Tx, orgId: string): Promise<number | null> {
  return (await repo.findPdplSettings(tx, orgId))?.responseDays ?? null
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
async function dueOnFrom(tx: Tx, orgId: string, receivedAt: Date, days: number | null): Promise<string | null> {
  if (days === null) return null
  const zone = await orgTimeZone(tx, orgId)
  return repo.dueOnInZone(tx, zone, receivedAt, days)
}

/* ══════════════════════════════════════════════════════ consent register */

/** The whole register, from all three sources. */
export async function consentRegister(tx: Tx, orgId: string): Promise<ConsentRegisterRow[]> {
  const out: ConsentRegisterRow[] = []

  /* ── purpose one: ai_processing, read from ai_org_settings (0041) ── */
  const ai = await repo.findAiConsent(tx, orgId)
  const orgName = await repo.findOrgName(tx, orgId)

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
    subjectId: orgId,
    subjectLabel: orgName ?? null,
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
  const marketing = await repo.listMarketingConsent(tx, orgId)
  const seen = new Set<string>()
  const names = await repo.customerNames(
    tx,
    orgId,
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
  const stored = await repo.listConsentRecords(tx, orgId)
  const storedSeen = new Set<string>()
  const staffNames = await repo.userNames(
    tx,
    orgId,
    stored.filter((row) => row.subjectKind === 'employee').map((row) => row.subjectId),
  )
  const storedCustomerNames = await repo.customerNames(
    tx,
    orgId,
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
            : orgName ?? null,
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
}

/** 404 unless the subject exists in this tenant, read under the caller's RLS
 *  so a foreign tenant's subject and a missing one are indistinguishable.
 *
 *  A missing name, elsewhere, means the reader cannot see that customer rather
 *  than that the customer has no name — these request and consent rows are
 *  org-level, but `customers` rows carry a branch. */
async function requireSubjectExists(tx: Tx, orgId: string, kind: string, subjectId: string): Promise<void> {
  if (kind === 'organization') {
    if (subjectId !== orgId) throw notFound('Organization')
    return
  }
  if (kind === 'customer') {
    if (!(await repo.customerExists(tx, orgId, subjectId))) throw notFound('Customer')
    return
  }
  if (!(await repo.userExists(tx, orgId, subjectId))) throw notFound('Employee')
}

/** Records a decision for a purpose this register stores. The contract
 *  refuses `ai_processing` and `marketing` here, and so does the database. */
export async function recordConsent(
  tx: Tx,
  principal: Principal,
  input: ConsentRecordCreate,
  meta: AuditMeta,
): Promise<ConsentRecord> {
  /* The subject is resolved under RLS before the insert, so a foreign
   * tenant's subject and a missing one get the same 404 — `consent_records`
   * carries no foreign key on `subject_id` because the column is
   * polymorphic (0103). */
  await requireSubjectExists(tx, principal.orgId, input.subjectKind, input.subjectId)

  const now = new Date()
  const created = await repo.insertConsentRecord(tx, {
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
    ...meta,
  })
  return created
}

/* ══════════════════════════════════════════════ the response period */

export async function pdplSettings(tx: Tx, orgId: string): Promise<PdplSettingsRecord | undefined> {
  return repo.findPdplSettings(tx, orgId)
}

/** Sets, changes or clears the response period. Requests already raised keep
 *  the due date they were given, with the period it was computed from. */
export async function setResponsePeriod(
  tx: Tx,
  principal: Principal,
  input: PdplSettingsPatch,
  meta: AuditMeta,
): Promise<PdplSettingsRecord> {
  const existing = await repo.findPdplSettings(tx, principal.orgId)

  if (existing) {
    if (existing.responseDays === input.responseDays) return existing
    const updated = await repo.updatePdplSettings(tx, existing.id, {
      responseDays: input.responseDays,
      updatedBy: principal.userId,
    })
    if (!updated) throw badRequest('Could not save the response period.')
    await writeAudit(tx, {
      actor: principal,
      action: 'update',
      entity: 'pdpl_request_settings',
      entityId: updated.id,
      before: { responseDays: existing.responseDays },
      after: { responseDays: updated.responseDays },
      reason: 'PDPL response period changed',
      ...meta,
    })
    return updated
  }

  const created = await repo.insertPdplSettings(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    responseDays: input.responseDays,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
  if (!created) throw badRequest('Could not save the response period.')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'pdpl_request_settings',
    entityId: created.id,
    after: { responseDays: created.responseDays },
    reason: 'PDPL response period set',
    ...meta,
  })
  return created
}

/* ══════════════════════════════════════════ the staff queue */

/** Every live request in queue order, with subject and handler names. */
export async function requestQueue(
  tx: Tx,
  orgId: string,
): Promise<{ requests: LabelledRequest[]; responseDays: number | null }> {
  const found = await repo.listRequestQueue(tx, orgId)
  const customerNames = await repo.customerNames(
    tx,
    orgId,
    found.filter((row) => row.subjectKind === 'customer').map((row) => row.subjectId),
  )
  const staffNames = await repo.userNames(tx, orgId, [
    ...found.filter((row) => row.subjectKind === 'employee').map((row) => row.subjectId),
    ...found.map((row) => row.handledBy).filter((id): id is string => id !== null),
  ])
  return {
    requests: found.map((row) => ({
      row,
      subjectLabel:
        row.subjectKind === 'customer' ? customerNames.get(row.subjectId) ?? null : staffNames.get(row.subjectId) ?? null,
      handledByName: row.handledBy ? staffNames.get(row.handledBy) ?? null : null,
    })),
    responseDays: await responseDaysOf(tx, orgId),
  }
}

/** Moves a request along the lifecycle.
 *
 *  **The read takes a row lock.** Two members of staff acting on the same
 *  request would otherwise each validate the same stored status and the later
 *  write would silently overwrite the earlier one. `FOR UPDATE` serialises
 *  them, and the loser then validates against the status the winner left and
 *  is refused by the transition table. `_version`, when sent, turns a stale
 *  screen into a 409 rather than a surprise. */
export async function advanceRequest(
  tx: Tx,
  principal: Principal,
  id: string,
  input: DataSubjectRequestAdvance,
  meta: AuditMeta,
): Promise<DataSubjectRequestRecord> {
  const existing = await repo.lockRequest(tx, principal.orgId, id)
  if (!existing) throw notFound('Privacy request')

  /* An optimistic-concurrency claim, when the client sends one. The lock
   * above already makes the write safe; this makes a stale screen say so. */
  if (input._version !== undefined && input._version !== existing.version) {
    throw versionConflict()
  }

  const failure = checkTransition('dataSubjectRequest', existing.status, input.status, { allowSame: false })
  if (failure) throw ruleViolated(failure.message, failure.field)

  const updated = await repo.updateRequest(tx, existing.id, {
    status: input.status,
    outcomeNote: input.outcomeNote ?? existing.outcomeNote,
    handledBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!updated) throw badRequest('Could not update the request.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'data_subject_request',
    entityId: updated.id,
    before: { status: existing.status },
    after: { status: updated.status, type: updated.type, outcomeNote: updated.outcomeNote },
    reason: 'data-subject request moved',
    ...meta,
  })
  return updated
}

/* ══════════════════════════════════════════ the subject's own requests */

/** The customer's own requests, newest first, and the tenant's period. */
export async function subjectRequests(
  tx: Tx,
  orgId: string,
  customerId: string,
): Promise<{ rows: DataSubjectRequestRecord[]; responseDays: number | null }> {
  return {
    rows: await repo.listCustomerRequests(tx, orgId, customerId),
    responseDays: await responseDaysOf(tx, orgId),
  }
}

/** The subject withdraws their own request. The fact that they withdrew it
 *  is the outcome, so no note is asked of them. */
export async function withdrawRequest(
  tx: Tx,
  principal: Principal,
  customerId: string,
  id: string,
  meta: AuditMeta,
): Promise<DataSubjectRequestRecord> {
  /* Locked for the same reason the staff move locks: a withdrawal racing a
   * member of staff closing the same request must not overwrite them. */
  const existing = await repo.lockCustomerRequest(tx, principal.orgId, id, customerId)
  /* RLS would hide another customer's request anyway; the explicit subject
   * predicate means a wrong id is a 404 rather than a silent no-op. */
  if (!existing) throw notFound('Privacy request')

  const failure = checkTransition('dataSubjectRequest', existing.status, 'withdrawn', { allowSame: false })
  if (failure) throw ruleViolated(failure.message, failure.field)

  const updated = await repo.updateRequest(tx, existing.id, {
    status: 'withdrawn',
    outcomeNote: 'Withdrawn by the data subject.',
    updatedBy: principal.userId,
  })
  if (!updated) throw badRequest('Could not withdraw the request.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'data_subject_request',
    entityId: updated.id,
    before: { status: existing.status },
    after: { status: updated.status, type: updated.type },
    reason: 'data subject withdrew their own privacy request',
    ...meta,
  })
  return updated
}

/** The subject raises a request about their own data. */
export async function raiseRequest(
  tx: Tx,
  principal: Principal,
  customerId: string,
  input: DataSubjectRequestCreate,
  meta: AuditMeta,
): Promise<DataSubjectRequestRecord> {
  /* One open request of a kind per subject. The unique partial index in
   * 0103 is the real guarantee — it holds under a double submit, which a
   * read-then-write here would not — and this read exists to turn that race
   * into a sentence rather than a constraint-violation page. */
  if (await repo.hasOpenRequestOfType(tx, principal.orgId, customerId, input.type)) {
    throw conflict('You already have a request of this kind open. The workshop is working on it.')
  }

  const days = await responseDaysOf(tx, principal.orgId)
  const receivedAt = new Date()

  const created = await repo.insertRequest(tx, {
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
    ...meta,
  })
  return created
}

/** The subject files their own erasure request into the `erasure_requests`
 *  flow the staff queue works, starting `identity_pending`. */
export async function fileErasureRequest(
  tx: Tx,
  principal: Principal,
  customerId: string,
  input: CustomerErasureRequestCreate,
  meta: AuditMeta,
): Promise<{ id: string; status: 'identity_pending'; receivedAt: string }> {
  /* The subject record, read under the caller's own RLS so a foreign
   * tenant's customer and a missing one give the same 404. The name and
   * contact are stamped from this row — "the person who wrote in" stays
   * what the record holds, never something the request body asserts. */
  const subject = await repo.findCustomerContact(tx, customerId)
  if (!subject) throw notFound('Customer')

  const id = ulid()
  const receivedAt = new Date()
  /* Organization-wide, never per branch — the person asked the workshop,
   * and the erasure crosses every branch's rows (0105). */
  await repo.insertErasureRequest(tx, {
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
    ...meta,
  })

  return { id, status: 'identity_pending', receivedAt: receivedAt.toISOString() }
}
