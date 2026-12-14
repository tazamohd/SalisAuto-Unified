/** The repair-authorization workspace: the stage rules and transitions of an
 *  insurer-funded repair (contract: `entities/repair-case.ts`). HTTP, the
 *  permission gates and the auth plane's OTP calls live in
 *  `routes/repair-cases.ts`; every query lives in `repair-cases.repository.ts`.
 *
 *  The stages run intake → verify → evidence → review → repair → completion →
 *  settlement → closed, with `amend` and `supplement` sending a file back to
 *  evidence at the next estimate revision. Every transition is a guarded
 *  update (`updateCase(..., { stage })`), so two people acting on one file at
 *  once get a 409 instead of a lost write.
 *
 *  **Identity and consent (PDPL).** Consent is recorded only after the ID
 *  last-4 matched the policy record and the policyholder confirmed an OTP sent
 *  to the phone on record. The sign-off is the same: the policyholder's OTP,
 *  under its own purpose, never a staff click.
 *
 *  **Segregation of duties.** Whoever submitted the estimate may not record
 *  the insurer's decision on it (`requireDifferentApprover`); the approval
 *  ceiling itself is checked by the route before any of this runs.
 *
 *  **Money.** Lines are `qty × unit halalas`, summed by the exact integer
 *  rules; an approval must exceed the deductible and may not exceed the
 *  recomputed subtotal. No client figure is trusted.
 *
 *  **Settlement and ZATCA.** The case issues and signs nothing: it links
 *  invoices raised in the invoicing module and reads their live `zatcaStatus`
 *  when closing. Anything missing is a blocker code (`closeBlockers`).
 *
 *  Two outcomes are *returned*, not thrown — a failed ID check and a blocked
 *  close — because each writes an audit row that must commit; the route
 *  throws after the transaction ends. */
import { ulid } from 'ulid'
import {
  REPAIR_CASE_MIN_AFTER_PHOTOS,
  REPAIR_CASE_MIN_DAMAGE_PHOTOS,
  type RepairCaseCreate,
  type RepairCaseDecisionBody,
  type RepairCaseLinesReplaceBody,
  type RepairCaseLinkInvoicesBody,
  type RepairCaseReferencesBody,
} from '@salis/contract'
import { computeInvoiceTotals, lineAmountHalalas } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import { requireDifferentApprover } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import type { AcceptedPhoto } from '../../storage/workshop-photos'
import { assertTransition } from '../../writers/writers'
import * as repo from './repair-cases.repository'
import type {
  CaseDecisionRow,
  CaseLineRow,
  CasePhotoRow,
  CaseRow,
  LinkedInvoice,
  PhotoPhase,
} from './repair-cases.repository'

export type {
  CaseDecisionRow,
  CaseLineRow,
  CasePhotoRow,
  CaseRow,
  LinkedInvoice,
  PhotoPhase,
} from './repair-cases.repository'

/** Request facts for the audit trail. */
export type AuditMeta = Partial<RequestMeta>

const DAY_MS = 24 * 60 * 60 * 1000
const MOVED = 'The case moved while this action was in flight; reload and retry.'
const DECIDED = 'Another decision landed on this revision first; reload the case.'

/* ================================================================ helpers */

export const loadCase = repo.findCase
export const loadPhotoRecord = repo.findPhotoRecord

export function requireStage(row: { stage: string; caseNumber: string }, ...stages: string[]): void {
  if (!stages.includes(row.stage)) {
    throw ruleViolated(
      `${row.caseNumber} is at the ${row.stage} stage; this action belongs to ${stages.join(' or ')}.`,
      'stage',
    )
  }
}

/** Last three digits only — enough for the policyholder to recognise their
 *  number, not enough to be the number. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

/** The loss date as the policy world checks it: not in the future, and not so
 *  old the policy period is in question. Compared as calendar dates in
 *  Asia/Riyadh — the workshop's day, the convention the server's other
 *  date-of-day logic uses — so an accident entered just after local midnight
 *  is not "in the future" by UTC arithmetic. */
const RIYADH_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Riyadh',
})
export function checkLossDate(lossDate: string): void {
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
  const dupe = await repo.findOpenCaseOnClaimRef(tx, orgId, insurerName, claimRef, exceptId)
  if (dupe) throw conflict(`Claim reference ${claimRef} is already open on ${dupe.caseNumber}.`)
}

