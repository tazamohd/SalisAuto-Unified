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
 *  That is what a period lock is for. The refusal is a 422 carrying the month
 *  or the date, so the screen can say what is shut rather than reporting a
 *  generic failure.
 *
 *  A month with no `fiscal_periods` row is open. There is no seeded calendar
 *  (see `drizzle/0157` for why), so "no row" is the overwhelmingly common case
 *  and reading it as open is this module's job, in one place, so no caller has
 *  to remember that absence means permission.
 *
 *  `company_accounting_settings.fiscal_lock_date` is deliberately NOT read
 *  here yet, although its schema comment says it is "read from F2-07". Nothing
 *  on `main` can set it: `companyAccountingSettingsUpdate` carries no such key
 *  and the settings route validates every key it is given as an account id. A
 *  lock nobody can set is not a lock, and making it settable means a contract
 *  field, a change to that validation and a field on the Default Accounts
 *  screen — a change worth reviewing on its own rather than riding along with
 *  the month lock.
 *
 *  There is no exemption to the month lock. No route may grant itself one —
 *  the gateway is the only caller of this function.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { periodOf, type FiscalPeriodStatus } from '@salis/contract'
import { fiscalPeriods } from '../db/schema'
import type { Tx } from '../db/tenant'
import { ruleViolated } from '../http/errors'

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
 *  posted it, not an instant to be converted. */
export async function assertPeriodOpen(
  tx: Tx,
  input: { entryDate: string },
): Promise<void> {
  const period = periodOf(input.entryDate)
  if ((await readPeriodStatus(tx, period)) !== 'locked') return
  throw ruleViolated(
    `${period} is closed, so nothing more can be posted into it. Reopen the period to post, or date this entry in an open month.`,
    'entryDate',
  )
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
