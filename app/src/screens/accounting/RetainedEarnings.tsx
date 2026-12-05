import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobilePageHeader, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Money, formatSar } from '@/components/ui/Money'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { financeReports, type NetIncomeYear, type YearEndCloseRegister } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { AGGREGATE_GAP } from './reporting'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { ledger, ledgerFailureMessage, ledgerWritable } from './ledger-api'
import { useNetIncomeByYear, useTrialBalance } from './useFinanceReports'

/** The year-end close: where a closed year's result went, and the one action
 *  that puts it there.
 *
 *  Everything shown is the server's. The client sends a year and nothing else
 *  — every figure the close posts is computed over the posted ledger, and a
 *  screen that could send an amount could close a year at a number the ledger
 *  does not hold.
 *
 *  Which years may be closed is the server's answer too (`closable`): a year
 *  qualifies only when it has trading in it, every one of its months is
 *  locked, and it has not been closed. Deriving that here would mean a button
 *  that is refused, and the three conditions live where they are enforced.
 *
 *  Closing is `accounting:a` — the authority that locks a period, not the
 *  permission that posts into one. Without it the register is still shown:
 *  reading the books is `accounting:v`.
 */
function YearEndClosePanel() {
  const { t } = usePreferences()
  const { can } = useSession()
  const [register, setRegister] = useState<YearEndCloseRegister | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  /** The year whose note is being typed, and the note so far. */
  const [closing, setClosing] = useState<number | null>(null)
  const [note, setNote] = useState('')

  const mayClose = can('accounting', 'a')
  const client = useQueryClient()

  const load = async () => {
    setFailure(null)
    try {
      setRegister(await ledger.yearEndCloses())
    } catch (cause) {
      setFailure(ledgerFailureMessage(cause, t('The year-end closes could not be read.'), t))
    }
  }

  useEffect(() => {
    if (!ledgerWritable) return
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = async (year: number) => {
    setBusy(year)
    setFailure(null)
    try {
      await ledger.closeYear({ year, ...(note.trim() ? { note: note.trim() } : {}) })
      setClosing(null)
      setNote('')
      await load()
      /* A close moves the ledger, so every cached report of it is stale: the
       * trial balance and net income by year on this same page, and whatever
       * statement or ledger report was last visited. `App.tsx` gives queries
       * a 60-second stale time and no refetch on focus, so nothing refreshes
       * them on its own — the register would show the new retained earnings
       * beside a trial balance still carrying the year's revenue. */
      await client.invalidateQueries({ queryKey: ['finance-report'] })
      await client.invalidateQueries({ queryKey: ['finance-statement'] })
    } catch (cause) {
      setFailure(ledgerFailureMessage(cause, t('The year could not be closed.'), t))
    } finally {
      setBusy(null)
    }
  }

  if (!ledgerWritable) {
    return (
      <Card className="p-4">
        <p className="text-[13px] font-semibold text-heading">{t('Closing a year')}</p>
        <p className="mt-1 text-xs text-muted">
          {t('Closing a fiscal year posts an entry to the ledger, so it needs the live API.')}
        </p>
      </Card>
    )
  }

  const retained = register?.retainedEarnings

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex rounded bg-tint-blue p-2 text-salis-blue">
          <Icon name="Landmark" size={18} />
        </span>
        <div className="flex-1">
          <p className="text-[13px] font-semibold text-heading">{t('Closing a year')}</p>
          <p className="mt-0.5 text-xs text-muted">
            {t('A year-end close carries the year’s revenue and expense to retained earnings and leaves the profit-and-loss accounts at zero. Every month of the year must be closed first.')}
          </p>
        </div>
      </div>

      {failure ? (
        <p
          className="mt-3 rounded border border-border bg-tint-orange px-3 py-2 text-[12px] text-salis-orange-ink"
          role="alert"
        >
          {failure}
        </p>
      ) : null}

      {register === null && !failure ? (
        <p className="mt-3 text-xs text-muted">{t('Reading the year-end closes…')}</p>
      ) : null}

      {/* The balance, or the account's absence. `3100` is in the seeded chart,
          so an absence means a chart imported without it — and saying so is
          not the same as showing a zero. */}
      {retained ? (
        <p className="mt-3 border-t border-border pt-3 text-[12.5px] text-muted">
          {retained.exists ? (
            <>
              {t('Retained earnings')}{' '}
              <span className="font-mono text-heading" dir="ltr">
                {retained.accountCode}
              </span>
              {': '}
              <span className="font-semibold text-salis-blue">{retained.balance}</span>
            </>
          ) : (
            t('This chart has no retained-earnings account, so there is no balance to show and none is estimated. A year cannot be closed until the account exists.')
          )}
        </p>
      ) : null}

      {register !== null && register.rows.length === 0 ? (
        <p className="mt-3 text-xs text-muted">{t('No fiscal year has been closed yet.')}</p>
      ) : null}

      <ul className="mt-3 flex flex-col gap-2">
        {(register?.rows ?? []).map((row) => (
          <li key={row._id} className="flex flex-wrap items-center gap-3 border-t border-border pt-2">
            <span className="text-[13px] font-semibold text-heading">
              {t('FY')} {row.fiscalYear}
            </span>
            <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Closed')}</Badge>
            <span className="font-mono text-xs text-muted" dir="ltr">
              {row.periodFrom} → {row.periodTo}
            </span>
            <span className="text-xs text-muted">
              {t('Net income')}{' '}
              <span className={row.netIncomeHalalas < 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue'}>
                {row.netIncome}
              </span>
            </span>
            <span className="text-xs text-muted">
              {t('Retained earnings after')} {row.retainedEarningsAfter}
            </span>
            {row.journalEntryCode ? (
              <span className="font-mono text-xs text-muted" dir="ltr">
                {row.journalEntryCode}
              </span>
            ) : null}
            {row.note ? <span className="text-xs text-muted">{row.note}</span> : null}
          </li>
        ))}
      </ul>

      {/* What may be closed next. Nothing is offered when the server offers
          nothing — a year with an open month is not closable, and the panel
          does not invite an action the ledger will refuse. */}
      {mayClose && (register?.closable.length ?? 0) > 0 ? (
        <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
          {(register?.closable ?? []).map((year) => (
            <div key={year} className="flex flex-wrap items-end gap-2">
              {closing === year ? (
                <>
                  <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted">
                      {t('A note on this close (optional)')}
                    </span>
                    <Input
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder={t('Audit signed off')}
                      aria-label={t('A note on this close (optional)')}
                      inputSize="sm"
                    />
                  </label>
                  <Button size="sm" disabled={busy === year} onClick={() => void close(year)}>
                    {t('Close the year')}
                  </Button>
                </>
              ) : (
                <Button
                  variant="subtle"
                  size="sm"
                  disabled={busy === year}
                  onClick={() => {
                    setClosing(year)
                    setNote('')
                  }}
                  aria-label={t('Close this fiscal year')}
                >
                  <Icon name="Landmark" size={14} />
                  {t('Close')} {t('FY')} {year}
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {mayClose && register !== null && register.closable.length === 0 ? (
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted">
          {t('No year is ready to close. A year can be closed once it has postings in it and every one of its months is closed.')}
        </p>
      ) : null}
    </Card>
  )
}

/** Retained Earnings (F-160, BLK-004) — what the ledger can actually answer.
 *
 *  ### What this screen used to be
 *
 *  Four invented fiscal years. `MOCK_YEARS` held an opening balance, a net
 *  income, a dividend figure and a closing balance for 2023–2026 — sixteen
 *  monetary literals — and the KPI row derived a "Growth 467%" and a "Total
 *  Dividends Paid" from them. Every figure was typed into the component. On a
 *  screen whose subject is the owners' accumulated profit, that is the most
 *  consequential kind of fabrication in the product: it reads as audited
 *  history.
 *
 *  ### Which of those four columns are here now
 *
 *  One was derivable when this screen was rewritten; the year-end close of
 *  finance F2-08 made two more real. The fourth is still not recorded anywhere, and is still
 *  not shown.
 *
 *  - **Net income per year — real, and now computed.**
 *    `GET /accounting/reports/net-income-by-year` sums revenue less expense in
 *    SQL over the journal entries *dated* inside each year, counting only
 *    `status = 'posted'` ones, the same filter the trial balance's roll-up
 *    uses. Revenue is credit-less-debit and expense debit-less-credit on their
 *    own accounts, so a contra posting nets off instead of reading as income.
 *  - **Retained earnings itself — real since finance F2-08.** `3100 Retained
 *    Earnings` is a seeded account the year-end close posts the year's result
 *    to, and `GET /accounting/year-end-closes` reports the register and the
 *    account's balance. A chart imported without a `3100` has no balance at
 *    all, and the panel says that rather than showing a zero: "no account"
 *    and "a zero balance" are different facts.
 *  - **Opening and closing balance per year — the closes, not a guess.** Each
 *    close row carries the twelve months it covered and where retained
 *    earnings stood immediately after it. A year nobody has closed has no such
 *    figure and is not given one.
 *  - **Dividends — still no source.** No dividends or distributions table
 *    exists anywhere in the schema, so "Total Dividends Paid" was summing
 *    nothing, and nothing here replaces it.
 *
 *  A growth percentage is gone with them: it was a ratio between two invented
 *  balances, and there is no pair of real balances to put in their place.
 *
 *  `net-income-by-year` still sends the three `*Tracked` flags, and two of them
 *  are now true: retained earnings and period closes are recorded. Dividends
 *  remain an explicit `false` — a zero there would read as "none were paid"
 *  rather than "none are recorded".
 *
 *  ### A closed year still shows the trading it did
 *
 *  The close zeroes a year's revenue and expense accounts, so a report that
 *  summed the ledger by year would show net income 0 for every closed year.
 *  The server excludes the close from a period's trading figures for exactly
 *  that reason (owner decision 2), so the table below reads the same before
 *  and after a close — and the close register beside it is where the result
 *  went.
 *
 *  ### Two real sources, kept apart on purpose
 *
 *  The per-year table reads the **ledger** (dated journal lines). The seeded
 *  system has no journal entries at all, so that table is legitimately empty
 *  today and fills as postings accumulate — an empty table is the honest
 *  report, and a zero row per year would not be.
 *
 *  The cumulative figure reads the **chart of accounts** via the trial balance's
 *  P&L roll-up, which *is* populated. It is labelled "to date" rather than as a
 *  year, because a stored account balance carries no date: it cannot be split
 *  into periods, and calling it a fiscal-year figure would be the same category
 *  error as the literals it replaced. Two sources, two different claims, said
 *  separately.
 *
 *  Totals are never re-summed here — each figure is the server's own, per the
 *  §A10 discipline the sibling reports follow. */

export function RetainedEarnings() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const report = useNetIncomeByYear()
  /* The populated source: stored account balances, cumulative and undated. */
  const trialBalance = useTrialBalance()

  const years: readonly NetIncomeYear[] = report.data?.years ?? []

  /** The latest year the ledger has posted entries for — not "this year": a
   *  year with no postings has no net income to report, and inventing a zero
   *  row for it would be the old literal in a new form. */
  const latest = years.length > 0 ? years[years.length - 1] : undefined

  const pnl = trialBalance.data?.profitAndLoss

  const stats: Stat[] = useMemo(
    () => [
      {
        /* The one figure that is populated today. "To date" is load-bearing:
         * it is the chart of accounts' cumulative position, not a period. */
        label: 'Net Income To Date',
        value: pnl ? formatSar(fromHalalas(pnl.netHalalas)) : '—',
        caption: 'Chart of accounts, cumulative',
        highlight: true,
      },
      {
        label: 'Latest Year With Postings',
        value: latest ? formatSar(fromHalalas(latest.netIncomeHalalas)) : '—',
        caption: latest ? `FY ${latest.year}` : 'Ledger has no posted entries',
        tone: 'info' as const,
      },
      {
        label: 'Years In The Ledger',
        value: years.length,
        caption: 'With posted journal entries',
      },
    ],
    [years, latest, pnl],
  )

  const columns: Column<NetIncomeYear>[] = [
    {
      header: 'Fiscal Year',
      cell: (y) => (
        <span className="font-medium text-heading">
          {t('FY')} {y.year}
        </span>
      ),
    },
    { header: 'Revenue', cell: (y) => <Money sar={fromHalalas(y.revenueHalalas)} />, className: 'text-end' },
    { header: 'Expense', cell: (y) => <Money sar={fromHalalas(y.expenseHalalas)} />, className: 'text-end' },
    {
      header: 'Net Income',
      cell: (y) => (
        <Money
          sar={fromHalalas(y.netIncomeHalalas)}
          className={y.netIncomeHalalas < 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue'}
        />
      ),
      className: 'text-end',
    },
    { header: 'Posted Entries', cell: (y) => y.entryCount, className: 'text-end' },
  ]

  /** The one column this screen is named after and still cannot show, with the
   *  reason it is missing from the schema rather than from this tenant.
   *
   *  Retained earnings and period closes used to be named here too. Both are
   *  recorded now (`year_end_closes`, `3100 Retained Earnings`), so the panel
   *  above shows them and this note no longer claims otherwise. Dividends
   *  remain unrecorded, and a zero in their place would read as "none were
   *  paid" rather than "none are recorded". */
  const notTracked = (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-inset px-4 py-3">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-heading">
        <Icon name="Info" size={14} className="flex-shrink-0 text-salis-blue" />
        {t('Why no dividends are shown')}
      </p>
      <p className="m-0 text-[12.5px] leading-relaxed text-muted">
        {t('No dividends or distributions are recorded anywhere in this system, so none are shown and none are estimated — a zero here would read as "none were paid" rather than "none are recorded". Retained earnings itself comes from the year-end closes above; the table below is the annual net income that feeds them, and a closed year keeps reporting the trading it did.')}
      </p>
    </div>
  )

  const header = isMobile ? (
    <MobilePageHeader
      icon="TrendingUp"
      title="Retained Earnings"
      subtitle={t('Net income by fiscal year, from the posted ledger')}
    />
  ) : (
    <FeatureHeader
      icon="TrendingUp"
      title={t('Retained Earnings')}
      subtitle={t('Net income by fiscal year, from the posted ledger')}
    />
  )

  if (financeReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="TrendingUp"
          title={t('Retained Earnings')}
          collection={AGGREGATE_GAP.netIncome}
          detail={t('Net income per fiscal year is summed by the server over the posted ledger. This build has no API configured, so there is nothing to sum and no figure is shown.')}
        />
      </div>
    )
  }

  if (report.isLoading) return <Loading label="Loading net income by year..." />
  if (report.isError) {
    return <ErrorState description={report.error?.message} onRetry={() => void report.refetch()} />
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <YearEndClosePanel />
      {notTracked}
      <ServerTotalsNote endpoint="GET /accounting/reports/net-income-by-year" />
      {isMobile ? (
        <MobileTotals
          label="Totals"
          items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
        />
      ) : (
        <StatRow stats={stats} />
      )}

      <DataTable
        caption="Net income by fiscal year"
        columns={columns}
        rows={years as NetIncomeYear[]}
        rowKey={(y) => String(y.year)}
        mobileCard={(y) => (
          <>
            <MobileCardHeader title={`${t('FY')} ${y.year}`} />
            <MobileCardRow label={t('Revenue')}>
              <Money sar={fromHalalas(y.revenueHalalas)} />
            </MobileCardRow>
            <MobileCardRow label={t('Net Income')}>
              <Money
                sar={fromHalalas(y.netIncomeHalalas)}
                className={y.netIncomeHalalas < 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue'}
              />
            </MobileCardRow>
          </>
        )}
        empty={
          <EmptyState
            icon="TrendingUp"
            title={t('No posted journal entries yet')}
            description={t('Net income per year is computed from dated journal entries, and none have been posted yet. The cumulative figure above is from the chart of accounts, which carries no dates and cannot be split by year.')}
          />
        }
      />
    </div>
  )
}
