/** Bank reconciliation: the rules behind importing the bank side, ranking
 *  the matches, and recording one. HTTP lives in `routes/bank.ts`; every query
 *  lives in `bank.repository.ts`.
 *
 *  reconciliation fact — "this bank line is that book entry" — not a new
 *  economic event, and every kind of entry a line may be matched to has
 *  already moved its own cash account:
 *
 *   - a receipt's payment debited cash when it was taken (`routes/invoices.ts`);
 *   - an `account_payments` payment is posted by `accounting/account-payments.ts` when
 *     it is confirmed, and only a payment whose money has moved is offered
 *     here at all;
 *   - a journal entry a line is matched to is *already posted* — that is the
 *     only status this route will accept.
 *
 *  Posting on the match would count the same money into cash twice. A line
 *  matched with no book entry at all (a bank fee nobody has posted yet) has no
 *  entry to move either. The no-op is pinned twice: `tests/gl-coverage.test.ts`
 *  holds it for a receipt match and for a match with no book entry, and
 *  `tests/bank-reconciliation.test.ts` holds it for the two kinds finance F2-10
 *  added — it counts `journal_entries` and reads the cash balance out of
 *  `chart_of_accounts` either side of a payment match and a journal-entry
 *  match, including their replays.
 *
 *  **Which account is "the bank" is a question of account type, not of code.**
 *  The seeded fixture chart happens to carry exactly one account of Odoo's
 *  `asset_cash` type — 1000 "Cash & Bank" — which is what an older note here
 *  recorded as a fact about *the* chart. It is a fact about the fixture only.
 *  A tenant's chart is its own: `ACCOUNT_ROLES` carries three liquid roles
 *  (`cash`, `bank`, `madaClearing`) that `company_accounting_settings` points
 *  at whichever accounts that organization keeps, and `accounting/accounts.ts`
 *  resolves a posting's account through those roles rather than through a
 *  literal code. So the first tenant to separate the cash box from the bank
 *  has two liquid accounts and nothing in the chart has to change for it.
 *
 *  The journal-entry candidate query below therefore asks
 *  `chart_of_accounts.account_type = 'asset_cash'` rather than naming 1000: it
 *  is right for the fixture and stays right for that tenant. A
 *  reclassification *between* two liquid accounts is then an ordinary journal
 *  entry a line can be matched to — and one whose cash legs net to zero, which
 *  is why the candidate query nets them (see `loadCandidates`). None of this
 *  changes the no-op above: a match posts nothing whether the chart holds one
 *  liquid account or six.
 *
 *  ── The import, and what it is not ──────────────────────────────────────
 *
 *  A CSV, in **our** column set (`BANK_STATEMENT_IMPORT_SPEC`), parsed by the
 *  contract's RFC 4180 reader. Every bank in the Kingdom exports a different
 *  shape and there is no standard to code against, so guessing at a bank's
 *  header row would mean reading a debit as a credit on the first file whose
 *  layout we got wrong. One published column set, refused by name when a
 *  column is unknown, is the honest arrangement.
 *
 *  A **live feed is a third-party dependency and is not built**. It has a port
 *  (`gov/ports/bank-feed.ts`), an explicit `GovAccessNotConfigured` refusal on
 *  `POST /bank-statements/sync`, and a file of open questions
 *  (`docs/gov-access/bank-feed.md`), which is register row **G-21**. No
 *  endpoint, host, field name or signing scheme is guessed anywhere.
 *
 *  **A failed import writes nothing.** The whole file is judged first; if any
 *  row has any problem the request is refused (422) and not one line is
 *  written. A half-imported statement is worse than no statement, because the
 *  reconciliation would then be run against a bank side that is missing
 *  movements and would look complete.
 *
 *  ── How suggestions are ranked ──────────────────────────────────────────
 *
 *  `scoreBankMatch` in `@salis/contract/rules` scores one candidate on the
 *  three signals a statement actually carries — amount (up to 60), date
 *  proximity (up to 25), reference (up to 15) — and returns the reasons that
 *  made the score, which the screen prints. The weights and why they are those
 *  weights are documented at the top of that file.
 *
 *  The *candidate set* is chosen here, in SQL, and it is direction-aware,
 *  because money in and money out have different book sides:
 *
 *   - a **credit** line (money into the account) is offered receipts, inbound
 *     payments, and posted journal entries whose cash legs **debited** on net;
 *   - a **debit** line (money out) is offered outbound payments and posted
 *     journal entries whose cash legs **credited** on net — a bank fee, a
 *     supplier payment, a transfer out. There is no receipt for money leaving.
 *
 *  A book entry already matched to another statement line is excluded, so the
 *  same receipt is never suggested twice. Nothing auto-accepts at any score: a
 *  workshop that takes four SAR 350 payments on a Tuesday produces four
 *  perfect candidates for one line, and only the person reading the statement
 *  knows which.
 *
 *  ── Who ─────────────────────────────────────────────────────────────────
 *
 *  Reads need `accounting:v`. Recording a match needs `accounting:e`, as it
 *  has since the action existed. Importing needs `accounting:c`.
 */
