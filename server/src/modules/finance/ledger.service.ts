/** Ledger rules: posting a manual journal entry, reading an entry's lines,
 *  reversing an entry, and locking or reopening a fiscal period.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `ledger.repository.ts`; the balance rule, the
 *  period lock and the entry code are `postJournalEntry`'s. The route has
 *  already checked the `accounting` grant before any of this runs. The "why"
 *  of the design — no drafts, corrections as reversals, one period lock, the
 *  lock order — is written at the top of `routes/ledger.ts`.
 */
import { ulid } from 'ulid'
import {
  YEAR_END_CLOSE_SOURCE,
  formatSar,
  periodOf,
  type JournalEntryCreate,
  type JournalEntryReverse,
} from '@salis/contract'
import { postJournalEntry } from '../../accounting/posting'
import { closeCovering, listPeriods, lockPeriodForChange, readPeriodStatus } from '../../accounting/periods'
import { writeAudit } from '../../audit/audit'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { count } from '../../present'
import { assertTransition } from '../../writers/writers'
import * as repo from './ledger.repository'
import type { EntryRow, LineRow } from './ledger.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/* ─────────────────────────────────────────────────────────── reading */

async function loadEntry(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<EntryRow> {
  const row = await repo.findEntry(tx, ref, options)
  if (!row) throw notFound('Journal entry')
  return row
}

/** The code of the journal an entry was posted in — `MISC`, `INV` — or null
 *  for an entry posted before journals existed (`journalId` null, shown as a
 *  legacy entry by every other reader of this column). */
async function journalCodeOf(tx: Tx, journalId: string | null): Promise<string | null> {
  if (!journalId) return null
  return (await repo.findJournalCode(tx, journalId)) ?? null
}

/** The names of the accounts these lines touch, so the drawer can show
 *  "1100 Accounts Receivable" without the client fetching the whole chart. */
async function accountNames(tx: Tx, codes: readonly string[]): Promise<Map<string, string>> {
  if (codes.length === 0) return new Map()
  const unique = [...new Set(codes)]
  const rows = await repo.listAccountNames(tx, unique)
  return new Map(rows.map((row) => [row.code, row.name]))
}

/* ──────────────────────────────────────────────────────── presenting */

function presentLine(row: LineRow) {
  return {
    _id: row.id,
    accountCode: row.accountCode,
    accountId: row.accountId,
    debitHalalas: count(row.debitHalalas),
    creditHalalas: count(row.creditHalalas),
    debit: formatSar(count(row.debitHalalas)),
    credit: formatSar(count(row.creditHalalas)),
    narration: row.narration ?? null,
    sort: row.sort,
  }
}

/** The entry and its lines, the shape the detail drawer reads. Account *names*
 *  are joined in by the caller where it has them; the line itself carries the
 *  code, which is what a bookkeeper reads and what the line actually stores.
 *  It is also what the audit row records as `after`, which is why it is built
 *  here rather than in the route. */
function presentEntry(row: EntryRow, lines: LineRow[], names: Map<string, string>, journal: string | null) {
  return {
    _id: row.id,
    code: row.code,
    entryDate: row.entryDate,
    period: periodOf(row.entryDate),
    ref: row.ref ?? null,
    narration: row.narration ?? null,
    status: row.status,
    journal,
    source: row.source ?? null,
    sourceId: row.sourceId ?? null,
    debitHalalas: count(row.debitHalalas),
    creditHalalas: count(row.creditHalalas),
    debit: formatSar(count(row.debitHalalas)),
    credit: formatSar(count(row.creditHalalas)),
    lines: lines.map((line) => ({
      ...presentLine(line),
      accountName: names.get(line.accountCode) ?? null,
    })),
  }
}

/** Reads back the entry just written and presents it. One read rather than
 *  reconstructing the response from the input: what the ledger holds is the
 *  answer, and if the two ever differed the ledger would be right. */
async function readBack(tx: Tx, entryId: string) {
  const entry = await loadEntry(tx, entryId)
  const lines = await repo.listLines(tx, entry.id)
  return presentEntry(
    entry,
    lines,
    await accountNames(tx, lines.map((line) => line.accountCode)),
    await journalCodeOf(tx, entry.journalId),
  )
}

/* ────────────────────────────────────────────────────────── entries */

interface OverdrawnAccount {
  accountCode: string
  balanceHalalas: number
}

/** The bank and cash accounts an entry just posted took money out of and left
 *  below zero. Refused unless the caller acknowledged it
 *  (`acknowledgeNegativeBalance` in the contract says why it is a question and
 *  not a ban); the accounts are returned for the audit row when they did.
 *
 *  Read after the posting on purpose: `postJournalEntry` still holds the
 *  account rows, so the balance is final and no second lock order is
 *  introduced. A refusal rolls the entry back with the transaction.
 *
 *  Only hand-made entries ask. A payment, a refund or a supplier bill records
 *  money that has already moved, and refusing to write that down would leave
 *  the books wrong rather than the bank right. */
async function assertNegativeBalanceAcknowledged(
  tx: Tx,
  entryId: string,
  acknowledged: boolean | undefined,
): Promise<OverdrawnAccount[]> {
  const overdrawn = (await repo.listOverdrawnCashAccounts(tx, entryId)).map((row) => ({
    accountCode: row.code,
    accountName: row.name,
    accountNameAr: row.nameAr ?? row.name,
    balanceHalalas: count(row.balanceHalalas),
  }))
  if (overdrawn.length > 0 && !acknowledged) {
    const list = (name: 'accountName' | 'accountNameAr', separator: string) =>
      overdrawn.map((a) => `${a.accountCode} ${a[name]} (${formatSar(a.balanceHalalas)})`).join(separator)
    const en = `This entry leaves a bank or cash account below zero: ${list('accountName', ', ')}. Check the debit and credit sides, or confirm that the balance is meant to be negative.`
    const ar = `يجعل هذا القيد رصيد حساب بنكي أو نقدي أقل من الصفر: ${list('accountNameAr', '، ')}. راجع طرفي المدين والدائن، أو أكّد أن الرصيد السالب مقصود.`
    throw ruleViolated(en, 'acknowledgeNegativeBalance', { en, ar })
  }
  return overdrawn.map(({ accountCode, balanceHalalas }) => ({ accountCode, balanceHalalas }))
}

export async function postManualEntry(tx: Tx, principal: Principal, input: JournalEntryCreate, meta: AuditMeta = {}) {
  /* The gateway does all of it: the balance rule, the period lock, the
   * account locks, the entry code, the lines and the balances. There is no
   * second path. An account code no live account holds is refused there,
   * with the code in the message. */
  const entryId = await postJournalEntry(tx, principal, {
    /* Miscellaneous operations — the journal the seeded chart carries for
     * entries that are not a sale, a purchase or a bank movement, and the
     * one `routes/expenses.ts` and `routes/payroll.ts` already post their
     * own non-document entries in. */
    journal: 'MISC',
    entryDate: input.entryDate,
    ref: input.ref ?? null,
    narration: input.narration,
    /* A manual entry has no source document — that is what makes it
     * manual, and it is why `journal_entries_source_uniq` (which is
     * partial on `source is not null`) does not constrain it. */
    source: null,
    sourceId: null,
    lines: input.lines.map((line) => ({
      accountCode: line.accountCode,
      debitHalalas: line.debitHalalas ?? 0,
      creditHalalas: line.creditHalalas ?? 0,
      narration: line.narration ?? null,
    })),
  })
  const overdrawn = await assertNegativeBalanceAcknowledged(tx, entryId, input.acknowledgeNegativeBalance)
  const presented = await readBack(tx, entryId)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'journal_entry',
    entityId: entryId,
    after: overdrawn.length > 0 ? { ...presented, acknowledgedNegativeBalances: overdrawn } : presented,
    ...meta,
  })
  return presented
}