export function estimateSubtotal(lines: { qty: number | string; unitHalalas: number }[]): number {
  return computeInvoiceTotals(lines.map((l) => ({ qty: Number(l.qty), unitPriceHalalas: l.unitHalalas })))
    .subtotalHalalas
}

/** Why this case may not close yet — stable codes the screen translates.
 *  Order: documents first, then money, then evidence. The customer-side pair
 *  applies only when a deductible exists: a zero-deductible case has no
 *  customer document or payment to demand, and demanding one would force an
 *  invented invoice. The evidence recheck is here because photos can be
 *  retracted after the stage that counted them. */
export async function closeBlockers(tx: Tx, row: CaseRow): Promise<string[]> {
  const out: string[] = []
  const ids = [row.insurerInvoiceId, row.customerInvoiceId].filter((v): v is string => v !== null)
  const byId = new Map((await repo.findInvoicesByIds(tx, ids)).map((i) => [i.id, i]))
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
  const [damage, after] = await Promise.all([
    repo.listLivePhotos(tx, row.id, 'damage'),
    repo.listLivePhotos(tx, row.id, 'after'),
  ])
  if (damage.length < REPAIR_CASE_MIN_DAMAGE_PHOTOS) out.push('damage_photos_missing')
  if (after.length < REPAIR_CASE_MIN_AFTER_PHOTOS) out.push('after_photos_missing')
  return out
}

/** An update that must land, or the case moved under the caller. */
async function transition(
  tx: Tx,
  id: string,
  patch: repo.CasePatch,
  guard: repo.CaseGuard,
  message = MOVED,
): Promise<CaseRow> {
  const next = await repo.updateCase(tx, id, patch, guard)
  if (!next) throw conflict(message)
  return next
}

/** An unguarded update of a row already loaded in this transaction. */
async function patchCase(tx: Tx, id: string, patch: repo.CasePatch, guard: repo.CaseGuard = {}): Promise<CaseRow> {
  const next = await repo.updateCase(tx, id, patch, guard)
  if (!next) throw notFound('Repair case')
  return next
}

function audit(
  tx: Tx,
  principal: Principal,
  meta: AuditMeta,
  entry: Omit<Parameters<typeof writeAudit>[1], 'actor'>,
): Promise<unknown> {
  return writeAudit(tx, { actor: principal, ...entry, ...meta })
}

/* ================================================================= intake */

export async function openCase(
  tx: Tx,
  principal: Principal,
  input: RepairCaseCreate,
  meta: AuditMeta,
): Promise<CaseRow> {
  checkLossDate(input.lossDate)
  await refuseDuplicateClaimRef(tx, principal.orgId, input.insurerName, input.claimRef)
  const id = ulid()
  const row = await repo.insertCase(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    caseNumber: await repo.nextCaseNumber(tx),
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
  if (!row) throw notFound('Repair case')
  await audit(tx, principal, meta, {
    action: 'create',
    entity: 'repair_case',
    entityId: id,
    after: row,
  })
  return row
}

/** intake → verify, with the references as confirmed against the paperwork. */
export async function confirmReferences(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: RepairCaseReferencesBody,
  meta: AuditMeta,
): Promise<CaseRow> {
  checkLossDate(input.lossDate)
  const row = await loadCase(tx, ref)
  requireStage(row, 'intake')
  assertTransition('repairCase', row.stage, 'verify')
  await refuseDuplicateClaimRef(tx, principal.orgId, input.insurerName ?? row.insurerName, input.claimRef, row.id)
  const next = await transition(
    tx,
    row.id,
    {
      stage: 'verify',
      insurerName: input.insurerName ?? row.insurerName,
      insurerNameAr: input.insurerNameAr ?? row.insurerNameAr,
      insurerProviderId: input.insurerProviderId ?? row.insurerProviderId,
      policyNo: input.policyNo,
      claimRef: input.claimRef,
      najmRef: input.najmRef ?? row.najmRef,
      lossDate: input.lossDate,
      updatedBy: principal.userId,
    },
    { stage: 'intake' },
  )
  await audit(tx, principal, meta, {
    action: 'transition',
    entity: 'repair_case',
    entityId: row.id,
    before: {
      stage: row.stage,
      policyNo: row.policyNo,
      claimRef: row.claimRef,
      najmRef: row.najmRef,
    },
    after: {
      stage: 'verify',
      policyNo: next.policyNo,
      claimRef: next.claimRef,
      najmRef: next.najmRef,
    },
  })
  return next
}

/* ======================================================= identity, consent */

export type HolderCheck = { matched: true; next: CaseRow } | { matched: false }

/** The ID last-4 against the policy record. A miss is audited and *returned*:
 *  repeated misses on one case are what a fraud review looks for, so the
 *  record must commit before the route refuses. */
export async function verifyHolder(
  tx: Tx,
  principal: Principal,
  ref: string,
  idLast4: string,
  meta: AuditMeta,
): Promise<HolderCheck> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'verify')
  if (idLast4 !== row.holderIdLast4) {
    await audit(tx, principal, meta, {
      action: 'command',
      entity: 'repair_case',
      entityId: row.id,
      after: { command: 'verify_holder', result: 'mismatch' },
    })
    return { matched: false }
  }
  const next = await patchCase(tx, row.id, {
    holderVerifiedAt: repo.NOW,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: { command: 'verify_holder', result: 'match' },
  })
  return { matched: true, next }
}

