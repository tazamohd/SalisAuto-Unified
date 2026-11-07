/** Receivables and payables as an accountant sees them — Phase 2 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md, served by
 *  `server/src/routes/receivables.ts`.
 *
 *  Four things live here that the generic collection transport cannot carry:
 *
 *   - the **aging report**, which is five server-computed buckets per side and
 *     not a row of columns;
 *   - the **partner ledger**, whose running balance is a window function over
 *     the whole period and not something a page of rows could produce;
 *   - **recording and allocating a payment on account**, which moves money and
 *     therefore carries an `Idempotency-Key`;
 *   - **internal transfers**, which post a journal entry.
 *
 *  **Live only, and with no mock**, exactly as `apis-ledger.ts`. Each write
 *  here moves the general ledger, and each read is a figure an accountant would
 *  act on. A fixture that resolved them would be a pretended posting or an
 *  invented total — the fake completion this seam exists to refuse — and the
 *  next report the user opened would contradict it. `receivablesApi` is null
 *  without an API, and `screens/accounting/receivables-api.ts` turns that into
 *  an honest refusal.
 */
import { request } from './http'
import { API_URL } from './active'

/** The five aging buckets, in the order the server emits them. Transcribed
 *  from `AP_AGING_BUCKETS` in `packages/contract/src/entities/supplierBill.ts`
 *  — the contract package is not one of the app's dependencies — and held to
 *  it by `app/tests/receivables-parity.test.ts`. The response also carries the
 *  list, so a screen renders what the server computed rather than this
 *  constant; it exists so a type can name a bucket. */
export const AGING_BUCKET_KEYS = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'] as const
export type AgingBucketKey = (typeof AGING_BUCKET_KEYS)[number]

/** The three stock payment terms. Transcribed from `PAYMENT_TERMS`, held to it
 *  by the same parity test. */
export const PAYMENT_TERM_KEYS = ['on_receipt', 'net_15', 'net_30'] as const
export type PaymentTermKey = (typeof PAYMENT_TERM_KEYS)[number]

export interface AgingBucketFigure {
  bucket: AgingBucketKey
  count: number
  balanceHalalas: number
  /** `"SAR 1,840"`, formatted by the server. */
  balance: string
}

/** One side of the aging report. Every figure is a server aggregate over every
 *  open document in the caller's scope — §A10: the client never sums rows. */
export interface AgingSideReport {
  side: 'receivable' | 'payable'
  openCount: number
  outstandingHalalas: number
  outstanding: string
  overdueHalalas: number
  overdue: string
  dueNext7DaysHalalas: number
  dueNext7Days: string
  buckets: AgingBucketFigure[]
}

export interface AgingReport {
  /** The date the report ages against, `YYYY-MM-DD`. */
  asOf: string
  /** The bucket vocabulary, from the server, so the table's columns are the
   *  server's and not this module's constant. */
  buckets: AgingBucketKey[]
  receivable: AgingSideReport | null
  payable: AgingSideReport | null
}

export type PartnerKind = 'customer' | 'supplier'

export interface PartnerLedgerLine {
  onDate: string
  kind: string
  docCode: string | null
  docId: string
  /** Positive is charged, negative is settled. */
  signedHalalas: number
  signed: string
  /** The running balance **the server computed**, opening balance included. */
  balanceHalalas: number
  balance: string
  memo: string | null
}

export interface PartnerLedger {
  partnerKind: PartnerKind
  partnerId: string
  partnerName: string
  period: { from: string; to: string }
  totals: {
    openingHalalas: number
    opening: string
    chargedHalalas: number
    charged: string
    settledHalalas: number
    settled: string
    closingHalalas: number
    closing: string
  }
  /** True when the period holds more lines than are listed. The totals above
   *  still cover every line. */
  truncated: boolean
  rows: PartnerLedgerLine[]
}

export interface ReceivedPayment {
  _id: string
  customerId: string | null
  paidOn: string
  method: string
  reference: string | null
  note: string | null
  amountHalalas: number
  amount: string
  allocatedHalalas: number
  allocated: string
  unallocatedHalalas: number
  unallocated: string
  state: 'unallocated' | 'partially_allocated' | 'allocated'
}

export interface ReceivedPaymentQueue {
  /** Every payment on account with something left, in the organization —
   *  never the page's own count. */
  openCount: number
  unallocatedHalalas: number
  unallocated: string
  truncated: boolean
  rows: ReceivedPayment[]
}

