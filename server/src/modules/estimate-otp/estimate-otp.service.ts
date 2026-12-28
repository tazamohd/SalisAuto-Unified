/** Estimate-approval OTP rules: which estimate and phone a signature is for,
 *  the ownership check for a portal customer, the audit row for a code sent,
 *  and recording a signature — the evidence row and the columns on the
 *  estimate — once its code has been verified (DF-007).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `estimate-otp.repository.ts`. The grant, issuing
 *  and verifying the challenge on the auth plane, delivering the SMS and the
 *  notification after commit all stay in the route, in their original order,
 *  because each runs outside these tenant transactions. Two things other files
 *  own reach this service as functions the route hands in — the automatic
 *  stage move (`modules/stage-gates/stage-gates.service.ts`) and the findings settlement, which
 *  records the request on each finding's audit row — so this layer never
 *  imports a route file.
 */
import type { JobStage } from '@salis/contract'
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound } from '../../http/errors'
import * as repo from './estimate-otp.repository'
import type { EstimateRow } from './estimate-otp.repository'
import type { ApprovalTextValues } from '../../integrations/templates'
import { approvalTextValues, assertAsShown, assertStillOpen, type ShownEstimate } from './signable-estimate'

export type { EstimateRow } from './estimate-otp.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Moves a job card one stage on by itself — `autoAdvanceJob` in
 *  `modules/stage-gates/stage-gates.service.ts`, handed in by the route. */
export type AdvanceJob = (
  tx: Tx,
  principal: Principal,
  jobCardId: string | null | undefined,
  from: JobStage,
  to: JobStage,
  reason: string,
  meta: AuditMeta,
) => Promise<unknown>

/** Carries the signature onto the inspection findings an advisor released
 *  onto these lines (GL-06). The route builds it from `settleFindingsForLines`,
 *  which records the request on each finding's audit row. */
export type SettleFindings = (tx: Tx, acceptedLineIds: string[]) => Promise<void>

/** Last three digits only — enough for the customer to recognise their number,
 *  not enough to be the number. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return digits.length <= 3 ? '***' : `${'*'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`
}

export async function loadEstimate(tx: Tx, ref: string): Promise<EstimateRow> {
  const row = await repo.findEstimate(tx, ref)
  if (!row) throw notFound('Estimate')
  return row
}

/** The customer's phone for this estimate, resolved under RLS. The OTP goes to
 *  the customer on record, never a number the caller types, so the endpoint
 *  cannot be turned into an SMS cannon. */
async function customerPhone(tx: Tx, customerId: string | null): Promise<string | null> {
  if (!customerId) return null
  const row = await repo.findCustomerPhone(tx, customerId)
  return row?.phone ?? null
}

/** Defence in depth over `r_self`: the estimate must name this principal as
 *  its customer, and a principal with no customer link owns nothing (fail
 *  closed). 404, not 403, so a customer cannot probe which estimate ids exist
 *  — the same answer customer-self-scope.test.ts pins for every other read.
 *  Runs before the phone lookup and the challenge, so a refusal never writes a
 *  challenge or sends an SMS. */
export function requireOwnEstimate(principal: Principal, estimate: { customerId: string | null }): void {
  if (!principal.customerId || estimate.customerId !== principal.customerId) throw notFound('Estimate')
}

/** The estimate, the phone a code is sent to and what its text names, checked under the caller's
 *  own scope so a refusal comes before any code is issued. An estimate no
 *  longer on offer gets no code: there is nothing left to sign with it. */
export async function requestTarget(
  tx: Tx,
  principal: Principal,
  ref: string,
  asCustomer: boolean,
): Promise<{ estimateId: string; phone: string; approval: ApprovalTextValues }> {
  const estimate = await loadEstimate(tx, ref)
  if (asCustomer) requireOwnEstimate(principal, estimate)
  assertStillOpen(estimate)
  const phone = await customerPhone(tx, estimate.customerId)
  if (!phone) {
    throw badRequest('This estimate has no customer phone on record to send a code to.', 'customerId')
  }
  /* This path signs the whole estimate, so the text names its whole total. */
  const approval = approvalTextValues(estimate.totalHalalas, await repo.findWorkshopName(tx, estimate.orgId))
  return { estimateId: estimate.id, phone, approval }
}

/** The audit row for a code sent. The code is never in it. */
export async function recordCodeRequested(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  phone: string,
  asCustomer: boolean,
  meta: AuditMeta = {},
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'estimate',
    entityId: estimateId,
    /* `via` only on the customer path, so staff rows stay exactly as
     * they were and a self-served signature is distinguishable. */
    after: {
      command: 'request_approval_otp',
      channel: 'sms',
      purpose: 'estimate_approval',
      destination: maskPhone(phone),
      ...(asCustomer ? { via: 'customer_portal' } : {}),
    },
    ...meta,
  })
}

/** The estimate and the phone a code is verified against, checked under the
 *  caller's own scope before the auth plane is asked. */
export async function verifyTarget(
  tx: Tx,
  principal: Principal,
  ref: string,
  asCustomer: boolean,
): Promise<{ estimate: EstimateRow; phone: string }> {
  const row = await loadEstimate(tx, ref)
  if (asCustomer) requireOwnEstimate(principal, row)
  const tel = await customerPhone(tx, row.customerId)
  if (!tel) throw badRequest('This estimate has no customer phone on record.', 'customerId')
  return { estimate: row, phone: tel }
}