/** The case an OTP is about to go out for, checked at its stage. */
export async function caseAwaitingOtp(tx: Tx, ref: string, stage: 'verify' | 'completion'): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, stage)
  return row
}

export interface IssuedChallenge {
  id: string
  expiresAt: Date
}

export type OtpPurpose = 'repair_case_consent' | 'repair_case_signoff'

/** After the SMS went out: the audit row (and, for consent, the challenge id
 *  on the case). Returns what the screen shows. */
export async function recordOtpSent(
  tx: Tx,
  principal: Principal,
  row: Pick<CaseRow, 'id' | 'holderPhone'>,
  purpose: OtpPurpose,
  challenge: IssuedChallenge,
  meta: AuditMeta,
): Promise<{ challengeId: string; expiresAt: string; destination: string }> {
  if (purpose === 'repair_case_consent') {
    await repo.updateCase(tx, row.id, {
      otpChallengeId: challenge.id,
      updatedBy: principal.userId,
    })
  }
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: {
      command: purpose === 'repair_case_consent' ? 'request_consent_otp' : 'request_signoff_otp',
      channel: 'sms',
      purpose,
      destination: maskPhone(row.holderPhone),
    },
  })
  return {
    challengeId: challenge.id,
    expiresAt: challenge.expiresAt.toISOString(),
    destination: maskPhone(row.holderPhone),
  }
}

/** A code that did not verify, kept for the record. */
export async function recordOtpRefused(
  tx: Tx,
  principal: Principal,
  caseId: string,
  purpose: OtpPurpose,
  result: string,
  meta: AuditMeta,
): Promise<void> {
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: caseId,
    after: {
      command: purpose === 'repair_case_consent' ? 'verify_consent_otp' : 'customer_signoff',
      result,
    },
  })
}

/** The policyholder confirmed the consent OTP. */
export async function recordConsentOtpVerified(
  tx: Tx,
  principal: Principal,
  row: CaseRow,
  challengeId: string,
  meta: AuditMeta,
): Promise<CaseRow> {
  const next = await patchCase(tx, row.id, {
    otpVerifiedAt: repo.NOW,
    otpChallengeId: challengeId,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: {
      command: 'verify_consent_otp',
      result: 'verified',
      challengeId,
      destination: maskPhone(row.holderPhone),
    },
  })
  return next
}

export type ConsentKind = 'share' | 'use'

/** Consent is attributed to the policyholder, so both identity facts come
 *  first: the ID last-4 match and the OTP. Consent recorded on the OTP alone
 *  would attribute it to whoever holds the phone. */
export async function recordConsent(
  tx: Tx,
  principal: Principal,
  ref: string,
  kind: ConsentKind,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'verify', 'evidence')
  if (!row.holderVerifiedAt) {
    throw ruleViolated('Consent can be recorded only after the ID last-4 check has passed.', 'kind')
  }
  if (!row.otpVerifiedAt) {
    throw ruleViolated('Consent can be recorded only after the policyholder confirms the OTP.', 'kind')
  }
  const now = repo.NOW
  const patch =
    kind === 'share'
      ? { consentShareAt: now, consentShareBy: row.holderName }
      : { consentUseAt: now, consentUseBy: row.holderName }
  const next = await patchCase(tx, row.id, {
    ...patch,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: {
      command: 'record_consent',
      kind,
      by: row.holderName,
      otpChallengeId: row.otpChallengeId,
    },
  })
  return next
}

