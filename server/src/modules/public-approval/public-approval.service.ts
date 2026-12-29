/** The public approval link's rules (Sprint 03): resolving the token to its
 *  link, the page the customer sees, the running quote of a selection, the
 *  phone the one-time code goes to, and the `/sign` use case that consumes
 *  the link and records the customer's answer on the estimate.
 *
 *  Queries live in `public-approval.repository.ts`. Talking to the auth plane
 *  (issuing and verifying the bound OTP challenge) and to the SMS transport is
 *  not done here: those are their own committed transactions or outside
 *  calls, and the route makes them between the steps below. What a customer
 *  `approve` is, and what a code proves, is written at the top of
 *  `routes/public-approval.ts`.
 */
import { ulid } from 'ulid'
import type { ApprovalLinkSign, InspectionMeasurement } from '@salis/contract'
import { computeInvoiceTotals, lineAmountHalalas } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import {
  APPROVAL_REPEAT_WINDOW_MS,
  LinkExpired,
  LinkNotFound,
  LinkUsed,
  LinkVersionStale,
  assertVersionCurrent,
  consume,
  findLinkRow,
  loadByToken,
  loadLinkRow,
  publicPrincipal,
  type LoadedLink,
} from '../../services/approval-link-service'
import { unlinkFindings } from '../estimates/estimates.service'
import {
  APPROVAL_ALREADY_APPROVED,
  APPROVAL_OF_REJECTED,
  APPROVAL_TOO_LATE,
  ESTIMATE_CHANGED,
  NO_PHONE_FOR_CODE,
} from '../estimates/refusals'
import { approvalTextValues } from '../estimate-otp/signable-estimate'
import type { ApprovalTextValues } from '../../integrations/templates'
import * as repo from './public-approval.repository'
import type { EstimateLineRow, EstimatePatch, EstimateRow } from './public-approval.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/* ------------------------------------------------------------ the link */

/** A pseudo-principal for the cross-tenant link lookup. The token-hash query
 *  has to find the row before the orgId is known, and `withAuthPlane` is
 *  off-limits outside `src/auth/**` (`isolation-plane.test.ts`). This
 *  principal carries `scope: 'external'`, which the RLS policy on
 *  `approval_links` opens to all rows for the hash-lookup alone. Once the
 *  orgId is known, all subsequent work runs under the link's own
 *  `publicPrincipal(orgId)`. */
const lookupPrincipal: Principal = {
  userId: 'public-approval-lookup',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'customer',
  scope: 'external',
  name: 'public approval lookup',
}

export type LinkOutcome =
  | { kind: 'ok'; orgId: string; link: LoadedLink }
  | { kind: 'not_found' }
  | { kind: 'expired' }
  | { kind: 'used' }
  | { kind: 'stale'; boundVersion: number; currentVersion: number }

/** Resolves the token in the URL to its link, or to the reason it is refused.
 *  It opens its own transaction rather than taking the caller's `tx`, because
 *  it has to change scope half-way through. */
export async function openLink(db: Database, token: string): Promise<LinkOutcome> {
  /* Two hops in one transaction, because they need different scopes.
   *
   * The first finds which org the token belongs to: `scope: 'external'` is
   * what the RLS policy on `approval_links` opens for the hash lookup, and
   * `approval_links` is the only table that grants it. The second checks the
   * link against the live estimate, which is only visible once the context
   * has moved to the link's own org — running it under the lookup scope
   * reports every valid link as `LinkNotFound`.
   *
   * Both `set_config` calls are transaction-local, so the narrower context
   * replaces the lookup one for the rest of the transaction and nothing
   * afterwards runs cross-tenant. */
  const result = await db.transaction(async (tx) => {
    await applyTenantContext(tx as Tx, lookupPrincipal)
    try {
      const link = await loadLinkRow(tx, token)
      await applyTenantContext(tx as Tx, publicPrincipal(link.orgId, link.branchId))
      await assertVersionCurrent(tx, link)
      return { kind: 'ok' as const, link }
    } catch (error) {
      const refusal = linkRefusal(error)
      if (refusal) return refusal
      throw error
    }
  })

  if (result.kind !== 'ok') return result
  return { kind: 'ok', orgId: result.link.orgId, link: result.link }
}