export interface AllocationLine {
  invoiceId: string
  amountHalalas: number
}

export interface AppliedAllocation {
  allocationId: string
  invoiceId: string
  invoiceCode: string | null
  amountHalalas: number
  amount: string
}

export interface CustomerPaymentInput {
  customerId?: string
  customerName: string
  amountHalalas: number
  method: string
  receivedOn?: string
  reference?: string
  note?: string
  allocations?: AllocationLine[]
}

export interface AllocationResult {
  payment: ReceivedPayment
  allocations: AppliedAllocation[]
}

export interface InternalTransferInput {
  fromAccountCode: string
  toAccountCode: string
  amountHalalas: number
  transferDate?: string
  reference?: string
  note?: string
}

export interface InternalTransferRow {
  _id: string
  code: string
  transferDate: string
  fromAccountCode: string
  toAccountCode: string
  amountHalalas: number
  amount: string
  reference: string | null
  note: string | null
  journalEntryId: string
}

export interface InternalTransferList {
  count: number
  movedHalalas: number
  moved: string
  /** The accounts the server will accept, read from the live chart — so the
   *  form's picker cannot offer one the server refuses. */
  accounts: { code: string; name: string }[]
  truncated: boolean
  rows: InternalTransferRow[]
}

export interface ReceivablesApi {
  aging(query?: { side?: 'receivable' | 'payable' | 'both'; asOf?: string }): Promise<AgingReport>
  partnerLedger(query: {
    partnerKind: PartnerKind
    partnerId: string
    from?: string
    to?: string
  }): Promise<PartnerLedger>
  receivedPayments(query?: { state?: 'unallocated' | 'all'; customerId?: string }): Promise<ReceivedPaymentQueue>
  /** Records money received. `idempotencyKey` is required by the server. */
  recordPayment(input: CustomerPaymentInput, idempotencyKey: string): Promise<
    AllocationResult & { customerName: string }
  >
  allocate(
    paymentId: string,
    input: { allocations: AllocationLine[]; allocatedOn?: string },
    idempotencyKey: string,
  ): Promise<AllocationResult>
  allocations(paymentId: string): Promise<{ payment: ReceivedPayment; rows: AppliedAllocation[] }>
  internalTransfers(): Promise<InternalTransferList>
  transfer(input: InternalTransferInput, idempotencyKey: string): Promise<InternalTransferRow>
}

function queryString(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, value)
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export function createReceivablesApi(baseUrl: string): ReceivablesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async aging(query = {}) {
      /* The query is appended outside the template so the endpoint registry
       * reads this method's path as `accounting/reports/aging`. */
      return request<AgingReport>(
        `${root}/accounting/reports/aging` + queryString({ side: query.side, asOf: query.asOf }),
      )
    },
    async partnerLedger(query) {
      return request<PartnerLedger>(
        `${root}/accounting/reports/partner-ledger` +
          queryString({
            partnerKind: query.partnerKind,
            partnerId: query.partnerId,
            from: query.from,
            to: query.to,
          }),
      )
    },
    async receivedPayments(query = {}) {
      return request<ReceivedPaymentQueue>(
        `${root}/accounting/customer-payments` +
          queryString({ state: query.state, customerId: query.customerId }),
      )
    },
    async recordPayment(input, idempotencyKey) {
      return request<AllocationResult & { customerName: string }>(
        `${root}/accounting/customer-payments`,
        {
          method: 'POST',
          body: JSON.stringify(input),
          idempotencyKey,
        },
      )
    },
    async allocate(paymentId, input, idempotencyKey) {
      return request<AllocationResult>(
        `${root}/accounting/customer-payments/${encodeURIComponent(paymentId)}/allocations`,
        {
          method: 'POST',
          body: JSON.stringify(input),
          idempotencyKey,
        },
      )
    },
    async allocations(paymentId) {
      return request<{ payment: ReceivedPayment; rows: AppliedAllocation[] }>(
        `${root}/accounting/customer-payments/${encodeURIComponent(paymentId)}/allocations`,
      )
    },
    async internalTransfers() {
      return request<InternalTransferList>(`${root}/accounting/internal-transfers`)
    },
    async transfer(input, idempotencyKey) {
      return request<InternalTransferRow>(`${root}/accounting/internal-transfers`, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey,
      })
    },
  }
}

/** Null on the fixtures, and deliberately with no mock (see the header). */
export const receivablesApi: ReceivablesApi | null = API_URL ? createReceivablesApi(API_URL) : null