/** An entry's header facts and its lines, each with its account's name. */
export async function entryLines(tx: Tx, ref: string) {
  const entry = await loadEntry(tx, ref)
  const lines = await repo.listLines(tx, entry.id)
  const names = await accountNames(tx, lines.map((line) => line.accountCode))
  return {
    code: entry.code,
    entryDate: entry.entryDate,
    period: periodOf(entry.entryDate),
    journal: await journalCodeOf(tx, entry.journalId),
    rows: lines.map((line) => ({
      ...presentLine(line),
      accountName: names.get(line.accountCode) ?? null,
    })),
  }
}

export async function reverseEntry(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: JournalEntryReverse,
  meta: AuditMeta = {},
) {
  const original = await loadEntry(tx, ref, { forUpdate: true })
  if (original.status !== 'posted') {
    throw conflict('Only a posted entry can be reversed.')
  }
  if (original.source === 'reversal') {
    throw conflict(
      `${original.code} is itself a reversal. Post a fresh entry rather than reversing a reversal.`,
    )
  }
  /* Already mirrored once, by this route or by another. The database's own
   * guard is `journal_entries_source_uniq` on (`source`, `source_id`), and
   * it only catches a second *generic* reversal, because it is keyed on
   * the pair `('reversal', original.id)`. The other reversals in this
   * system use their own source — a cancelled payment's mirror is
   * `('account_payment_cancel', payment.id)` (`account-payments.ts`), a
   * credit note's is its own — so the pair this route would claim is
   * still free after one of those, and nothing but this read stands
   * between a cancelled payment and a second credit for the same money.
   * `reversed_entry_id` is the one column every mirror sets whatever its
   * source, which is why the question is asked of it. */
  const mirrored = await repo.findMirrorOf(tx, original.id)
  if (mirrored) {
    throw conflict(
      `${original.code} has already been reversed by ${mirrored.code}. Post a fresh entry rather than reversing it twice.`,
    )
  }
  /* A year-end close cannot be undone this way, and the reason is not
   * squeamishness about closes — it is that this route would produce a
   * wrong ledger. The mirror is dated today, which is in a later fiscal
   * year than the one being undone, and `reversal` is not a source any
   * report excludes (`EXCLUDES_CLOSE` in `finance-statements.ts` names
   * only the close). So the undone year's revenue and expense would
   * reappear as *this* year's trading in the P&L, the BI charts and
   * `net-income-by-year`, while retained earnings moved back. Whether a
   * closed year may be reopened at all is `drizzle/0157`'s open question
   * for the tax adviser; until it is answered there is deliberately no
   * un-close path, rather than one that silently misreports two years. */
  if (original.source === YEAR_END_CLOSE_SOURCE) {
    throw conflict(
      `${original.code} is a year-end close and cannot be reversed here: the mirror would be dated in a later fiscal year and would read as that year's trading. Reopening a closed year is not something this product does yet.`,
    )
  }
  const lines = await repo.listLines(tx, original.id)
  if (lines.length === 0) {
    /* An entry with no lines predates `journal_lines` (the header-only
     * era). There is nothing to mirror, and inventing a mirror from the
     * header totals would guess which accounts it touched. */
    throw ruleViolated(
      `${original.code} has no lines recorded, so there is nothing to mirror. Post a correcting entry instead.`,
    )
  }
  const entryDate = input.entryDate ?? (await orgDay(tx, principal.orgId))

  const reversalId = await postJournalEntry(tx, principal, {
    /* The mirror sits in the journal the original sat in, so a journal's
     * own run of entries holds both halves of a correction. A legacy entry
     * with no journal is mirrored into miscellaneous operations. */
    journal: (await journalCodeOf(tx, original.journalId)) ?? 'MISC',
    entryDate,
    ref: original.code,
    narration: `Reversal of ${original.code}: ${input.reason}`,
    /* `source`/`source_id` make the pair traceable in both directions and
     * make the database refuse a second reversal of the same entry
     * (`journal_entries_source_uniq`). A unique violation surfaces as a
     * 409 through `app.ts`'s handler. */
    source: 'reversal',
    sourceId: original.id,
    /* `reversed_entry_id` is the column every other reversal on main sets
     * (`credit-effects.ts`, `account-payments.ts`), and what the registry
     * presents; `source`/`source_id` carry the uniqueness. */
    reversedEntryId: original.id,
    /* The counterparty travels with the mirror, header and lines alike.
     * Dropping it would leave the reversal outside every partner-shaped
     * read — `accounting/on-account.ts` finds a customer's open items by
     * `journal_lines.partner_id`, so a receivable reversed without it
     * stays open on the customer's account forever while the account
     * balance says it was cleared. */
    partnerId: original.partnerId ?? null,
    /* Each side swapped. Nothing is netted and nothing is re-derived from
     * the header totals: the mirror of a line is that line's own two
     * amounts exchanged, so an entry and its reversal sum to zero per
     * account, not merely in total. */
    lines: lines.map((line) => ({
      accountCode: line.accountCode,
      debitHalalas: count(line.creditHalalas),
      creditHalalas: count(line.debitHalalas),
      narration: line.narration ?? null,
      partnerId: line.partnerId ?? null,
    })),
  })

  const overdrawn = await assertNegativeBalanceAcknowledged(tx, reversalId, input.acknowledgeNegativeBalance)
  const presented = await readBack(tx, reversalId)
  await writeAudit(tx, {
    actor: principal,
    action: 'reverse',
    entity: 'journal_entry',
    entityId: original.id,
    after: {
      reversalId,
      reversalCode: presented.code,
      reason: input.reason,
      entryDate,
      ...(overdrawn.length > 0 ? { acknowledgedNegativeBalances: overdrawn } : {}),
    },
    ...meta,
  })
  return { original: original.code, reversal: presented }
}