/** The phone number as the customer is shown it: all but the last three
 *  digits masked. */
export function lastThree(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

/* ------------------------------------------------------------ /quote */

/** The totals of the lines the customer has ticked so far. The sum is
 *  `computeInvoiceTotals` over the kept lines with the estimate's own
 *  discount, which is exactly what `sign` writes back when the customer
 *  approves that selection. */
export async function quote(tx: Tx, estimateId: string, acceptedLineIds: string[]) {
  const est = await repo.findEstimateDiscount(tx, estimateId)
  if (!est) throw notFound('Estimate')
  const lines = await repo.listLivePricedLines(tx, est.id)
  const wanted = new Set(acceptedLineIds)
  const kept = lines.filter((line) => wanted.has(line.id))
  if (kept.length !== wanted.size) {
    throw badRequest('One or more selected lines are not on this estimate.', 'acceptedLineIds')
  }
  const totals = computeInvoiceTotals(
    kept.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
    est.discountHalalas,
  )
  return {
    subtotalHalalas: totals.subtotalHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
  }
}

/* ---------------------------------------------------------- GET estimate */

/** The estimate, its lines with the released findings behind them, the job
 *  number, customer, vehicle, advisor and the link's expiry, for the approval
 *  page to render. */
export async function approvalPage(tx: Tx, principal: Principal, link: LoadedLink) {
  const est = await repo.findEstimateForPage(tx, link.estimateId)
  if (!est) throw notFound('Estimate')

  const lines = await repo.listPageLines(tx, est.id)

  /* `lineTotalHalalas` is `qty * unitPriceHalalas`, computed here so the
   * browser never sums. Integer halalas, no rounding surprise. */
  const { jobCode, findingsByLine } = await workBehind(tx, principal, link, {
    jobCardId: est.jobCardId,
    lineIds: lines.map((line) => line.id),
  })
  const linesWithTotals = lines.map((line) => {
    const findings = findingsByLine.get(line.id) ?? []
    return {
      ...line,
      lineTotalHalalas: line.qty * line.unitPriceHalalas,
      urgency: urgencyOf(findings.map((finding) => finding.severity)),
      findings: findings.map(({ id, item, itemAr, customerNote, measurements, photoIds }) => ({
        id,
        item,
        itemAr,
        note: customerNote,
        measurements: measurements as InspectionMeasurement[],
        photoIds,
      })),
    }
  })

  const { customer, vehicle, advisor } = await asOwnerReader(tx, principal, async () => ({
    customer: est.customerId ? await repo.findCustomer(tx, est.customerId) : { name: est.customerName },
    vehicle: est.vehicleId ? await repo.findVehicle(tx, est.vehicleId) : { makeModel: est.vehicleLabel, plate: null },
    advisor: await repo.findUserName(tx, link.createdBy ?? ''),
  }))

  const expiresAt = link.expiresAt
  const hoursLeft = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 3_600_000))

  return {
    estimate: {
      id: est.id,
      code: est.code,
      version: est.version,
      status: est.status,
      subtotalHalalas: est.subtotalHalalas,
      taxHalalas: est.taxHalalas,
      discountHalalas: est.discountHalalas,
      totalHalalas: est.totalHalalas,
      notes: est.notes,
      validUntil: est.validUntil ? est.validUntil.toISOString() : null,
      jobCode,
    },
    /* No phone: the link is the only credential and links get forwarded. The
     * OTP step returns the number masked, which is all the page shows. */
    customer: { name: customer?.name ?? est.customerName },
    vehicle: {
      label: vehicle?.makeModel ?? est.vehicleLabel,
      plate: vehicle?.plate ?? null,
    },
    advisor: { name: advisor?.name ?? 'Service advisor' },
    lines: linesWithTotals,
    hoursLeft,
    expiresAt: expiresAt.toISOString(),
  }
}

export type LineUrgency = 'critical' | 'due' | 'advisory'

/** How urgent a line is, from the worst finding behind it. A line with no
 *  released finding was never judged, so it has no urgency rather than a mild
 *  one. */
