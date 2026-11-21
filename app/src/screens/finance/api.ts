/** The invoice write path.
 *
 *  Reads go through `useCollection` like everywhere else. Writes are gathered
 *  here because the money endpoints are not ordinary collection CRUD: creating
 *  an invoice posts line items the server prices, issuing it is an action on a
 *  document rather than a field update, and taking a payment must be safe to
 *  retry.
 *
 *  **Nothing here computes a financial figure.** The client sends descriptions,
 *  quantities and net unit prices in halalas; the subtotal, the VAT and the
 *  total come back from the server and are displayed. A total this app renders
 *  after a save is the server's number, not one it worked out.
 *
 *  ### Why the transport looks the way it does
 *
 *  `data/repository.ts` owns the one authenticated HTTP path in the app: it
 *  holds the access token in a module the screens deliberately cannot read
 *  from, and attaches it to every request. Two of the endpoints this module
 *  needs are sub-resources of an invoice rather than top-level collections, and
 *  `createHttpRepository` takes a base URL — so pointing it at a single invoice
 *  turns its `payments` collection into `POST /invoices/:id/payments`, which is
 *  exactly the endpoint, with the token and the idempotency key already
 *  handled.
 *
 *  `POST /invoices/:id/issue` has no such shape — it is an action, not a
 *  collection — and it is the one call this module has to make itself. It reads
 *  the token from `getAccessToken`, the same source `repository.ts` attaches to
 *  every collection request, so issuing an invoice against a live API now
 *  carries the caller's identity instead of returning a 401.
 *  `setFinanceAccessTokenProvider` remains for the tests, which override the
 *  reader directly.
 */
import {
  API_URL,
  createHttpRepository,
  getAccessToken,
  isLive,
  repository,
  RepositoryError,
  type Collection,
  type MutationOptions,
} from '@/data/repository'

/* ------------------------------------------------------------------ types */

export type InvoiceLineKind = 'part' | 'labour' | 'fee'

export interface InvoiceLineInput {
  description: string
  descriptionAr?: string
  kind: InvoiceLineKind
  /** Quantity may be fractional — 1.5 hours of labour is a line. */
  qty: number
  /** **Net** unit price in halalas. VAT is never sent by the client. */
  unitPriceHalalas: number
  partSku?: string
  /** An `account_taxes` id (finance F1-06); omitted means the default sale tax. */
  taxId?: string
  /** An income account overriding the line kind's default (needs `accounting:v`). */
  incomeAccountId?: string
}

export interface InvoiceCreateInput {
  customerId?: string
  customerName: string
  jobCardId?: string
  vehicleId?: string
  /** `YYYY-MM-DD`. */
  dueDate: string
  lines: readonly InvoiceLineInput[]
  discountHalalas?: number
  buyerVatNumber?: string
  notes?: string
}

export interface InvoiceUpdateInput {
  customerName?: string
  dueDate?: string
  notes?: string
  status?: 'draft' | 'cancelled'
  lines?: readonly InvoiceLineInput[]
  discountHalalas?: number
}

export type PaymentMethod =
  | 'Mada'
  | 'Cash'
  | 'Visa'
  | 'Mastercard'
  | 'Bank transfer'
  | 'Cheque'
  | 'Credit'

/** The methods offered in the UI, in the order the design lists them. */
export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Mada',
  'Cash',
  'Visa',
  'Mastercard',
  'Bank transfer',
  'Cheque',
  'Credit',
]

export interface PaymentInput {
  /** What the customer actually handed over, in halalas. Never a total this
   *  page computed from a balance it may be holding stale. */
  amountHalalas: number
  method: PaymentMethod
  reference?: string
  /** `YYYY-MM-DD`. Defaults server-side to today. */
  paidOn?: string
  note?: string
}

/** The invoice as the API presents it. Only the fields this module promises
 *  back to a caller; screens read the rest off the collection row. */
