/** Bank reconciliation: importing the bank side, ranking the matches, and the
 *  one write that records one.
 *
 *   - POST /bank-statements/import      a statement, as a CSV   accounting:c
 *   - POST /bank-statements/sync        a live feed → 503        accounting:c
 *   - GET  /bank-statements/match-queue unmatched + suggestions  accounting:v
 *   - POST /bank-statements/:id/match   record one match         accounting:e
 *
 *  The `bankStatements` collection is read-only through the generic router
 *  (registry.ts). These four are the writes and the one read a page of rows
 *  cannot produce, and they live here because each is more than a column
 *  write.
 *
 *  **Matching posts nothing to the general ledger, on purpose.** A match is a
 *  reconciliation fact — "this bank line is that book entry" — not a new
 *  economic event, and every kind of entry a line may be matched to has
 *  already moved its own cash account:
 *
 *   - a receipt's payment debited cash when it was taken (`routes/invoices.ts`);
 *   - an `account_payments` payment is posted by `accounting/payment.ts` when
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
 *
 *  All of these are grants the **accountant** holds (`accounting: vcedax` in
 *  the generated matrix) and the **owner** does not (`vax`). That is deliberate
 *  and is not new: the owner has never been able to reconcile a line either,
 *  because `accounting:e` is the gate the action has always used. Bank
 *  reconciliation is bookkeeping, and no permission module id was added or
 *  moved for this phase — the RBAC matrix is generated and parity-tested.
 */
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  bankAccountSummary,
  BANK_STATEMENT_IMPORT_SPEC,
  CsvParseError,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  bankStatementImportRequest,
  bankStatementMatch,
  checkImportHeaders,
  formatSar,
  parseCsv,
  validateImportRow,
  type BankMatchKind,
  type BankStatementDirection,
  type ImportRowError,
} from '@salis/contract'
import { BANK_MATCH_MIN_SCORE, compareBankMatches, scoreBankMatch } from '@salis/contract/rules'
import { ulid } from 'ulid'
import { writeAudit } from '../audit/audit'
import { accountPayments, bankStatements, journalEntries, receipts } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import {
  badRequest,
  conflict,
  externalDependencyUnavailable,
  notFound,
  ruleViolated,
} from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { GovAccessNotConfigured } from '../gov/ports/document-verifier'
import { bankFeedProvider } from '../gov/ports/bank-feed'
import { count } from '../present'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'accounting'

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