function urgencyOf(severities: readonly string[]): LineUrgency | null {
  if (severities.length === 0) return null
  if (severities.some((severity) => severity === 'unsafe' || severity === 'urgent')) return 'critical'
  return severities.includes('attention') ? 'due' : 'advisory'
}

/** Who the server reads the findings as: its own system actor, held to the
 *  link's org and branch. */
function findingsReader(link: LoadedLink): Principal {
  return { ...systemPrincipal(link.orgId, 'public-approval'), branchId: link.branchId, scope: 'branch' }
}

/** Reads who the estimate is between: its own customer and car, and the
 *  advisor who sent the link. Those records are kept at the branch each belongs
 *  to, which need not be the branch doing the work, and the link's principal is
 *  held to the latter. So the lookup runs as the system for the link's
 *  organization, on ids taken from the estimate and the link and never from the
 *  request, and the link's context is put back straight after. */
async function asOwnerReader<T>(tx: Tx, principal: Principal, read: () => Promise<T>): Promise<T> {
  await applyTenantContext(tx, systemPrincipal(principal.orgId, 'public-approval'))
  let found: T
  try {
    found = await read()
  } catch (error) {
    /* A failed query has already ended the transaction, so putting the context
     * back fails too; the first error is the one worth reporting. */
    await applyTenantContext(tx, principal).catch(() => undefined)
    throw error
  }
  await applyTenantContext(tx, principal)
  return found
}

/** One inspection photo's stored file, for the holder of this link. Anything
 *  that is not a released finding's photo on this estimate is a plain 404,
 *  whatever else it may be. */
export async function photoFile(tx: Tx, link: LoadedLink, photoId: string) {
  await applyTenantContext(tx, findingsReader(link))
  const file = await repo.findPhotoFile(tx, link.estimateId, photoId)
  if (!file) throw notFound('Photo')
  return file
}

/** The job number and the released findings, with their photos, behind the
 *  estimate's lines.
 *
 *  `job_cards` and `inspection_findings` both deny the link's `external`
 *  scope, and widening either would open it to every link holder. So these two
 *  reads run under a branch-scoped system context for the link's own org and
 *  branch, as `sign` does for the findings it settles, and the context returns
 *  to the link's principal straight after. What they can reach is fixed here:
 *  this estimate's job and this estimate's own lines, nothing the request
 *  names. */
async function workBehind(
  tx: Tx,
  principal: Principal,
  link: LoadedLink,
  of: { jobCardId: string | null; lineIds: string[] },
) {
  await applyTenantContext(tx, findingsReader(link))
  const jobCode = of.jobCardId ? await repo.findJobCode(tx, of.jobCardId) : null
  const findings = of.lineIds.length > 0 ? await repo.listReleasedFindings(tx, of.lineIds) : []
  const photos = findings.length > 0 ? await repo.listFindingPhotos(tx, findings.map((finding) => finding.id)) : []
  await applyTenantContext(tx, principal)

  const withPhotos = findings.map((finding) => ({
    ...finding,
    photoIds: photos.filter((photo) => photo.findingId === finding.id).map((photo) => photo.id),
  }))
  const findingsByLine = new Map<string, typeof withPhotos>()
  for (const finding of withPhotos) {
    const line = finding.estimateLineId as string
    findingsByLine.set(line, [...(findingsByLine.get(line) ?? []), finding])
  }
  return { jobCode, findingsByLine }
}

/* ---------------------------------------------------------------- OTP */

async function customerPhone(tx: Tx, principal: Principal, estimateId: string): Promise<string | null> {
  const row = await asOwnerReader(tx, principal, () => repo.findCustomerPhone(tx, estimateId))
  return row?.phone ?? null
}

/** The phone `/request-otp` sends the code to; a 400 when there is none. */
export async function phoneToSendTo(tx: Tx, principal: Principal, estimateId: string): Promise<string> {
  const phone = await customerPhone(tx, principal, estimateId)
  if (!phone) {
    throw new ApiError('bad_request', NO_PHONE_FOR_CODE.en, { field: 'customerId', messages: NO_PHONE_FOR_CODE })
  }
  return phone
}

/** What the code's text names: the workshop, and the total of the lines the
 *  customer is about to sign for. Every line ticked, or none named, is the
 *  estimate's own total, as `sign` leaves it. */