import {
  BANK_STATEMENT_IMPORT_SPEC,
  CsvParseError,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  checkImportHeaders,
  formatSar,
  parseCsv,
  validateImportRow,
  type BankAccountOpeningBalance,
  type BankMatchKind,
  type BankStatementDirection,
  type ImportRowError,
} from '@salis/contract'
import { BANK_MATCH_MIN_SCORE, compareBankMatches, scoreBankMatch } from '@salis/contract/rules'
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { bankFeedProvider } from '../../gov/ports/bank-feed'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, externalDependencyUnavailable, notFound, ruleViolated, forbidden } from '../../http/errors'
import { count } from '../../present'
import * as repo from './bank.repository'
import type { AccountSummaryRow, StatementRow } from './bank.repository'

export type { StatementRow } from './bank.repository'

/** Request facts for the audit trail. */
export type AuditMeta = Partial<RequestMeta>

/** How many unmatched lines one queue read returns, and how many candidates
 *  are offered per line. Bounds, not permissions: a tenant with more open
 *  lines than this gets the newest first, the order the `bankStatements`
 *  collection is sorted in and therefore the order the screen's board draws,
 *  so the page a reader can select from is inside this window. Five candidates
 *  is what fits beside a line on a phone and is far more than a human
 *  compares. */
export const MATCH_QUEUE_LINE_LIMIT = 100
export const MATCH_QUEUE_SUGGESTION_LIMIT = 5

/** How many book-side rows of each kind one queue read considers. A read of
 *  the whole book would grow without bound; the oldest are read first because
 *  an unreconciled entry only gets older. */
const CANDIDATE_LIMIT = 1000

/** The payment states whose money has actually moved. `draft` has moved
 *  nothing, and `canceled` / `rejected` moved nothing or moved it back — none
 *  of the three can be what a bank line is. */
const LIVE_PAYMENT_STATES = ['in_process', 'paid'] as const

/* -------------------------------------------------------------- the import */

interface JudgedLine {
  line: number
  statementDate: string
  description: string
  reference: string | null
  bankAccount: string | null
  amountHalalas: number
  direction: BankStatementDirection
}

interface Judged {
  valid: JudgedLine[]
  errors: ImportRowError[]
}

/** The whole file, judged.
 *
 *  Shape first, through the same `validateImportRow` the generic importer and
 *  the fuel-log importer use — so an import can never accept a row a single
 *  create would refuse. Then the two things only the database can answer: is
 *  this line already held, and does the file repeat itself.
 *
 *  **The duplicate key is the whole line**, because a bank statement carries
 *  no id we can rely on: the same account, the same date, the same amount, the
 *  same direction, the same reference and the same description. Re-running the
 *  same download is the ordinary way a statement gets imported twice — the
 *  person who clicks twice, or two people importing on the same morning — and
 *  a doubled line inflates the bank side and leaves a permanent unmatchable
 *  row. Two genuinely identical movements on one day (two SAR 50 fees) differ
 *  in nothing we can see, which is exactly why this is the importer's check
 *  and not a unique index: the second one is refused with its line number, the
 *  person looks, and if the bank really did charge twice they import it as its
 *  own one-line file. A silently-swallowed index violation would have made
 *  that decision for them.
 */