/** Withdrawing blocks submission to the insurer until consent is recorded
 *  again. Any open stage; a closed file does not change. */
export async function withdrawConsent(
  tx: Tx,
  principal: Principal,
  ref: string,
  kind: ConsentKind,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  if (row.stage === 'closed') throw ruleViolated('A closed case does not change.', 'stage')
  const patch =
    kind === 'share' ? { consentShareAt: null, consentShareBy: null } : { consentUseAt: null, consentUseBy: null }
  const next = await patchCase(tx, row.id, {
    ...patch,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: { command: 'withdraw_consent', kind },
  })
  return next
}

/** verify → evidence, once the vehicle matches the policy and both identity
 *  facts and both consents are on the row. */
export async function completeVerification(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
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
  const next = await transition(tx, row.id, { stage: 'evidence', updatedBy: principal.userId }, { stage: 'verify' })
  await audit(tx, principal, meta, {
    action: 'transition',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: 'verify' },
    after: { stage: 'evidence' },
  })
  return next
}

/* =============================================================== evidence */

/** The estimate is edited as a document: the previous set is retired
 *  (soft-deleted, so the audit row's before/after is reconstructible) and the
 *  new set written in order. */
export async function replaceLines(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: RepairCaseLinesReplaceBody,
  meta: AuditMeta,
): Promise<CaseLineRow[]> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'evidence')
  const before = await repo.listLiveLines(tx, row.id)
  await repo.retireLines(tx, row.id, principal.userId)
  const inserted = await repo.insertLines(
    tx,
    input.lines.map((line, i) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: row.branchId,
      caseId: row.id,
      lineNo: i + 1,
      description: line.description,
      kind: line.kind,
      qty: line.quantity,
      unitHalalas: line.unitHalalas,
      amountHalalas: lineAmountHalalas({
        qty: line.quantity,
        unitPriceHalalas: line.unitHalalas,
      }),
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
  await audit(tx, principal, meta, {
    action: 'update',
    entity: 'repair_case',
    entityId: row.id,
    before: { lines: before.length, subtotalHalalas: estimateSubtotal(before) },
    after: {
      lines: inserted.length,
      subtotalHalalas: estimateSubtotal(inserted),
    },
  })
  return inserted
}

/** Damage photos belong to the evidence stage; after-photos to completion
 *  (and late paperwork in settlement). */
function requirePhotoStage(row: CaseRow, phase: string): void {
  if (phase === 'damage') requireStage(row, 'evidence')
  else requireStage(row, 'completion', 'settlement')
}

export async function addPhoto(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: { phase: PhotoPhase; caption: string | null; photo: AcceptedPhoto },
  store: MediaStore,
  meta: AuditMeta,
): Promise<CasePhotoRow> {
  const row = await loadCase(tx, ref)
  requirePhotoStage(row, input.phase)
  const { photo, phase, caption } = input
  const { storageKey, sizeBytes } = await store.save({
    orgId: principal.orgId,
    mimeType: photo.mimeType,
    bytes: photo.bytes,
  })
  const inserted = await repo.insertPhoto(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: row.branchId,
    caseId: row.id,
    phase,
    caption,
    storageKey,
    mimeType: photo.mimeType,
    sizeBytes,
    uploadedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!inserted) throw notFound('Repair case photo')
  await audit(tx, principal, meta, {
    action: 'create',
    entity: 'repair_case_photo',
    entityId: inserted.id,
    after: {
      caseId: row.id,
      phase,
      caption,
      mimeType: photo.mimeType,
      sizeBytes,
    },
  })
  return inserted
}

/** A photo is retractable only in the stage that collects its phase —
 *  evidence already submitted or completed is not quietly unpicked. The close
 *  blockers recount both phases regardless, as the backstop. */
export async function removePhoto(
  tx: Tx,
  principal: Principal,
  ref: string,
  photoId: string,
  meta: AuditMeta,
): Promise<{ removed: true }> {
  const row = await loadCase(tx, ref)
  const photo = await repo.findLivePhoto(tx, row.id, photoId)
  if (!photo) throw notFound('Repair case photo')
  requirePhotoStage(row, photo.phase)
  await repo.retirePhoto(tx, photo.id, principal.userId)
  await audit(tx, principal, meta, {
    action: 'delete',
    entity: 'repair_case_photo',
    entityId: photo.id,
    before: { caseId: row.id, phase: photo.phase, caption: photo.caption },
  })
  return { removed: true }
}

/** evidence → review: the estimate goes to the insurer. */
export async function submitEstimate(tx: Tx, principal: Principal, ref: string, meta: AuditMeta): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'evidence')
  assertTransition('repairCase', row.stage, 'review')
  const photos = await repo.listLivePhotos(tx, row.id, 'damage')
  const lines = await repo.listLiveLines(tx, row.id)
  const subtotal = estimateSubtotal(lines)
  const missing: string[] = []
  if (photos.length < REPAIR_CASE_MIN_DAMAGE_PHOTOS) {
    missing.push(`at least ${REPAIR_CASE_MIN_DAMAGE_PHOTOS} damage photos (${photos.length} attached)`)
  }
  if (!lines.length || subtotal <= 0) missing.push('an estimate with at least one priced line')
  if (!row.consentShareAt) missing.push('a live consent to share with the insurer')
  if (missing.length)
    throw ruleViolated(`The estimate cannot go to the insurer without ${missing.join('; ')}.`, 'stage')
  const next = await transition(
    tx,
    row.id,
    {
      stage: 'review',
      submittedAt: repo.NOW,
      submittedBy: principal.userId,
      amendmentNote: null,
      updatedBy: principal.userId,
    },
    { stage: 'evidence' },
  )
  await audit(tx, principal, meta, {
    action: 'transition',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: 'evidence' },
    after: {
      stage: 'review',
      rev: row.estimateRev,
      photos: photos.length,
      subtotalHalalas: subtotal,
    },
  })
  return next
}

