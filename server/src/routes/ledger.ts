/** The ledger as an accountant touches it: manual journal entries, and the
 *  fiscal period that decides whether the ledger may still move.
 *
 *   - POST /accounting/journal-entries              post a manual entry  accounting:c
 *   - GET  /accounting/journal-entries/:id/lines    the entry's lines    accounting:v
 *   - POST /accounting/journal-entries/:id/reverse  post the mirror      accounting:a
 *   - GET  /accounting/periods                      months and their state    accounting:v
 *   - POST /accounting/periods/:period/lock         close a month        accounting:a
 *   - POST /accounting/periods/:period/unlock       reopen one           accounting:a
 *
 *  Finance F2-07. Before it, the ledger was writable only by the server to
 *  itself: `postJournalEntry` turned an invoice, a payment or a payroll run
 *  into a balanced entry, and there was no way at all to record the accrual,
 *  the correction or the opening balance that no document in this product
 *  produces. `app/src/screens/accounting/JournalEntryFormModal.tsx` has
 *  existed for months pointed at the generic collection router, which refuses
 *  the write, so the modal showed `NoWritesNotice` and did nothing.
 *
 *  ── Three decisions, each of which removes a screen ─────────────────────
 *
 *  **A manual entry is posted when it is created.** No draft. Odoo keeps one,
 *  and the cost of keeping one here is a second write path into `journal_lines`
 *  — the one thing `postJournalEntry` exists to prevent and the one thing
 *  `drizzle/0106` makes the database refuse once an entry is posted. A manual
 *  entry is one form submitted in one go; there is nothing to save half of. So
 *  there is no draft list, no "post" button, and no state in which an entry
 *  exists but does not count.
 *
 *  **A correction is a reversal.** `POST …/reverse` posts the mirror of an
 *  entry as a new entry, dated today unless asked otherwise, with
 *  `source = 'reversal'` and `source_id` = the original. That makes
 *  `journal_entries_source_uniq` (`drizzle/0048`) the database's own guarantee
 *  of one reversal per entry: a double-click is a 409, not a second mirror.
 *  Reversal is `accounting:a` rather than `:c` — undoing a posting is an
 *  authority, not a data entry.
 *
 *  **A period is open or locked.** One lock, not Odoo's two. Locking is the
 *  consequential action on these routes and it is `accounting:a`; posting is
 *  `accounting:c`, so the two can be held by different people. Reopening takes
 *  a reason and keeps it on the row, because a figure that moves after a
 *  filing is the first thing an auditor asks about.
 *
 *  **The lock is enforced in the posting gateway, not here.** `assertPeriodOpen`
 *  is called by `postJournalEntry`, so locking January also stops an invoice, a
 *  payment, a supplier bill and an expense dated in January. That is the point
 *  of closing a month, and one call site is the only way it stays true of
 *  routes written later.
 *
 *  **No impersonation guard, deliberately.** `IMPERSONATION_BLOCKED` in the
 *  contract names four acts an operator acting as a tenant user may not
 *  perform, and the line it draws is reversibility and identity, not
 *  sensitivity. Posting a supplier bill to the ledger carries no guard today
 *  (`routes/payables.ts` guards only the payment); a manual entry is the same
 *  kind of act, and its correction — a reversal — leaves both the entry and
 *  the reason in the ledger. So these routes follow the existing line rather
 *  than invent a fifth blocked category, and rely on `writeAudit`, which names
 *  the operator and the subject on every row here.
 *
 *  Lock order, for the deadlock question: journal entry (the reversal's source,
 *  FOR UPDATE) → fiscal_periods → chart_of_accounts (inside postJournalEntry)
 *  → the JE document sequence. The same direction every other posting route
 *  takes, so none of them can meet this one head-on.
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  YEAR_END_CLOSE_SOURCE,
  fiscalPeriodKey,
  fiscalPeriodLock,
  fiscalPeriodUnlock,
  formatSar,
  journalEntryCreate,
  journalEntryReverse,
  periodOf,
} from '@salis/contract'
import { postJournalEntry } from '../accounting/posting'
import { closeCovering, listPeriods, lockPeriodForChange, readPeriodStatus } from '../accounting/periods'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { accountJournals, chartOfAccounts, fiscalPeriods, journalEntries, journalLines } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { count } from '../present'
import { assertTransition } from '../writers'

export interface LedgerDeps {
  db: Database
}

const MODULE = 'accounting'

type EntryRow = typeof journalEntries.$inferSelect
type LineRow = typeof journalLines.$inferSelect

/** Today in UTC, `YYYY-MM-DD` — the date every posting route stamps an action
 *  with, and the default date of a reversal. */
