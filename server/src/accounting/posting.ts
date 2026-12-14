/** Posting to the general ledger — the one place a business event becomes an
 *  accounting entry.
 *
 *  Before this module nothing in `server/src/routes` ever wrote to
 *  `journal_entries` or `chart_of_accounts`. The trial balance and the VAT
 *  return read rows that existed only because the seed put them there, so both
 *  reported on seed data rather than on trading activity, and a comment in
 *  `routes/finance-reports.ts` described the per-entry balance as "enforced by
 *  `checkJournalBalanced`" — which was true of no code path, because the rule
 *  takes lines and the schema had none.
 *
 *  Every posting goes through `postJournalEntry`. That is the point: one
 *  function means one place where the balance rule runs, one place where
 *  account balances move, and one place to read when a figure on a report
 *  looks wrong.
 */
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { checkJournalBalanced } from '@salis/contract/rules'
import {
  codeInGroupRange,
  computeResidual,
  isInvoiceMoveType,
  paymentStateOf,
  type AccountRole,
  type MoveType,
} from '@salis/contract'
import {
  accountGroups,
  chartOfAccounts,
  journalEntries,
  journalEntryPaymentState,
  journalLineReconcileState,
  journalLines,
} from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ruleViolated } from '../http/errors'
import { accountForRole, journalFor, resolveAccounts } from './accounts'
import { assertPeriodOpen } from './periods'
import { nextJournalSequenceCode, sequenceYearOf } from './journal-sequences'

/** Which side increases an account, by its class.
 *
 *  `chart_of_accounts.balance_halalas` holds a positive natural balance — the
 *  trial balance sums assets and expenses as debits and liabilities, equity and
 *  revenue as credits — so a posting moves a balance by the signed amount on
 *  its own natural side. Getting this backwards would not fail loudly; it would
 *  quietly produce a trial balance that still balances and is wrong, which is
 *  why it is stated once here rather than inline at each call site. */
const DEBIT_POSITIVE = new Set(['Assets', 'Expense'])

interface PostingAmounts {
  debitHalalas?: number
  creditHalalas?: number
  narration?: string | null
  /* Odoo `account.move.line` fields (finance F1-04, `drizzle/0150`). Written
   * once at insert, never updated. */
  /** The counterparty of an AR / AP line: the `partners` id (finance F1-05).
   *  Lines posted before F1-05 hold the `customers` / `suppliers` id, which
   *  readers resolve through `partners.customer_id` / `supplier_id`. */
  partnerId?: string | null
  /** The line's label, e.g. `Payment INV-2026-0142`. Data, not translated. */
  name?: string | null
  /** When the amount falls due (`YYYY-MM-DD`); the payment date for a payment. */
  dateMaturity?: string | null
  taxId?: string | null
  taxBaseLineId?: string | null
  /** The base line of a tax line, by its position in `PostingInput.lines`
   *  (as passed, before zero lines are dropped): the entry's first income line
   *  of that tax. Resolved to the inserted line's id; null when that line was
   *  a zero line and so never written. Ignored when `taxBaseLineId` is set. */
  taxBaseLineIndex?: number
  analyticDistribution?: Record<string, number> | null
  partId?: string | null
  quantity?: number | null
}

/** Which account a line posts to (finance F1-03):
 *
 *   - `{ role }` — the organization's default account for that role
 *     (`company_accounting_settings`). Every posting rule uses this.
 *   - `{ accountId }` — an account already known by id, e.g. a reversal that
 *     mirrors the lines of an earlier entry.
 *   - `{ accountCode }` — a code that comes from *data*, never a literal: the
 *     expense account a person chose on a supplier bill, and the Odoo import
 *     path (F1-08). `tests/no-hardcoded-account-codes.test.ts` keeps literals
 *     out of every posting caller. */
export type PostingLine = PostingAmounts &
  ({ role: AccountRole } | { accountId: string } | { accountCode: string })