function statementDef() {
  const def = collectionByKey('bankStatements')
  if (!def) throw new Error('collection "bankStatements" is not registered')
  return def
}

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
  if (dates.length > 0) {
    const existing = await tx
      .select({
        bankAccount: bankStatements.bankAccount,
        statementDate: bankStatements.statementDate,
        amountHalalas: bankStatements.amountHalalas,
        direction: bankStatements.direction,
        reference: bankStatements.reference,
        description: bankStatements.description,
      })
      .from(bankStatements)
      .where(and(inArray(bankStatements.statementDate, dates), isNull(bankStatements.deletedAt)))
    for (const row of existing) {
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

type StatementRow = typeof bankStatements.$inferSelect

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

  const receiptRows = await tx
    .select({
      id: receipts.id,
      code: receipts.code,
      customerName: receipts.customerName,
      invoiceCode: receipts.invoiceCode,
      receiptDate: receipts.receiptDate,
      amountHalalas: receipts.amountHalalas,
    })
    .from(receipts)
    .where(
      and(
        isNull(receipts.deletedAt),
        sql`not exists (
          select 1 from bank_statements bs
           where bs.deleted_at is null
             and bs.matched_receipt_id = ${receipts.id}
        )`,
      ),
    )
    .orderBy(asc(receipts.receiptDate))
    .limit(CANDIDATE_LIMIT)
  for (const row of receiptRows) {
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
  const paymentRows = (await tx.execute(sql`
    select p.id             as id,
           p.payment_type   as payment_type,
           p.payment_date   as payment_date,
           p.reference      as reference,
           p.memo           as memo,
           pa.name          as partner_name,
           coalesce(sum(jl.debit_halalas), 0)::bigint   as debit_halalas,
           coalesce(sum(jl.credit_halalas), 0)::bigint  as credit_halalas
      from account_payments p
      join journal_entries  je on je.org_id = p.org_id  and je.id = p.move_id
                              and je.deleted_at is null and je.status = 'posted'
      join journal_lines    jl on jl.org_id = je.org_id and jl.journal_entry_id = je.id
      join chart_of_accounts a on a.org_id  = jl.org_id and a.id = jl.account_id
                              and a.account_type = 'asset_cash'
      left join partners    pa on pa.org_id = p.org_id  and pa.id = p.partner_id
     where p.deleted_at is null
       and p.state in (${sql.join(
         LIVE_PAYMENT_STATES.map((state) => sql`${state}`),
         sql`, `,
       )})
       and not exists (
         select 1 from bank_statements bs
          where bs.deleted_at is null
            and (bs.matched_account_payment_id = p.id or bs.matched_journal_entry_id = p.move_id)
       )
     group by p.id, p.payment_type, p.payment_date, p.reference, p.memo, pa.name
     order by p.payment_date asc
     limit ${CANDIDATE_LIMIT}
  `)) as unknown as {
    id: string
    payment_type: string
    payment_date: string
    reference: string | null
    memo: string | null
    partner_name: string | null
    debit_halalas: string | number
    credit_halalas: string | number
  }[]
  for (const row of paymentRows) {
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
  const entryRows = (await tx.execute(sql`
    select je.id                                        as id,
           je.code                                      as code,
           je.entry_date                                as entry_date,
           je.ref                                       as ref,
           coalesce(je.narration, je.code)              as narration,
           coalesce(sum(jl.debit_halalas), 0)::bigint   as debit_halalas,
           coalesce(sum(jl.credit_halalas), 0)::bigint  as credit_halalas
      from journal_entries je
      join journal_lines      jl on jl.org_id = je.org_id and jl.journal_entry_id = je.id
      join chart_of_accounts  a  on a.org_id  = jl.org_id and a.id = jl.account_id
     where je.deleted_at is null
       and je.status = 'posted'
       and a.account_type = 'asset_cash'
       and not exists (
         select 1 from account_payments p
          where p.org_id = je.org_id and p.move_id = je.id and p.deleted_at is null
       )
       and not exists (
         select 1 from bank_statements bs
          where bs.deleted_at is null and bs.matched_journal_entry_id = je.id
       )
     group by je.id, je.code, je.entry_date, je.ref, je.narration
     order by je.entry_date asc
     limit ${CANDIDATE_LIMIT}
  `)) as unknown as {
    id: string
    code: string
    entry_date: string
    ref: string | null
    narration: string
    debit_halalas: string | number
    credit_halalas: string | number
  }[]
  for (const row of entryRows) {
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

async function loadStatement(
  tx: Tx,
  id: string,
  options: { forUpdate?: boolean } = {},
): Promise<StatementRow> {
  const base = tx
    .select()
    .from(bankStatements)
    .where(and(eq(bankStatements.id, id), isNull(bankStatements.deletedAt)))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Bank statement line')
  return row
}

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
async function assertMatchTarget(
  tx: Tx,
  input: { receiptId?: string; accountPaymentId?: string; journalEntryId?: string },
): Promise<void> {
  if (input.receiptId) {
    const [row] = await tx
      .select({ id: receipts.id })
      .from(receipts)
      .where(and(eq(receipts.id, input.receiptId), isNull(receipts.deletedAt)))
      .limit(1)
    if (!row) throw notFound('Receipt')
  }
  if (input.accountPaymentId) {
    const [row] = await tx
      .select({ id: accountPayments.id, state: accountPayments.state })
      .from(accountPayments)
      .where(and(eq(accountPayments.id, input.accountPaymentId), isNull(accountPayments.deletedAt)))
      .limit(1)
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
    const [cash] = (await tx.execute(sql`
      select coalesce(sum(jl.debit_halalas), 0)::bigint  as debit_halalas,
             coalesce(sum(jl.credit_halalas), 0)::bigint as credit_halalas
        from account_payments p
        join journal_entries  je on je.org_id = p.org_id  and je.id = p.move_id
                                and je.deleted_at is null and je.status = 'posted'
        join journal_lines    jl on jl.org_id = je.org_id and jl.journal_entry_id = je.id
        join chart_of_accounts a on a.org_id  = jl.org_id and a.id = jl.account_id
                                and a.account_type = 'asset_cash'
       where p.id = ${input.accountPaymentId} and p.deleted_at is null
    `)) as unknown as { debit_halalas: string | number; credit_halalas: string | number }[]
    const net = Number(cash?.debit_halalas ?? 0) - Number(cash?.credit_halalas ?? 0)
    if (net === 0) {
      throw ruleViolated(
        "That payment's money is not on a bank or cash account yet, so no bank line can be reconciled to it. A payment taken by a method that does not clear immediately posts to the outstanding receipts or payments account and waits there until the bank clears it; reconcile the line to the entry that moves it onto the bank account.",
        'accountPaymentId',
      )
    }
  }
  if (input.journalEntryId) {
    const [row] = await tx
      .select({ id: journalEntries.id, status: journalEntries.status })
      .from(journalEntries)
      .where(and(eq(journalEntries.id, input.journalEntryId), isNull(journalEntries.deletedAt)))
      .limit(1)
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
    const [backing] = await tx
      .select({ id: accountPayments.id })
      .from(accountPayments)
      .where(and(eq(accountPayments.moveId, input.journalEntryId), isNull(accountPayments.deletedAt)))
      .limit(1)
    if (backing) {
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
async function assertNotAlreadyUsed(
  tx: Tx,
  input: { receiptId?: string; accountPaymentId?: string; journalEntryId?: string },
): Promise<void> {
  const target = input.receiptId ?? input.accountPaymentId ?? input.journalEntryId
  if (!target) return

  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(app_org() || ':bank-match:' || ${target}))`)

  if (input.receiptId) {
    const [clash] = await tx
      .select({ id: bankStatements.id })
      .from(bankStatements)
      .where(and(eq(bankStatements.matchedReceiptId, input.receiptId), isNull(bankStatements.deletedAt)))
      .limit(1)
    if (clash) throw conflict('That book entry is already reconciled to another statement line.')
    return
  }

  if (input.accountPaymentId) {
    const [payment] = await tx
      .select({ moveId: accountPayments.moveId })
      .from(accountPayments)
      .where(and(eq(accountPayments.id, input.accountPaymentId), isNull(accountPayments.deletedAt)))
      .limit(1)
    const [clash] = await tx
      .select({ id: bankStatements.id })
      .from(bankStatements)
      .where(
        and(
          isNull(bankStatements.deletedAt),
          payment?.moveId
            ? or(
                eq(bankStatements.matchedAccountPaymentId, input.accountPaymentId),
                eq(bankStatements.matchedJournalEntryId, payment.moveId),
              )
            : eq(bankStatements.matchedAccountPaymentId, input.accountPaymentId),
        ),
      )
      .limit(1)
    if (clash) throw conflict('That book entry is already reconciled to another statement line.')
    return
  }

  if (input.journalEntryId) {
    const [clash] = await tx
      .select({ id: bankStatements.id })
      .from(bankStatements)
      .where(and(eq(bankStatements.matchedJournalEntryId, input.journalEntryId), isNull(bankStatements.deletedAt)))
      .limit(1)
    if (clash) throw conflict('That book entry is already reconciled to another statement line.')
  }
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

export function registerBankRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ---------------------------------------------------------- the summary */

  /** `GET /accounting/bank-accounts/summary`
   *
   *  The per-account directory for `Bank Account Management` (F-154), summed
   *  in SQL over every statement line the caller's tenant holds — never a
   *  browser sum over a page of rows. Movement is signed in integer halalas
   *  (credits add, debits subtract); the reconciled and unreconciled halves
   *  are reported separately so a page can show both without deriving one
   *  from the other. No **available balance** is claimed: an imported
   *  statement has no verified opening balance, so the aggregate stops at
   *  net movement and names that boundary in the screen copy. */
  app.get('/accounting/bank-accounts/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const grouped = await withTenant(deps.db, principal, (tx) =>
      tx.execute<{
        account: string | null
        lineCount: number
        matchedCount: number
        unmatchedCount: number
        creditHalalas: number
        debitHalalas: number
        netMovementHalalas: number
        matchedNetMovementHalalas: number
        unmatchedNetMovementHalalas: number
        lastStatementDate: string
      }>(sql`
        select
          bank_account as account,
          count(*)::int as "lineCount",
          count(*) filter (where matched)::int as "matchedCount",
          count(*) filter (where not matched)::int as "unmatchedCount",
          coalesce(sum(amount_halalas) filter (where direction = 'credit'), 0)::int as "creditHalalas",
          coalesce(sum(amount_halalas) filter (where direction = 'debit'), 0)::int as "debitHalalas",
          coalesce(sum(
            case when direction = 'credit' then amount_halalas else -amount_halalas end
          ), 0)::int as "netMovementHalalas",
          coalesce(sum(
            case when direction = 'credit' and matched then amount_halalas
                 when direction = 'debit' and matched then -amount_halalas
                 else 0 end
          ), 0)::int as "matchedNetMovementHalalas",
          coalesce(sum(
            case when direction = 'credit' and not matched then amount_halalas
                 when direction = 'debit' and not matched then -amount_halalas
                 else 0 end
          ), 0)::int as "unmatchedNetMovementHalalas",
          max(statement_date)::text as "lastStatementDate"
        from bank_statements
        where org_id = ${principal.orgId} and deleted_at is null
        group by bank_account
        order by bank_account nulls first
      `),
    )
    const accounts = [...grouped]
    const total = (pick: (row: (typeof accounts)[number]) => number) =>
      accounts.reduce((sum, row) => sum + pick(row), 0)
    return bankAccountSummary.parse({
      accounts,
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
    })
  })

  /* ------------------------------------------------------------- import */

  /** `POST /bank-statements/import?dryRun=true`
   *
   *  The statement, as the bank exported it and the accountant remapped it.
   *  All-or-nothing: the file is judged first and a single bad row refuses the
   *  whole import (422) without writing a line.
   *
   *  `dryRun` validates and reports, writing nothing — which is how the screen
   *  shows what a file would do before it does it. A dry run needs only
   *  `accounting:v`, because it changes nothing and reading a file the user
   *  already has is not a write.
   *
   *  JSON-escaping can roughly double a CSV's length, so the body ceiling sits
   *  above the character limit the contract enforces on the CSV itself — the
   *  same reasoning as `routes/data-import.ts`.
   */
  app.post('/bank-statements/import', { bodyLimit: IMPORT_MAX_CHARS * 3 }, async (request, reply) => {
    const principal = principalOf(request)
    const dryRun = String((request.query as { dryRun?: string }).dryRun ?? 'false') === 'true'
    requirePermission(principal, MODULE, dryRun ? 'v' : 'c')

    const parsed = bankStatementImportRequest.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid import.', issue?.path.join('.'))
    }
    const fallbackAccount =
      parsed.data.bankAccount && parsed.data.bankAccount !== '' ? parsed.data.bankAccount : null

    const result = await withTenant(deps.db, principal, async (tx) => {
      const { valid, errors } = await judge(tx, parsed.data.csv, fallbackAccount)

      if (dryRun) {
        return {
          status: 200,
          body: {
            dryRun: true,
            rows: valid.length + errors.length,
            valid: valid.length,
            imported: 0,
            errors,
          },
        }
      }

      if (errors.length > 0) {
        return {
          status: 422,
          body: {
            dryRun: false,
            rows: valid.length + errors.length,
            valid: valid.length,
            imported: 0,
            errors,
          },
        }
      }

      if (valid.length === 0) {
        throw badRequest('The file has a header and no statement lines.', 'csv')
      }

      await tx.insert(bankStatements).values(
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
        after: { imported: valid.length, bankAccount: fallbackAccount },
        reason: 'bank statement imported from CSV',
        ...metaOf(request),
      })

      return {
        status: 201,
        body: {
          dryRun: false,
          rows: valid.length,
          valid: valid.length,
          imported: valid.length,
          errors: [] as ImportRowError[],
        },
      }
    })

    reply.code(result.status)
    return result.body
  })

  /* --------------------------------------------------------------- sync */

  /** `POST /bank-statements/sync` — a live bank feed.
   *
   *  There is no provider. The port raises `GovAccessNotConfigured` and this
   *  answers 503 with the message in both languages, so the screen can say
   *  "not connected — import the CSV instead" rather than "this failed".
   *  Register row **G-21**; open questions in `docs/gov-access/bank-feed.md`.
   */
  app.post('/bank-statements/sync', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    try {
      const provider = bankFeedProvider()
      /* Unreachable while no adapter is registered. It is written out rather
       * than left as a comment so the shape the port promises is exercised by
       * the type checker, and the day an adapter exists this route already
       * calls it. */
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
  })

  /* -------------------------------------------------------- match queue */

  /** `GET /bank-statements/match-queue`
   *
   *  The unmatched lines, newest first, each with its ranked suggestions.
   *
   *  Every figure in `totals` is a server aggregate over **every** line in the
   *  caller's scope, not a sum of the page (§A10) — so the "still to
   *  reconcile" figure does not change when the page does. The suggestion
   *  counts are over the lines returned, and say so by name.
   */
  app.get('/bank-statements/match-queue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = (await tx.execute(sql`
        select count(*) filter (where matched = false)::int                        as open_count,
               count(*) filter (where matched = true)::int                         as matched_count,
               coalesce(sum(amount_halalas) filter
                 (where matched = false and direction = 'credit'), 0)::bigint      as open_credit,
               coalesce(sum(amount_halalas) filter
                 (where matched = false and direction = 'debit'), 0)::bigint       as open_debit
          from bank_statements
         where deleted_at is null
      `)) as unknown as {
        open_count: number
        matched_count: number
        open_credit: string | number
        open_debit: string | number
      }[]

      const open = await tx
        .select()
        .from(bankStatements)
        .where(and(eq(bankStatements.matched, false), isNull(bankStatements.deletedAt)))
        /* Newest first, which is the order `registry.ts` gives the
         * `bankStatements` collection and therefore the order the screen's
         * board draws. The two reads have to agree: the board shows one page
         * of 25 and this window is 100, so while they are sorted the same way
         * every line a reader can select is inside the window and carries its
         * suggestions. Sorted opposite ways, an import of more than 125 open
         * lines put the board's newest 25 and this window's oldest 100 in
         * disjoint sets, and every selectable line came back with nothing
         * ranked for it. */
        .orderBy(desc(bankStatements.statementDate), desc(bankStatements.id))
        .limit(MATCH_QUEUE_LINE_LIMIT)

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
         * answer, so a screen explains what it is showing without keeping its
         * own copy of either number. */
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
    })
  })

  /* -------------------------------------------------------------- match */

  app.post('/bank-statements/:id/match', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')

    const parsed = bankStatementMatch.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid match.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      /* Lock the line for the transaction so two concurrent matches cannot both
       * pass the "not yet matched" check. */
      const line = await loadStatement(tx, id, { forUpdate: true })

      /* Idempotent: a line already reconciled returns as-is rather than being
       * re-stamped or 409-ing. A replay is a no-op, so a retried request after a
       * dropped response settles to the same state. */
      if (line.matched) {
        return {
          status: 200,
          body: presentRow(statementDef(), principal, line as Record<string, unknown>),
        }
      }

      await assertMatchTarget(tx, parsed.data)
      await assertNotAlreadyUsed(tx, parsed.data)

      /* A reconciliation flag only — no journal entry (see the header). This
       * holds for all three kinds: each book entry's own posting already moved
       * its cash account when it happened, and a journal entry a line may be
       * matched to is posted by definition. */
      const write = () =>
        tx
          .update(bankStatements)
          .set({
            matched: true,
            matchedReceiptId: parsed.data.receiptId ?? null,
            matchedAccountPaymentId: parsed.data.accountPaymentId ?? null,
            matchedJournalEntryId: parsed.data.journalEntryId ?? null,
            matchedAt: sql`now()`,
            updatedBy: principal.userId,
          })
          .where(and(eq(bankStatements.id, line.id), eq(bankStatements.version, line.version)))
          .returning()
      const [updated] = await write().catch((error: unknown) => {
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
        ...metaOf(request),
      })

      return {
        status: 200,
        body: presentRow(statementDef(), principal, updated as Record<string, unknown>),
      }
    })

    reply.code(result.status)
    return result.body
  })
}
