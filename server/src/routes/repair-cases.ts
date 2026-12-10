/** The repair-authorization workspace — an insurer-funded repair, stage by
 *  stage (contract: `entities/repair-case.ts`).
 *
 *  The four tables are read-only through the generic router; every write is a
 *  named action here, because every stage boundary carries a control a PATCH
 *  could not:
 *
 *   - POST /repair-cases                                open a file (intake)
 *   - POST /repair-cases/:id/confirm-references         intake → verify
 *   - POST /repair-cases/:id/verify-holder              ID last-4 against the policy
 *   - POST /repair-cases/:id/consent-otp/request        OTP to the policyholder
 *   - POST /repair-cases/:id/consent-otp/verify         …and its verification
 *   - POST /repair-cases/:id/consent                    record a PDPL consent
 *   - POST /repair-cases/:id/consent/withdraw           …or withdraw it
 *   - POST /repair-cases/:id/verification-complete      verify → evidence
 *   - POST /repair-cases/:id/lines                      replace the estimate lines
 *   - POST /repair-cases/:id/photos?phase=…             multipart evidence photo
 *   - POST /repair-cases/:id/photos/:photoId/remove     retract a photo
 *   - GET  /repair-case-photos/:id/file                 the bytes, gated like the row
 *   - POST /repair-cases/:id/submit                     evidence → review
 *   - POST /repair-cases/:id/decision                   approve / amend / reject
 *   - POST /repair-cases/:id/start-repair               work begins
 *   - POST /repair-cases/:id/supplement                 hidden damage → evidence, rev+1
 *   - POST /repair-cases/:id/finish                     repair → completion
 *   - POST /repair-cases/:id/signoff                    customer sign-off
 *   - POST /repair-cases/:id/parts-invoice              parts invoice reference
 *   - POST /repair-cases/:id/complete                   completion → settlement
 *   - POST /repair-cases/:id/link-invoices              name the live e-invoices
 *   - POST /repair-cases/:id/payments                   record a payment fact
 *   - POST /repair-cases/:id/void                       intake/verify → closed (void)
 *   - POST /repair-cases/:id/close                      settlement → closed, or 409
 *   - GET  /repair-cases/:id/workspace                  the whole screen in one read
 *
 *  **Identity and consent (PDPL).** Consent is recorded only after two facts
 *  are on the row: the ID last-4 matched the policy record, and the
 *  policyholder confirmed an OTP sent to the phone we hold — the same bound-
 *  challenge machinery as the estimate signature (0034/DEF-004), under its own
 *  purpose (`repair_case_consent`) so neither code can be spent as the other.
 *  The SMS transport is the auth module's: unconfigured, it answers 503 and
 *  nothing pretends a message was sent. Withdrawing consent blocks submission
 *  to the insurer until it is recorded again.
 *
 *  **Segregation of duties.** Whoever submitted the estimate may not record
 *  the insurer's decision on it, and an approval is checked against the
 *  decider's SAR ceiling on the `insurance` module — the same pair of controls
 *  the claim and estimate approvals use.
 *
 *  **Money.** Lines are `qty numeric(12,3) × unit halalas`, summed by the
 *  exact integer rules (`rules/money.ts`); the approval must exceed the
 *  deductible and cannot exceed the submitted subtotal, which the server
 *  recomputes — no client figure is trusted.
 *
 *  **Settlement and ZATCA.** The case issues and signs nothing. The accountant
 *  raises the insurer's tax invoice and the customer's simplified invoice in
 *  the invoicing module (which owns clearance/reporting, `src/zatca`), then
 *  links them here. Closing reads those rows' live `zatcaStatus` and the two
 *  payment facts; anything missing is a blocker **code** the screen translates,
 *  and a blocked close attempt is itself audited — so "who tried to close a
 *  paid job without a cleared invoice" is answerable from the log.
 *
 *  Government boundary: the Najm report number is typed from the printed
 *  accident report (docs/gov-access/najm-accident-reports.md); no insurer,
 *  Najm or ZATCA endpoint is called from this file.
 */
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  REPAIR_CASE_MIN_AFTER_PHOTOS,
  REPAIR_CASE_MIN_DAMAGE_PHOTOS,
  repairCaseConsentBody,
  repairCaseConsentOtpVerifyBody,
  repairCaseCreate,
  repairCaseDecisionBody,
  repairCaseLinesReplaceBody,
  repairCaseLinkInvoicesBody,
  repairCasePartsInvoiceBody,
  repairCasePaymentBody,
  repairCaseReferencesBody,
  repairCaseSupplementBody,
  repairCaseVerifyHolderBody,
  repairCaseVoidBody,
  repairCasePhotoPhase,
} from '@salis/contract'
import { computeInvoiceTotals, lineAmountHalalas } from '@salis/contract/rules'
import {
  assertCanDeliver,
  issueBoundChallengeOnAuthPlane,
  verifyBoundChallengeOnAuthPlane,
  reportCodeUsed,
  ResendTooSoon,
  TransportUnavailable,
} from '../auth/otp'
import { writeAudit } from '../audit/audit'
import { nextDocumentCode } from '../db/document-sequences'
import { invoices, repairCaseDecisions, repairCaseLines, repairCasePhotos, repairCases } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requireApproval, requireDifferentApprover, requirePermission } from '../security/permissions'
import { acceptWorkshopPhoto } from '../storage/workshop-photos'
import type { MediaStore } from '../storage/media'
import { assertTransition } from '../writers'
import { findOne } from '../query'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'insurance'
const DAY_MS = 24 * 60 * 60 * 1000

export interface RepairCaseRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