export interface PostingInput {
  /** The journal it is posted in, by code: `INV`, `BILL`, `BNK1`, `MADA`,
   *  `MISC`, or `CSH1` for the posting branch's cash journal (`journalFor`).
   *  Its entries are numbered `INV/2026/00001` from that journal's sequence. */
  journal: string
  /** The journal by id, when the caller already resolved it (a payment's
   *  method line names its journal, finance F1-07). Wins over `journal`. */
  journalId?: string
  entryDate: string
  /** The business document this entry came from, e.g. `INV-2026-0142`. */
  ref: string | null
  narration: string
  /** What produced it (`invoice`, `payment`, `goods_receipt`) and that
   *  document's id, so a posting is traceable back to its event. Null on a
   *  manual journal entry, which is exactly what makes it manual: the column
   *  has always been nullable and `journal_entries_source_uniq` is partial on
   *  `source is not null`, so a sourceless entry is outside the one-posting-
   *  per-event rule rather than colliding with every other sourceless one. */
  source: string | null
  sourceId: string | null
  lines: readonly PostingLine[]
  /** Odoo's `move_type`; `'entry'` when omitted. An invoice or refund type
   *  also creates the entry's `journal_entry_payment_state` twin. */
  moveType?: MoveType
  /** The counterparty of the whole entry: the `partners` id (finance F1-05;
   *  see the line field above for entries posted before it). */
  partnerId?: string | null
  invoiceDate?: string | null
  invoiceDateDue?: string | null
  /** The entry this one reverses. Set on the reversal only, never on the original. */
  reversedEntryId?: string | null
  /** What the payment-state twin starts with, when it is not the sum of this
   *  entry's own receivable / payable lines — a vendor bill whose net was
   *  partly accrued by goods receipts posts only the remainder to payables
   *  but is owed in full. Defaults to that sum. */
  residualHalalas?: number
  /** True for an entry whose amounts belong to the organization and not to
   *  any one branch: the entry and its lines are written with a NULL
   *  `branch_id` rather than the poster's.
   *
   *  The year-end close is the one caller (finance F2-08). Its figures are
   *  summed over the whole organization's ledger, and `r_branch` reads a NULL
   *  branch as visible to every branch — exactly what `fiscal_periods` and
   *  `year_end_closes` already do for the same reason, and both say so in
   *  their own comments. Stamping such an entry with the closer's branch
   *  would attribute every branch's result to whichever branch the person
   *  closing happens to be assigned to (accounting authority is
   *  organization-wide even for a branch-assigned user), and a branch-scoped
   *  reader would then see one branch carrying the whole organization's close
   *  while the others show their revenue unclosed.
   *
   *  Not a general escape from branch attribution: an ordinary posting is a
   *  branch's business and is attributed to it. A caller setting this must be
   *  org-wide — the close route asserts that before it posts. */
  orgWide?: boolean
}

/** Posts one balanced journal entry and moves the account balances with it.
 *
 *  Returns the entry id. Throws `rule_violated` when the lines do not balance
 *  or name an account this organization does not have — both are programming
 *  errors rather than user errors, and both are worth failing the whole
 *  transaction for: a half-posted ledger is worse than an unposted one.
 */