export async function codeText(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  acceptedLineIds?: string[],
): Promise<ApprovalTextValues> {
  const est = await repo.findEstimateDiscount(tx, estimateId)
  if (!est) throw notFound('Estimate')
  let totalHalalas = est.totalHalalas
  if (acceptedLineIds) {
    const lines = await repo.listLivePricedLines(tx, est.id)
    const selected = await quote(tx, est.id, acceptedLineIds)
    if (new Set(acceptedLineIds).size < lines.length) totalHalalas = selected.totalHalalas
  }
  return approvalTextValues(totalHalalas, await repo.findWorkshopName(tx, principal.orgId))
}

/** The phone `/verify-otp` checks the code against; a 400 when there is none. */
export async function phoneToVerify(tx: Tx, principal: Principal, estimateId: string): Promise<string> {
  const phone = await customerPhone(tx, principal, estimateId)
  if (!phone) throw badRequest('This estimate has no customer phone on record.', 'customerId')
  return phone
}

/** Audits a code sent for this link. Runs after the send. */
export async function recordOtpRequested(
  tx: Tx,
  principal: Principal,
  linkId: string,
  phone: string,
  meta: AuditMeta = {},
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'approval_link',
    entityId: linkId,
    after: { command: 'request_otp', channel: 'sms', destination: lastThree(phone) },
    ...meta,
  })
}

/** Stashes the verified challenge on the link so `/sign` can prove it ran the
 *  OTP step. The challenge row is already marked `verified_at`. */
export async function recordVerifiedChallenge(tx: Tx, linkId: string, challengeId: string) {
  await repo.setSignatureChallenge(tx, linkId, challengeId)
  return { verified: true as const, challengeId }
}

/* --------------------------------------------------------------- /sign */

/** Carries the customer's answer onto the inspection findings an advisor
 *  released onto these lines (GL-06). The route builds it from
 *  `settleFindingsForLines`, which records the request on each finding's
 *  audit row. */
export type SettleFindings = (
  tx: Tx,
  lines: { acceptedLineIds: string[]; declinedLineIds: string[] },
) => Promise<void>

/** One `declined_jobs` row per line not already tracked as declined, each
 *  with its own audit row — the record a staff per-line decline writes. */
async function recordDeclinedLines(
  tx: Tx,
  principal: Principal,
  est: EstimateRow,
  advisorId: string | null,
  lines: EstimateLineRow[],
  reason: { category: string; notes: string; audit: string },
  meta: AuditMeta,
): Promise<void> {
  const tracked = await repo.listTrackedDeclines(
    tx,
    lines.map((line) => line.id),
  )
  const alreadyTracked = new Set(tracked.map((row) => row.estimateLineId))
  for (const line of lines) {
    if (alreadyTracked.has(line.id)) continue
    const declinedId = ulid()
    const row = {
      id: declinedId,
      orgId: est.orgId,
      branchId: est.branchId,
      estimateId: est.id,
      estimateLineId: line.id,
      jobCardId: est.jobCardId ?? null,
      customerId: est.customerId ?? null,
      customerName: est.customerName,
      vehicleId: est.vehicleId ?? null,
      vehicleLabel: est.vehicleLabel,
      advisorId,
      description: line.description,
      reasonCategory: reason.category,
      reasonNotes: reason.notes,
      safetySeverity: 'monitor',
      valueHalalas: lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }),
      status: 'declined',
      createdBy: null,
      updatedBy: null,
    }
    await repo.insertDeclinedJob(tx, row)
    await writeAudit(tx, {
      actor: principal,
      action: 'decline',
      entity: 'declined_job',
      entityId: declinedId,
      after: row,
      reason: reason.audit,
      ...meta,
    })
  }
}

const sameLines = (a: readonly string[] | null | undefined, b: readonly string[] | null | undefined): boolean => {
  const key = (ids: readonly string[] | null | undefined) => (ids ? [...new Set(ids)].sort().join() : null)
  return key(a) === key(b)
}

/** Whether `input` is, field for field, what the evidence row recorded. A field
 *  the row did not keep — a name beside a drawn signature, a reason code on an
 *  approval — cannot be shown to be the same, so it counts as different. */
