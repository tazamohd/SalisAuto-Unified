/** Receivables and payables as the accounting screens consume them — Phase 2
 *  of docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  The transport is `receivablesApi` in `data/repository.ts`. This module adds
 *  what a screen needs around it and a transport has no business holding,
 *  following `ledger-api.ts` and `payables-api.ts`:
 *
 *   - `require()`, which refuses honestly on the fixture build instead of
 *     resolving. Recording a payment, allocating it and posting a transfer all
 *     move the general ledger; a success invented here would be the fake
 *     completion this project gates against, and the next report the user
 *     opened would contradict it.
 *   - the failure mapping, so the server's own sentence reaches the user — it
 *     is the only party that knows which control refused (the matrix, the
 *     ceiling, the allocation rule, a locked period).
 *   - the idempotency key a money move requires, minted once per dialog
 *     opening and reused by every retry of that attempt.
 *   - `allocationFailure` and `draftAllocation`, the running total the
 *     allocation form shows while it is being typed.
 *
 *  **The rules are transcribed, not imported.** `@salis/contract` is not one
 *  of the app's dependencies and adding it means editing `app/package.json`,
 *  which is serialised through the orchestrator — the same constraint
 *  `ledger-api.ts` documents and handles the same way. So `checkAllocation`,
 *  `dueDateFor`, `unallocatedOf` and the two vocabularies below are
 *  transcriptions of `checkAllocationTotal` and `unallocatedHalalas`
 *  (`packages/contract/src/rules/receivables.ts`), `dueDateFor`,
 *  `PAYMENT_TERMS` and `PAYMENT_TERM_DAYS`
 *  (`packages/contract/src/entities/receivables.ts`) and `AP_AGING_BUCKETS`
 *  (`packages/contract/src/entities/supplierBill.ts`), and
 *  `app/tests/receivables-parity.test.ts` imports each original directly and
 *  drives the pairs over the same cases. **If that parity test is deleted,
 *  delete these with it** and leave the forms to the server's refusal: an
 *  unverified second copy of a rule that decides whether money moves is worse
 *  than no copy.
 *
 *  **There is deliberately no aging-bucket transcription here.** A screen
 *  never needs one: the aging figures come from the server, which computes
 *  both sides from the one SQL CASE in `server/src/accounting/aging.ts`. The
 *  Accounts Payable screen does carry one (`agingBucket` in
 *  `AccountsPayable.tsx`, for the age it prints beside a single bill), and a
 *  second copy here would have been a fourth implementation of one rule.
 */
import {
  AGING_BUCKET_KEYS,
  PAYMENT_TERM_KEYS,
  RepositoryError,
  isLive,
  receivablesApi,
  type AgingBucketKey,
  type AllocationLine,
  type CustomerPaymentInput,
  type InternalTransferInput,
  type PartnerKind,
  type PaymentTermKey,
  type ReceivablesApi,
} from '@/data/repository'

function require(): ReceivablesApi {
  if (!receivablesApi || !isLive) {
    throw new RepositoryError(
      'unsupported',
      'Reading receivables and moving money needs the live API. Set VITE_API_URL to run against it.',
    )
  }
  return receivablesApi
}

export const receivables = {
  aging(query?: { side?: 'receivable' | 'payable' | 'both'; asOf?: string }) {
    return require().aging(query)
  },
  partnerLedger(query: { partnerKind: PartnerKind; partnerId: string; from?: string; to?: string }) {
    return require().partnerLedger(query)
  },
  receivedPayments(query?: { state?: 'unallocated' | 'all'; customerId?: string }) {
    return require().receivedPayments(query)
  },
  recordPayment(input: CustomerPaymentInput, idempotencyKey: string) {
    return require().recordPayment(input, idempotencyKey)
  },
  allocate(
    paymentId: string,
    input: { allocations: AllocationLine[]; allocatedOn?: string },
    idempotencyKey: string,
  ) {
    return require().allocate(paymentId, input, idempotencyKey)
  },
  allocations(paymentId: string) {
    return require().allocations(paymentId)
  },
  internalTransfers() {
    return require().internalTransfers()
  },
  transfer(input: InternalTransferInput, idempotencyKey: string) {
    return require().transfer(input, idempotencyKey)
  },
}

/** True when the API is there to write to. The forms stay visible without it
 *  and say why they cannot submit, rather than disappearing. */
export const receivablesWritable = Boolean(receivablesApi) && isLive

/* --------------------------------------------------------------- the rules */

const DAY_MS = 86_400_000

/** Transcribed from `PAYMENT_TERM_DAYS` in
 *  `packages/contract/src/entities/receivables.ts`. */