export async function postJournalEntry(
  tx: Tx,
  principal: Principal,
  input: PostingInput,
): Promise<string> {
  const lines = input.lines
    .map((line, position) => ({
      ...line,
      position,
      debitHalalas: line.debitHalalas ?? 0,
      creditHalalas: line.creditHalalas ?? 0,
    }))
    /* A zero line is legitimate upstream — an invoice with no VAT, a fully
     * discounted line — and meaningless in the ledger. Dropping it here keeps
     * the callers free of `if (tax > 0)` noise, and keeps `checkJournalBalanced`
     * looking at the lines that actually exist. */
    .filter((line) => line.debitHalalas !== 0 || line.creditHalalas !== 0)

  /* The rule that had no caller. It requires at least two lines and equal
   * totals; both are exactly what a posting must satisfy. */
  const failure = checkJournalBalanced(lines)
  if (failure) throw ruleViolated(failure.message)

  /* Whether the ledger may still move on this date (finance F2-07). Here
   * rather than in each route for the reason this whole module exists: one
   * call site is the only way the rule stays true of routes written later, so
   * locking January stops an invoice, a payment, a supplier bill and an
   * expense dated in January, not only a manual entry.
   *
   * The `source` and the principal go in because the lock has exactly one
   * exemption — the year-end close (finance F2-08) — and both of its gates
   * are facts about the posting rather than about the month: which business
   * event it is, and whether the caller holds `accounting:a`. The exemption
   * is decided there, not here: this gateway must not know which sources are
   * special, or every route would be one amendment away from claiming it. */
  await assertPeriodOpen(tx, principal, {
    entryDate: input.entryDate,
    source: input.source ?? null,
  })

  const resolved = await resolveAccounts(tx, principal)
  const byJournalId = input.journalId
    ? Object.values(resolved.journals).find((j) => j.id === input.journalId && j.active)
    : undefined
  if (input.journalId && !byJournalId) throw ruleViolated('The payment journal is archived or not of this organization.')
  const journal = byJournalId ?? journalFor(resolved, input.journal, principal.branchId)

  /* Each line's account, by id where the role or the caller already knows it,
   * by code otherwise. A role with no account refuses the whole posting. */
  type Target = { by: 'id'; id: string } | { by: 'code'; code: string }
  const target: Target[] = lines.map((line): Target =>
    'role' in line
      ? { by: 'id', id: accountForRole(resolved, line.role).id }
      : 'accountId' in line
        ? { by: 'id', id: line.accountId }
        : { by: 'code', code: line.accountCode },
  )
  const ids = [...new Set(target.flatMap((t) => (t.by === 'id' ? [t.id] : [])))]
  const codes = [...new Set(target.flatMap((t) => (t.by === 'code' ? [t.code] : [])))]
  const accountColumns = {
    id: chartOfAccounts.id,
    code: chartOfAccounts.code,
    type: chartOfAccounts.type,
    balanceHalalas: chartOfAccounts.balanceHalalas,
    deprecated: chartOfAccounts.deprecated,
    reconcile: chartOfAccounts.reconcile,
  }
  /* One statement, ids and codes together, so the row locks are taken in one
   * pass (lock order: chart rows before the journal sequence row). */
  const accounts = await tx
    .select(accountColumns)
    .from(chartOfAccounts)
    .where(
      and(
        eq(chartOfAccounts.orgId, principal.orgId),
        isNull(chartOfAccounts.deletedAt),
        or(
          ids.length ? inArray(chartOfAccounts.id, ids) : undefined,
          codes.length ? inArray(chartOfAccounts.code, codes) : undefined,
        ),
      ),
    )
    .for('update')
  const byId = new Map(accounts.map((account) => [account.id, account]))
  const byCode = new Map(accounts.map((account) => [account.code, account]))

  /* An archived account (Odoo's "deprecated") keeps its history and takes no
   * new postings (finance F1-01). */
  const archived = accounts
    .filter((account) => account.deprecated && (ids.includes(account.id) || codes.includes(account.code)))
    .map((account) => account.code)
  if (archived.length) {
    throw ruleViolated(
      `Account ${archived.join(', ')} is archived and cannot be posted to. Restore it or post to another account.`,
    )
  }

  const missingIds = ids.filter((id) => !byId.has(id))
  if (missingIds.length) {
    throw ruleViolated(
      `The chart of accounts has no live account ${missingIds.join(', ')}. Check Accounting → Configuration → Default accounts.`,
    )
  }
  const missing = codes.filter((code) => !byCode.has(code))
  if (missing.length) {
    /* A code no account holds but an account group's range covers is an
     * attempt to post to a group heading, which Odoo does not allow either:
     * a group only sums the accounts inside it. Named, so the poster sees
     * which heading they hit rather than a bare "no account". */
    const groups = await tx
      .select({
        name: accountGroups.name,
        codePrefixStart: accountGroups.codePrefixStart,
        codePrefixEnd: accountGroups.codePrefixEnd,
      })
      .from(accountGroups)
      .where(isNull(accountGroups.deletedAt))
    for (const code of missing) {
      const group = groups.find((g) => codeInGroupRange(code, g.codePrefixStart, g.codePrefixEnd))
      if (group) {
        throw ruleViolated(
          `Code ${code} is inside the account group "${group.name}" (${group.codePrefixStart}–${group.codePrefixEnd}), not an account. Post to an account in that group.`,
        )
      }
    }
    throw ruleViolated(
      `The chart of accounts has no account ${missing.join(', ')}. The ledger cannot be posted to until it does.`,
    )
  }
  const accountOf = (index: number) => {
    const t = target[index]
    const account = !t ? undefined : t.by === 'id' ? byId.get(t.id) : byCode.get(t.code)
    if (!account) throw ruleViolated('A posting line names no account.')
    return account
  }

  const totalDebit = lines.reduce((sum, line) => sum + line.debitHalalas, 0)
  const totalCredit = lines.reduce((sum, line) => sum + line.creditHalalas, 0)

  /* Header first, as a draft, then the lines, then posted — in that order, and
   * the order matters. `drizzle/0106` makes a posted entry append-only in the
   * database: INSERT, UPDATE and DELETE of its lines are all refused, INSERT
   * included because a balanced pair of added lines would otherwise rewrite
   * what a posted entry reports while satisfying `journal_lines_balanced`.
   * Writing the header as `'posted'` up front would mean this function's own
   * line insert was the first thing the rule rejected. So the entry is a draft
   * while its lines are written and is marked posted last, inside the same
   * transaction: nothing outside it ever observes the draft, and the entry is
   * frozen from the moment it becomes visible as posted. */
  const moveType: MoveType = input.moveType ?? 'entry'
  const entryId = ulid()
  /* NULL for an organization-wide entry; see `orgWide` on `PostingInput`. */
  const entryBranchId = input.orgWide === true ? null : principal.branchId
  await tx.insert(journalEntries).values({
    id: entryId,
    orgId: principal.orgId,
    branchId: entryBranchId,
    journalId: journal.id,
    code: await nextJournalSequenceCode(tx, journal, sequenceYearOf(input.entryDate)),
    entryDate: input.entryDate,
    ref: input.ref,
    narration: input.narration,
    debitHalalas: totalDebit,
    creditHalalas: totalCredit,
    status: 'draft',
    source: input.source,
    sourceId: input.sourceId,
    moveType,
    partnerId: input.partnerId ?? null,
    invoiceDate: input.invoiceDate ?? null,
    invoiceDateDue: input.invoiceDateDue ?? null,
    reversedEntryId: input.reversedEntryId ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const written = lines.map((line, index) => {
    const account = accountOf(index)
    return { line, account, id: ulid(), index }
  })
  /* A tax line names its base line by position in the caller's list; the
   * kept lines have their ids by now, so the position resolves to one. */
  const idAtPosition = new Map(written.map(({ line, id }) => [line.position, id]))
  await tx.insert(journalLines).values(
    written.map(({ line, account, id, index }) => {
      return {
        id,
        orgId: principal.orgId,
        branchId: entryBranchId,
        journalEntryId: entryId,
        accountId: account.id,
        accountCode: account.code,
        debitHalalas: line.debitHalalas,
        creditHalalas: line.creditHalalas,
        narration: line.narration ?? null,
        sort: index,
        partnerId: line.partnerId ?? null,
        name: line.name ?? null,
        dateMaturity: line.dateMaturity ?? null,
        taxId: line.taxId ?? null,
        taxBaseLineId:
          line.taxBaseLineId ??
          (line.taxBaseLineIndex === undefined ? null : (idAtPosition.get(line.taxBaseLineIndex) ?? null)),
        analyticDistribution: line.analyticDistribution ?? null,
        partId: line.partId ?? null,
        lineQuantity: line.quantity ?? null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      }
    }),
  )

  /* The lines are in; the entry is final from here. `bump_version` takes the
   * row to version 2, which is correct — the database made a second write to
   * it — and no caller reads a journal entry's version. */
  await tx
    .update(journalEntries)
    .set({ status: 'posted', updatedBy: principal.userId })
    .where(eq(journalEntries.id, entryId))

  /* The twin rows (`drizzle/0150`): the mutable state Odoo keeps on the move
   * and on its lines, written beside the frozen rows so they never need an
   * UPDATE. A line on a reconcilable account (receivable, payable) starts
   * with its whole amount open; an invoice or refund entry starts with its
   * receivable / payable total open. Matching (F1-07) updates only these. */
  const reconcilable = written.filter(({ account }) => account.reconcile)
  if (reconcilable.length) {
    await tx.insert(journalLineReconcileState).values(
      reconcilable.map(({ line, id }) => ({
        orgId: principal.orgId,
        /* The twin follows its line: a NULL-branch entry's twin rows are the
         * organization's too, or a branch-scoped reader would see the line
         * and not its open amount. */
        branchId: entryBranchId,
        journalLineId: id,
        amountResidualHalalas: line.debitHalalas - line.creditHalalas,
      })),
    )
  }
  if (isInvoiceMoveType(moveType)) {
    const residual = input.residualHalalas ?? computeResidual(
      written.map(({ line, account }) => ({
        accountId: account.id,
        debitHalalas: line.debitHalalas,
        creditHalalas: line.creditHalalas,
      })),
      new Map(accounts.map((account) => [account.id, { reconcile: account.reconcile }])),
    )
    await tx.insert(journalEntryPaymentState).values({
      orgId: principal.orgId,
      branchId: entryBranchId,
      journalEntryId: entryId,
      paymentState: paymentStateOf(residual, residual),
      amountResidualHalalas: residual,
    })
  }

  /* Balances move per account, not per line: two lines against one account in
   * the same entry net off, which is what a bookkeeper would expect. */
  const deltaById = new Map<string, number>()
  lines.forEach((line, index) => {
    const account = accountOf(index)
    const natural = DEBIT_POSITIVE.has(account.type)
      ? line.debitHalalas - line.creditHalalas
      : line.creditHalalas - line.debitHalalas
    deltaById.set(account.id, (deltaById.get(account.id) ?? 0) + natural)
  })

  for (const [accountId, delta] of deltaById) {
    if (delta === 0) continue
    if (!byId.has(accountId)) continue
    await tx
      .update(chartOfAccounts)
      .set({
        balanceHalalas: sql`${chartOfAccounts.balanceHalalas} + ${delta}`,
        updatedBy: principal.userId,
      })
      .where(eq(chartOfAccounts.id, accountId))
  }

  return entryId
}

/** Whether this document has already been posted.
 *
 *  Issuing is guarded against replay by its own status check and payments by
 *  the idempotency key, so this is a belt-and-braces read rather than the
 *  primary defence — but a double posting is silent and permanent, and a
 *  cheap select is a fair price for making it impossible. */
export async function alreadyPosted(
  tx: Tx,
  source: string,
  sourceId: string,
): Promise<boolean> {
  const [row] = await tx
    .select({ id: journalEntries.id })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.source, source),
        eq(journalEntries.sourceId, sourceId),
        isNull(journalEntries.deletedAt),
      ),
    )
    .limit(1)
  return !!row
}