function sameAnswer(
  answer: NonNullable<Awaited<ReturnType<typeof repo.findRecordedAnswer>>>,
  declineCodes: string[],
  input: ApprovalLinkSign,
): boolean {
  const drawn = answer.signatureShape === 'drawn'
  return (
    answer.action === input.action &&
    answer.signatureShape === input.signatureShape &&
    answer.signatureSvgPath === (input.signatureSvgPath ?? null) &&
    answer.fullName === (input.fullName ?? null) &&
    (drawn ? input.consent === undefined : input.consent === true) &&
    sameLines(answer.acceptedLineIds, input.acceptedLineIds) &&
    answer.reason === (input.reason ?? null) &&
    (input.action === 'reject'
      ? declineCodes.length === 1 && declineCodes[0] === input.reasonCategory
      : input.reasonCategory === undefined)
  )
}

/** What a spent link already recorded, when this is the same answer sent
 *  again: a double press, or a retry after the first response was lost.
 *  Nothing is written.
 *
 *  Null for anything else — any field that differs, a link that was replaced,
 *  withdrawn or has expired, or a repeat after `APPROVAL_REPEAT_WINDOW_MS` —
 *  which stays a refusal. Holding the link is not enough to read the answer
 *  back: the code's challenge id has to match too.
 *
 *  Only the action and the evidence id come back. The estimate's status and
 *  total are not kept with the answer, and reading them now would show a token
 *  holder what the shop has done since. */
export async function recordedAnswer(db: Database, token: string, input: ApprovalLinkSign, now = new Date()) {
  return db.transaction(async (tx) => {
    await applyTenantContext(tx as Tx, lookupPrincipal)
    const link = await findLinkRow(tx as Tx, token)
    if (!link?.usedAt || link.consumedByAction !== input.action) return null
    if (link.signatureChallengeId !== input.challengeId) return null
    if (link.expiresAt.getTime() <= now.getTime()) return null
    if (now.getTime() - link.usedAt.getTime() > APPROVAL_REPEAT_WINDOW_MS) return null

    await applyTenantContext(tx as Tx, publicPrincipal(link.orgId, link.branchId))
    const answer = await repo.findRecordedAnswer(tx as Tx, link.id)
    if (!answer) return null
    const declineCodes = answer.action === 'reject' ? await repo.listDeclineCodes(tx as Tx, answer.evidenceId) : []
    return sameAnswer(answer, declineCodes, input) ? { action: input.action, evidenceId: answer.evidenceId } : null
  })
}

/** The outcome a link refusal thrown inside `sign` stands for, or null when it
 *  is some other error. The link was open when the route looked; it was spent,
 *  lapsed or outdated in between. */
export function linkRefusal(error: unknown): Exclude<LinkOutcome, { kind: 'ok' }> | null {
  if (error instanceof LinkNotFound) return { kind: 'not_found' }
  if (error instanceof LinkExpired) return { kind: 'expired' }
  if (error instanceof LinkUsed) return { kind: 'used' }
  if (error instanceof LinkVersionStale) {
    return { kind: 'stale', boundVersion: error.boundVersion, currentVersion: error.currentVersion }
  }
  return null
}

/** Consumes the link: writes the evidence row, records the customer's answer
 *  on the estimate, and audit-trails it all in the caller's transaction. */
