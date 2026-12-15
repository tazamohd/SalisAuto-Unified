/** Estimate signing beside the texted code: which estimates can be signed, and
 *  writing a passkey, PIN or staff-on-behalf signature with the checks each one
 *  needs (owner request 2026-12-05).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). The grants, the WebAuthn ceremony, the PIN check and the
 *  notification after commit stay in `routes/estimate-signing.ts`, because
 *  each runs outside these tenant transactions. The automatic stage move and
 *  the findings settlement are handed in, as on the OTP path.
 */
import type { CustomerSignatureChannel } from '@salis/contract'
import { checkEstimateFresh } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import {
  loadEstimate,
  requireOwnEstimate,
  type AdvanceJob,
  type AuditMeta,
  type EstimateRow,
  type SettleFindings,
} from '../estimate-otp/estimate-otp.service'
import { listLiveLineIds, lockLiveEstimate } from '../estimate-otp/estimate-otp.repository'
import * as repo from './estimate-signing.repository'

/** What a signature path asks the writer to record. */
export interface SignatureInput {
  channel: Extract<CustomerSignatureChannel, 'passkey' | 'pin' | 'staff_on_behalf'>
  challengeId: string | null
  /** The version and total the customer's consent was given against; null
   *  where the path carries no such binding (on-behalf: staff read the
   *  estimate under the same lock they write it). */
  expect: ShownEstimate | null
  onBehalf: { userId: string; note: string; method: string | null } | null
  /** Extra audit facts for the `approve` row. */
  audit: Record<string, unknown>
  reason: string
}

/** The revision and total a customer was looking at when they signed. */
export interface ShownEstimate {
  version?: number
  totalHalalas: number
}

export interface WrittenSignature {
  result: {
    signed: true
    channel: SignatureInput['channel']
    customerSignedAt: string
    challengeId: string | null
    estimateStatus: EstimateRow['status']
  }
  code: string
  branchId: string | null
}

/** Rejected or expired estimates cannot be signed; a signed one is not
 *  signed again by an alternative. */
function assertSignable(row: EstimateRow): void {
  if (row.status === 'rejected' || row.status === 'expired') {
    throw ruleViolated(`This estimate is ${row.status} and can no longer be signed.`)
  }
  const stale = checkEstimateFresh({ validUntil: row.validUntil ? row.validUntil.toISOString() : null })
  if (stale) throw ruleViolated('This estimate has expired and can no longer be signed.')
  if (row.customerSignedAt) throw conflict('The customer has already signed this estimate.')
}

/** Consent is to a revision and a total, so an estimate that moved since the
 *  customer saw it is refused rather than signed unseen. */
export function assertAsShown(shown: ShownEstimate, row: EstimateRow): void {
  const moved = (shown.version !== undefined && shown.version !== row.version) || shown.totalHalalas !== row.totalHalalas
  if (moved) throw conflict('This estimate changed since the customer saw it. Reload it and sign again.')
}

/** The estimate a customer is about to sign: theirs, and still signable. */
export async function signableEstimate(
  tx: Tx,
  principal: Principal,
  ref: string,
  asCustomer: boolean,
): Promise<EstimateRow> {
  const row = await loadEstimate(tx, ref)
  if (asCustomer) requireOwnEstimate(principal, row)
  assertSignable(row)
  return row
}

/** The rules only a signature recorded by staff has to meet. */
function assertMaySignOnBehalf(principal: Principal, row: EstimateRow): void {
  /* A draft is still being written: the customer cannot have accepted a
   * price nobody has put to them yet. */
  if (row.status === 'draft') {
    throw ruleViolated("This estimate is still a draft. Submit it before recording the customer's acceptance.")
  }
  /* Segregation of duties, mirrored on `/approve`: the shop's approver
   * cannot also be the one who says the customer agreed. */
  if (row.approvedBy && row.approvedBy === principal.userId) {
    throw forbidden('You approved this estimate, so someone else must sign for the customer.')
  }
}

/** The signer's name as it is now, from their account rather than the token's
 *  claim, kept on the estimate so a read names who signed (0182). */
async function signerNameOf(tx: Tx, principal: Principal, userId: string): Promise<string> {
  const name = (await repo.findUserName(tx, principal.orgId, userId)) ?? principal.name ?? null
  if (!name) throw notFound('User')
  return name
}

/** Writes the signature under a row lock, re-checking everything the caller
 *  checked before the ceremony, then settles findings, audits and advances the
 *  job exactly as the OTP path does. */
export async function writeSignature(
  tx: Tx,
  principal: Principal,
  target: { ref: string; asCustomer: boolean },
  input: SignatureInput,
  settleFindings: SettleFindings,
  advanceJob: AdvanceJob,
  meta: AuditMeta = {},
): Promise<WrittenSignature> {
  const row = await loadEstimate(tx, target.ref)
  if (target.asCustomer) requireOwnEstimate(principal, row)
  const locked = await lockLiveEstimate(tx, row.id)
  if (!locked) throw notFound('Estimate')
  assertSignable(locked)
  if (input.onBehalf) assertMaySignOnBehalf(principal, locked)
  const signerName = input.onBehalf ? await signerNameOf(tx, principal, input.onBehalf.userId) : null
  if (input.expect) assertAsShown(input.expect, locked)

  const stamp = await repo.stampUnsigned(tx, locked.id, {
    channel: input.channel,
    challengeId: input.challengeId,
    signedByUserId: input.onBehalf?.userId ?? null,
    signedByName: signerName,
    note: input.onBehalf?.note ?? null,
    method: input.onBehalf?.method ?? null,
    updatedBy: principal.userId,
  })
  if (!stamp?.signedAt) throw conflict('The customer has already signed this estimate.')

  const liveLines = await listLiveLineIds(tx, locked.id)
  await settleFindings(
    tx,
    liveLines.map((line) => line.id),
  )

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'estimate',
    entityId: locked.id,
    reason: input.reason,
    after: {
      signature: input.channel,
      channel: input.channel,
      ...(input.challengeId ? { challengeId: input.challengeId } : {}),
      ...input.audit,
      /* What exactly was signed: the revision and the total, so the trail
       * holds the figure even after a later revision changes the row. */
      version: locked.version,
      totalHalalas: locked.totalHalalas,
      ...(target.asCustomer ? { via: 'customer_portal' } : {}),
    },
    ...meta,
  })
  if (locked.status === 'approved') {
    await advanceJob(tx, principal, locked.jobCardId, 'estimate', 'repair', 'estimate approved and signed', meta)
  }
  return {
    result: {
      signed: true,
      channel: input.channel,
      customerSignedAt: stamp.signedAt.toISOString(),
      challengeId: input.challengeId,
      estimateStatus: locked.status,
    },
    code: locked.code,
    branchId: locked.branchId,
  }
}
