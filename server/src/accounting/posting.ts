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
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { checkJournalBalanced } from '@salis/contract/rules'
import { RETAINED_EARNINGS_CODE, journalForSource } from '@salis/contract'
import { codeInGroupRange, type AccountType } from '@salis/contract'
import { nextDocumentCode } from '../db/document-sequences'
import { accountGroups, chartOfAccounts, journalEntries, journalLines } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ruleViolated } from '../http/errors'
import { assertPeriodOpen } from './periods'

/** The accounts the posting rules are written against, by the code the seeded
 *  chart of accounts uses. Codes rather than names: a name is presentation and
 *  may be translated, a code is the identifier a bookkeeper works in. */
export const ACCOUNT = {
  cash: '1000',
  accountsReceivable: '1100',
  inventory: '1200',
  accountsPayable: '2000',
  vatPayable: '2100',
  revenue: '4000',
  operatingExpenses: '6000',
  /* The five below are not in the seeded chart. They are provisioned on first
   * use from `PROVISIONED_ACCOUNTS` (see `ensureProvisionedAccounts`), so an
   * organization that has never run payroll or settled a claim does not carry
   * empty accounts for them — and an organization created before these
   * postings existed gains them the first time it needs them. */
  insuranceClaimsReceivable: '1150',
  insuranceSettlementsHeld: '2150',
  salariesPayable: '2200',
  payrollDeductionsPayable: '2210',
  salariesExpense: '6100',
  /* ── BLK-013 pack S: accounts payable & refunds ──
   * Input VAT on posted supplier bills. Provisioned, like the five above. */
  inputVat: '1400',
  /* ── end pack S ── */
  /* Phase 4A: where a closed year's result goes. Provisioned too — an
   * organization that has never closed a year does not carry it. The code is
   * `RETAINED_EARNINGS_CODE` in the contract, which is where the screens read
   * it from; this entry is the server's own spelling of the same constant. */
  retainedEarnings: RETAINED_EARNINGS_CODE,
} as const

/** Which side increases an account, by its class.
 *
 *  `chart_of_accounts.balance_halalas` holds a positive natural balance — the
 *  trial balance sums assets and expenses as debits and liabilities, equity and
 *  revenue as credits — so a posting moves a balance by the signed amount on
 *  its own natural side. Getting this backwards would not fail loudly; it would
 *  quietly produce a trial balance that still balances and is wrong, which is
 *  why it is stated once here rather than inline at each call site. */
const DEBIT_POSITIVE = new Set(['Assets', 'Expense'])

export interface PostingLine {
  accountCode: string
  debitHalalas?: number
  creditHalalas?: number
  narration?: string | null
}

export interface PostingInput {
  entryDate: string
  /** The business document this entry came from, e.g. `INV-2026-0142`. */
  ref: string | null
  narration: string
  /** What produced it (`invoice`, `payment`, `goods_receipt`) and that
   *  document's id, so a posting is traceable back to its event.
   *
   *  Null on both for a **manual** journal entry, which is the one kind of
   *  entry no document produced — that is what makes it manual, and it is why
   *  `journal_entries_source_uniq` (partial on `source is not null`) does not
   *  constrain it. Nullable here rather than cast away at the one call site
   *  that needs it: the columns have always been nullable, and a `string` that
   *  callers have to lie about is worse than a `null` the type admits. */
  source: string | null
  sourceId: string | null
  lines: readonly PostingLine[]
}

/** Posts one balanced journal entry and moves the account balances with it.
 *
 *  Returns the entry id. Throws `rule_violated` when the lines do not balance
 *  or name an account this organization does not have — both are programming
 *  errors rather than user errors, and both are worth failing the whole
 *  transaction for: a half-posted ledger is worse than an unposted one.
 *
 *  It also throws `rule_violated` when `entryDate` falls in a locked fiscal
 *  period (`drizzle/0149`). That one *is* a user error, and it is checked here
 *  rather than in each route for the reason this function exists at all: this
 *  is the only writer to the ledger, so it is the only place the lock has to
 *  hold. The visible effect is that locking January stops an invoice, a
 *  payment, a supplier bill or an expense dated in January from posting —
 *  which is the whole purpose of closing a month. The single exception — the
 *  year-end close, which is dated inside the year it closes and so is by
 *  definition a posting into a locked month — is stated and gated in
 *  `accounting/periods.ts`, nowhere else.
 */