export const PAYMENT_TERM_DAYS: Readonly<Record<PaymentTermKey, number>> = {
  on_receipt: 0,
  net_15: 15,
  net_30: 30,
}

/** The English label beside a term. The Arabic is in the i18n catalogue, which
 *  is why these are plain strings a `t()` call wraps. */
export const PAYMENT_TERM_LABEL: Readonly<Record<PaymentTermKey, string>> = {
  on_receipt: 'Due on receipt',
  net_15: '15 days',
  net_30: '30 days',
}

/** Transcribed from `dueDateFor` in
 *  `packages/contract/src/entities/receivables.ts` — same two rules, same UTC
 *  midnights, so the date the form previews is the date the server will store.
 *  Returns null on an unparseable date rather than throwing: a form is a place
 *  where a half-typed date is normal, and a preview that disappears reads
 *  better than one that crashes the screen. */
export function dueDateFor(invoiceDate: string, term: PaymentTermKey): string | null {
  const base = Date.parse(`${invoiceDate}T00:00:00Z`)
  if (Number.isNaN(base)) return null
  return new Date(base + PAYMENT_TERM_DAYS[term] * DAY_MS).toISOString().slice(0, 10)
}

/** Transcribed from `checkAllocationTotal` in
 *  `packages/contract/src/rules/receivables.ts`. Same four rules in the same
 *  order, returning the same four sentences, so the message the form shows is
 *  the message the server would have sent. The amounts in the over-allocation
 *  sentence are formatted by the caller's `formatSar`, which is why that one
 *  case returns a template the caller fills — see `allocationFailure`. */
export function checkAllocation(args: {
  amountHalalas: number
  allocatedHalalas: number
  lines: readonly { invoiceId: string; amountHalalas: number }[]
}): { message: string } | { over: { unallocatedHalalas: number; askedHalalas: number } } | null {
  if (args.lines.length === 0) return { message: 'An allocation needs at least one invoice.' }
  const seen = new Set<string>()
  for (const line of args.lines) {
    if (line.amountHalalas <= 0) return { message: 'Every allocated amount must be greater than zero.' }
    if (seen.has(line.invoiceId)) {
      return { message: 'The same invoice is listed twice. Allocate one amount to it, not two.' }
    }
    seen.add(line.invoiceId)
  }
  const askedHalalas = args.lines.reduce((sum, line) => sum + line.amountHalalas, 0)
  const unallocated = args.amountHalalas - args.allocatedHalalas
  if (askedHalalas > unallocated) {
    return { over: { unallocatedHalalas: unallocated, askedHalalas } }
  }
  return null
}

/** The part of a payment not yet applied. Transcribed from
 *  `unallocatedHalalas` in the contract — one subtraction with one name, never
 *  a sum over the allocation rows a page happens to hold. */
export function unallocatedOf(args: { amountHalalas: number; allocatedHalalas: number }): number {
  return args.amountHalalas - args.allocatedHalalas
}

/** What the allocation form shows under itself: the running total, what would
 *  be left, and the refusal if there is one. `format` is the caller's money
 *  formatter, so the over-allocation sentence reads in the same units as every
 *  other figure on the screen. */
export function allocationFailure(
  args: {
    amountHalalas: number
    allocatedHalalas: number
    lines: readonly { invoiceId: string; amountHalalas: number }[]
  },
  format: (halalas: number) => string,
): string | null {
  const failure = checkAllocation(args)
  if (failure === null) return null
  if ('message' in failure) return failure.message
  return `This payment has ${format(failure.over.unallocatedHalalas)} left to allocate; ${format(
    failure.over.askedHalalas,
  )} was requested.`
}

/* ------------------------------------------------------------ form helpers */

/** SAR as typed → integer halalas, or null when it is not a number. Blank is
 *  zero. The same parser `ledger-api.ts` uses, and for the same reason: a line
 *  that posts nothing is the one mistake the user would not see. */
export function halalasOf(typed: string): number | null {
  const cleaned = typed.replace(/[\s,]/g, '')
  if (cleaned === '') return 0
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}

/** A key for a write that must not happen twice (8–128 characters). The same
 *  minting as `payables-api.ts`, so one dialog opening is one key however many
 *  times the user retries it. */
export function newIdempotencyKey(prefix: string): string {
  const random =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  return `${prefix}-${random}`
}

/** What to put in front of the user when an action fails. The server's wording
 *  wins wherever it has any; only the failures it has no sentence for (a dead
 *  session, an unreachable server) get a client one. */
export function receivablesFailureMessage(error: unknown, fallback: string): string {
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

export { AGING_BUCKET_KEYS, PAYMENT_TERM_KEYS, RepositoryError }
export type { AgingBucketKey, PaymentTermKey, PartnerKind }