/** The id of the posted entry a business document produced, or null when it
 *  has none yet. Used to name the entry a credit note reverses
 *  (`reversedEntryId`) — the original is never touched. */
export async function postedEntryIdOf(tx: Tx, source: string, sourceId: string): Promise<string | null> {
  const [row] = await tx
    .select({ id: journalEntries.id })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.source, source),
        eq(journalEntries.sourceId, sourceId),
        isNull(journalEntries.deletedAt),
      ),
    )
    .limit(1)
  return row?.id ?? null
}

/** Posts `input` unless this (source, sourceId) is already in the ledger.
 *
 *  The entry point for every posting route added after invoices, payments and
 *  goods receipts (payroll, insurance claims, expenses). Those three keep their
 *  direct `postJournalEntry` calls; their replay protection is the idempotency
 *  key and the issue status guard, documented at each call site.
 *
 *  Returns the new entry id, or `null` when nothing was posted:
 *
 *   1. Replay. The primary defence is the caller's — the document row is taken
 *      FOR UPDATE and its status machine refuses a second transition with 409.
 *      This check is the belt: a document whose status was reset by hand, or a
 *      future route that forgets the guard, still cannot post the same event
 *      twice. The lookup runs inside the same transaction, after that row lock,
 *      so two concurrent requests for one document serialise on the lock and
 *      the second sees the first's entry.
 *   2. A zero-value event — an empty payroll run, a claim approved at SAR 0.
 *      Nothing moved, so nothing is posted. Without this, `postJournalEntry`
 *      would drop every zero line and `checkJournalBalanced` would refuse "at
 *      least two lines", turning a legitimate event into a 422.
 *
 *  Otherwise it posts through `postJournalEntry`, which is still the only
 *  writer. */