function utcToday(): string {
  return new Date().toISOString().slice(0, 10)
}

function parseOr400<T>(
  schema: {
    safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } }
  },
  body: unknown,
  fallback: string,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.') || undefined)
  }
  return parsed.data
}

/** An entry by id or by code (`MISC/2026/00001`), live rows only, in the
 *  caller's tenant — RLS makes another organization's entry a 404, never a
 *  403. A journal code carries slashes, so a caller naming an entry by code
 *  must percent-encode it to keep it one path segment. */
async function loadEntry(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<EntryRow> {
  const base = tx
    .select()
    .from(journalEntries)
    .where(
      and(
        isNull(journalEntries.deletedAt),
        sql`(${journalEntries.id} = ${ref} or ${journalEntries.code} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Journal entry')
  return row
}

async function loadLines(tx: Tx, entryId: string): Promise<LineRow[]> {
  return tx
    .select()
    .from(journalLines)
    .where(and(eq(journalLines.journalEntryId, entryId), isNull(journalLines.deletedAt)))
    .orderBy(asc(journalLines.sort))
}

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

/** The code of the journal an entry was posted in — `MISC`, `INV` — or null
 *  for an entry posted before journals existed (`journalId` null, shown as a
 *  legacy entry by every other reader of this column). */
async function journalCodeOf(tx: Tx, journalId: string | null): Promise<string | null> {
  if (!journalId) return null
  const [row] = await tx
    .select({ code: accountJournals.code })
    .from(accountJournals)
    .where(and(eq(accountJournals.id, journalId), isNull(accountJournals.deletedAt)))
    .limit(1)
  return row?.code ?? null
}

/** The entry and its lines, the shape the detail drawer reads. Account *names*
 *  are joined in by the caller where it has them; the line itself carries the
 *  code, which is what a bookkeeper reads and what the line actually stores. */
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

/** The names of the accounts these lines touch, so the drawer can show
 *  "1100 Accounts Receivable" without the client fetching the whole chart. */
async function accountNames(tx: Tx, codes: readonly string[]): Promise<Map<string, string>> {
  if (codes.length === 0) return new Map()
  const unique = [...new Set(codes)]
  const rows = await tx
    .select({ code: chartOfAccounts.code, name: chartOfAccounts.name })
    .from(chartOfAccounts)
    .where(and(isNull(chartOfAccounts.deletedAt), inArray(chartOfAccounts.code, unique)))
  return new Map(rows.map((row) => [row.code, row.name]))
}

/** Reads back the entry just written and presents it. One read rather than
 *  reconstructing the response from the input: what the ledger holds is the
 *  answer, and if the two ever differed the ledger would be right. */
async function readBack(tx: Tx, entryId: string) {
  const entry = await loadEntry(tx, entryId)
  const lines = await loadLines(tx, entry.id)
  return presentEntry(
    entry,
    lines,
    await accountNames(tx, lines.map((line) => line.accountCode)),
    await journalCodeOf(tx, entry.journalId),
  )
}

export function registerLedgerRoutes(app: FastifyInstance, deps: LedgerDeps): void {
  /* ------------------------------------------------- post a manual entry */
  app.post('/accounting/journal-entries', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parseOr400(journalEntryCreate, request.body, 'Invalid journal entry.')

    const body = await withTenant(deps.db, principal, async (tx) => {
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
      const presented = await readBack(tx, entryId)
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'journal_entry',
        entityId: entryId,
        after: presented,
        ...metaOf(request),
      })
      return presented
    })
    reply.code(201)
    return body
  })

  /* ------------------------------------------------------ an entry's lines
   *
   * The header is already served by the generic collection router — the
   * `journalEntries` collection is read-only but readable — so this adds only
   * what that router cannot join: the lines, each with its account's name. The
   * same split `routes/payables.ts` makes for a bill and its payments, and the
   * reason the path is `/lines` rather than `/:id`: declaring a second
   * `GET /accounting/journal-entries/:id` would collide with the generic one. */
  app.get('/accounting/journal-entries/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const entry = await loadEntry(tx, id)
      const lines = await loadLines(tx, entry.id)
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
    })
  })

  /* ----------------------------------------------------- reverse an entry */
  app.post('/accounting/journal-entries/:id/reverse', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const input = parseOr400(journalEntryReverse, request.body, 'Invalid reversal.')
    const { id } = request.params as { id: string }

    const body = await withTenant(deps.db, principal, async (tx) => {
      const original = await loadEntry(tx, id, { forUpdate: true })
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
      const [mirrored] = await tx
        .select({ code: journalEntries.code })
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.reversedEntryId, original.id),
            isNull(journalEntries.deletedAt),
          ),
        )
        .limit(1)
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
      const lines = await loadLines(tx, original.id)
      if (lines.length === 0) {
        /* An entry with no lines predates `journal_lines` (the header-only
         * era). There is nothing to mirror, and inventing a mirror from the
         * header totals would guess which accounts it touched. */
        throw ruleViolated(
          `${original.code} has no lines recorded, so there is nothing to mirror. Post a correcting entry instead.`,
        )
      }
      const entryDate = input.entryDate ?? utcToday()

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

      const presented = await readBack(tx, reversalId)
      await writeAudit(tx, {
        actor: principal,
        action: 'reverse',
        entity: 'journal_entry',
        entityId: original.id,
        after: { reversalId, reversalCode: presented.code, reason: input.reason, entryDate },
        ...metaOf(request),
      })
      return { original: original.code, reversal: presented }
    })
    reply.code(201)
    return body
  })

  /* ---------------------------------------------------------- the periods */
  app.get('/accounting/periods', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as { months?: string }
    const asked = Number(query.months)
    /* 1..60 months. The default of twelve is a year of close history, which is
     * what the screen shows; sixty is five years, past which the list stops
     * being a list. */
    const months = Number.isInteger(asked) && asked >= 1 && asked <= 60 ? asked : 12
    return withTenant(deps.db, principal, async (tx) => ({
      rows: await listPeriods(tx, { months }),
    }))
  })

  /* -------------------------------------------------------- close a month */
  app.post('/accounting/periods/:period/lock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { period } = request.params as { period: string }
    const key = fiscalPeriodKey.safeParse(period)
    if (!key.success) throw badRequest(key.error.issues[0]?.message ?? 'Invalid period.', 'period')
    const input = parseOr400(fiscalPeriodLock, request.body, 'Invalid lock.')

    return withTenant(deps.db, principal, async (tx) =>
      setPeriod(tx, principal, request, {
        period: key.data,
        status: 'locked',
        note: input.note ?? null,
      }),
    )
  })

  /* ------------------------------------------------------- reopen a month */
  app.post('/accounting/periods/:period/unlock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { period } = request.params as { period: string }
    const key = fiscalPeriodKey.safeParse(period)
    if (!key.success) throw badRequest(key.error.issues[0]?.message ?? 'Invalid period.', 'period')
    const input = parseOr400(fiscalPeriodUnlock, request.body, 'Invalid reopening.')

    return withTenant(deps.db, principal, async (tx) =>
      setPeriod(tx, principal, request, {
        period: key.data,
        status: 'open',
        reason: input.reason,
      }),
    )
  })
}

/** Locks or reopens one month, upserting the row.
 *
 *  Both directions in one function because they are one write with two sets of
 *  stamps, and splitting them duplicated the upsert — which is the part that
 *  has to be right under concurrency. `ON CONFLICT (org_id, period) DO UPDATE`
 *  against `fiscal_periods_org_period_idx` makes two simultaneous locks of the
 *  same month settle on one row instead of one of them failing on the unique
 *  index.
 */
async function setPeriod(
  tx: Tx,
  principal: Principal,
  request: Parameters<typeof metaOf>[0],
  input:
    | { period: string; status: 'locked'; note: string | null }
    | { period: string; status: 'open'; reason: string },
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

  const [row] = await tx
    .insert(fiscalPeriods)
    .values(values as typeof fiscalPeriods.$inferInsert)
    .onConflictDoUpdate({
      target: [fiscalPeriods.orgId, fiscalPeriods.period],
      set: {
        status: values.status,
        note: values.note,
        lockedAt: values.lockedAt,
        lockedBy: values.lockedBy,
        reopenedAt: values.reopenedAt,
        reopenedBy: values.reopenedBy,
        reopenReason: values.reopenReason,
        deletedAt: null,
        updatedBy: principal.userId,
      },
    })
    .returning()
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
    ...metaOf(request),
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