export async function postJournalEntry(
  tx: Tx,
  principal: Principal,
  input: PostingInput,
): Promise<string> {
  const lines = input.lines
    .map((line) => ({
      ...line,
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

  /* Is the month this entry is dated into still open? Before the account rows
   * are locked, so a refused posting takes no locks at all.
   *
   * The principal and the source go with the date because of the one
   * exemption the lock has: a `year_end_close` posting is allowed into a
   * locked month, under the three conditions `accounting/periods.ts` states
   * and checks at that one place. Nothing here decides it. */
  await assertPeriodOpen(tx, principal, { entryDate: input.entryDate, source: input.source })

  const codes = [...new Set(lines.map((line) => line.accountCode))]
  const accounts = await tx
    .select({
      id: chartOfAccounts.id,
      code: chartOfAccounts.code,
      type: chartOfAccounts.type,
      balanceHalalas: chartOfAccounts.balanceHalalas,
      deprecated: chartOfAccounts.deprecated,
    })
    .from(chartOfAccounts)
    .where(and(inArray(chartOfAccounts.code, codes), isNull(chartOfAccounts.deletedAt)))
    .for('update')
  const byCode = new Map(accounts.map((account) => [account.code, account]))

  /* An archived account (Odoo's "deprecated") keeps its history and takes no
   * new postings (finance F1-01). */
  const archived = accounts.filter((account) => account.deprecated).map((account) => account.code)
  if (archived.length) {
    throw ruleViolated(
      `Account ${archived.join(', ')} is archived and cannot be posted to. Restore it or post to another account.`,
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
  const entryId = ulid()
  await tx.insert(journalEntries).values({
    id: entryId,
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextJournalCode(tx),
    entryDate: input.entryDate,
    ref: input.ref,
    narration: input.narration,
    debitHalalas: totalDebit,
    creditHalalas: totalCredit,
    status: 'draft',
    source: input.source,
    sourceId: input.sourceId,
    /* The book, derived from the source by the contract's single map — never
     * chosen by a caller, so two routes posting the same kind of event cannot
     * file it under two different books. */
    journal: journalForSource(input.source),
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  await tx.insert(journalLines).values(
    lines.map((line, index) => {
      const account = byCode.get(line.accountCode)
      if (!account) throw ruleViolated(`Unknown account ${line.accountCode}.`)
      return {
        id: ulid(),
        orgId: principal.orgId,
        branchId: principal.branchId,
        journalEntryId: entryId,
        accountId: account.id,
        accountCode: account.code,
        debitHalalas: line.debitHalalas,
        creditHalalas: line.creditHalalas,
        narration: line.narration ?? null,
        sort: index,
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

  /* Balances move per account, not per line: two lines against one account in
   * the same entry net off, which is what a bookkeeper would expect. */
  const deltaByCode = new Map<string, number>()
  for (const line of lines) {
    const account = byCode.get(line.accountCode)
    if (!account) continue
    const natural = DEBIT_POSITIVE.has(account.type)
      ? line.debitHalalas - line.creditHalalas
      : line.creditHalalas - line.debitHalalas
    deltaByCode.set(line.accountCode, (deltaByCode.get(line.accountCode) ?? 0) + natural)
  }

  for (const [code, delta] of deltaByCode) {
    if (delta === 0) continue
    const account = byCode.get(code)
    if (!account) continue
    await tx
      .update(chartOfAccounts)
      .set({
        balanceHalalas: sql`${chartOfAccounts.balanceHalalas} + ${delta}`,
        updatedBy: principal.userId,
      })
      .where(eq(chartOfAccounts.id, account.id))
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

export interface ProvisionedAccount {
  code: string
  name: string
  /** Exactly the class strings the seeded chart uses. `DEBIT_POSITIVE` above
   *  and the trial balance's CASE in `routes/finance-reports.ts` match on these
   *  literals, so `'Asset'` or `'Liability'` would post without error and then
   *  sit on the wrong side of every report. */
  type: 'Assets' | 'Liabilities' | 'Equity' | 'Expense'
  type: 'Assets' | 'Liabilities' | 'Expense'
  /** Odoo's account type (`drizzle/0147`). The trigger derives `type` from
   *  it, so the two above must agree: `accountClassOf(accountType) === type`. */
  accountType: AccountType
  /** Odoo's "allow reconciliation" — on for the receivables. */
  reconcile?: boolean
}

/** Accounts the code, not the seed, owns: created in an organization the first
 *  time a posting needs one.
 *
 *  Why not add them to `scripts/seed.ts`:
 *
 *   - The seed never runs in production. An account that exists only because
 *     the seed wrote it exists in the demo organization and nowhere else, and
 *     the first real payroll run would fail with "no account 2200".
 *   - `seed-fidelity.test.ts` and `repository-swap.test.ts` compare the
 *     `chartOfAccounts` collection row-by-row, by index, against the fixture
 *     it was generated from, sorted by code. Any new code sorts between two
 *     fixture rows and shifts every comparison after it.
 *
 *  So the catalogue lives next to the rules that use it. A provisioned account
 *  opens at a zero balance — it has no history, and only postings move it — and
 *  at `branch_id NULL`: an account is the organization's, not a branch's, and a
 *  NULL-branch row is visible to every branch under `r_branch`, which is what
 *  lets a branch-scoped poster in any branch find it again.
 *
 *  Only these codes are ever auto-created. A missing *core* account (1000,
 *  1100, 2000, 6000, …) still fails the posting loudly in `postJournalEntry`:
 *  a chart that has lost its cash account is a data problem to be looked at,
 *  not something to paper over with an empty replacement. */
export const PROVISIONED_ACCOUNTS: readonly ProvisionedAccount[] = [
  { code: '1150', name: 'Insurance Claims Receivable', type: 'Assets', accountType: 'asset_receivable', reconcile: true },
  { code: '2150', name: 'Insurance Settlements Held', type: 'Liabilities', accountType: 'liability_current' },
  { code: '2200', name: 'Salaries Payable', type: 'Liabilities', accountType: 'liability_current' },
  { code: '2210', name: 'Payroll Deductions Payable', type: 'Liabilities', accountType: 'liability_current' },
  { code: '6100', name: 'Salaries & Wages', type: 'Expense', accountType: 'expense' },
  /* ── BLK-013 pack S: accounts payable & refunds ──
   * The VAT a supplier charged on a posted bill: an asset (reclaimable from
   * the authority) until the VAT return nets it against output VAT. Not in
   * the seed for the reasons above; created on a bill's first posting. */
  { code: '1400', name: 'Input VAT Recoverable', type: 'Assets', accountType: 'asset_current' },
  /* ── end pack S ── */
  /* Phase 4A: the account a year-end close carries the year's result to. The
   * only Equity account the seeded chart has is `3000 Owner's Equity`, and
   * accumulated profit is not contributed capital — posting the two to one
   * account would make it impossible to say afterwards how much of equity the
   * owner put in and how much the business earned. Created on the first
   * close, like the six above. */
  { code: RETAINED_EARNINGS_CODE, name: 'Retained Earnings', type: 'Equity' },
]

/** Creates whichever of `codes` are catalogue accounts and do not yet exist.
 *
 *  `INSERT … ON CONFLICT (org_id, code) DO NOTHING` against `coa_org_code_idx`,
 *  inside the caller's transaction and under its RLS context (`org_id` is the
 *  principal's, `branch_id` is NULL, so both `p_tenant` and the `r_branch`
 *  WITH CHECK pass without any scope being raised). Three cases worth naming:
 *
 *   (i)   Two first postings race. The second insert waits on the first's
 *         uncommitted row, then does nothing; `postJournalEntry`'s
 *         `SELECT … FOR UPDATE` runs as a new READ COMMITTED statement and
 *         sees the committed account.
 *   (ii)  A soft-deleted account holds the code. The insert conflicts and
 *         inserts nothing, and `postJournalEntry` refuses with "no account" —
 *         correct: someone retired that account on purpose, and resurrecting
 *         it silently would undo their decision.
 *   (iii) An account with the code exists under a branch the poster cannot
 *         see (the branch-scoped seed chart, DEF-005). Same outcome as (ii):
 *         nothing is inserted and the posting fails loudly. That is today's
 *         behaviour for every seeded account, and the DEF-005 fix removes it.
 *
 *  No audit row: the `created_by`/`updated_by` stamps say who caused it, and
 *  the journal entry that needed the account is the trail. (It also keeps the
 *  audit history of the documents that trigger postings exactly as it was —
 *  `insurance-loans.test.ts` pins a claim's audit actions list exactly.) */
export async function ensureProvisionedAccounts(
  tx: Tx,
  principal: Principal,
  codes: readonly string[],
): Promise<void> {
  const wanted = PROVISIONED_ACCOUNTS.filter((account) => codes.includes(account.code))
  if (wanted.length === 0) return
  await tx
    .insert(chartOfAccounts)
    .values(
      wanted.map((account) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: null,
        code: account.code,
        name: account.name,
        type: account.type,
        accountType: account.accountType,
        reconcile: account.reconcile ?? false,
        balanceHalalas: 0,
        childrenCount: 0,
        parentId: null,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
    .onConflictDoNothing({ target: [chartOfAccounts.orgId, chartOfAccounts.code] })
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
 *  Otherwise it provisions any catalogue account the lines name and posts
 *  through `postJournalEntry`, which is still the only writer. */
export async function postOnce(
  tx: Tx,
  principal: Principal,
  input: PostingInput,
): Promise<string | null> {
  /* `postOnce` is the replay-protected entry point, and replay protection is
   * exactly what a sourceless entry cannot have: there is no business event to
   * match a second attempt against. A manual entry therefore goes through
   * `postJournalEntry` directly (see `routes/ledger.ts`), and a caller that
   * reaches here without a source has mixed the two up. */
  if (input.source === null || input.sourceId === null) {
    throw ruleViolated(
      'A posting with no source document cannot be replay-protected. Post it through postJournalEntry.',
    )
  }
  if (await alreadyPosted(tx, input.source, input.sourceId)) return null
  const moves = input.lines.some(
    (line) => (line.debitHalalas ?? 0) !== 0 || (line.creditHalalas ?? 0) !== 0,
  )
  if (!moves) return null
  await ensureProvisionedAccounts(
    tx,
    principal,
    input.lines.map((line) => line.accountCode),
  )
  return postJournalEntry(tx, principal, input)
}

/** The entry date of a payroll run: the last day of its period, in UTC.
 *
 *  Accrual — the salary expense belongs to the month worked, not to the day
 *  someone pressed "post". It matters at a year end: December's payroll posted
 *  on 3 January still belongs to December's net income.
 *
 *  `payrollPeriod` in the contract only checks `\d{4}-\d{2}`, so a period
 *  such as `2026-13` is storable (and `hr.test.ts` creates them). Rather than
 *  throw and make that run unpostable, an unparseable period falls back to
 *  today. */
export function payrollEntryDate(period: string, today: Date = new Date()): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period)
  if (!match) return today.toISOString().slice(0, 10)
  const year = Number(match[1])
  const month = Number(match[2])
  /* Day 0 of the next month is the last day of this one. */
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
}

/** The next `JE-YYYY-NNNN` in the organization. From the org-wide
 *  `document_sequences` counter, not `count(*)`: under RLS a branch-scoped
 *  poster counted only its branch's entries and collided on
 *  `journal_org_code_idx`, which aborted the invoice issue or payment the
 *  entry was posted inside. The year is today's UTC year, as it always was —
 *  not `entryDate`'s — so a backdated entry is numbered in the current year. */
async function nextJournalCode(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'JE', { yearly: true })
}