export async function sign(
  tx: Tx,
  principal: Principal,
  token: string,
  input: ApprovalLinkSign,
  settleFindings: SettleFindings,
  meta: AuditMeta = {},
) {
  /* Refresh the link under the tenant context so the `consume` call sees
   * it through RLS. */
  const link = await loadByToken(tx, token)
  if (link.signatureChallengeId !== input.challengeId) {
    throw badRequest('The one-time code has not been verified for this link.', 'challengeId')
  }

  /* The estimate, locked, and its live lines — read before `consume` so a
   * bad line selection refuses without burning the link. (Everything is
   * one transaction either way; this just keeps the order honest.) */
  const est = await repo.lockEstimate(tx, link.estimateId)
  if (!est) throw notFound('Estimate')
  /* A second press that waited here behind the first: the link is spent, which
   * says more than the version check below, and the route answers it with what
   * the first press recorded. */
  const use = await repo.findLinkUse(tx, link.id)
  if (use?.usedAt) throw new LinkUsed(use.usedAt, use.action)
  /* Checked again under the lock: a line declined or repriced while this
   * request waited would put the customer's name on a total they never saw. */
  if (est.version !== link.estimateVersion) {
    throw conflict(ESTIMATE_CHANGED.en, ESTIMATE_CHANGED)
  }

  const lines = await repo.listLiveLines(tx, est.id)

  /* The accepted scope. Omitted = every line (the contract's "approve
   * all"). Given, it must name at least one line, and only lines of this
   * estimate: an id from another estimate — or another tenant — is a 400,
   * never silently ignored, because the evidence row would otherwise record
   * a selection that does not match what proceeds. */
  let acceptedLineIds: string[] | null = null
  let declinedLines: typeof lines = []
  if (input.action === 'approve') {
    /* Server-side freshness (F-029). An estimate the shop already approved
     * or that was rejected is past the customer's say. */
    if (est.status === 'approved') throw ruleViolated(APPROVAL_ALREADY_APPROVED.en, undefined, APPROVAL_ALREADY_APPROVED)
    if (est.status === 'rejected') throw ruleViolated(APPROVAL_OF_REJECTED.en, undefined, APPROVAL_OF_REJECTED)
    if (est.validUntil && est.validUntil.getTime() <= Date.now()) {
      throw ruleViolated(APPROVAL_TOO_LATE.en, undefined, APPROVAL_TOO_LATE)
    }
    if (input.acceptedLineIds !== undefined) {
      const wanted = [...new Set(input.acceptedLineIds)]
      if (wanted.length === 0) {
        throw badRequest('Select at least one line to approve, or decline the estimate.', 'acceptedLineIds')
      }
      const onEstimate = new Set(lines.map((line) => line.id))
      if (wanted.some((lineId) => !onEstimate.has(lineId))) {
        throw badRequest('One or more selected lines are not on this estimate.', 'acceptedLineIds')
      }
      acceptedLineIds = wanted
      const keep = new Set(wanted)
      declinedLines = lines.filter((line) => !keep.has(line.id))
    }
  }

  /* `consume` flips `used_at` and writes the evidence row in the same
   * transaction as the estimate mutation below — atomic by construction. */
  const consumed = await consume(tx, link, {
    action: input.action,
    signatureShape: input.signatureShape,
    signatureSvgPath: input.signatureShape === 'drawn' ? input.signatureSvgPath ?? null : null,
    fullName: input.signatureShape === 'typed' ? input.fullName ?? null : null,
    acceptedLineIds,
    reason: input.reason ?? null,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
    challengeId: input.challengeId,
    actorUserId: null,
  })

  const before = { status: est.status, totalHalalas: est.totalHalalas }
  let after: { status: string; totalHalalas: number; customerSignedAt?: string; declinedLineIds?: string[] } = {
    ...before,
  }

  if (input.action === 'approve') {
    /* Customer acceptance, not staff approval. `status`, `approvedBy` and
     * `approvedAt` are left alone: the internal approval stays the
     * separate `POST /estimates/:id/approve`, with its permission, SAR
     * ceiling and segregation-of-duties checks, and invoicing still waits
     * for it. The acceptance lands in the same signature columns the
     * signed-in OTP path writes (DF-007). */
    const signedAt = new Date()
    const patch: EstimatePatch = {
      customerSignedAt: signedAt,
      customerSignatureChannel: 'sms',
      customerSignatureChallengeId: input.challengeId,
      /* The customer's own signature: nothing a staff member recorded on
       * their behalf survives it (0187's CHECK pairs these with
       * `staff_on_behalf` only). */
      customerSignedByUserId: null,
      customerSignatureNote: null,
      customerSignatureMethod: null,
      customerSignedByName: null,
      updatedBy: link.createdBy,
    }

    if (declinedLines.length > 0) {
      /* The deselected lines, recorded the way a staff per-line decline is
       * (`declined_jobs`), skipping any line already tracked as declined. */
      const declinedIds = declinedLines.map((line) => line.id)
      await recordDeclinedLines(
        tx,
        principal,
        est,
        link.createdBy,
        declinedLines,
        {
          category: 'other',
          notes: 'Deselected by the customer on the approval link.',
          audit: 'customer_deselected_line',
        },
        meta,
      )

      /* Retire the declined lines from the estimate (soft delete — the row
       * stays for the record, and `declined_jobs` carries the follow-up)
       * and recompute the totals from what is left, by the same function
       * the estimate editor and the invoice use. The staff approval is
       * then judged against the accepted total, and the invoice's
       * lines-vs-total check agrees with it. */
      await repo.retireLines(tx, est.id, declinedIds, link.createdBy)
      const kept = lines.filter((line) => !declinedIds.includes(line.id))
      Object.assign(
        patch,
        computeInvoiceTotals(
          kept.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
          est.discountHalalas,
        ),
      )
      after.declinedLineIds = declinedIds
    }

    const updated = await repo.updateEstimate(tx, est.id, patch)
    if (!updated) throw notFound('Estimate')
    after = { ...after, status: updated.status, totalHalalas: updated.totalHalalas, customerSignedAt: signedAt.toISOString() }
    /* No automatic move here: a link is only issued on an estimate the
     * shop has not approved yet, and the shop's approval moves the version
     * the link is bound to, so a link signature always comes first. The
     * move to repair happens on the shop's approval (`estimates.ts`). */
  } else if (input.action === 'reject') {
    const updated = await repo.markEstimateRejected(tx, est.id, link.createdBy)
    if (!updated) throw notFound('Estimate')

    /* A whole-estimate rejection declines every live line, exactly like
     * `POST /estimates/:id/reject`: one `declined_jobs` row per line under
     * the customer's chosen reason code, skipping lines already tracked. */
    await recordDeclinedLines(
      tx,
      principal,
      est,
      link.createdBy,
      lines,
      { category: input.reasonCategory!, notes: input.reason!, audit: 'customer_rejected_estimate' },
      meta,
    )

    after = { status: updated.status, totalHalalas: est.totalHalalas }
  } else {
    /* `request_changes` keeps the estimate open (`sent`) so the advisor
     * can revise; the evidence row records what was requested. */
    after = before
  }

  /* GL-06: carry the customer's answer onto the inspection findings an
   * advisor released onto these lines. `inspection_findings` denies the
   * `external` scope outright (its `r_external`), and widening that for a
   * token holder would open the table to every external principal. So the
   * one UPDATE runs under a branch-scoped system context for the link's
   * own org and branch — the hand-off `notifications/events.ts` uses — and the
   * context returns to the link principal straight after. The set it can
   * touch is fixed by the server: released findings on this estimate's
   * own lines, nothing the request names. */
  if (input.action !== 'request_changes') {
    const acceptedIds =
      input.action === 'approve'
        ? lines.filter((line) => !declinedLines.some((d) => d.id === line.id)).map((line) => line.id)
        : []
    const declinedIds = input.action === 'approve' ? declinedLines.map((line) => line.id) : lines.map((line) => line.id)
    await applyTenantContext(tx, {
      ...systemPrincipal(est.orgId, 'public-approval'),
      branchId: link.branchId,
      scope: 'branch',
    })
    await settleFindings(tx, { acceptedLineIds: acceptedIds, declinedLineIds: declinedIds })
    /* What was on those lines without having been put to the customer as a
     * finding is open again, for the next estimate. */
    await unlinkFindings(tx, principal, declinedIds, meta)
    await applyTenantContext(tx, principal)
  }

  await writeAudit(tx, {
    actor: principal,
    action: input.action === 'approve' ? 'approve' : input.action === 'reject' ? 'reject' : 'command',
    entity: 'estimate',
    entityId: est.id,
    before,
    after,
    reason: input.reason ?? (input.action === 'approve' ? 'customer_link_signature' : null),
    ...meta,
  })

  return {
    action: input.action,
    /* Named so a client cannot mistake the customer's acceptance for the
     * shop's approval: on `approve` this is still `sent` (or whatever the
     * estimate was), never `approved`. */
    estimateStatus: after.status,
    /* The total of what the customer accepted, after any deselection. */
    totalHalalas: after.totalHalalas,
    evidenceId: consumed.evidenceId,
  }
}
