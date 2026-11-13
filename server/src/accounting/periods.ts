/** Whether the ledger may still move inside a given month.
 *
 *  One function answers that — `assertPeriodOpen` — and `postJournalEntry` is
 *  the only caller that matters, because it is the only writer to
 *  `journal_lines`. Putting the check there rather than in each route is the
 *  same argument the posting gateway itself rests on: a rule enforced in one
 *  place is a rule, and a rule enforced in eleven routes is a rule with ten
 *  places to forget it.
 *
 *  That has a consequence worth stating plainly, because it changes the
 *  behaviour of features that have nothing to do with this one: once January
 *  is locked, issuing an invoice dated in January fails, and so does recording
 *  a payment, posting a supplier bill or approving an expense dated there.
 *  That is what a period lock is for. The refusal is a 422 carrying the month,
 *  so the screen can say which month is shut rather than reporting a generic
 *  failure.
 *
 *  A month with no `fiscal_periods` row is open. There is no seeded calendar
 *  (see `drizzle/0151` for why), so "no row" is the overwhelmingly common case
 *  and reading it as open is this module's job, in one place, so no caller has
 *  to remember that absence means permission.
 *
 *  There is **one** exception to the lock, and it is in this file, at
 *  `assertPeriodOpen`: the year-end close. It is a deliberate documented hole
 *  rather than an oversight, it is the owner's decision of 2026-11-07, and the
 *  comment there states it and the three conditions that keep it narrow. The
 *  hole exists nowhere else, and no route may grant itself one — the gateway
 *  is the only caller of this function.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { YEAR_END_CLOSE_SOURCE, periodOf, type FiscalPeriodStatus } from '@salis/contract'
import { fiscalPeriods } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ruleViolated } from '../http/errors'
import { readOrgDecision } from '../routes/org-decisions'
import { hasPermission } from '../security/permissions'

/** The stored state of one month, with absence read as `open`. */
export async function readPeriodStatus(
  tx: Tx,
  period: string,
): Promise<FiscalPeriodStatus> {
  const [row] = await tx
    .select({ status: fiscalPeriods.status })
    .from(fiscalPeriods)
    .where(and(eq(fiscalPeriods.period, period), isNull(fiscalPeriods.deletedAt)))
    .limit(1)
  return row?.status === 'locked' ? 'locked' : 'open'
}

/** Refuses a posting dated into a locked month.
 *
 *  `entryDate` is `YYYY-MM-DD`; the month is its first seven characters, which
 *  is what `periodOf` does and the only arithmetic involved. No time zone
 *  enters into it: an entry date is already a calendar day chosen by whoever
 *  posted it, not an instant to be converted.
 *
 *  ── THE ONE HOLE IN THE LOCK ────────────────────────────────────────────
 *
 *  A `year_end_close` posting is accepted into a locked month. This is a
 *  deliberate, documented hole, not an oversight, and this is the only place
 *  it exists — the owner's decision of 2026-11-07, recorded in §"Phase 4" of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  Why there has to be one: the close is dated the last day of the fiscal year
 *  it closes, where an accountant expects to find it, and a year is not closed
 *  until every month in it is locked. Those two facts together mean the close
 *  is by definition a posting into a locked month. The alternative — dating
 *  the close into the following year to slip past the lock — was rejected: a
 *  closing entry sitting outside the year it closes misleads whoever audits
 *  the ledger afterwards, and the workaround would be invisible in review.
 *
 *  What keeps the hole narrow, all three required:
 *
 *   1. `source` is exactly `year_end_close`. No other source, and a manual
 *      entry (source null) can never claim it — the gateway sets `source`
 *      from its own input, and the only route that passes this one is
 *      `routes/year-end-close.ts`.
 *   2. The caller holds `accounting:a` — the same authority that locked the
 *      months in the first place, and one the data-entry permission
 *      (`accounting:c`) does not carry.
 *   3. **Every** month of that fiscal year is already locked. A year with one
 *      month still open is not closable: the figure the close would carry to
 *      retained earnings could still move underneath it.
 *
 *  And the close is audited by the route that posts it (`action: 'close'` on
 *  `entity: 'year_end_close'`, naming the exemption), so the one posting that
 *  went into a locked year is answerable from the audit log.
 */
export async function assertPeriodOpen(
  tx: Tx,
  principal: Principal,
  input: { entryDate: string; source: string | null },
): Promise<void> {
  const period = periodOf(input.entryDate)
  /* The close is checked before the lock on its own month is read, not after.
   * Its three conditions are statements about the whole fiscal year, so they
   * have to hold whether or not the last month happens to be shut already —
   * and the last month is exactly the one a close is dated into. Reading the
   * lock first and returning early when it was open skipped all three: the
   * year could be closed with months still open (the figure carried to
   * retained earnings could then still move under it, which is the harm the
   * refusal below names), by a caller without `accounting:a`, on an entry not
   * dated the year's last day. The suite pins all three. */
  if (input.source === YEAR_END_CLOSE_SOURCE) {
    await assertCloseMayEnterLockedYear(tx, principal, input.entryDate)
    return
  }
  if ((await readPeriodStatus(tx, period)) !== 'locked') return
  throw ruleViolated(
    `${period} is closed, so nothing more can be posted into it. Reopen the period to post, or date this entry in an open month.`,
    'entryDate',
  )
}

/** The three conditions of the exemption above, checked in the order that
 *  gives the most useful refusal first. Throws `rule_violated`; returning
 *  normally is what lets one posting through the lock. */