async function judge(tx: Tx, csv: string, fallbackAccount: string | null): Promise<Judged> {
  let doc
  try {
    doc = parseCsv(csv, { maxRows: IMPORT_MAX_ROWS, maxChars: IMPORT_MAX_CHARS })
  } catch (error) {
    if (error instanceof CsvParseError) throw badRequest(error.message, 'csv')
    throw error
  }

  const headerProblems = checkImportHeaders(BANK_STATEMENT_IMPORT_SPEC, doc.headers)
  if (headerProblems.length > 0) {
    throw badRequest(
      `${headerProblems.join('; ')}. Accepted columns: ${BANK_STATEMENT_IMPORT_SPEC.columns
        .map((column) => column.name)
        .join(', ')}.`,
      'csv',
    )
  }

  const errors: ImportRowError[] = []
  const shaped: JudgedLine[] = []

  doc.rows.forEach((cells, index) => {
    const line = doc.lines[index] ?? index + 2
    const judged = validateImportRow(BANK_STATEMENT_IMPORT_SPEC, doc.headers, cells, line)
    if (!judged.input) {
      errors.push(...judged.errors)
      return
    }
    const row = judged.input as unknown as {
      statementDate: string
      description: string
      reference?: string
      bankAccount?: string
      amountHalalas: number
      direction: BankStatementDirection
    }
    const account = row.bankAccount ?? fallbackAccount
    if (account === null || account === '') {
      errors.push({
        line,
        column: 'bankAccount',
        message: 'name the bank account, either in this column or once for the whole file',
      })
      return
    }
    shaped.push({
      line,
      statementDate: row.statementDate,
      description: row.description,
      reference: row.reference ?? null,
      bankAccount: account,
      amountHalalas: row.amountHalalas,
      direction: row.direction,
    })
  })

  const fingerprint = (row: {
    bankAccount: string | null
    statementDate: string
    amountHalalas: number
    direction: string
    reference: string | null
    description: string
  }) =>
    /* `JSON.stringify` of the tuple, not the fields joined on a delimiter: a
     * bank writes whatever it likes in the reference and the narration, `|`
     * included, and joining on one would make reference `FEE|001` with
     * description `Monthly charge` the same string as reference `FEE` with
     * description `001|Monthly charge`. Both pass the import schema, so the
     * file that carried them would be refused as repeating itself. JSON
     * escapes the separator out of existence. */
    JSON.stringify([
      row.bankAccount ?? '',
      row.statementDate,
      row.amountHalalas,
      row.direction,
      row.reference ?? '',
      row.description,
    ])

  /* Already held: read back only the days this file touches, so the check
   * costs one indexed read rather than a scan of every line the organization
   * has ever imported (`bank_statements_dedupe_idx`, drizzle/0159). RLS has
   * already narrowed it to the caller's own tenant. */
  const held = new Set<string>()
  const dates = [...new Set(shaped.map((row) => row.statementDate))]
  for (const row of await repo.listLinesOnDates(tx, dates)) {
    held.add(
      fingerprint({
        bankAccount: row.bankAccount,
        statementDate: String(row.statementDate),
        amountHalalas: count(row.amountHalalas),
        direction: row.direction,
        reference: row.reference,
        description: row.description,
      }),
    )
  }

  const seen = new Set<string>()
  const valid: JudgedLine[] = []
  for (const row of shaped) {
    const key = fingerprint(row)
    if (held.has(key)) {
      errors.push({ line: row.line, column: null, message: 'this statement line is already imported' })
      continue
    }
    if (seen.has(key)) {
      errors.push({ line: row.line, column: null, message: 'this statement line is already in the file' })
      continue
    }
    seen.add(key)
    valid.push(row)
  }

  errors.sort((a, b) => a.line - b.line)
  return { valid, errors }
}

/* ---------------------------------------------------------- the match queue */

/** A book-side row that could still settle a statement line.
 *
 *  `amountHalalas` is **signed** for every kind: positive is money arriving,
 *  negative is money leaving. One convention for all three kinds means
 *  `suggestFor` reads the direction the same way whatever it is looking at,
 *  rather than carrying a per-kind rule ("a receipt is always money in") that
 *  stops being true the day a kind grows a second direction.
 */
interface Candidate {
  id: string
  kind: Exclude<BankMatchKind, 'none'>
  code: string | null
  label: string
  onDate: string
  amountHalalas: number
  reference: string | null
}

/** Every book-side row in the caller's scope that could still be matched to
 *  something, by kind.
 *
 *  Read once for the whole queue rather than once per line: a hundred lines
 *  against three candidate reads is three queries, and the scoring is pure.
 *
 *  **Already-matched rows are excluded in SQL, before the ceiling applies.**
 *  Each read asks for the oldest `CANDIDATE_LIMIT` rows that are *still
 *  eligible*, not the oldest rows full stop. Filtering after the limit looked
 *  equivalent and was not: once a tenant had reconciled its first thousand
 *  receipts, every read came back with those same thousand rows and discarded
 *  all of them, so nothing newer was ever suggested again — and with no
 *  cursor, no later request could reach past them either. The exclusion is
 *  read from `bank_statements` itself, which makes it exactly as current as
 *  the matches are, with no second table to keep in step.
 *
 *  **A payment is offered only when its own posting put the money on a liquid
 *  account.** The whole premise of matching without posting is that the book
 *  entry already moved the bank balance. For a payment that is true only when
 *  its method cleared immediately: `payment-methods.ts` sends anything else to
 *  the organization's outstanding receipts/payments account (`1900` / `2900`
 *  in the seeded chart, both `asset_current`), where it waits for bank
 *  clearance. Such a payment is `in_process`, and reconciling it to a bank
 *  line would mark the statement settled while the bank account's book
 *  balance had not moved at all and the outstanding account stayed dirty. So
 *  the candidate read joins through `account_payments.move_id` to the posting's
 *  own `asset_cash` legs and takes the signed figure from them — the same rule
 *  journal entries already answer to, rather than a second rule derived from
 *  `payment_type`.
 *
 *  **A payment and its own posting are one movement, offered once.**
 *  `recordAccountPayment` stores the entry it posted in
 *  `account_payments.move_id`, so a payment that touched cash is reachable
 *  both as an `account_payment` and as that `journal_entry`. Offered as both,
 *  one booked movement could settle two different bank lines — match the
 *  payment on one line, its entry on another, and neither check saw the other.
 *  The entry read therefore skips any entry that is some live payment's
 *  `move_id`, and the payment read treats a match on either column as having
 *  consumed it.
 *
 *  **Only posted journal entries.** A draft entry has moved nothing, so
 *  reconciling a bank line to it would assert that money the books have not
 *  recognised is in the bank. And only entries with a leg on an `asset_cash`
 *  account: an entry that never touched cash cannot be what a bank line is.
 */