export interface InvoiceResult {
  _id?: string
  id?: string
  status?: string
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  totalHalalas?: number
  paidHalalas?: number
  balanceHalalas?: number
  issuedAt?: string | null
  /** The registration the invoice was actually issued under — captured from
   *  the organization onto the row at `POST /invoices/:id/issue`, null before
   *  that. Never a literal a screen names on its own. */
  sellerVatNumber?: string | null
  buyerVatNumber?: string | null
}

export interface PaymentResult {
  payment: { _id?: string; ref?: string; amountHalalas?: number }
  /** The invoice as it stands after the payment — the server's balance, which
   *  is the only balance worth showing. Null when the API did not return one. */
  invoice: InvoiceResult | null
}

/* ------------------------------------------------------------ idempotency */

/** A key for a write that must not happen twice.
 *
 *  Generated once per *attempt by the user*, not per request, and reused by
 *  every retry of that attempt — that is the whole mechanism. A double-click,
 *  a flaky connection or an impatient reload replays the same key and the
 *  server returns the first result instead of taking the money again. */
export function newIdempotencyKey(prefix: string): string {
  const random =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  // The contract requires 8–128 characters.
  return `${prefix}-${random}`
}

/* ------------------------------------------------------------------- auth */

type TokenReader = () => string | null | undefined

let readAccessToken: TokenReader = getAccessToken

/** Supplies the bearer token to the one call that cannot go through the
 *  repository. See the module note: production wiring is a two-line change in
 *  a file this agent does not own; the tests wire it directly so the request
 *  shape and the error mapping are proven either way. */
export function setFinanceAccessTokenProvider(read: TokenReader): void {
  readAccessToken = read
}

/* --------------------------------------------------------------- helpers */

/** The repository types a collection by the row it *reads*. An invoice create
 *  carries line items, which no invoice row has, so the input cannot be
 *  `Partial<Row>` and the seam has no other shape to offer. One cast, named,
 *  in one place — rather than the same cast scattered across four screens. */
function asRowPatch<T>(input: unknown): Partial<T> {
  return input as Partial<T>
}

function requireLive(action: string): void {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      `The fixture repository cannot ${action}. Set VITE_API_URL to run against the API.`
    )
  }
}

/** The payments of one invoice, as a collection.
 *
 *  `/invoices/:id/payments` really is a sub-collection, so the repository's own
 *  HTTP client models it exactly once it is given the invoice as its base. */
function paymentsOf(invoiceRef: string): Collection<unknown> {
  const base = `${API_URL.replace(/\/$/, '')}/invoices/${encodeURIComponent(invoiceRef)}`
  return createHttpRepository(base).invoicePayments as unknown as Collection<unknown>
}

/* ------------------------------------------------------------------ calls */

/** Creates a draft invoice. The server prices it. */
export async function createInvoice(
  input: InvoiceCreateInput,
  options: MutationOptions = {}
): Promise<InvoiceResult> {
  requireLive('create invoices')
  const created = await repository.invoices.create(
    asRowPatch<Parameters<typeof repository.invoices.create>[0]>(input),
    options
  )
  return created as unknown as InvoiceResult
}

/** Edits a draft. An issued invoice is immutable and the server answers 409. */
export async function updateInvoice(
  ref: string,
  patch: InvoiceUpdateInput,
  options: MutationOptions = {}
): Promise<InvoiceResult> {
  requireLive('edit invoices')
  const updated = await repository.invoices.update(
    ref,
    asRowPatch<Parameters<typeof repository.invoices.update>[1]>(patch),
    options
  )
  return updated as unknown as InvoiceResult
}

/** Cancels an invoice. Expressed as a status patch because that is what the
 *  API accepts; a cancelled invoice can no longer take a normal payment. */
export function cancelInvoice(ref: string, options: MutationOptions = {}): Promise<InvoiceResult> {
  return updateInvoice(ref, { status: 'cancelled' }, options)
}

/** Issues a draft: assigns the ZATCA hash and QR, and opens it for payment.
 *
 *  The server re-checks the issuer's approval ceiling here, so a user who can
 *  raise an invoice but not commit its amount is refused with
 *  `approval_required` — which the screen reports rather than hides. */