function def(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** The raw row, resolved under RLS by id or by `RAC-0001`. */
async function loadCase(tx: Tx, ref: string) {
  return (await findOne(tx, def('repairCases'), ref)) as typeof repairCases.$inferSelect
}

function requireStage(row: { stage: string; caseNumber: string }, ...stages: string[]): void {
  if (!stages.includes(row.stage)) {
    throw ruleViolated(
      `${row.caseNumber} is at the ${row.stage} stage; this action belongs to ${stages.join(' or ')}.`,
      'stage',
    )
  }
}

/** Last three digits only — enough for the policyholder to recognise their
 *  number, not enough to be the number. */
function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

function unavailable(reply: FastifyReply, request: FastifyRequest, error: TransportUnavailable) {
  request.log.warn({ path: request.url }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

function tooSoon(reply: FastifyReply, request: FastifyRequest, error: ResendTooSoon) {
  reply.header('retry-after', String(error.retryAfterSeconds))
  return reply.code(429).send({
    error: { code: 'rate_limited', message: error.message, requestId: request.id },
  })
}

/** The loss date as the policy world checks it: not in the future, and not so
 *  old the policy period is in question. Compared as calendar dates in
 *  Asia/Riyadh — the workshop's day, the convention the server's other
 *  date-of-day logic uses — so an accident entered just after local midnight
 *  is not "in the future" by UTC arithmetic. */
const RIYADH_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' })
function checkLossDate(lossDate: string): void {
  const at = Date.parse(`${lossDate}T00:00:00Z`)
  if (!Number.isFinite(at)) throw badRequest('Not a date.', 'lossDate')
  const today = RIYADH_DAY.format(new Date())
  if (lossDate > today) throw badRequest('Loss date cannot be in the future.', 'lossDate')
  if (Date.parse(`${today}T00:00:00Z`) - at > 365 * DAY_MS) {
    throw badRequest('Loss date is more than a year ago; check the policy period.', 'lossDate')
  }
}

/** A second open file on the same insurer's claim reference is a duplicate.
 *  Scoped to the insurer, because references are issued per insurer and two
 *  insurers may legitimately coin the same CLM-YYYY-NNNNNN. The partial unique
 *  index is the backstop; this answers with the sentence. */
async function refuseDuplicateClaimRef(
  tx: Tx,
  orgId: string,
  insurerName: string,
  claimRef: string,
  exceptId?: string,
): Promise<void> {
  const [dupe] = await tx
    .select({ id: repairCases.id, caseNumber: repairCases.caseNumber })
    .from(repairCases)
    .where(
      and(
        eq(repairCases.orgId, orgId),
        eq(repairCases.insurerName, insurerName),
        eq(repairCases.claimRef, claimRef),
        isNull(repairCases.closedAt),
        isNull(repairCases.deletedAt),
        ...(exceptId ? [sql`${repairCases.id} <> ${exceptId}`] : []),
      ),
    )
    .limit(1)
  if (dupe) throw conflict(`Claim reference ${claimRef} is already open on ${dupe.caseNumber}.`)
}

type CaseRow = typeof repairCases.$inferSelect

async function livePhotos(tx: Tx, caseId: string, phase: 'damage' | 'after') {
  return tx
    .select()
    .from(repairCasePhotos)
    .where(and(eq(repairCasePhotos.caseId, caseId), eq(repairCasePhotos.phase, phase), isNull(repairCasePhotos.deletedAt)))
    .orderBy(asc(repairCasePhotos.createdAt))
}

async function liveLines(tx: Tx, caseId: string) {
  return tx
    .select()
    .from(repairCaseLines)
    .where(and(eq(repairCaseLines.caseId, caseId), isNull(repairCaseLines.deletedAt)))
    .orderBy(asc(repairCaseLines.lineNo))
}

function estimateSubtotal(lines: { qty: number; unitHalalas: number }[]): number {
  return computeInvoiceTotals(lines.map((l) => ({ qty: Number(l.qty), unitPriceHalalas: l.unitHalalas }))).subtotalHalalas
}

/** Why this case may not close yet — stable codes the screen translates.
 *  Order: documents first, then money, then evidence. The customer-side pair
 *  applies only when a deductible exists: a zero-deductible case has no
 *  customer document or payment to demand, and demanding one would force an
 *  invented invoice. The evidence recheck is here because photos can be
 *  retracted after the stage that counted them. */
async function closeBlockers(tx: Tx, row: CaseRow): Promise<string[]> {
  const out: string[] = []
  const ids = [row.insurerInvoiceId, row.customerInvoiceId].filter((v): v is string => v !== null)
  const linked = ids.length
    ? await tx
        .select({ id: invoices.id, status: invoices.status, zatcaStatus: invoices.zatcaStatus })
        .from(invoices)
        .where(and(inArray(invoices.id, ids), isNull(invoices.deletedAt)))
    : []
  const byId = new Map(linked.map((i) => [i.id, i]))
  const insurer = row.insurerInvoiceId ? byId.get(row.insurerInvoiceId) : undefined
  const customer = row.customerInvoiceId ? byId.get(row.customerInvoiceId) : undefined
  if (!insurer || insurer.zatcaStatus !== 'cleared') out.push('insurer_invoice_not_cleared')
  if (row.deductibleHalalas > 0) {
    if (!customer || !['cleared', 'reported'].includes(customer.zatcaStatus ?? '')) {
      out.push('customer_invoice_not_reported')
    }
  }
  if (!row.insurerPaidAt) out.push('insurer_payment_missing')
  if (row.deductibleHalalas > 0 && !row.deductiblePaidAt) out.push('deductible_payment_missing')
  const [damage, after] = await Promise.all([livePhotos(tx, row.id, 'damage'), livePhotos(tx, row.id, 'after')])
  if (damage.length < REPAIR_CASE_MIN_DAMAGE_PHOTOS) out.push('damage_photos_missing')
  if (after.length < REPAIR_CASE_MIN_AFTER_PHOTOS) out.push('after_photos_missing')
  return out
}

export function registerRepairCaseRoutes(app: FastifyInstance, deps: RepairCaseRouteDeps): void {
  /* ------------------------------------------------------------- intake */
  app.post('/repair-cases', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = repairCaseCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid repair case.', issue?.path.join('.'))
    }
    const input = parsed.data
    checkLossDate(input.lossDate)

    const created = await withTenant(deps.db, principal, async (tx) => {
      await refuseDuplicateClaimRef(tx, principal.orgId, input.insurerName, input.claimRef)
      const id = ulid()
      const [row] = await tx
        .insert(repairCases)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          caseNumber: await nextDocumentCode(tx, 'RAC', { yearly: false }),
          insurerName: input.insurerName,
          insurerNameAr: input.insurerNameAr ?? null,
          insurerProviderId: input.insurerProviderId ?? null,
          policyNo: input.policyNo,
          claimRef: input.claimRef,
          najmRef: input.najmRef ?? null,
          lossDate: input.lossDate,
          vehicleMake: input.vehicleMake,
          vehicleYear: input.vehicleYear,
          vehiclePlate: input.vehiclePlate,
          vehicleVin: input.vehicleVin,
          policyVin: input.policyVin,
          policyPlate: input.policyPlate,
          holderName: input.holderName,
          holderIdLast4: input.holderIdLast4,
          holderPhone: input.holderPhone,
          deductibleHalalas: input.deductibleHalalas,
          claimId: input.claimId ?? null,
          policyId: input.policyId ?? null,
          incidentId: input.incidentId ?? null,
          customerId: input.customerId ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'repair_case',
        entityId: id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  /* ------------------------------------------- references: intake → verify */
  app.post('/repair-cases/:id/confirm-references', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseReferencesBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid references.', issue?.path.join('.'))
    }
    const input = parsed.data
    checkLossDate(input.lossDate)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'intake')
      assertTransition('repairCase', row.stage, 'verify')
      await refuseDuplicateClaimRef(tx, principal.orgId, input.insurerName ?? row.insurerName, input.claimRef, row.id)
      const [next] = await tx
        .update(repairCases)
        .set({
          stage: 'verify',
          insurerName: input.insurerName ?? row.insurerName,
          insurerNameAr: input.insurerNameAr ?? row.insurerNameAr,
          insurerProviderId: input.insurerProviderId ?? row.insurerProviderId,
          policyNo: input.policyNo,
          claimRef: input.claimRef,
          najmRef: input.najmRef ?? row.najmRef,
          lossDate: input.lossDate,
          updatedBy: principal.userId,
        })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'intake')))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: row.stage, policyNo: row.policyNo, claimRef: row.claimRef, najmRef: row.najmRef },
        after: { stage: 'verify', policyNo: next.policyNo, claimRef: next.claimRef, najmRef: next.najmRef },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* ------------------------------------------------ identity: ID last four */
  app.post('/repair-cases/:id/verify-holder', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseVerifyHolderBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('Expected { idLast4 }: four digits.', 'idLast4')
    const { id } = request.params as { id: string }

    /* The failed check is a fact worth keeping — repeated misses on one case
     * are what a fraud review looks for — so the refusal is decided inside the
     * transaction and thrown only after it commits: an audit row written and
     * then thrown over would roll back with the transaction and record
     * nothing. */
    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'verify')
      if (parsed.data.idLast4 !== row.holderIdLast4) {
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'repair_case',
          entityId: row.id,
          after: { command: 'verify_holder', result: 'mismatch' },
          ...metaOf(request),
        })
        return { matched: false as const }
      }
      const [next] = await tx
        .update(repairCases)
        .set({ holderVerifiedAt: sql`now()`, updatedBy: principal.userId })
        .where(eq(repairCases.id, row.id))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'repair_case',
        entityId: row.id,
        after: { command: 'verify_holder', result: 'match' },
        ...metaOf(request),
      })
      return { matched: true as const, next }
    })
    if (!outcome.matched) throw badRequest('Does not match the policy record. Ask for the original ID.', 'idLast4')
    return presentRow(def('repairCases'), principal, outcome.next as Record<string, unknown>)
  })

  /* --------------------------------------------------- consent OTP: request */
  app.post('/repair-cases/:id/consent-otp/request', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    try {
      /* Checks under the caller's scope first, then the challenge on the auth
       * plane (`otp_challenges` is platform-confined, 0166) — issued and
       * committed on its own before the SMS goes out, so a delivered code
       * always leaves its cooldown behind. */
      const caseId = await withTenant(deps.db, principal, async (tx) => {
        const row = await loadCase(tx, id)
        requireStage(row, 'verify')
        return { id: row.id, holderPhone: row.holderPhone }
      })
      /* Bound to this case on the approval row channel (DEF-004); the code
       * goes to the phone on record, never a number the caller types. */
      /* Refuse before the row exists: a committed challenge starts the resend
       * cooldown, so an unconfigured transport must not leave one behind. */
      assertCanDeliver(app.auth.transport, 'sms')
      const challenge = await issueBoundChallengeOnAuthPlane(
        deps.db,
        { destination: caseId.holderPhone, binding: { purpose: 'repair_case_consent', subjectId: caseId.id } },
        app.auth.config,
      )
      await app.auth.transport.send({
        channel: 'sms',
        destination: caseId.holderPhone,
        code: challenge.code,
        purpose: 'verification',
      })
      const result = await withTenant(deps.db, principal, async (tx) => {
        await tx
          .update(repairCases)
          .set({ otpChallengeId: challenge.id, updatedBy: principal.userId })
          .where(eq(repairCases.id, caseId.id))
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'repair_case',
          entityId: caseId.id,
          after: {
            command: 'request_consent_otp',
            channel: 'sms',
            purpose: 'repair_case_consent',
            destination: maskPhone(caseId.holderPhone),
          },
          ...metaOf(request),
        })
        return {
          challengeId: challenge.id,
          expiresAt: challenge.expiresAt.toISOString(),
          destination: maskPhone(caseId.holderPhone),
        }
      })
      reply.code(202)
      return result
    } catch (error) {
      if (error instanceof TransportUnavailable) return unavailable(reply, request, error)
      if (error instanceof ResendTooSoon) return tooSoon(reply, request, error)
      throw error
    }
  })

  /* ---------------------------------------------------- consent OTP: verify */
  app.post('/repair-cases/:id/consent-otp/verify', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseConsentOtpVerifyBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('Expected { challengeId, code }.', String(parsed.error.issues[0]?.path[0] ?? 'code'))
    }
    const { id } = request.params as { id: string }

    /* Checks under the caller's scope, the bound challenge on the auth plane
     * (its own committed transaction — a code that verified once stays
     * consumed whatever happens to the case write below), then the case write
     * back under the tenant scope. */
    const row = await withTenant(deps.db, principal, async (tx) => {
      const found = await loadCase(tx, id)
      requireStage(found, 'verify')
      return found
    })
    const verdict = await verifyBoundChallengeOnAuthPlane(
      deps.db,
      {
        challengeId: parsed.data.challengeId,
        code: parsed.data.code,
        destination: row.holderPhone,
        purpose: 'repair_case_consent',
        subjectId: row.id,
      },
      app.auth.config,
    )
    reportCodeUsed(app.auth.transport, verdict)
    if (verdict.kind !== 'verified') {
      await withTenant(deps.db, principal, (tx) =>
        writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'repair_case',
          entityId: row.id,
          after: { command: 'verify_consent_otp', result: verdict.kind },
          ...metaOf(request),
        }),
      )
      reply.code(verdict.kind === 'wrong_code' ? 401 : 410)
      return {
        verified: false,
        reason: verdict.kind,
        ...(verdict.kind === 'wrong_code' ? { attemptsLeft: verdict.attemptsLeft } : {}),
      }
    }
    return withTenant(deps.db, principal, async (tx) => {
      const [next] = await tx
        .update(repairCases)
        .set({ otpVerifiedAt: sql`now()`, otpChallengeId: verdict.challengeId, updatedBy: principal.userId })
        .where(eq(repairCases.id, row.id))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'repair_case',
        entityId: row.id,
        after: {
          command: 'verify_consent_otp',
          result: 'verified',
          challengeId: verdict.challengeId,
          destination: maskPhone(row.holderPhone),
        },
        ...metaOf(request),
      })
      return { verified: true, case: presentRow(def('repairCases'), principal, next as Record<string, unknown>) }
    })
  })

  /* -------------------------------------------------------- consent record */
  app.post('/repair-cases/:id/consent', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseConsentBody.safeParse(request.body)
    if (!parsed.success) throw badRequest("Expected { kind: 'share' | 'use' }.", 'kind')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'verify', 'evidence')
      /* Consent is attributed to the policyholder, so both identity facts come
       * first: the ID last-4 match and the OTP. Consent recorded on the OTP
       * alone would attribute it to whoever holds the phone. */
      if (!row.holderVerifiedAt) {
        throw ruleViolated('Consent can be recorded only after the ID last-4 check has passed.', 'kind')
      }
      if (!row.otpVerifiedAt) {
        throw ruleViolated('Consent can be recorded only after the policyholder confirms the OTP.', 'kind')
      }
      const kind = parsed.data.kind
      const patch =
        kind === 'share'
          ? { consentShareAt: sql`now()`, consentShareBy: row.holderName }
          : { consentUseAt: sql`now()`, consentUseBy: row.holderName }
      const [next] = await tx
        .update(repairCases)
        .set({ ...patch, updatedBy: principal.userId })
        .where(eq(repairCases.id, row.id))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'repair_case',
        entityId: row.id,
        after: { command: 'record_consent', kind, by: row.holderName, otpChallengeId: row.otpChallengeId },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* ------------------------------------------------------ consent withdraw */
  app.post('/repair-cases/:id/consent/withdraw', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseConsentBody.safeParse(request.body)
    if (!parsed.success) throw badRequest("Expected { kind: 'share' | 'use' }.", 'kind')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      if (row.stage === 'closed') throw ruleViolated('A closed case does not change.', 'stage')
      const kind = parsed.data.kind
      const patch =
        kind === 'share'
          ? { consentShareAt: null, consentShareBy: null }
          : { consentUseAt: null, consentUseBy: null }
      const [next] = await tx
        .update(repairCases)
        .set({ ...patch, updatedBy: principal.userId })
        .where(eq(repairCases.id, row.id))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'repair_case',
        entityId: row.id,
        after: { command: 'withdraw_consent', kind },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* --------------------------------------------- verification: verify → evidence */
  app.post('/repair-cases/:id/verification-complete', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'verify')
      assertTransition('repairCase', row.stage, 'evidence')
      const missing: string[] = []
      if (row.vehicleVin !== row.policyVin) missing.push('the VIN on the vehicle does not match the policy')
      if (row.vehiclePlate !== row.policyPlate) missing.push('the plate does not match the policy')
      if (!row.holderVerifiedAt) missing.push('the ID last-4 check has not passed')
      if (!row.otpVerifiedAt) missing.push('the policyholder has not confirmed the OTP')
      if (!row.consentShareAt) missing.push('consent to share with the insurer is not recorded')
      if (!row.consentUseAt) missing.push('consent to use the data for this repair is not recorded')
      if (missing.length) throw ruleViolated(`Verification is not complete: ${missing.join('; ')}.`, 'stage')
      const [next] = await tx
        .update(repairCases)
        .set({ stage: 'evidence', updatedBy: principal.userId })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'verify')))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: 'verify' },
        after: { stage: 'evidence' },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* ------------------------------------------------- estimate lines (replace) */
  app.post('/repair-cases/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseLinesReplaceBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid lines.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'evidence')
      const before = await liveLines(tx, row.id)
      /* The estimate is edited as a document: the previous set is retired
       * (soft-deleted, so the audit row's before/after is reconstructible)
       * and the new set written in order. */
      await tx
        .update(repairCaseLines)
        .set({ deletedAt: sql`now()`, updatedBy: principal.userId })
        .where(and(eq(repairCaseLines.caseId, row.id), isNull(repairCaseLines.deletedAt)))
      const values = parsed.data.lines.map((line, i) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: row.branchId,
        caseId: row.id,
        lineNo: i + 1,
        description: line.description,
        kind: line.kind,
        qty: line.quantity,
        unitHalalas: line.unitHalalas,
        amountHalalas: lineAmountHalalas({ qty: line.quantity, unitPriceHalalas: line.unitHalalas }),
        createdBy: principal.userId,
        updatedBy: principal.userId,
      }))
      const inserted = await tx.insert(repairCaseLines).values(values).returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'repair_case',
        entityId: row.id,
        before: { lines: before.length, subtotalHalalas: estimateSubtotal(before) },
        after: { lines: inserted.length, subtotalHalalas: estimateSubtotal(inserted) },
        ...metaOf(request),
      })
      return inserted.map((line) => presentRow(def('repairCaseLines'), principal, line as Record<string, unknown>))
    })
  })

  /* ------------------------------------------------------- photos: upload */
  app.post('/repair-cases/:id/photos', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    const query = request.query as { phase?: unknown; caption?: unknown }
    const phase = repairCasePhotoPhase.safeParse(query.phase)
    if (!phase.success) throw badRequest("Expected ?phase=damage or ?phase=after.", 'phase')
    const caption = String(query.caption ?? '').slice(0, 200) || null
    const photo = await acceptWorkshopPhoto(await request.file())

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      /* Damage photos belong to the evidence stage; after-photos to the
       * completion stage (and late paperwork in settlement). */
      if (phase.data === 'damage') requireStage(row, 'evidence')
      else requireStage(row, 'completion', 'settlement')
      const { storageKey, sizeBytes } = await deps.mediaStore.save({
        orgId: principal.orgId,
        mimeType: photo.mimeType,
        bytes: photo.bytes,
      })
      const [inserted] = await tx
        .insert(repairCasePhotos)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: row.branchId,
          caseId: row.id,
          phase: phase.data,
          caption,
          storageKey,
          mimeType: photo.mimeType,
          sizeBytes,
          uploadedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!inserted) throw notFound('Repair case photo')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'repair_case_photo',
        entityId: inserted.id,
        after: { caseId: row.id, phase: phase.data, caption, mimeType: photo.mimeType, sizeBytes },
        ...metaOf(request),
      })
      return presentRow(def('repairCasePhotos'), principal, inserted as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  /* ------------------------------------------------------- photos: remove */
  app.post('/repair-cases/:id/photos/:photoId/remove', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id, photoId } = request.params as { id: string; photoId: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      /* A photo is retractable only in the stage that collects its phase —
       * evidence already submitted or completed is not quietly unpicked. The
       * close blockers recount both phases regardless, as the backstop. */
      const [photo] = await tx
        .select()
        .from(repairCasePhotos)
        .where(
          and(eq(repairCasePhotos.id, photoId), eq(repairCasePhotos.caseId, row.id), isNull(repairCasePhotos.deletedAt)),
        )
        .limit(1)
      if (!photo) throw notFound('Repair case photo')
      if (photo.phase === 'damage') requireStage(row, 'evidence')
      else requireStage(row, 'completion', 'settlement')
      await tx
        .update(repairCasePhotos)
        .set({ deletedAt: sql`now()`, updatedBy: principal.userId })
        .where(eq(repairCasePhotos.id, photo.id))
      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'repair_case_photo',
        entityId: photo.id,
        before: { caseId: row.id, phase: photo.phase, caption: photo.caption },
        ...metaOf(request),
      })
      return { removed: true }
    })
  })

  /* ---------------------------------------------------------- photo bytes */
  app.get('/repair-case-photos/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => findOne(tx, def('repairCasePhotos'), id))
    const stream = await deps.mediaStore.read(String(row.storageKey), principal.orgId)
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', 'inline')
    /* `no-store`, like the document files: claim evidence from a customer's
     * car must not survive sign-out in a shared browser's cache. */
    reply.header('cache-control', 'private, no-store')
    return reply.send(stream)
  })

  /* ------------------------------------------------ submit: evidence → review */
  app.post('/repair-cases/:id/submit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'evidence')
      assertTransition('repairCase', row.stage, 'review')
      const photos = await livePhotos(tx, row.id, 'damage')
      const lines = await liveLines(tx, row.id)
      const subtotal = estimateSubtotal(lines)
      const missing: string[] = []
      if (photos.length < REPAIR_CASE_MIN_DAMAGE_PHOTOS) {
        missing.push(`at least ${REPAIR_CASE_MIN_DAMAGE_PHOTOS} damage photos (${photos.length} attached)`)
      }
      if (!lines.length || subtotal <= 0) missing.push('an estimate with at least one priced line')
      if (!row.consentShareAt) missing.push('a live consent to share with the insurer')
      if (missing.length) throw ruleViolated(`The estimate cannot go to the insurer without ${missing.join('; ')}.`, 'stage')
      const [next] = await tx
        .update(repairCases)
        .set({
          stage: 'review',
          submittedAt: sql`now()`,
          submittedBy: principal.userId,
          amendmentNote: null,
          updatedBy: principal.userId,
        })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'evidence')))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: 'evidence' },
        after: { stage: 'review', rev: row.estimateRev, photos: photos.length, subtotalHalalas: subtotal },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* --------------------------------------- the insurer's decision on a revision */
  app.post('/repair-cases/:id/decision', async (request) => {
    const principal = principalOf(request)
    const parsed = repairCaseDecisionBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decision.', issue?.path.join('.'))
    }
    const input = parsed.data

    /* The uniform route gate first, then the ceiling: approving spends the
     * insurer's money against this workshop's file, so it runs under the
     * approval ceiling; amendment and rejection need the same authority (`a`)
     * without an amount. */
    requirePermission(principal, MODULE, 'a')
    requireApproval(principal, input.decision === 'approve' ? input.approvedHalalas : undefined, MODULE)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'review')
      /* Segregation of duties: whoever sent the estimate does not decide it. */
      requireDifferentApprover(principal, row.submittedBy)
      const note = input.note?.trim() ?? ''

      if (input.decision === 'approve') {
        assertTransition('repairCase', row.stage, 'repair')
        const lines = await liveLines(tx, row.id)
        const subtotal = estimateSubtotal(lines)
        const amount = input.approvedHalalas
        if (amount === undefined || amount <= 0) {
          throw badRequest('An approval names the approved amount in halalas.', 'approvedHalalas')
        }
        if (amount > subtotal) {
          throw badRequest('The approved amount cannot exceed the submitted estimate.', 'approvedHalalas')
        }
        if (amount <= row.deductibleHalalas) {
          throw badRequest('The approved amount must exceed the deductible.', 'approvedHalalas')
        }
        const authorizationNo = await nextDocumentCode(tx, 'RAUTH', { yearly: false })
        const [next] = await tx
          .update(repairCases)
          .set({
            stage: 'repair',
            approvedHalalas: amount,
            authorizationNo,
            decidedBy: principal.userId,
            amendmentNote: null,
            updatedBy: principal.userId,
          })
          .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'review')))
          .returning()
        if (!next) throw conflict('Another decision landed on this revision first; reload the case.')
        await tx.insert(repairCaseDecisions).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: row.branchId,
          caseId: row.id,
          decisionType: 'approve',
          amountHalalas: amount,
          authorizationNo,
          note: note || null,
          decidedBy: principal.userId,
          rev: row.estimateRev,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        await writeAudit(tx, {
          actor: principal,
          action: 'approve',
          entity: 'repair_case',
          entityId: row.id,
          after: { stage: 'repair', authorizationNo, approvedHalalas: amount, rev: row.estimateRev },
          ...metaOf(request),
        })
        return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
      }

      if (note.length < 10) {
        throw badRequest(
          input.decision === 'amend'
            ? 'Explain what needs to change (at least 10 characters).'
            : 'A rejection needs a reason (at least 10 characters).',
          'note',
        )
      }

      if (input.decision === 'amend') {
        assertTransition('repairCase', row.stage, 'evidence')
        const [next] = await tx
          .update(repairCases)
          .set({
            stage: 'evidence',
            amendmentNote: note,
            estimateRev: row.estimateRev + 1,
            decidedBy: principal.userId,
            updatedBy: principal.userId,
          })
          .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'review')))
          .returning()
        if (!next) throw conflict('Another decision landed on this revision first; reload the case.')
        await tx.insert(repairCaseDecisions).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: row.branchId,
          caseId: row.id,
          decisionType: 'amend',
          note,
          decidedBy: principal.userId,
          rev: row.estimateRev,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        await writeAudit(tx, {
          actor: principal,
          action: 'transition',
          entity: 'repair_case',
          entityId: row.id,
          before: { stage: 'review', rev: row.estimateRev },
          after: { stage: 'evidence', rev: row.estimateRev + 1, amendment: note },
          ...metaOf(request),
        })
        return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
      }

      /* reject → closed with the rejected outcome: the customer may continue
       * as a self-pay job, outside this file. */
      assertTransition('repairCase', row.stage, 'closed')
      const [next] = await tx
        .update(repairCases)
        .set({
          stage: 'closed',
          outcome: 'rejected',
          closedAt: sql`now()`,
          decidedBy: principal.userId,
          updatedBy: principal.userId,
        })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'review')))
        .returning()
      if (!next) throw conflict('Another decision landed on this revision first; reload the case.')
      await tx.insert(repairCaseDecisions).values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: row.branchId,
        caseId: row.id,
        decisionType: 'reject',
        note,
        decidedBy: principal.userId,
        rev: row.estimateRev,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'reject',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: 'review' },
        after: { stage: 'closed', outcome: 'rejected', reason: note },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* ----------------------------------------------- void: intake/verify → closed */
  /** The way out of a file whose identity snapshot was typed wrong at intake
   *  (one VIN character, the wrong phone): nothing attested yet depends on the
   *  snapshot at these two stages, so the file closes with the `void` outcome
   *  and frees its claim reference (`repair_cases_org_claim_ref_open_idx`
   *  covers only open files) for a corrected intake. Audited with the reason;
   *  from evidence onwards the file carries photos, lines or an insurer
   *  decision and must run its machine instead. */
  app.post('/repair-cases/:id/void', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseVoidBody.safeParse(request.body)
    if (!parsed.success) {
      throw badRequest('Voiding needs a reason of at least ten characters.', 'note')
    }
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'intake', 'verify')
      assertTransition('repairCase', row.stage, 'closed')
      const from = row.stage
      const [next] = await tx
        .update(repairCases)
        .set({
          stage: 'closed',
          outcome: 'void',
          closedAt: sql`now()`,
          updatedBy: principal.userId,
        })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, from)))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'cancel',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: from },
        after: { stage: 'closed', outcome: 'void', reason: parsed.data.note },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* ------------------------------------------------------------- the work */
  app.post('/repair-cases/:id/start-repair', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'repair')
      if (row.repairStartedAt) throw ruleViolated('The repair has already started.', 'stage')
      const [next] = await tx
        .update(repairCases)
        .set({ repairStartedAt: sql`now()`, updatedBy: principal.userId })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'repair'), isNull(repairCases.repairStartedAt)))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'repair_case',
        entityId: row.id,
        after: { command: 'start_repair', authorizationNo: row.authorizationNo },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  app.post('/repair-cases/:id/supplement', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseSupplementBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('A supplement needs a note describing the hidden damage.', 'note')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'repair')
      assertTransition('repairCase', row.stage, 'evidence')
      if (!row.repairStartedAt) {
        throw ruleViolated('A supplement records damage found during repair; the repair has not started.', 'stage')
      }
      const note = parsed.data.note.trim()
      const [next] = await tx
        .update(repairCases)
        .set({
          stage: 'evidence',
          amendmentNote: note,
          estimateRev: row.estimateRev + 1,
          updatedBy: principal.userId,
        })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'repair')))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await tx.insert(repairCaseDecisions).values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: row.branchId,
        caseId: row.id,
        decisionType: 'supplement',
        note,
        decidedBy: principal.userId,
        rev: row.estimateRev + 1,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: 'repair', rev: row.estimateRev },
        after: { stage: 'evidence', rev: row.estimateRev + 1, supplement: note },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  app.post('/repair-cases/:id/finish', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'repair')
      assertTransition('repairCase', row.stage, 'completion')
      if (!row.repairStartedAt) throw ruleViolated('The repair has not started.', 'stage')
      const [next] = await tx
        .update(repairCases)
        .set({ stage: 'completion', updatedBy: principal.userId })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'repair')))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: 'repair' },
        after: { stage: 'completion' },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* ------------------------------------------------- completion evidence */
  /* The sign-off is the customer saying "the repair is done to my
   * satisfaction", so — like consent — it is the policyholder's OTP, not a
   * staff click: a bodyless endpoint here would let an employee fabricate the
   * settlement prerequisite. Same bound-challenge machinery, its own purpose
   * (`repair_case_signoff`), so a consent code cannot be spent as a sign-off. */
  app.post('/repair-cases/:id/signoff-otp/request', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    try {
      /* Same shape as the consent request: checks under the caller's scope,
       * the challenge issued and committed on the auth plane before the SMS
       * goes out, then the audit under the caller's scope. */
      const found = await withTenant(deps.db, principal, async (tx) => {
        const row = await loadCase(tx, id)
        requireStage(row, 'completion')
        return { id: row.id, holderPhone: row.holderPhone }
      })
      /* Refuse before the row exists: a committed challenge starts the resend
       * cooldown, so an unconfigured transport must not leave one behind. */
      assertCanDeliver(app.auth.transport, 'sms')
      const challenge = await issueBoundChallengeOnAuthPlane(
        deps.db,
        { destination: found.holderPhone, binding: { purpose: 'repair_case_signoff', subjectId: found.id } },
        app.auth.config,
      )
      await app.auth.transport.send({
        channel: 'sms',
        destination: found.holderPhone,
        code: challenge.code,
        purpose: 'approval',
      })
      const result = await withTenant(deps.db, principal, (tx) =>
        writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'repair_case',
          entityId: found.id,
          after: {
            command: 'request_signoff_otp',
            channel: 'sms',
            purpose: 'repair_case_signoff',
            destination: maskPhone(found.holderPhone),
          },
          ...metaOf(request),
        }).then(() => ({
          challengeId: challenge.id,
          expiresAt: challenge.expiresAt.toISOString(),
          destination: maskPhone(found.holderPhone),
        })),
      )
      reply.code(202)
      return result
    } catch (error) {
      if (error instanceof TransportUnavailable) return unavailable(reply, request, error)
      if (error instanceof ResendTooSoon) return tooSoon(reply, request, error)
      throw error
    }
  })

  app.post('/repair-cases/:id/signoff', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseConsentOtpVerifyBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      throw badRequest('Expected { challengeId, code }.', String(parsed.error.issues[0]?.path[0] ?? 'code'))
    }
    const { id } = request.params as { id: string }
    /* Checks under the caller's scope, the bound challenge on the auth plane
     * (its own committed transaction), then the sign-off write back under
     * the tenant scope. */
    const row = await withTenant(deps.db, principal, async (tx) => {
      const found = await loadCase(tx, id)
      requireStage(found, 'completion')
      return found
    })
    const verdict = await verifyBoundChallengeOnAuthPlane(
      deps.db,
      {
        challengeId: parsed.data.challengeId,
        code: parsed.data.code,
        destination: row.holderPhone,
        purpose: 'repair_case_signoff',
        subjectId: row.id,
      },
      app.auth.config,
    )
    reportCodeUsed(app.auth.transport, verdict)
    if (verdict.kind !== 'verified') {
      await withTenant(deps.db, principal, (tx) =>
        writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'repair_case',
          entityId: row.id,
          after: { command: 'customer_signoff', result: verdict.kind },
          ...metaOf(request),
        }),
      )
      reply.code(verdict.kind === 'wrong_code' ? 401 : 410)
      return {
        verified: false,
        reason: verdict.kind,
        ...(verdict.kind === 'wrong_code' ? { attemptsLeft: verdict.attemptsLeft } : {}),
      }
    }
    return withTenant(deps.db, principal, async (tx) => {
      const [next] = await tx
        .update(repairCases)
        .set({
          signoffAt: sql`now()`,
          signoffBy: row.holderName,
          signoffChallengeId: verdict.challengeId,
          updatedBy: principal.userId,
        })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'completion')))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'repair_case',
        entityId: row.id,
        after: {
          command: 'customer_signoff',
          by: row.holderName,
          challengeId: verdict.challengeId,
          destination: maskPhone(row.holderPhone),
        },
        ...metaOf(request),
      })
      return { verified: true, case: presentRow(def('repairCases'), principal, next as Record<string, unknown>) }
    })
  })

  app.post('/repair-cases/:id/parts-invoice', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCasePartsInvoiceBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('Expected { reference }.', 'reference')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'completion')
      const [next] = await tx
        .update(repairCases)
        .set({ partsInvoiceRef: parsed.data.reference, updatedBy: principal.userId })
        .where(eq(repairCases.id, row.id))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'command',
        entity: 'repair_case',
        entityId: row.id,
        after: { command: 'attach_parts_invoice', reference: parsed.data.reference },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  app.post('/repair-cases/:id/complete', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'completion')
      assertTransition('repairCase', row.stage, 'settlement')
      const after = await livePhotos(tx, row.id, 'after')
      const lines = await liveLines(tx, row.id)
      const missing: string[] = []
      if (after.length < REPAIR_CASE_MIN_AFTER_PHOTOS) {
        missing.push(`at least ${REPAIR_CASE_MIN_AFTER_PHOTOS} after-repair photos (${after.length} attached)`)
      }
      /* A labour- or paint-only repair bought no parts, so there is no supplier
       * invoice to demand. */
      if (lines.some((l) => l.kind === 'part') && !row.partsInvoiceRef) missing.push('the parts invoice reference')
      if (!row.signoffAt) missing.push("the customer's sign-off")
      if (missing.length) throw ruleViolated(`Completion cannot be submitted without ${missing.join('; ')}.`, 'stage')
      const [next] = await tx
        .update(repairCases)
        .set({ stage: 'settlement', updatedBy: principal.userId })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'completion')))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: 'completion' },
        after: { stage: 'settlement', afterPhotos: after.length, partsInvoiceRef: row.partsInvoiceRef },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  /* --------------------------------------------------------- settlement */
  app.post('/repair-cases/:id/link-invoices', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCaseLinkInvoicesBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid invoice link.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'settlement')
      /* Resolve under RLS: a foreign invoice id is a 404, never a link. */
      const wanted = [parsed.data.insurerInvoiceId, parsed.data.customerInvoiceId].filter(
        (v): v is string => v !== undefined,
      )
      const found = await tx
        .select({ id: invoices.id, zatcaProfile: invoices.zatcaProfile })
        .from(invoices)
        .where(and(inArray(invoices.id, wanted), isNull(invoices.deletedAt)))
      if (found.length !== wanted.length) throw notFound('Invoice')
      /* A settlement document settles one case. Without this, one cleared
       * insurer invoice could satisfy `insurer_invoice_not_cleared` on every
       * open case at once; the partial unique indexes in the migration are
       * the backstop under concurrency. */
      const [reused] = await tx
        .select({ caseNumber: repairCases.caseNumber })
        .from(repairCases)
        .where(
          and(
            sql`${repairCases.id} <> ${row.id}`,
            isNull(repairCases.deletedAt),
            or(inArray(repairCases.insurerInvoiceId, wanted), inArray(repairCases.customerInvoiceId, wanted)),
          ),
        )
        .limit(1)
      if (reused) throw conflict(`That invoice already settles case ${reused.caseNumber}.`)
      /* One document cannot fill both settlement roles, and a document that
       * already carries a ZATCA profile must carry the right one: the
       * insurer's is a standard (clearance) invoice, the customer's a
       * simplified (reporting) one. */
      const nextInsurerId = parsed.data.insurerInvoiceId ?? row.insurerInvoiceId
      const nextCustomerId = parsed.data.customerInvoiceId ?? row.customerInvoiceId
      if (nextInsurerId && nextCustomerId && nextInsurerId === nextCustomerId) {
        throw badRequest('The insurer invoice and the deductible invoice must be two different documents.')
      }
      const profileOf = new Map(found.map((i) => [i.id, i.zatcaProfile]))
      const insurerProfile = parsed.data.insurerInvoiceId ? profileOf.get(parsed.data.insurerInvoiceId) : undefined
      if (insurerProfile != null && insurerProfile !== 'standard') {
        throw badRequest('The insurer invoice must be a standard (clearance) tax invoice.', 'insurerInvoiceId')
      }
      const customerProfile = parsed.data.customerInvoiceId ? profileOf.get(parsed.data.customerInvoiceId) : undefined
      if (customerProfile != null && customerProfile !== 'simplified') {
        throw badRequest('The deductible invoice must be a simplified (reporting) invoice.', 'customerInvoiceId')
      }
      const [next] = await tx
        .update(repairCases)
        .set({
          insurerInvoiceId: nextInsurerId,
          customerInvoiceId: nextCustomerId,
          updatedBy: principal.userId,
        })
        .where(eq(repairCases.id, row.id))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'repair_case',
        entityId: row.id,
        before: { insurerInvoiceId: row.insurerInvoiceId, customerInvoiceId: row.customerInvoiceId },
        after: { insurerInvoiceId: next.insurerInvoiceId, customerInvoiceId: next.customerInvoiceId },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  app.post('/repair-cases/:id/payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = repairCasePaymentBody.safeParse(request.body)
    if (!parsed.success) throw badRequest("Expected { kind: 'insurer' | 'deductible' }.", 'kind')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'settlement')
      const kind = parsed.data.kind
      if (kind === 'insurer' && row.insurerPaidAt) throw ruleViolated('The insurer payment is already recorded.', 'kind')
      if (kind === 'deductible' && row.deductiblePaidAt) {
        throw ruleViolated('The deductible payment is already recorded.', 'kind')
      }
      const patch = kind === 'insurer' ? { insurerPaidAt: sql`now()` } : { deductiblePaidAt: sql`now()` }
      const [next] = await tx
        .update(repairCases)
        .set({ ...patch, updatedBy: principal.userId })
        .where(eq(repairCases.id, row.id))
        .returning()
      if (!next) throw notFound('Repair case')
      await writeAudit(tx, {
        actor: principal,
        action: 'pay',
        entity: 'repair_case',
        entityId: row.id,
        after: { kind },
        ...metaOf(request),
      })
      return presentRow(def('repairCases'), principal, next as Record<string, unknown>)
    })
  })

  app.post('/repair-cases/:id/close', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    requireApproval(principal, undefined, MODULE)
    const { id } = request.params as { id: string }
    /* A blocked attempt is a fact the compliance report counts, so it is
     * audited and *committed* before the 409 is thrown — thrown inside the
     * transaction, the record of the attempt would roll back with it. */
    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      requireStage(row, 'settlement')
      assertTransition('repairCase', row.stage, 'closed')
      const blockers = await closeBlockers(tx, row)
      if (blockers.length) {
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'repair_case',
          entityId: row.id,
          after: { command: 'close_blocked', blockers },
          ...metaOf(request),
        })
        return { closed: false as const, blockers }
      }
      const [next] = await tx
        .update(repairCases)
        .set({ stage: 'closed', outcome: 'completed', closedAt: sql`now()`, updatedBy: principal.userId })
        .where(and(eq(repairCases.id, row.id), eq(repairCases.stage, 'settlement')))
        .returning()
      if (!next) throw conflict('The case moved while this action was in flight; reload and retry.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'repair_case',
        entityId: row.id,
        before: { stage: 'settlement' },
        after: { stage: 'closed', outcome: 'completed' },
        ...metaOf(request),
      })
      return { closed: true as const, next }
    })
    if (!outcome.closed) throw conflict(`Closing is blocked: ${outcome.blockers.join(', ')}.`)
    return presentRow(def('repairCases'), principal, outcome.next as Record<string, unknown>)
  })

  /* ------------------------------------------------- the screen in one read */
  app.get('/repair-cases/:id/workspace', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const row = await loadCase(tx, id)
      const [lines, damage, after, decisions] = await Promise.all([
        liveLines(tx, row.id),
        livePhotos(tx, row.id, 'damage'),
        livePhotos(tx, row.id, 'after'),
        tx
          .select()
          .from(repairCaseDecisions)
          .where(and(eq(repairCaseDecisions.caseId, row.id), isNull(repairCaseDecisions.deletedAt)))
          .orderBy(asc(repairCaseDecisions.createdAt)),
      ])
      const totals = computeInvoiceTotals(lines.map((l) => ({ qty: Number(l.qty), unitPriceHalalas: l.unitHalalas })))
      const ids = [row.insurerInvoiceId, row.customerInvoiceId].filter((v): v is string => v !== null)
      const linked = ids.length
        ? await tx
            .select({
              id: invoices.id,
              code: invoices.code,
              status: invoices.status,
              zatcaStatus: invoices.zatcaStatus,
              zatcaProfile: invoices.zatcaProfile,
              totalHalalas: invoices.totalHalalas,
            })
            .from(invoices)
            .where(and(inArray(invoices.id, ids), isNull(invoices.deletedAt)))
        : []
      const byId = new Map(linked.map((i) => [i.id, i]))
      const summary = (invoiceId: string | null) => {
        if (!invoiceId) return null
        const inv = byId.get(invoiceId)
        if (!inv) return null
        return {
          id: inv.id,
          code: inv.code,
          status: inv.status,
          zatcaStatus: inv.zatcaStatus,
          zatcaProfile: inv.zatcaProfile,
          totalHalalas: inv.totalHalalas,
        }
      }
      return {
        case: presentRow(def('repairCases'), principal, row as unknown as Record<string, unknown>),
        lines: lines.map((l) => presentRow(def('repairCaseLines'), principal, l as Record<string, unknown>)),
        photos: [...damage, ...after].map((p) =>
          presentRow(def('repairCasePhotos'), principal, p as Record<string, unknown>),
        ),
        decisions: decisions.map((d) => presentRow(def('repairCaseDecisions'), principal, d as Record<string, unknown>)),
        estimateSubtotalHalalas: totals.subtotalHalalas,
        estimateVatHalalas: totals.taxHalalas,
        insurerInvoice: summary(row.insurerInvoiceId),
        customerInvoice: summary(row.customerInvoiceId),
        blockers: row.stage === 'settlement' ? await closeBlockers(tx, row) : [],
      }
    })
  })
}