/* ────────────────────────────────────────────────────────── periods */

export async function periods(tx: Tx, months: number) {
  return { rows: await listPeriods(tx, { months }) }
}

/** Locks or reopens one month, upserting the row.
 *
 *  Both directions in one function because they are one write with two sets of
 *  stamps, and splitting them duplicated the upsert — which is the part that
 *  has to be right under concurrency (see `repo.upsertFiscalPeriod`).
 */
export async function setPeriod(
  tx: Tx,
  principal: Principal,
  input:
    | { period: string; status: 'locked'; note: string | null }
    | { period: string; status: 'open'; reason: string },
  meta: AuditMeta = {},
) {
  /* The gate every posting into this month also holds, taken exclusively:
   * it waits for the postings already in flight and makes every later one
   * wait for this change, so a month cannot shut with an entry arriving
   * through the gap. It also serializes two people closing the same month,
   * which is what makes the "already closed" refusal below truthful rather
   * than a race that lets the second close through. */
  await lockPeriodForChange(tx, input.period)
  /* A month inside a closed fiscal year does not reopen. The close carried
   * that year's result to retained earnings and the close register reports
   * it; reopening a month in it would let an ordinary entry move the year
   * underneath both, and a second close of the year is refused (a month
   * belongs to one closed year only). Reopening a closed year properly means
   * reversing its closing entry and closing again, which this release does
   * not build — so the refusal is here rather than a hole left open. Locking
   * a month inside a closed year is still allowed: it only makes the shut
   * state explicit on a row that was already covered. */
  if (input.status === 'open') {
    const closed = await closeCovering(tx, input.period)
    if (closed) {
      throw ruleViolated(
        `${input.period} is inside FY${closed.fiscalYear} (${closed.from} to ${closed.to}), which has been closed, so it cannot be reopened. The year's result is already carried to retained earnings.`,
        'period',
      )
    }
  }
  const current = await readPeriodStatus(tx, input.period)
  if (current === input.status) {
    throw conflict(
      input.status === 'locked'
        ? `${input.period} is already closed.`
        : `${input.period} is already open.`,
    )
  }
  assertTransition('fiscalPeriod', current, input.status)

  const now = new Date()
  const locking = input.status === 'locked'
  const values = {
    id: ulid(),
    orgId: principal.orgId,
    /* Null: a period is closed for the books, and the books are the
     * organization's, not a branch's. A NULL-branch row is visible to every
     * branch under `r_branch`, which is what lets a branch-scoped poster
     * anywhere in the organization see that the month is shut. */
    branchId: null,
    period: input.period,
    status: input.status,
    note: locking ? input.note : null,
    lockedAt: locking ? now : null,
    lockedBy: locking ? principal.userId : null,
    reopenedAt: locking ? null : now,
    reopenedBy: locking ? null : principal.userId,
    reopenReason: locking ? null : input.reason,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }

  const row = await repo.upsertFiscalPeriod(
    tx,
    values as Parameters<typeof repo.upsertFiscalPeriod>[1],
    principal.userId,
  )
  if (!row) throw notFound('Fiscal period')

  await writeAudit(tx, {
    actor: principal,
    action: locking ? 'lock' : 'unlock',
    entity: 'fiscal_period',
    entityId: row.id,
    after: {
      period: row.period,
      status: row.status,
      note: row.note,
      reason: row.reopenReason,
    },
    ...meta,
  })

  return {
    period: row.period,
    status: row.status,
    note: row.note ?? null,
    lockedAt: row.lockedAt ? row.lockedAt.toISOString() : null,
    lockedBy: row.lockedBy ?? null,
    reopenedAt: row.reopenedAt ? row.reopenedAt.toISOString() : null,
    reopenReason: row.reopenReason ?? null,
  }
}