export async function issueInvoice(ref: string): Promise<InvoiceResult> {
  requireLive('issue invoices')
  const url = `${API_URL.replace(/\/$/, '')}/invoices/${encodeURIComponent(ref)}/issue`
  const headers = new Headers({ accept: 'application/json', 'content-type': 'application/json' })
  const token = readAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({}),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  const text = await response.text()
  const body: unknown = text ? JSON.parse(text) : null
  if (!response.ok) throw errorFrom(body, response.status)
  return body as InvoiceResult
}

/** Raises a draft invoice from an approved estimate
 *  (`POST /estimates/:id/invoice`).
 *
 *  The server copies the estimate's lines, customer, vehicle and job card, and
 *  refuses unless the estimate is approved, the card has reached delivery, the
 *  estimate is not already invoiced and its lines still come to the approved
 *  total. The client sends only what the server cannot know: the due date.
 *  The key makes a double-click one invoice, not two. */
export async function invoiceFromEstimate(
  estimateRef: string,
  input: { dueDate: string },
  idempotencyKey: string
): Promise<InvoiceResult & { code?: string }> {
  requireLive('raise invoices')
  const url = `${API_URL.replace(/\/$/, '')}/estimates/${encodeURIComponent(estimateRef)}/invoice`
  const headers = new Headers({
    accept: 'application/json',
    'content-type': 'application/json',
    'idempotency-key': idempotencyKey,
  })
  const token = readAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  const text = await response.text()
  const body: unknown = text ? JSON.parse(text) : null
  if (!response.ok) throw errorFrom(body, response.status)
  return body as InvoiceResult & { code?: string }
}

/** Records a payment against an invoice, and the receipt behind it.
 *
 *  The server holds the rules — `amount ≤ balance`, no payment on a cancelled
 *  or unissued invoice — writes the payment, updates the invoice's paid figure
 *  and status, and raises the receipt in the same transaction. The client
 *  mirrors those rules in the form for the inline message; it does not decide
 *  them.
 *
 *  `idempotencyKey` is required rather than optional: a payment endpoint that
 *  can be called without one has a double-charge waiting in it. */
export async function recordPayment(
  invoiceRef: string,
  input: PaymentInput,
  idempotencyKey: string
): Promise<PaymentResult> {
  requireLive('record payments')
  const result = await paymentsOf(invoiceRef).create(input, { idempotencyKey })
  const envelope = result as { payment?: PaymentResult['payment']; invoice?: InvoiceResult | null }
  return {
    payment: envelope.payment ?? {},
    invoice: envelope.invoice ?? null,
  }
}

/** The Register Payment wizard's body (finance F1-07, `registerPaymentBody`). */
export interface RegisterPaymentInput {
  paymentType: 'inbound' | 'outbound'
  partnerId?: string
  invoiceIds?: readonly string[]
  method?: PaymentMethod
  amountHalalas?: number
  paymentDate?: string
  memo?: string
  reference?: string
}

/** Registers a payment in Accounting (`POST /accounting/payments`): against
 *  the chosen invoices, or on account when none is chosen. The server picks
 *  the journal from the method, matches the payment oldest due first and
 *  leaves any excess open on the partner. Money moves, so the key is
 *  required; one attempt, one key. */
export async function registerPayment(input: RegisterPaymentInput, idempotencyKey: string): Promise<unknown> {
  requireLive('register payments')
  return repository.accountPayments.create(
    asRowPatch<Parameters<typeof repository.accountPayments.create>[0]>(input),
    { idempotencyKey }
  )
}

/** Raises a receipt for the balance of an invoice.
 *
 *  Distinct from the receipt a payment raises automatically: this is the
 *  "issue a receipt against this invoice" action. The server settles the whole
 *  outstanding balance through the same path as a payment — payment row,
 *  paid/status, a *cleared* receipt and the ledger posting in one
 *  transaction — so it is money in, not a pending note.
 *
 *  Because it moves money the server requires an `Idempotency-Key`. The
 *  default mints a fresh one per call, and one call is one user action; a
 *  caller that retries the same attempt passes the attempt's key so the retry
 *  replays instead of being refused as a second receipt. */