/* ================================================================= review */

/** The insurer's decision on the current revision: approve → repair, amend →
 *  evidence at rev+1, reject → closed (the customer may continue as a
 *  self-pay job, outside this file). */
export async function recordDecision(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: RepairCaseDecisionBody,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'review')
  /* Segregation of duties: whoever sent the estimate does not decide it. */
  requireDifferentApprover(principal, row.submittedBy)
  const note = input.note?.trim() ?? ''
  const decision = (decisionType: string, extra: { amountHalalas?: number; authorizationNo?: string } = {}) =>
    repo.insertDecision(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: row.branchId,
      caseId: row.id,
      decisionType,
      ...extra,
      note: note || null,
      decidedBy: principal.userId,
      rev: row.estimateRev,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })

  if (input.decision === 'approve') {
    assertTransition('repairCase', row.stage, 'repair')
    const subtotal = estimateSubtotal(await repo.listLiveLines(tx, row.id))
    const amount = input.approvedHalalas
    if (amount === undefined || amount <= 0) {
      throw badRequest('An approval names the approved amount in halalas.', 'approvedHalalas')
    }
    if (amount > subtotal)
      throw badRequest('The approved amount cannot exceed the submitted estimate.', 'approvedHalalas')
    if (amount <= row.deductibleHalalas)
      throw badRequest('The approved amount must exceed the deductible.', 'approvedHalalas')
    const authorizationNo = await repo.nextAuthorizationNo(tx)
    const next = await transition(
      tx,
      row.id,
      {
        stage: 'repair',
        approvedHalalas: amount,
        authorizationNo,
        decidedBy: principal.userId,
        amendmentNote: null,
        updatedBy: principal.userId,
      },
      { stage: 'review' },
      DECIDED,
    )
    await decision('approve', { amountHalalas: amount, authorizationNo })
    await audit(tx, principal, meta, {
      action: 'approve',
      entity: 'repair_case',
      entityId: row.id,
      after: {
        stage: 'repair',
        authorizationNo,
        approvedHalalas: amount,
        rev: row.estimateRev,
      },
    })
    return next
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
    const next = await transition(
      tx,
      row.id,
      {
        stage: 'evidence',
        amendmentNote: note,
        estimateRev: row.estimateRev + 1,
        decidedBy: principal.userId,
        updatedBy: principal.userId,
      },
      { stage: 'review' },
      DECIDED,
    )
    await decision('amend')
    await audit(tx, principal, meta, {
      action: 'transition',
      entity: 'repair_case',
      entityId: row.id,
      before: { stage: 'review', rev: row.estimateRev },
      after: { stage: 'evidence', rev: row.estimateRev + 1, amendment: note },
    })
    return next
  }

  assertTransition('repairCase', row.stage, 'closed')
  const next = await transition(
    tx,
    row.id,
    {
      stage: 'closed',
      outcome: 'rejected',
      closedAt: repo.NOW,
      decidedBy: principal.userId,
      updatedBy: principal.userId,
    },
    { stage: 'review' },
    DECIDED,
  )
  await decision('reject')
  await audit(tx, principal, meta, {
    action: 'reject',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: 'review' },
    after: { stage: 'closed', outcome: 'rejected', reason: note },
  })
  return next
}