async function loadCandidates(tx: Tx): Promise<Candidate[]> {
  const out: Candidate[] = []

  for (const row of await repo.listUnmatchedReceipts(tx, CANDIDATE_LIMIT)) {
    out.push({
      id: row.id,
      kind: 'receipt',
      code: row.code,
      label: row.customerName,
      onDate: String(row.receiptDate),
      /* A receipt is money arriving, always: it records what a customer paid. */
      amountHalalas: count(row.amountHalalas),
      /* A bank narration that carries anything of ours carries the receipt
       * code or the invoice it settled. The receipt row holds no reference
       * column of its own, so the code is what is compared. */
      reference: row.invoiceCode ?? row.code,
    })
  }

  /* `account_payments` (finance F1-07): a payment in its own right, with no
   * receipt and often no invoice — a customer paying on account, or the
   * workshop paying a supplier. Its own posting is joined here (see the
   * header): the signed figure is the net of that entry's `asset_cash` legs,
   * so a payment still sitting on an outstanding account is not a candidate at
   * all, and one that cleared carries the amount the bank actually saw. */
  for (const row of await repo.listUnmatchedPayments(tx, LIVE_PAYMENT_STATES, CANDIDATE_LIMIT)) {
    /* Net across the posting's cash legs, debit positive: money into a liquid
     * account is money arriving at the bank. An entry whose liquid legs net to
     * zero moved cash between two liquid accounts and is no single bank
     * line — the same exclusion the journal-entry read makes below. */
    const net = Number(row.debit_halalas) - Number(row.credit_halalas)
    if (net === 0) continue
    out.push({
      id: row.id,
      kind: 'account_payment',
      code: null,
      label:
        row.memo ??
        row.partner_name ??
        (row.payment_type === 'inbound' ? 'Payment received on account' : 'Payment made on account'),
      onDate: String(row.payment_date),
      amountHalalas: net,
      reference: row.reference,
    })
  }

  /* Posted entries with a leg on an `asset_cash` account, and which way that
   * leg went — the direction a statement line has to agree with. The cash
   * legs' own amount is the figure compared, not the entry's header total: a
   * composite entry that moved SAR 1,000 of which SAR 900 was cash is a SAR
   * 900 bank line. */
  for (const row of await repo.listUnmatchedCashEntries(tx, CANDIDATE_LIMIT)) {
    const debit = Number(row.debit_halalas)
    const credit = Number(row.credit_halalas)
    /* Net across every cash leg, so an entry that both debited and credited
     * cash (a transfer from the cash box into the bank, once a tenant keeps
     * those as two liquid accounts) is offered for the direction it moved
     * money on net, and an entry that nets to zero — a transfer whose two
     * legs are both liquid — is offered for neither: no single bank line is
     * that entry, and the two lines the two banks report are each their own
     * movement. */
    const net = debit - credit
    if (net === 0) continue
    out.push({
      id: row.id,
      kind: 'journal_entry',
      code: row.code,
      label: row.narration,
      onDate: String(row.entry_date),
      amountHalalas: net,
      reference: row.ref,
    })
  }

  return out
}