export async function createReceipt(
  input: {
    invoiceId: string
    method: PaymentMethod
  },
  idempotencyKey: string = newIdempotencyKey('receipt')
): Promise<unknown> {
  requireLive('create receipts')
  return repository.receipts.create(
    asRowPatch<Parameters<typeof repository.receipts.create>[0]>(input),
    { idempotencyKey }
  )
}

/** One authenticated call to an endpoint that is an action rather than a
 *  collection, carrying the caller's token the way `issueInvoice` does.
 *
 *  Extracted when finance F2-10 added the import and the match queue: three
 *  calls against the same host with the same token, the same error envelope
 *  and the same network failure would otherwise be the same twenty lines three
 *  times over, and the day the envelope changes is the day two of the three
 *  stop agreeing with it. */
async function financeCall(
  path: string,
  options: {
    method: 'GET' | 'POST'
    body?: unknown
    /** Statuses whose body is an answer rather than a failure. The import
     *  answers 422 with its own report — the rows, the valid count and one
     *  entry per refused line — and throwing that away to raise "request
     *  failed with status 422" would lose the only part the person needs. */
    allowStatus?: readonly number[]
  } = { method: 'GET' },
): Promise<unknown> {
  const url = `${API_URL.replace(/\/$/, '')}${path}`
  const headers = new Headers({ accept: 'application/json' })
  if (options.body !== undefined) headers.set('content-type', 'application/json')
  const token = readAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(url, {
      method: options.method,
      headers,
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  const text = await response.text()
  const body: unknown = text ? JSON.parse(text) : null
  if (!response.ok && !(options.allowStatus ?? []).includes(response.status)) {
    throw errorFrom(body, response.status)
  }
  return body
}

/** Which book entry a match names. At most one, which is what the contract's
 *  `bankStatementMatch` and the database's `bank_statements_one_book_side_check`
 *  both hold; naming none is a line reconciled against nothing, which is what a
 *  bank fee nobody has posted looks like. */
export type BankMatchTarget =
  | { kind: 'receipt'; id: string }
  | { kind: 'account_payment'; id: string }
  | { kind: 'journal_entry'; id: string }
  | { kind: 'none' }

const MATCH_FIELD = {
  receipt: 'receiptId',
  account_payment: 'accountPaymentId',
  journal_entry: 'journalEntryId',
} as const

/** Reconciles a bank-statement line to a book entry.
 *
 *  `POST /bank-statements/:id/match` is an action, not a collection write — the
 *  server marks the line matched, stamps the book entry it was matched to, and
 *  audits it, all idempotently: a replay of a line already reconciled settles to
 *  the same state rather than toggling or double-auditing.
 *
 *  The target is optional and, when given, is one of three kinds (finance
 *  F2-10): a receipt, an `account_payments` payment, or a posted journal entry.
 *  The caller passes the kind rather than three optional ids, so a screen
 *  cannot send two by accident and get the contract's refusal. */
export async function matchStatementLine(
  lineId: string,
  target?: BankMatchTarget,
): Promise<unknown> {
  requireLive('reconcile bank statement lines')
  const body =
    target && target.kind !== 'none' ? { [MATCH_FIELD[target.kind]]: target.id } : {}
  return financeCall(`/bank-statements/${encodeURIComponent(lineId)}/match`, { method: 'POST', body })
}

/** One statement line's ranked candidates, as the server scored them. */
export interface BankMatchSuggestion {
  id: string
  kind: 'receipt' | 'account_payment' | 'journal_entry'
  code: string | null
  label: string
  onDate: string
  amountHalalas: number
  amount: string
  reference: string | null
  score: number
  confidence: 'high' | 'medium' | 'low'
  reasons: string[]
  amountDeltaHalalas: number
  dayGap: number
}

export interface BankMatchQueueRow {
  _id: string
  statementDate: string
  description: string
  reference: string | null
  bankAccount: string | null
  amountHalalas: number
  amount: string
  direction: 'credit' | 'debit'
  suggestions: BankMatchSuggestion[]
}

export interface BankMatchQueue {
  minScore: number
  suggestionLimit: number
  totals: {
    openCount: number
    matchedCount: number
    openCreditHalalas: number
    openCredit: string
    openDebitHalalas: number
    openDebit: string
  }
  linesWithSuggestions: number
  truncated: boolean
  rows: BankMatchQueueRow[]
}

/** `GET /bank-statements/match-queue` — the unmatched lines with their ranked
 *  candidates. The ranking is the server's: the screen prints the score, the
 *  confidence and the reasons it was given and computes none of them. */
export async function bankMatchQueue(): Promise<BankMatchQueue> {
  requireLive('read the bank match queue')
  return (await financeCall('/bank-statements/match-queue')) as BankMatchQueue
}

/** What an import did, or would do. `errors` carries one entry per refused
 *  row, with the line number the person sees in their spreadsheet. */
export interface BankImportReport {
  dryRun: boolean
  rows: number
  valid: number
  imported: number
  errors: { line: number; column: string | null; message: string }[]
}

/** `POST /bank-statements/import` — the statement as a CSV, in the column set
 *  the contract publishes (`BANK_STATEMENT_IMPORT_SPEC`).
 *
 *  All-or-nothing on the server: one bad row refuses the file and writes no
 *  line. `dryRun` reports what the file would do and writes nothing, which is
 *  what the screen shows before anyone commits to it. */
export async function importBankStatement(input: {
  csv: string
  bankAccount?: string
  dryRun?: boolean
}): Promise<BankImportReport> {
  requireLive('import bank statements')
  const query = input.dryRun ? '?dryRun=true' : ''
  return (await financeCall(`/bank-statements/import${query}`, {
    method: 'POST',
    body: { csv: input.csv, ...(input.bankAccount ? { bankAccount: input.bankAccount } : {}) },
    allowStatus: [422],
  })) as BankImportReport
}

/* ---------------------------------------------------------------- errors */

interface ErrorBody {
  error?: {
    code?: string
    message?: string
    field?: string
    requestId?: string
    /** Both languages, when the refusal is one a user acts on (`server/src/http/errors.ts`). */
    messages?: { en: string; ar: string }
  }
}

function errorFrom(body: unknown, status: number): RepositoryError {
  const envelope = (body ?? {}) as ErrorBody
  return new RepositoryError(
    (envelope.error?.code as RepositoryError['code']) ?? 'internal',
    envelope.error?.message ?? `Request failed with status ${status}.`,
    {
      field: envelope.error?.field,
      status,
      requestId: envelope.error?.requestId,
      messages: envelope.error?.messages,
    }
  )
}

/** The message for a failed money write, in the API's own (English) words.
 *
 *  The API's own wording is used wherever it has any: it is the only party that
 *  knows *why* — which rule, which ceiling, which balance. That wording is
 *  English, so the payment and quote screens put a refusal in front of the
 *  reader through `refusalText` (`@/lib/refusal-text`) instead: the server's
 *  reason in both languages when it sent them (`messages`, which `errorFrom`
 *  keeps), a translated sentence for the error's code otherwise. */
export function writeFailureMessage(error: unknown, fallback: string): string {
  if (error instanceof RepositoryError) {
    if (error.code === 'unauthenticated') return 'Your session has ended. Sign in and try again.'
    if (error.code === 'network') return 'The server could not be reached. Nothing was saved.'
    return error.message || fallback
  }
  return error instanceof Error && error.message ? error.message : fallback
}

/** True when a failure means the record moved under the user's feet, which
 *  needs a reload rather than a retry. */
export function isStale(error: unknown): boolean {
  return (
    error instanceof RepositoryError &&
    (error.code === 'version_conflict' || error.code === 'conflict')
  )
}

export { RepositoryError }
