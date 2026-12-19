/** Whether an estimate's state allows a staff decision (SAL-D2).
 *
 *  A **draft** or a **sent** estimate may be approved or declined: the
 *  shop's approval authorises the spend, and the customer's agreement is a
 *  separate record (product decision 2026-12-19, reversing the earlier
 *  sent-only SAL-11 rule). An **expired** estimate may be declined but never
 *  approved. **Approved** and **rejected** are final.
 *
 *  The client's copy of the contract's `estimateMayApprove` /
 *  `estimateMayReject` (`packages/contract/src/entities/estimate.ts`) is
 *  transcribed rather than imported, because `@salis/contract` is not one of
 *  the app's dependencies — the same decision, and the same reasoning, as
 *  `screens/finance/eligibility.ts`. `tests/unit/estimate-eligibility.test.ts`
 *  imports the contract helpers and asserts the two agree for every status,
 *  so the copy cannot drift silently. **If that parity test is deleted,
 *  delete this file with it.**
 */

/** Whether an estimate in this state may be **approved**. */
export function estimateMayApprove(status: string): boolean {
  return status === 'draft' || status === 'sent'
}

/** Whether an estimate in this state may be **rejected**. */
export function estimateMayReject(status: string): boolean {
  return status === 'draft' || status === 'sent' || status === 'expired'
}