/** The way out of a file whose identity snapshot was typed wrong at intake
 *  (one VIN character, the wrong phone): nothing attested yet depends on the
 *  snapshot at these two stages, so the file closes with the `void` outcome
 *  and frees its claim reference (`repair_cases_org_claim_ref_open_idx`
 *  covers only open files) for a corrected intake. From evidence onwards the
 *  file carries photos, lines or an insurer decision and must run its machine
 *  instead. */
export async function voidCase(
  tx: Tx,
  principal: Principal,
  ref: string,
  reason: string,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'intake', 'verify')
  assertTransition('repairCase', row.stage, 'closed')
  const from = row.stage
  const next = await transition(
    tx,
    row.id,
    {
      stage: 'closed',
      outcome: 'void',
      closedAt: repo.NOW,
      updatedBy: principal.userId,
    },
    { stage: from },
  )
  await audit(tx, principal, meta, {
    action: 'cancel',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: from },
    after: { stage: 'closed', outcome: 'void', reason },
  })
  return next
}

/* =================================================================== work */

export async function startRepair(tx: Tx, principal: Principal, ref: string, meta: AuditMeta): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'repair')
  if (row.repairStartedAt) throw ruleViolated('The repair has already started.', 'stage')
  const next = await transition(
    tx,
    row.id,
    { repairStartedAt: repo.NOW, updatedBy: principal.userId },
    { stage: 'repair', repairNotStarted: true },
  )
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: { command: 'start_repair', authorizationNo: row.authorizationNo },
  })
  return next
}

/** Hidden damage found during repair: back to evidence at rev+1. */
export async function recordSupplement(
  tx: Tx,
  principal: Principal,
  ref: string,
  rawNote: string,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'repair')
  assertTransition('repairCase', row.stage, 'evidence')
  if (!row.repairStartedAt) {
    throw ruleViolated('A supplement records damage found during repair; the repair has not started.', 'stage')
  }
  const note = rawNote.trim()
  const next = await transition(
    tx,
    row.id,
    {
      stage: 'evidence',
      amendmentNote: note,
      estimateRev: row.estimateRev + 1,
      updatedBy: principal.userId,
    },
    { stage: 'repair' },
  )
  await repo.insertDecision(tx, {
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
  await audit(tx, principal, meta, {
    action: 'transition',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: 'repair', rev: row.estimateRev },
    after: { stage: 'evidence', rev: row.estimateRev + 1, supplement: note },
  })
  return next
}

/** repair → completion. */
export async function finishRepair(tx: Tx, principal: Principal, ref: string, meta: AuditMeta): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'repair')
  assertTransition('repairCase', row.stage, 'completion')
  if (!row.repairStartedAt) throw ruleViolated('The repair has not started.', 'stage')
  const next = await transition(tx, row.id, { stage: 'completion', updatedBy: principal.userId }, { stage: 'repair' })
  await audit(tx, principal, meta, {
    action: 'transition',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: 'repair' },
    after: { stage: 'completion' },
  })
  return next
}

/* ============================================================= completion */

/** The policyholder confirmed the sign-off OTP. */
export async function recordSignoff(
  tx: Tx,
  principal: Principal,
  row: CaseRow,
  challengeId: string,
  meta: AuditMeta,
): Promise<CaseRow> {
  const next = await patchCase(
    tx,
    row.id,
    {
      signoffAt: repo.NOW,
      signoffBy: row.holderName,
      signoffChallengeId: challengeId,
      updatedBy: principal.userId,
    },
    { stage: 'completion' },
  )
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: {
      command: 'customer_signoff',
      by: row.holderName,
      challengeId,
      destination: maskPhone(row.holderPhone),
    },
  })
  return next
}

