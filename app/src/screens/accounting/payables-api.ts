/** The accounts-payable actions, as the Accounts Payable screen consumes them
 *  (BLK-013, Batch 4 pack S).
 *
 *  The transport is `payablesApi` in `data/repository.ts` — the one HTTP path
 *  the repository owns, carrying the caller's bearer token. This module does
 *  not re-implement it; it adds what a screen needs around it and a transport
 *  has no business holding, following `screens/insurance/api.ts`:
 *
 *  - `require()`, which refuses honestly on the fixture build instead of
 *    resolving: posting, paying and voiding move the ledger under the approval
 *    ceiling, and a success invented here would be the fake completion this
 *    project gates against;
 *  - the failure mapping, so the server's own sentence reaches the user — it
 *    is the only party that knows which control refused (the matrix, the
 *    ceiling, segregation of duties, the lifecycle);
 *  - the idempotency key a payment requires, minted once per dialog opening
 *    and reused by every retry of that attempt. */
import {
  RepositoryError,
  isLive,
  payablesApi,
  type PayablesApi,
  type SupplierBillInput,
  type SupplierBillPaymentInput,
} from '@/data/repository'

function require(): PayablesApi {
  if (!payablesApi || !isLive) {
    throw new RepositoryError(
      'unsupported',
      'Recording and paying bills needs the live API. Set VITE_API_URL to run against it.',
    )
  }
  return payablesApi
}

export const payables = {
  create(input: SupplierBillInput, idempotencyKey?: string) {
    return require().create(input, idempotencyKey)
  },
  post(id: string) {
    return require().post(id)
  },
  pay(id: string, input: SupplierBillPaymentInput, idempotencyKey: string) {
    return require().pay(id, input, idempotencyKey)
  },
  void(id: string, reason: string) {
    return require().void(id, reason)
  },
}

/** What to put in front of the user when an action fails. The server's
 *  wording wins wherever it has any; only the failures it has no sentence for
 *  (a dead session, an unreachable server) get a client one. */
export function actionFailureMessage(error: unknown, fallback: string): string {
  if (error instanceof RepositoryError) {
    if (error.code === 'unauthenticated') return 'Your session has ended. Sign in and try again.'
    if (error.code === 'network') return 'The server could not be reached. Nothing was saved.'
    return error.message || fallback
  }
  return error instanceof Error && error.message ? error.message : fallback
}

/** A refusal retrying will not fix: the role, the ceiling, or a business rule. */
export function isRefusal(error: unknown): boolean {
  return (
    error instanceof RepositoryError &&
    (error.code === 'forbidden' || error.code === 'rule_violated' || error.code === 'approval_required')
  )
}

/** A key for a write that must not happen twice (8–128 characters). */
export function newIdempotencyKey(prefix: string): string {
  const random =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  return `${prefix}-${random}`
}

export { RepositoryError }