/** The signature artefact the customer captured on `CustomerApproval`: drawn
 *  on the pad, or typed with a consent tick. Parsed from the contract's
 *  `estimateCustomerSign` body by the route. */
export interface SignatureArtefact {
  signatureShape: 'drawn' | 'typed'
  signatureSvgPath?: string | null
  fullName?: string | null
}

/** Who signed from where, kept on the evidence row. */
export interface SignerOrigin {
  ip: string | null
  userAgent: string | null
}

export interface SignatureOutcome {
  signed: true
  challengeId: string
  customerSignedAt: string
  estimateStatus: EstimateRow['status']
  evidenceId: string
}

/** Step 3 of the ceremony (sign, then code, then approve): keeps the
 *  signature artefact as evidence, writes the signature back to the estimate,
 *  settles the released findings, audits it and, when the shop has already
 *  approved, moves the job on. The route has already proved, on the auth
 *  plane, that `challengeId` was verified for this estimate. Returns the
 *  response and what the after-commit notification needs. */
export async function recordSignature(
  tx: Tx,
  principal: Principal,
  input: {
    estimate: EstimateRow
    phone: string
    challengeId: string
    /** The version and total the customer was shown when they signed. */
    shown: ShownEstimate
    asCustomer: boolean
    artefact: SignatureArtefact
    origin: SignerOrigin
  },
  settleFindings: SettleFindings,
  advanceJob: AdvanceJob,
  meta: AuditMeta = {},
): Promise<{ outcome: SignatureOutcome; signed: { code: string; branchId: string | null } }> {
  const { estimate, phone, challengeId, shown, asCustomer, artefact, origin } = input

  /* Locked, so two Approve presses on the same screen cannot both write. */
  const current = await repo.lockLiveEstimate(tx, estimate.id)
  if (!current) throw notFound('Estimate')

  /* One code, one signature. A code that has already signed this estimate
   * is spent; signing again takes a fresh code and a fresh signature. */
  if (current.customerSignatureChallengeId === challengeId) {
    throw conflict('This code has already been used to sign this estimate.')
  }

  /* Re-read under the lock: between the code and this press the estimate may
   * have been repriced, rejected or have lapsed. */
  assertStillOpen(current)
  assertAsShown(shown, current)

  /* The signature itself, kept before the estimate is touched: append-only
   * (0011), with no link to name because the signer was signed in — the
   * verified challenge stands in for the token (0175). */
  const evidenceId = ulid()
  await repo.insertApprovalEvidence(tx, {
    id: evidenceId,
    orgId: current.orgId,
    branchId: current.branchId,
    approvalLinkId: null,
    estimateId: current.id,
    estimateVersion: current.version,
    signatureShape: artefact.signatureShape,
    signatureSvgPath: artefact.signatureShape === 'drawn' ? artefact.signatureSvgPath ?? null : null,
    fullName: artefact.signatureShape === 'typed' ? artefact.fullName ?? null : null,
    action: 'approve',
    acceptedLineIds: null,
    reason: null,
    ip: origin.ip,
    userAgent: origin.userAgent,
    challengeId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  /* The e-signature, written back to the estimate itself (DF-007). Only
   * the signature fields move; `status`, `approvedBy` and `approvedAt` are
   * untouched, because the internal ceiling/SOD approval remains the
   * separate `/approve` route — this is the customer saying yes, not the
   * shop authorising the spend.
   *
   * A later sign with a fresh code restamps the signature rather than
   * conflicting: the customer signing again is not an error, and the
   * latest acceptance is the one that stands. Every one of them is on the
   * audit trail and in the evidence. */
  const stamp = await repo.stampSignature(tx, current.id, challengeId, principal.userId)
  if (!stamp) throw notFound('Estimate')
  const signed = { code: current.code, branchId: current.branchId }

  /* GL-06: the signature accepts every live line, so every finding an
   * advisor released onto them is approved — by the customer in the
   * portal, or recorded by staff on the shop's device. */
  const liveLines = await repo.listLiveLineIds(tx, current.id)
  await settleFindings(
    tx,
    liveLines.map((line) => line.id),
  )

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'estimate',
    entityId: current.id,
    reason: 'customer_signature',
    after: {
      /* Which surface the customer signed on, and what proved it was
       * them: the one-time code. */
      signature: artefact.signatureShape,
      provedBy: 'otp',
      channel: 'sms',
      challengeId,
      evidenceId,
      destination: maskPhone(phone),
      /* What exactly was signed, so the trail holds the figure even after a
       * later revision changes the row. */
      version: current.version,
      totalHalalas: current.totalHalalas,
      ...(asCustomer ? { via: 'customer_portal' } : {}),
    },
    ...meta,
  })
  /* Workshop flow: the customer's signature on an estimate the shop has
   * already approved is the last thing repair waits on. */
  if (current.status === 'approved') {
    await advanceJob(tx, principal, current.jobCardId, 'estimate', 'repair', 'estimate approved and signed', meta)
  }
  return {
    outcome: {
      signed: true,
      challengeId,
      customerSignedAt: (stamp.signedAt as Date).toISOString(),
      /* Named so a client cannot mistake the signature for the internal
       * approval: the estimate is still whatever it was. */
      estimateStatus: current.status,
      evidenceId,
    },
    signed,
  }
}
