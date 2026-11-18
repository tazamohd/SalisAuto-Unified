import { useQuery } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { isLive } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fetchDeclinedJobsReport } from '@/screens/workshop/api'

/** "Why quotes are lost" (Quotes.dc.html, right-hand column).
 *
 *  Read from `GET /reports/declined-jobs`, which groups every declined
 *  estimate line by the reason the customer gave (the reject action refuses
 *  a decline without one). The server counts across all estimates, quotes and
 *  job-card estimates alike, and it counts lines, not whole quotes; the
 *  caption says so rather than letting the bars pass for a quote-only figure.
 *  Each share is this row's server count over the sum of the server's counts,
 *  so nothing here is summed from a page of rows. */

const REASON_LABEL: Record<string, string> = {
  cost: 'Cost',
  timing: 'Timing',
  second_opinion: 'Second opinion',
  not_urgent: 'Not urgent',
  trust: 'Trust',
  other: 'Other',
}

export function QuoteLossReasons() {
  const { t } = usePreferences()
  const report = useQuery({
    queryKey: ['reports', 'declined-jobs'],
    queryFn: () => fetchDeclinedJobsReport(),
    enabled: isLive,
    retry: false,
  })

  if (!isLive) {
    return (
      <NotAvailable
        title="Why quotes are lost"
        reason="Needs the live server: decline reasons are read from the workshop's server, which this build is not connected to."
      />
    )
  }

  const rows = report.data?.byReason ?? []
  const total = rows.reduce((sum, row) => sum + row.count, 0)

  return (
    <Card padded className="flex flex-col gap-3" aria-busy={report.isLoading || undefined}>
      <Bilingual en="Why quotes are lost" as="h2" className="font-display text-base font-bold text-heading" />
      <p className="m-0 text-xs text-muted">{t('Declined estimate lines by the reason given, job-card estimates included.')}</p>
      {report.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : report.isError ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="m-0 text-sm text-body">{t('The decline reasons could not be loaded.')}</p>
          <Button variant="secondary" size="md" onClick={() => void report.refetch()}>
            {t('Try again')}
          </Button>
        </div>
      ) : total === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No quote has been declined yet.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map((row) => {
            const pct = Math.round((row.count / total) * 100)
            return (
              <li key={row.reason} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-body">{t(REASON_LABEL[row.reason] ?? 'Other')}</span>
                  <span dir="ltr" className="font-mono font-semibold text-heading">{`${pct}%`}</span>
                </div>
                <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-chip">
                  <span className="block h-full rounded-full bg-salis-blue" style={{ width: `${pct}%` }} />
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