interface Suggestion {
  id: string
  kind: Exclude<BankMatchKind, 'none'>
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

/** The suggestions for one line, best first. Pure over the candidate set. */
function suggestFor(line: StatementRow, candidates: readonly Candidate[]): Suggestion[] {
  const lineAmount = count(line.amountHalalas)
  const wantsMoneyIn = line.direction === 'credit'
  const scored: Suggestion[] = []

  for (const candidate of candidates) {
    /* Direction, read off the one signed convention every candidate carries. */
    if (candidate.amountHalalas > 0 !== wantsMoneyIn) continue
    const magnitude = Math.abs(candidate.amountHalalas)

    const judged = scoreBankMatch({
      lineAmountHalalas: lineAmount,
      lineDate: String(line.statementDate),
      lineReference: line.reference,
      candidateAmountHalalas: magnitude,
      candidateDate: candidate.onDate,
      candidateReference: candidate.reference,
    })
    if (!judged.suggestable) continue
    scored.push({
      id: candidate.id,
      kind: candidate.kind,
      code: candidate.code,
      label: candidate.label,
      onDate: candidate.onDate,
      amountHalalas: magnitude,
      amount: formatSar(magnitude),
      reference: candidate.reference,
      score: judged.score,
      confidence: judged.confidence,
      reasons: [...judged.reasons],
      amountDeltaHalalas: judged.amountDeltaHalalas,
      dayGap: judged.dayGap,
    })
  }

  return scored.sort(compareBankMatches).slice(0, MATCH_QUEUE_SUGGESTION_LIMIT)
}

/* ---------------------------------------------------------------- the work */

async function loadStatement(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<StatementRow> {
  const row = await repo.findLine(tx, id, options.forUpdate ?? false)
  if (!row) throw notFound('Bank statement line')
  return row
}

type MatchTarget = { receiptId?: string; accountPaymentId?: string; journalEntryId?: string }

/** The book entry a match names must be one this tenant has, and must be a
 *  kind that can be matched at all.
 *
 *  The composite foreign keys (`drizzle/0137` for the receipt, `drizzle/0159`
 *  for the other two) already make a cross-tenant match impossible at the
 *  database level — the organization is part of every key — so this check is
 *  not what keeps tenants apart. What it adds is the *message*: a row RLS
 *  hides reads as a 404 naming the kind, rather than as a foreign-key
 *  violation naming a constraint. And for a journal entry it adds the one rule
 *  a foreign key cannot express: it must be **posted**. A draft entry has
 *  moved nothing, so reconciling a bank line to it would assert that money the
 *  books have not recognised is sitting in the bank.
 */
async function assertMatchTarget(tx: Tx, input: MatchTarget): Promise<void> {
  if (input.receiptId) {
    if (!(await repo.receiptExists(tx, input.receiptId))) throw notFound('Receipt')
  }
  if (input.accountPaymentId) {
    const row = await repo.findPayment(tx, input.accountPaymentId)
    if (!row) throw notFound('Payment')
    if (!LIVE_PAYMENT_STATES.includes(row.state as (typeof LIVE_PAYMENT_STATES)[number])) {
      throw ruleViolated(
        'Only a payment whose money has moved can be reconciled to a bank line. A draft, cancelled or rejected payment has moved none.',
        'accountPaymentId',
      )
    }
    /* And the money has to be on a liquid account, not waiting on an
     * outstanding one. A payment taken by a method that does not clear
     * immediately posts to the organization's outstanding receipts/payments
     * account and stays `in_process` until the bank clears it
     * (`accounting/payment-methods.ts`): its posting moved no bank balance, so
     * flagging a statement line against it would report the line settled while
     * the books still showed the money in transit. The settlement entry that
     * would move it from the outstanding account to the bank is not built
     * yet — the open questions are written up in
     * `docs/finance/outstanding-clearing.md` — so the refusal says what is
     * true rather than stamping the line. */
    const net = await repo.paymentCashNet(tx, input.accountPaymentId)
    if (net === 0) {
      throw ruleViolated(
        "That payment's money is not on a bank or cash account yet, so no bank line can be reconciled to it. A payment taken by a method that does not clear immediately posts to the outstanding receipts or payments account and waits there until the bank clears it; reconcile the line to the entry that moves it onto the bank account.",
        'accountPaymentId',
      )
    }
  }
  if (input.journalEntryId) {
    const row = await repo.findJournalEntry(tx, input.journalEntryId)
    if (!row) throw notFound('Journal entry')
    if (row.status !== 'posted') {
      throw ruleViolated(
        'Only a posted journal entry can be reconciled to a bank line. A draft entry has moved no money.',
        'journalEntryId',
      )
    }
    /* And it must not be a payment's own posting. `recordAccountPayment`
     * stores the entry it posted in `account_payments.move_id`, so one
     * movement would otherwise be matchable twice — once as the payment, once
     * as its entry — and settle two bank lines. The payment is the row an
     * accountant recognises, so that is the one kind offered; naming its entry
     * is refused and says which payment to use instead. */
    if (await repo.isPaymentPosting(tx, input.journalEntryId)) {
      throw ruleViolated(
        'That journal entry is a payment\u2019s own posting, so it is reconciled as that payment and not as an entry. Match the line to the payment itself — the two are one movement, and matching both would settle two bank lines from one.',
        'journalEntryId',
      )
    }
  }
}

/** The same book entry cannot settle two statement lines.
 *
 *  Two halves, because one of them cannot be done in application code alone.
 *
 *  **A shared lock, taken before the read.** The handler holds its own
 *  statement line `FOR UPDATE`, which stops two requests from matching *that
 *  line* twice — and does nothing about two requests matching two *different*
 *  lines to the same payment. Under READ COMMITTED neither transaction can see
 *  the other's uncommitted row, so both read "not used yet" and both commit.
 *  The thing they contend for is the book entry, so that is what is locked: an
 *  advisory lock on the target id, held to the end of the transaction, in the
 *  style `accounting/periods.ts` uses for the period gate. The organization is
 *  part of the key, so two tenants never queue behind each other.
 *
 *  **And a unique index behind it** (`drizzle/0160`), because an advisory lock
 *  is a convention: it only works while every writer takes it, and a future
 *  route that forgets would walk straight past. The three partial indexes cost
 *  nothing on the overwhelming majority of rows, which leave all three columns
 *  null. A violation comes back as this same 409 rather than as a constraint
 *  name.
 *
 *  **A payment and its posting are one movement**, so the check for a payment
 *  also looks at `matched_journal_entry_id` for that payment's `move_id`: the
 *  two columns are two spellings of the same settlement.
 */
async function assertNotAlreadyUsed(tx: Tx, input: MatchTarget): Promise<void> {
  const target = input.receiptId ?? input.accountPaymentId ?? input.journalEntryId
  if (!target) return

  await repo.lockMatchTarget(tx, target)

  const used = input.receiptId
    ? await repo.isTargetMatched(tx, { receiptId: input.receiptId })
    : input.accountPaymentId
      ? await repo.isTargetMatched(tx, {
          accountPaymentId: input.accountPaymentId,
          moveId: (await repo.findPayment(tx, input.accountPaymentId))?.moveId ?? null,
        })
      : await repo.isTargetMatched(tx, { journalEntryId: target })
  if (used) throw conflict('That book entry is already reconciled to another statement line.')
}

/** A unique-index violation from `drizzle/0160` as the same 409 the read-side
 *  check raises. The index is the backstop for two concurrent matches that the
 *  advisory lock did not serialize; the person's answer is identical either
 *  way, so the wording is. */
function asMatchConflict(error: unknown): unknown {
  /* The driver error arrives wrapped — drizzle re-throws it with the original
   * as `cause` — which is why `app.ts` walks the chain too rather than reading
   * `error.code` off the top. */
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const driver = current as { code?: string; constraint_name?: string; constraint?: string; cause?: unknown }
    const name = driver.constraint_name ?? driver.constraint ?? ''
    if (driver.code === '23505' && name.startsWith('bank_statements_matched_')) {
      return conflict('That book entry is already reconciled to another statement line.')
    }
    current = driver.cause
  }
  return error
}
/* ============================================================ use cases */

/** Whether row-level security shows this principal every statement line of the
 *  organization. The scopes named are the ones `r_branch` lets through
 *  (`drizzle/0005`); any other is confined to a branch, and a scope added
 *  later is taken for confined until somebody says otherwise here. */
function seesEveryLine(principal: Principal): boolean {
  return principal.scope === 'all' || principal.scope === 'org' || principal.scope === 'platform'
}

/** Per-account figures and their totals, summed in SQL over every statement
 *  line the tenant holds. An account's **balance** is reported only once it
 *  has an opening balance (`setOpeningBalance`): before that the three
 *  balance fields are null, because an imported statement says how an
 *  account moved and never what it held. A reader who does not see every
 *  branch is told the balance is withheld (`seesEveryLine`). The totals cover
 *  lines only — a sum of balances would leave out every account without an
 *  opening balance and read low by exactly those. */
export async function accountSummary(tx: Tx, principal: Principal) {
  const accounts: AccountSummaryRow[] = await repo.summariseAccounts(tx, principal.orgId, {
    everyLine: seesEveryLine(principal),
  })
  const total = (pick: (row: AccountSummaryRow) => number) => accounts.reduce((sum, row) => sum + pick(row), 0)
  return {
    accounts,
    mayRecordOpeningBalance: seesEveryLine(principal),
    totals: {
      accountCount: accounts.length,
      lineCount: total((r) => r.lineCount),
      matchedCount: total((r) => r.matchedCount),
      unmatchedCount: total((r) => r.unmatchedCount),
      creditHalalas: total((r) => r.creditHalalas),
      debitHalalas: total((r) => r.debitHalalas),
      netMovementHalalas: total((r) => r.netMovementHalalas),
      matchedNetMovementHalalas: total((r) => r.matchedNetMovementHalalas),
      unmatchedNetMovementHalalas: total((r) => r.unmatchedNetMovementHalalas),
    },
  }
}

/* ------------------------------------------------------- the opening balance */

/** Records or replaces the opening balance of one bank account (FI6), and
 *  returns the account as the summary reports it from now on.
 *
 *  One balance per account label. A label that has none is created by
 *  recording it — a new account gets its opening balance before its first
 *  statement is imported — and recording again replaces the figure and the
 *  day. The audit trail keeps the figure that was replaced: a balance that
 *  moves after a reconciliation was run against it is the first thing an
 *  auditor asks about. So the row is read and written under one lock on the
 *  account: two people changing it at once go one after the other, and each
 *  entry names the figure it really replaced.
 *
 *  Nothing is posted. This is the bank's own figure, entered by the
 *  accountant from the bank statement; the ledger has its own opening
 *  balances (`routes/opening-balances.ts`).
 *
 *  A writer confined to a branch is refused: the figure is not theirs to
 *  read, so recording one would replace a balance they cannot see.
 *
 *  The route has checked `accounting:e` and the contract has validated
 *  `input` (`bankAccountOpeningBalance`). */
export async function setOpeningBalance(
  tx: Tx,
  principal: Principal,
  input: BankAccountOpeningBalance,
  meta: AuditMeta = {},
): Promise<AccountSummaryRow> {
  const { account, openingBalanceHalalas, asOf } = input
  if (!seesEveryLine(principal)) {
    throw forbidden('Only an account with access to all branches can record a bank opening balance.', { en: 'Only an account with access to all branches can record a bank opening balance.', ar: 'لا يسجّل الرصيد الافتتاحي للبنك إلا حساب يطّلع على جميع الفروع.' })
  }
  /* Before the read: a figure read ahead of the lock can be replaced while
   * this transaction waits, and the audit entry would name the wrong one. */
  await repo.lockOpeningBalance(tx, principal.orgId, account)
  const existing = await repo.findBankAccount(tx, principal.orgId, account)

  const written = await repo.upsertOpeningBalance(tx, {
    id: existing?.id ?? ulid(),
    orgId: principal.orgId,
    account,
    openingBalanceHalalas,
    openingAsOf: asOf,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!written) throw notFound('Bank account')

  await writeAudit(tx, {
    actor: principal,
    action: written.created ? 'create' : 'update',
    entity: 'bank_account',
    entityId: written.id,
    ...(existing
      ? { before: { openingBalanceHalalas: Number(existing.openingBalanceHalalas), openingAsOf: existing.openingAsOf } }
      : {}),
    after: { account, openingBalanceHalalas, openingAsOf: asOf },
    reason: written.created
      ? `bank account ${account} opening balance recorded`
      : `bank account ${account} opening balance replaced`,
    ...meta,
  })

  /* Read back through the same query the screen reads, so what the route
   * returns is what the screen will show. */
  const summary = await repo.summariseAccounts(tx, principal.orgId, { everyLine: seesEveryLine(principal) })
  const row = summary.find((candidate) => candidate.account === account)
  if (!row) throw new Error(`bank account ${account}: not in its own organization's summary after recording`)
  return row
}

export interface StatementImportResult {
  status: 200 | 201 | 422
  body: { dryRun: boolean; rows: number; valid: number; imported: number; errors: ImportRowError[] }
}

/** Judges the CSV, then (unless `dryRun`) writes every line or none.
 *  200 for a dry run, 422 when any row is refused, 201 once written. */
export async function importStatement(
  tx: Tx,
  principal: Principal,
  input: { csv: string; fallbackAccount: string | null; dryRun: boolean },
  meta: AuditMeta,
): Promise<StatementImportResult> {
  const { valid, errors } = await judge(tx, input.csv, input.fallbackAccount)
  const judged = { rows: valid.length + errors.length, valid: valid.length, imported: 0, errors }

  if (input.dryRun) return { status: 200, body: { dryRun: true, ...judged } }
  if (errors.length > 0) return { status: 422, body: { dryRun: false, ...judged } }
  if (valid.length === 0) {
    throw badRequest('The file has a header and no statement lines.', 'csv')
  }

  await repo.insertLines(
    tx,
    valid.map((row) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      statementDate: row.statementDate,
      description: row.description,
      reference: row.reference,
      bankAccount: row.bankAccount,
      amountHalalas: row.amountHalalas,
      direction: row.direction,
      matched: false,
      matchedReceiptId: null,
      matchedAccountPaymentId: null,
      matchedJournalEntryId: null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'bank_statement',
    entityId: null,
    after: { imported: valid.length, bankAccount: input.fallbackAccount },
    reason: 'bank statement imported from CSV',
    ...meta,
  })

  return {
    status: 201,
    body: { dryRun: false, rows: valid.length, valid: valid.length, imported: valid.length, errors: [] },
  }
}

/** A live bank feed. There is no provider yet (register row G-21), so the port
 *  raises `GovAccessNotConfigured` and this answers 503 in both languages. */
export async function syncFeed() {
  try {
    const provider = bankFeedProvider()
    /* Unreachable while no adapter is registered. It is written out rather
     * than left as a comment so the shape the port promises is exercised by
     * the type checker, and the day an adapter exists this already calls it. */
    return { accounts: await provider.listAccounts() }
  } catch (cause) {
    if (cause instanceof GovAccessNotConfigured) {
      throw externalDependencyUnavailable(cause.messageEn, {
        en: cause.messageEn,
        ar: cause.messageAr,
      })
    }
    throw cause
  }
}

/** The unmatched lines, newest first, each with its ranked suggestions.
 *
 *  Every figure in `totals` is over **every** line in the tenant, not a sum of
 *  the page (§A10). The suggestion count is over the lines returned, and says
 *  so by name. */
export async function matchQueue(tx: Tx) {
  const totals = await repo.queueTotals(tx)

  /* Newest first, which is the order `registry.ts` gives the `bankStatements`
   * collection and therefore the order the screen's board draws. The two reads
   * have to agree: the board shows one page of 25 and this window is 100, so
   * while they are sorted the same way every line a reader can select is
   * inside the window and carries its suggestions. Sorted opposite ways, an
   * import of more than 125 open lines put the board's newest 25 and this
   * window's oldest 100 in disjoint sets, and every selectable line came back
   * with nothing ranked for it. */
  const open = await repo.listOpenLines(tx, MATCH_QUEUE_LINE_LIMIT)

  const candidates = open.length > 0 ? await loadCandidates(tx) : []
  const rows = open.map((line) => ({
    _id: line.id,
    statementDate: String(line.statementDate),
    description: line.description,
    reference: line.reference ?? null,
    bankAccount: line.bankAccount ?? null,
    amountHalalas: count(line.amountHalalas),
    amount: formatSar(count(line.amountHalalas)),
    direction: line.direction,
    suggestions: suggestFor(line, candidates),
  }))

  const openCredit = Number(totals?.open_credit ?? 0)
  const openDebit = Number(totals?.open_debit ?? 0)
  return {
    /* The ranking's own floor and the candidate ceiling travel with the
     * answer, so a screen explains what it is showing without keeping its own
     * copy of either number. */
    minScore: BANK_MATCH_MIN_SCORE,
    suggestionLimit: MATCH_QUEUE_SUGGESTION_LIMIT,
    totals: {
      openCount: Number(totals?.open_count ?? 0),
      matchedCount: Number(totals?.matched_count ?? 0),
      openCreditHalalas: openCredit,
      openCredit: formatSar(openCredit),
      openDebitHalalas: openDebit,
      openDebit: formatSar(openDebit),
    },
    /* Of the lines returned — named as such so it cannot read as a figure
     * about the whole organization. */
    linesWithSuggestions: rows.filter((row) => row.suggestions.length > 0).length,
    truncated: open.length === MATCH_QUEUE_LINE_LIMIT,
    rows,
  }
}

/** Reconciles one statement line to one book entry. Returns the line as it now
 *  stands; a line that is already matched comes back unchanged (idempotent),
 *  so a retried request after a dropped response settles to the same state. */
export async function matchLine(
  tx: Tx,
  principal: Principal,
  id: string,
  input: MatchTarget,
  meta: AuditMeta,
): Promise<StatementRow> {
  /* Locked for the transaction so two concurrent matches cannot both pass the
   * "not yet matched" check. */
  const line = await loadStatement(tx, id, { forUpdate: true })
  if (line.matched) return line

  await assertMatchTarget(tx, input)
  await assertNotAlreadyUsed(tx, input)

  /* A reconciliation flag only — no journal entry (see the header). This holds
   * for all three kinds: each book entry's own posting already moved its cash
   * account when it happened, and a journal entry a line may be matched to is
   * posted by definition. */
  const updated = await repo
    .markMatched(tx, line.id, line.version, {
      matchedReceiptId: input.receiptId ?? null,
      matchedAccountPaymentId: input.accountPaymentId ?? null,
      matchedJournalEntryId: input.journalEntryId ?? null,
      updatedBy: principal.userId,
    })
    .catch((error: unknown) => {
      throw asMatchConflict(error)
    })
  if (!updated) throw notFound('Bank statement line')

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'bank_statement',
    entityId: line.id,
    before: {
      matched: line.matched,
      matchedReceiptId: line.matchedReceiptId,
      matchedAccountPaymentId: line.matchedAccountPaymentId,
      matchedJournalEntryId: line.matchedJournalEntryId,
    },
    after: {
      matched: true,
      matchedReceiptId: updated.matchedReceiptId,
      matchedAccountPaymentId: updated.matchedAccountPaymentId,
      matchedJournalEntryId: updated.matchedJournalEntryId,
    },
    reason: 'reconciled to book entry',
    ...meta,
  })

  return updated
}
