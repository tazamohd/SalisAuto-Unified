/** Whether an estimate's state allows a staff decision (SAL-11).
 *
 *  A **draft** is not a quote yet — the customer has been asked to agree to
 *  nothing — so it cannot be approved, and the approval inbox does not list
 *  it as work waiting on a signature. A **sent** estimate is a quote that
 *  was put forward, and that is the state a decision is made on. An
 *  **expired** estimate may be declined (the quote lapsed, and the decline
 *  is still the outcome) but never approved. **Approved** and **rejected**
 *  are final.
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
  return status === 'sent'
}

/** Whether an estimate in this state may be **rejected**. */
export function estimateMayReject(status: string): boolean {
  return status === 'sent' || status === 'expired'
}