export async function attachPartsInvoice(
  tx: Tx,
  principal: Principal,
  ref: string,
  reference: string,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'completion')
  const next = await patchCase(tx, row.id, {
    partsInvoiceRef: reference,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'command',
    entity: 'repair_case',
    entityId: row.id,
    after: { command: 'attach_parts_invoice', reference },
  })
  return next
}

/** completion → settlement. A labour- or paint-only repair bought no parts,
 *  so there is no supplier invoice to demand. */
export async function submitCompletion(tx: Tx, principal: Principal, ref: string, meta: AuditMeta): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'completion')
  assertTransition('repairCase', row.stage, 'settlement')
  const after = await repo.listLivePhotos(tx, row.id, 'after')
  const lines = await repo.listLiveLines(tx, row.id)
  const missing: string[] = []
  if (after.length < REPAIR_CASE_MIN_AFTER_PHOTOS) {
    missing.push(`at least ${REPAIR_CASE_MIN_AFTER_PHOTOS} after-repair photos (${after.length} attached)`)
  }
  if (lines.some((l) => l.kind === 'part') && !row.partsInvoiceRef) missing.push('the parts invoice reference')
  if (!row.signoffAt) missing.push("the customer's sign-off")
  if (missing.length) throw ruleViolated(`Completion cannot be submitted without ${missing.join('; ')}.`, 'stage')
  const next = await transition(
    tx,
    row.id,
    { stage: 'settlement', updatedBy: principal.userId },
    { stage: 'completion' },
  )
  await audit(tx, principal, meta, {
    action: 'transition',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: 'completion' },
    after: {
      stage: 'settlement',
      afterPhotos: after.length,
      partsInvoiceRef: row.partsInvoiceRef,
    },
  })
  return next
}

/* ============================================================= settlement */

/** Names the live e-invoices that settle this case. */
export async function linkInvoices(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: RepairCaseLinkInvoicesBody,
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'settlement')
  /* Resolve under RLS: a foreign invoice id is a 404, never a link. */
  const wanted = [input.insurerInvoiceId, input.customerInvoiceId].filter((v): v is string => v !== undefined)
  const found = await repo.findInvoicesByIds(tx, wanted)
  if (found.length !== wanted.length) throw notFound('Invoice')
  /* A settlement document settles one case. Without this, one cleared
   * insurer invoice could satisfy `insurer_invoice_not_cleared` on every open
   * case at once; the partial unique indexes in the migration are the
   * backstop under concurrency. */
  const reused = await repo.findCaseSettledBy(tx, row.id, wanted)
  if (reused) throw conflict(`That invoice already settles case ${reused.caseNumber}.`)
  /* One document cannot fill both settlement roles, and a document that
   * already carries a ZATCA profile must carry the right one: the insurer's
   * is a standard (clearance) invoice, the customer's a simplified
   * (reporting) one. */
  const nextInsurerId = input.insurerInvoiceId ?? row.insurerInvoiceId
  const nextCustomerId = input.customerInvoiceId ?? row.customerInvoiceId
  if (nextInsurerId && nextCustomerId && nextInsurerId === nextCustomerId) {
    throw badRequest('The insurer invoice and the deductible invoice must be two different documents.')
  }
  const profileOf = new Map(found.map((i) => [i.id, i.zatcaProfile]))
  const insurerProfile = input.insurerInvoiceId ? profileOf.get(input.insurerInvoiceId) : undefined
  if (insurerProfile != null && insurerProfile !== 'standard') {
    throw badRequest('The insurer invoice must be a standard (clearance) tax invoice.', 'insurerInvoiceId')
  }
  const customerProfile = input.customerInvoiceId ? profileOf.get(input.customerInvoiceId) : undefined
  if (customerProfile != null && customerProfile !== 'simplified') {
    throw badRequest('The deductible invoice must be a simplified (reporting) invoice.', 'customerInvoiceId')
  }
  const next = await patchCase(tx, row.id, {
    insurerInvoiceId: nextInsurerId,
    customerInvoiceId: nextCustomerId,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'update',
    entity: 'repair_case',
    entityId: row.id,
    before: {
      insurerInvoiceId: row.insurerInvoiceId,
      customerInvoiceId: row.customerInvoiceId,
    },
    after: {
      insurerInvoiceId: next.insurerInvoiceId,
      customerInvoiceId: next.customerInvoiceId,
    },
  })
  return next
}

