import { EndpointRef } from '@/components/ui/EndpointRef'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { formatSar } from '@/components/ui/Money'
import { isLive } from '@/data/repository'
import { useInvoicesSummary } from '@/screens/accounting/useFinanceReports'
import { fromHalalas } from '@/screens/finance/money'
import { AGGREGATE_GAP } from '@/screens/accounting/reporting'
import { isoDate, percentChange } from '@/screens/dashboard-metrics'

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
        <span className="text-xs text-muted">
          {t('Not connected')} · <EndpointRef value={AGGREGATE_GAP.sales} />
        </span>
      ),
    }
  }

  if (thisMonth.isLoading) return { value: '…', footer: null }
  if (thisMonth.error || !thisMonth.data) {
    return { value: '—', footer: <span className="text-xs text-danger">{t('Could not load revenue')}</span> }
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
            className={`inline-flex items-center gap-0.5 text-xs font-semibold ${change >= 0 ? 'text-salis-blue' : 'text-danger'}`}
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

/** The five job-card statuses the `jobs` collection actually carries (§F-036
 *  audit: the design bundle's six-stage Check-In→…→Delivered pipeline is a
 *  different, server-side workflow vocabulary — `workshop/stages.ts`'s
 *  `JOB_STAGES` — that the `jobs` list row does not expose. Deriving "5
 *  pending / 9 active" style figures from a stage `jobs` cannot report would
 *  be inventing them; these five are the ones it can. */
const STATUS_META = [
  { st: 'pending', label: 'Pending', icon: 'Clock', gradient: 'linear-gradient(135deg,var(--salis-orange),var(--orange-light))' },
  { st: 'in_progress', label: 'In Progress', icon: 'Wrench', gradient: 'linear-gradient(135deg,var(--salis-blue),var(--salis-blue-bright))' },
  { st: 'completed', label: 'Completed', icon: 'CheckCircle', gradient: 'linear-gradient(135deg,var(--salis-blue-bright),var(--chart-3))' },
  { st: 'delivered', label: 'Delivered', icon: 'Car', gradient: 'linear-gradient(135deg,var(--salis-navy),var(--navy-dark))' },
  { st: 'cancelled', label: 'Cancelled', icon: 'XCircle', gradient: 'linear-gradient(135deg,var(--text-muted),var(--neutral-400))' },
] as const

export function useJobStatusCounts(jobs: readonly { st: string }[]) {
  return STATUS_META.map((meta) => ({
    ...meta,
    count: jobs.filter((job) => job.st === meta.st).length,
  }))
}
