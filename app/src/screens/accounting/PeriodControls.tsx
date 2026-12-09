import { useState, type ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { RepositoryError, type PeriodQuery, type StatementPeriod } from '@/data/repository'
import { riyadhYear } from '@/lib/riyadhDate'
import { refusalText } from '@/lib/refusal-text'

/** Period selection shared by the pack-AA finance and BI screens.
 *
 *  The choice is "all time" or a year. What a year *means* is the server's
 *  answer, not this component's: a fiscal year when the organization has set
 *  `finance.fiscalYearStartMonth` (D-001), a calendar year when it has not. The
 *  resolved dates and the basis come back on every response, and `PeriodNote`
 *  states them, so the screen never implies a fiscal boundary nobody chose. */

export type PeriodChoice = 'all' | number

export function usePeriodChoice(initial: PeriodChoice = 'all') {
  const [choice, setChoice] = useState<PeriodChoice>(initial)
  const query: PeriodQuery = choice === 'all' ? {} : { year: choice }
  return { choice, setChoice, query }
}

/** "All time" plus the five most recent years, ending at the year today falls
 *  in (the server's `currentYear`, which already accounts for D-001). */
export function PeriodPicker({
  value,
  onChange,
  currentYear,
}: {
  value: PeriodChoice
  onChange: (next: PeriodChoice) => void
  currentYear?: number
}) {
  const { t } = usePreferences()
  /* Riyadh's year, not UTC's — on New Year's Eve the two disagree for three
   * hours, and the picker would be missing the year the workshop is in. */
  const latest = currentYear ?? riyadhYear()
  const years = [0, 1, 2, 3, 4].map((back) => latest - back)
  return (
    <label className="inline-flex items-center gap-2">
      <span className="text-[12px] font-medium text-muted">{t('Period')}</span>
      <Select
        size="md"
        aria-label={t('Reporting period')}
        value={value === 'all' ? 'all' : String(value)}
        onChange={(event) => onChange(event.target.value === 'all' ? 'all' : Number(event.target.value))}
      >
        <option value="all">{t('All time')}</option>
        {years.map((year) => (
          <option key={year} value={String(year)}>
            {year}
          </option>
        ))}
      </Select>
    </label>
  )
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

/** What the period resolved to, and on what basis. */
export function PeriodNote({ period }: { period: StatementPeriod }) {
  const { t } = usePreferences()
  const range =
    period.from || period.to ? (
      <span dir="ltr" translate="no" className="font-mono text-body">
        {period.from ?? '…'} → {period.to ?? '…'}
      </span>
    ) : (
      <span className="text-body">{t('All posted entries')}</span>
    )

  let basis: ReactNode = null
  if (period.basis === 'fiscal' && period.fiscalYearStartMonth) {
    basis = (
      <>
        {t('Fiscal year starting in')} {t(MONTHS[period.fiscalYearStartMonth - 1] ?? 'January')}
      </>
    )
  } else if (period.fiscalYearStartMonth === null) {
    basis = (
      <>
        {t('Calendar years: the fiscal year start month is not configured')}{' '}
        <span dir="ltr" translate="no" className="font-mono">({period.fiscalYearDecision})</span>
      </>
    )
  }

  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
      <Icon name="CalendarDays" size={14} className="flex-shrink-0 text-salis-blue" />
      <span>{t('Period')}:</span>
      {range}
      {basis ? <span>· {basis}</span> : null}
    </p>
  )
}

/** A short note stating something the report does not claim, and why. */
export function NotTrackedNote({ title, children }: { title: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-inset px-4 py-3">
      <p className="m-0 flex items-center gap-2 text-[13px] font-semibold text-heading">
        <Icon name="Info" size={14} className="flex-shrink-0 text-salis-blue" />
        {t(title)}
      </p>
      <div className="m-0 text-[12.5px] leading-relaxed text-muted">{children}</div>
    </div>
  )
}

/** Loading and error for a live report read, so each screen renders only its
 *  data path. */
export function ReportState({
  isLoading,
  error,
  onRetry,
  label,
}: {
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  label: string
}) {
  const { t, rtl } = usePreferences()
  if (isLoading) return <Loading label={label} />
  /* A refusal localizes; a plain read failure keeps its own already-worded
   * sentence (pack-aa-bi.test.tsx pins "The leaderboard is unreachable."). */
  if (error) {
    return (
      <ErrorState
        description={error instanceof RepositoryError ? refusalText(error, t, rtl) : error.message}
        onRetry={onRetry}
      />
    )
  }
  return null
}

/** A basis-points share as a percentage with one decimal, or an em dash. */
export function formatBps(bps: number | null | undefined): string {
  if (bps === null || bps === undefined) return '—'
  return `${(bps / 100).toFixed(1)}%`
}