/** Records that the insurer, or the customer's deductible, has been paid. */
export async function recordPayment(
  tx: Tx,
  principal: Principal,
  ref: string,
  kind: 'insurer' | 'deductible',
  meta: AuditMeta,
): Promise<CaseRow> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'settlement')
  if (kind === 'insurer' && row.insurerPaidAt) throw ruleViolated('The insurer payment is already recorded.', 'kind')
  if (kind === 'deductible' && row.deductiblePaidAt)
    throw ruleViolated('The deductible payment is already recorded.', 'kind')
  const now = repo.NOW
  const patch = kind === 'insurer' ? { insurerPaidAt: now } : { deductiblePaidAt: now }
  const next = await patchCase(tx, row.id, {
    ...patch,
    updatedBy: principal.userId,
  })
  await audit(tx, principal, meta, {
    action: 'pay',
    entity: 'repair_case',
    entityId: row.id,
    after: { kind },
  })
  return next
}

export type CloseOutcome = { closed: true; next: CaseRow } | { closed: false; blockers: string[] }

/** settlement → closed, or the blockers. A blocked attempt is a fact the
 *  compliance report counts, so it is audited and *returned*; the route
 *  answers 409 after the transaction commits. */
export async function closeCase(tx: Tx, principal: Principal, ref: string, meta: AuditMeta): Promise<CloseOutcome> {
  const row = await loadCase(tx, ref)
  requireStage(row, 'settlement')
  assertTransition('repairCase', row.stage, 'closed')
  const blockers = await closeBlockers(tx, row)
  if (blockers.length) {
    await audit(tx, principal, meta, {
      action: 'command',
      entity: 'repair_case',
      entityId: row.id,
      after: { command: 'close_blocked', blockers },
    })
    return { closed: false, blockers }
  }
  const next = await transition(
    tx,
    row.id,
    {
      stage: 'closed',
      outcome: 'completed',
      closedAt: repo.NOW,
      updatedBy: principal.userId,
    },
    { stage: 'settlement' },
  )
  await audit(tx, principal, meta, {
    action: 'transition',
    entity: 'repair_case',
    entityId: row.id,
    before: { stage: 'settlement' },
    after: { stage: 'closed', outcome: 'completed' },
  })
  return { closed: true, next }
}

/* ================================================================== reads */

export interface InvoiceSummary {
  id: string
  code: string
  status: string
  zatcaStatus: string | null
  zatcaProfile: string | null
  totalHalalas: number
}

export interface Workspace {
  case: CaseRow
  lines: CaseLineRow[]
  photos: CasePhotoRow[]
  decisions: CaseDecisionRow[]
  estimateSubtotalHalalas: number
  estimateVatHalalas: number
  insurerInvoice: InvoiceSummary | null
  customerInvoice: InvoiceSummary | null
  blockers: string[]
}

/** The whole screen in one read. */
export async function workspace(tx: Tx, ref: string): Promise<Workspace> {
  const row = await loadCase(tx, ref)
  const [lines, damage, after, decisions] = await Promise.all([
    repo.listLiveLines(tx, row.id),
    repo.listLivePhotos(tx, row.id, 'damage'),
    repo.listLivePhotos(tx, row.id, 'after'),
    repo.listDecisions(tx, row.id),
  ])
  const totals = computeInvoiceTotals(lines.map((l) => ({ qty: Number(l.qty), unitPriceHalalas: l.unitHalalas })))
  const ids = [row.insurerInvoiceId, row.customerInvoiceId].filter((v): v is string => v !== null)
  const byId = new Map((await repo.findInvoicesByIds(tx, ids)).map((i) => [i.id, i]))
  const summary = (invoiceId: string | null): InvoiceSummary | null => {
    const inv: LinkedInvoice | undefined = invoiceId ? byId.get(invoiceId) : undefined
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
    case: row,
    lines,
    photos: [...damage, ...after],
    decisions,
    estimateSubtotalHalalas: totals.subtotalHalalas,
    estimateVatHalalas: totals.taxHalalas,
    insurerInvoice: summary(row.insurerInvoiceId),
    customerInvoice: summary(row.customerInvoiceId),
    blockers: row.stage === 'settlement' ? await closeBlockers(tx, row) : [],
  }
}