async function assertCloseMayEnterLockedYear(
  tx: Tx,
  principal: Principal,
  entryDate: string,
): Promise<void> {
  if (!hasPermission(principal, 'accounting', 'a')) {
    throw ruleViolated(
      'Closing a fiscal year posts into months that are already locked, so it takes ledger authority (accounting:a) rather than the permission to post.',
    )
  }
  const startMonth = await readOrgDecision(tx, principal.orgId, 'finance.fiscalYearStartMonth')
  const year = fiscalYearOf(startMonth, entryDate)
  const bounds = fiscalYearBounds(startMonth, year)
  if (entryDate !== bounds.to) {
    throw ruleViolated(
      `A year-end close is dated the last day of its fiscal year (${bounds.to}), not ${entryDate}.`,
      'entryDate',
    )
  }
  const open = await openMonthsIn(tx, bounds.months)
  if (open.length > 0) {
    throw ruleViolated(
      `FY${year} cannot be closed while ${open.join(', ')} ${open.length === 1 ? 'is' : 'are'} still open. Lock every month of the year first — the close carries a figure that can still move until they are shut.`,
    )
  }
}

/** Which of `months` carry no lock. One statement rather than twelve reads,
 *  and absence is read as open here exactly as `readPeriodStatus` reads it. */
async function openMonthsIn(tx: Tx, months: readonly string[]): Promise<string[]> {
  if (months.length === 0) return []
  const rows = await tx
    .select({ period: fiscalPeriods.period, status: fiscalPeriods.status })
    .from(fiscalPeriods)
    .where(and(inArray(fiscalPeriods.period, [...months]), isNull(fiscalPeriods.deletedAt)))
  const locked = new Set(rows.filter((row) => row.status === 'locked').map((row) => row.period))
  return months.filter((month) => !locked.has(month))
}

/* ------------------------------------------------------------ fiscal years */

export interface FiscalYearBounds {
  /** `fiscal` when the organization has set `finance.fiscalYearStartMonth`
   *  (D-001), `calendar` when it has not. The two are the same thing when the
   *  setting is 1; the label is still worth carrying, because a report that
   *  says "fiscal" when nothing was configured is claiming a decision nobody
   *  made. */
  basis: 'fiscal' | 'calendar'
  /** The calendar year the fiscal year starts in. */
  year: number
  from: string
  to: string
  /** Every `YYYY-MM` the year covers, in order. Twelve of them. */
  months: string[]
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** The bounds of fiscal year `year`, labelled by the calendar year it starts
 *  in — the meaning `?year=` already has on every finance report.
 *
 *  One copy of this arithmetic: `resolvePeriod` in `routes/finance-statements.ts`
 *  uses it for `?year=`, the exemption above uses it to decide which months a
 *  close needs locked, and `routes/year-end-close.ts` uses it to compute the
 *  close itself. Three readings of "which twelve months is FY2025" that could
 *  disagree would be three different closes. */
export function fiscalYearBounds(startMonth: number | null, year: number): FiscalYearBounds {
  const start = startMonth ?? 1
  const months: string[] = []
  for (let step = 0; step < 12; step += 1) {
    const day = new Date(Date.UTC(year, start - 1 + step, 1))
    months.push(`${day.getUTCFullYear()}-${pad2(day.getUTCMonth() + 1)}`)
  }
  /* Day 0 of the month after the last one is that month's last day. */
  const end = new Date(Date.UTC(year, start - 1 + 12, 0))
  return {
    basis: startMonth === null ? 'calendar' : 'fiscal',
    year,
    from: `${year}-${pad2(start)}-01`,
    to: end.toISOString().slice(0, 10),
    months,
  }
}

/** Which fiscal year a calendar day falls in, by its label. With an April
 *  start, 2026-03-31 is in FY2025 and 2026-04-01 is in FY2026. */
export function fiscalYearOf(startMonth: number | null, isoDay: string): number {
  const year = Number(isoDay.slice(0, 4))
  const month = Number(isoDay.slice(5, 7))
  return startMonth !== null && month < startMonth ? year - 1 : year
}

/** Months a close screen or a period picker should offer, newest first:
 *  every month that carries a row, plus every month from the current one back
 *  `months` steps, so an organization that has closed nothing still sees a
 *  list to act on. Stored rows win, because they carry the lock and its note.
 */
export async function listPeriods(
  tx: Tx,
  options: { months?: number; today?: Date } = {},
): Promise<
  {
    period: string
    status: FiscalPeriodStatus
    note: string | null
    lockedAt: string | null
    lockedBy: string | null
    reopenedAt: string | null
    reopenReason: string | null
  }[]
> {
  const months = options.months ?? 12
  const now = options.today ?? new Date()
  const stored = await tx
    .select()
    .from(fiscalPeriods)
    .where(isNull(fiscalPeriods.deletedAt))
  const byPeriod = new Map(stored.map((row) => [row.period, row]))

  const recent: string[] = []
  for (let back = 0; back < months; back += 1) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1))
    recent.push(day.toISOString().slice(0, 7))
  }

  const all = [...new Set([...byPeriod.keys(), ...recent])].sort().reverse()
  return all.map((period) => {
    const row = byPeriod.get(period)
    return {
      period,
      status: row?.status === 'locked' ? ('locked' as const) : ('open' as const),
      note: row?.note ?? null,
      lockedAt: row?.lockedAt ? row.lockedAt.toISOString() : null,
      lockedBy: row?.lockedBy ?? null,
      reopenedAt: row?.reopenedAt ? row.reopenedAt.toISOString() : null,
      reopenReason: row?.reopenReason ?? null,
    }
  })
}
