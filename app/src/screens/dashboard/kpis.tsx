import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { formatSar } from '@/components/ui/Money'
import { isLive } from '@/data/repository'
import { useInvoicesSummary } from '@/screens/accounting/useFinanceReports'
import { fromHalalas } from '@/screens/finance/money'
import { AGGREGATE_GAP } from '@/screens/accounting/reporting'
import { isoDate, percentChange } from '@/screens/dashboard-metrics'
import { jobStatusCounts, type BoardStatus } from '@/screens/workshop/stages'

/** Total Revenue KPI: the server-computed period total (§A10 — the server
 *  sums, the client never adds up a page of invoices), for the current month
 *  to date versus the prior full month. On a build with no API (`isLive`
 *  false) there is no aggregate to show, so this says that plainly rather
 *  than repeating a fixture figure as if it were live. */
export function useRevenueMetric(): { value: string; footer: React.ReactNode } {
  const { t } = usePreferences()
  const now = new Date()
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)

  const thisMonth = useInvoicesSummary({ from: isoDate(startOfThisMonth), to: isoDate(now) })
  const lastMonth = useInvoicesSummary({ from: isoDate(startOfLastMonth), to: isoDate(endOfLastMonth) })

  if (!isLive) {
    return {
      value: '—',
      footer: (
        <span className="text-xs text-muted" data-endpoint={AGGREGATE_GAP.sales}>
          {t('Not available yet')}
        </span>
      ),
    }
  }

  if (thisMonth.isLoading) return { value: '…', footer: null }
  if (thisMonth.error || !thisMonth.data) {
    return { value: '—', footer: <span className="text-xs text-orange-ink">{t('Could not load revenue')}</span> }
  }

  const value = formatSar(fromHalalas(thisMonth.data.invoicedHalalas))
  const change =
    lastMonth.data ? percentChange(thisMonth.data.invoicedHalalas, lastMonth.data.invoicedHalalas) : null

  return {
    value,
    footer: (
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {change !== null ? (
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-semibold ${change >= 0 ? 'text-salis-blue' : 'text-orange-ink'}`}
          >
            <Icon name={change >= 0 ? 'ArrowUpRight' : 'ArrowDownRight'} size={14} />
            {Math.abs(change).toFixed(1)}%
          </span>
        ) : null}
        <span className="text-xs text-muted">{t('Month to date')}</span>
      </div>
    ),
  }
}

/** How the dashboard draws each board status: the icon and the gradient the
 *  design puts on the pipeline card.
 *
 *  The **vocabulary** is not here — it is the shared one
 *  (`screens/workshop/stages.ts`), so the dashboard cannot count a job card
 *  under a word the job queue does not use for it (SAL-08). This table is
 *  presentation only. */
const STATUS_STYLE: Record<BoardStatus, { icon: string; gradient: string }> = {
  pending: { icon: 'Clock', gradient: 'linear-gradient(135deg,var(--salis-orange),var(--orange-light))' },
  in_progress: { icon: 'Wrench', gradient: 'linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))' },
  completed: { icon: 'CheckCircle', gradient: 'linear-gradient(135deg,var(--salis-blue-bright),var(--chart-3))' },
  delivered: { icon: 'Car', gradient: 'linear-gradient(135deg,var(--salis-navy),var(--navy-dark))' },
  cancelled: { icon: 'XCircle', gradient: 'linear-gradient(135deg,var(--text-muted),var(--neutral-400))' },
}

/** The five job-card statuses, counted from the shared rule.
 *
 *  The count is the shared aggregation (`jobStatusCounts`), which reads the
 *  canonical status of every card — so the pipeline strip, the donut and the
 *  legend agree with each other, and with the job queue's own list, about
 *  which card is in which state (SAL-08). */
export function useJobStatusCounts(jobs: readonly { st?: string; stage?: string }[]) {
  return jobStatusCounts(jobs).map((entry) => ({
    st: entry.id,
    label: entry.label,
    count: entry.count,
    ...STATUS_STYLE[entry.id],
  }))
}
