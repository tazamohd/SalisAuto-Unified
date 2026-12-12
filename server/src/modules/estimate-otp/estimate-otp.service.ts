/** Estimate-approval OTP rules: which estimate and phone a signature is for,
 *  the ownership check for a portal customer, the audit row for a code sent,
 *  and writing a verified signature back to the estimate (DF-007).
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
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, notFound } from '../../http/errors'
import * as repo from './estimate-otp.repository'
import type { EstimateRow } from './estimate-otp.repository'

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

async function loadEstimate(tx: Tx, ref: string): Promise<EstimateRow> {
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
function requireOwnEstimate(principal: Principal, estimate: { customerId: string | null }): void {
  if (!principal.customerId || estimate.customerId !== principal.customerId) throw notFound('Estimate')
}

/** The estimate and the phone a code is sent to, checked under the caller's
 *  own scope so a refusal comes before any code is issued. */
export async function requestTarget(
  tx: Tx,
  principal: Principal,
  ref: string,
  asCustomer: boolean,
): Promise<{ estimateId: string; phone: string }> {
  const estimate = await loadEstimate(tx, ref)
  if (asCustomer) requireOwnEstimate(principal, estimate)
  const phone = await customerPhone(tx, estimate.customerId)
  if (!phone) {
    throw badRequest('This estimate has no customer phone on record to send a code to.', 'customerId')
  }
  return { estimateId: estimate.id, phone }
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

export interface SignatureOutcome {
  verified: true
  challengeId: string
  customerSignedAt: string | null
  estimateStatus: EstimateRow['status']
}

/** Writes a verified signature back to the estimate, settles the released
 *  findings, audits it and, when the shop has already approved, moves the job
 *  on. Returns the response and what the after-commit notification needs. */
export async function recordSignature(
  tx: Tx,
  principal: Principal,
  input: { estimate: EstimateRow; phone: string; challengeId: string; asCustomer: boolean },
  settleFindings: SettleFindings,
  advanceJob: AdvanceJob,
  meta: AuditMeta = {},
): Promise<{ outcome: SignatureOutcome; signed: { code: string; branchId: string | null } }> {
  const { estimate, phone, challengeId, asCustomer } = input
  /* The e-signature, written back to the estimate itself (DF-007). Only
   * the signature fields move; `status`, `approvedBy` and `approvedAt` are
   * untouched, because the internal ceiling/SOD approval remains the
   * separate `/approve` route — this is the customer saying yes, not the
   * shop authorising the spend.
   *
   * A second verification restamps the signature rather than conflicting:
   * the customer signing again is not an error, and the latest acceptance
   * is the one that stands. Every one of them is on the audit trail. */
  const stamp = await repo.stampSignature(tx, estimate.id, challengeId, principal.userId)
  if (!stamp) throw notFound('Estimate')
  const signed = { code: estimate.code, branchId: estimate.branchId }

  /* GL-06: the signature accepts every live line, so every finding an
   * advisor released onto them is approved — by the customer in the
   * portal, or recorded by staff on the shop's device. */
  const liveLines = await repo.listLiveLineIds(tx, estimate.id)
  await settleFindings(
    tx,
    liveLines.map((line) => line.id),
  )

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'estimate',
    entityId: estimate.id,
    reason: 'customer_otp_signature',
    after: {
      signature: 'otp',
      channel: 'sms',
      challengeId,
      destination: maskPhone(phone),
      ...(asCustomer ? { via: 'customer_portal' } : {}),
    },
    ...meta,
  })
  /* Workshop flow: the customer's signature on an estimate the shop has
   * already approved is the last thing repair waits on. */
  if (estimate.status === 'approved') {
    await advanceJob(tx, principal, estimate.jobCardId, 'estimate', 'repair', 'estimate approved and signed', meta)
  }
  return {
    outcome: {
      verified: true,
      challengeId,
      /* The signature as persisted, so the caller does not have to re-read
       * the estimate to know it landed. */
      customerSignedAt: stamp.signedAt?.toISOString() ?? null,
      /* Named so a client cannot mistake the signature for the internal
       * approval: the estimate is still whatever it was. */
      estimateStatus: estimate.status,
    },
    signed,
  }
}