export async function postOnce(
  tx: Tx,
  principal: Principal,
  input: PostingInput,
): Promise<string | null> {
  /* A sourceless posting — a manual journal entry — names no business event,
   * so there is no event to have been posted once; `postOnce` is not how one
   * is written, and this keeps the guard honest rather than inventing a key. */
  if (input.source === null || input.sourceId === null) {
    throw ruleViolated('postOnce needs the business event this entry comes from. A sourceless entry is posted through postJournalEntry.')
  }
  if (await alreadyPosted(tx, input.source, input.sourceId)) return null
  const moves = input.lines.some(
    (line) => (line.debitHalalas ?? 0) !== 0 || (line.creditHalalas ?? 0) !== 0,
  )
  if (!moves) return null
  return postJournalEntry(tx, principal, input)
}

/** The entry date of a payroll run: the last day of its period, in UTC.
 *
 *  Accrual — the salary expense belongs to the month worked, not to the day
 *  someone pressed "post". It matters at a year end: December's payroll posted
 *  on 3 January still belongs to December's net income.
 *
 *  `payrollPeriod` in the contract and the `payroll_runs_period_month_chk`
 *  constraint (drizzle/0181) now refuse a month outside 01–12. Before them a
 *  period such as `2026-13` was storable; 0181 soft-deletes such draft runs,
 *  but a run already posted with one is frozen and keeps it. Rather than throw
 *  and make such a legacy row unpostable or unreadable, an unparseable period
 *  falls back to today. */
export function payrollEntryDate(period: string, today: Date = new Date()): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period)
  if (!match) return today.toISOString().slice(0, 10)
  const year = Number(match[1])
  const month = Number(match[2])
  /* Day 0 of the next month is the last day of this one. */
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
}
