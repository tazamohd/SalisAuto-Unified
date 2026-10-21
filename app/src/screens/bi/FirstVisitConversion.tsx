import { DataTable, type Column } from '@/components/ui/DataTable'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type FirstVisitConversionReport, type PeriodQuery } from '@/data/repository'
import { formatBps, NotTrackedNote } from '@/screens/accounting/PeriodControls'
import { BarList } from './BiViews'
import { useFirstVisitConversion } from './useBiReports'

/** First-Visit Conversion (`GET /crm/reports/first-visit-conversion`).
 *
 *  How many of the customers who first came in came back, and over what
 *  window. The definition is the server's, not this screen's: the server owns
 *  the report's arithmetic, so it owns the sentence that says what "converted"
 *  means, and the screen shows that sentence — translated where a translation
 *  exists — rather than paraphrasing it.
 *
 *  The window is the organization's (D-018). While it is unset the cohort is
 *  still counted — it is a count of recorded first visits, not a judgement —
 *  but nobody is called converted and no rate is shown, because a rate over a
 *  window this code invented would be a definition nobody made. */
export function FirstVisitConversion({ query }: { query: PeriodQuery }) {
  const { t } = usePreferences()
  const report = useFirstVisitConversion(query)
  const data = report.data

  if (report.isError) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="TrendingUp"
          title="First-visit conversion is unavailable"
          description={t('The server did not return this report. Try again, or check that the API is reachable.')}
        />
      </Card>
    )
  }

  if (!data) {
    return (
      <Card className="p-6">
        <p className="m-0 text-[13px] text-muted">{t('Loading first-visit conversion...')}</p>
      </Card>
    )
  }

  const stats: Stat[] = [
    {
      label: 'First Visits',
      value: data.counts.firstVisits,
      caption: 'Customers whose first visit falls in this period',
      highlight: true,
    },
    {
      label: 'Converted',
      value: data.counts.converted ?? '—',
      caption: data.returnWindow.configured
        ? t('Returned within the window below')
        : t('No return window is configured'),
      tone: data.returnWindow.configured ? 'info' : 'warning',
    },
    {
      label: 'Conversion Rate',
      value: formatBps(data.counts.conversionRateBps),
      caption: 'Converted over first visits',
    },
    {
      label: 'Came Back At All',
      value: data.counts.returnedEver,
      caption: 'Returned at any time, window aside',
    },
  ]

  const monthColumns: Column<FirstVisitConversionReport['byMonth'][number]>[] = [
    { header: 'Month', cell: (m) => <span dir="ltr" className="font-mono">{m.month}</span>, code: true },
    { header: 'First Visits', cell: (m) => m.firstVisits, className: 'text-end' },
    { header: 'Converted', cell: (m) => (m.converted === null ? '—' : m.converted), className: 'text-end' },
    { header: 'Came Back At All', cell: (m) => m.returnedEver, className: 'text-end' },
    {
      header: 'Conversion Rate',
      cell: (m) => (
        <span dir="ltr" className="font-mono">
          {formatBps(m.conversionRateBps)}
        </span>
      ),
      className: 'text-end',
    },
  ]

  return (
    <Section
      title="First-visit conversion"
      subtitle="How many of the customers who first came in came back"
    >
      <StatRow stats={stats} />
      <NotTrackedNote title="What counts as a conversion">
        {/* The same two sentences the route documents
            (server/src/routes/bi-reports.ts). They are written out here as
            literals because this app's dictionary is keyed on its own source:
            the server's copy is the API's statement of the definition, this
            one is the screen's, and the component test holds them to the same
            wording. */}
        <p className="m-0">
          {t(
            'A customer counts as converted when a further job card — one opened strictly after the first — was opened within the return window below.',
          )}
        </p>
        <p className="mt-1 mb-0 text-muted">
          {t(
            "A customer's first visit is their earliest recorded job card, read as a UTC calendar date. The cohort of a period is the customers whose first visit falls inside it.",
          )}
        </p>
        {data.returnWindow.configured ? (
          <p className="mt-1 mb-0 text-muted">
            {t('Return window:')}{' '}
            <span dir="ltr" className="font-mono text-body">
              {data.returnWindow.days}
            </span>{' '}
            {t('days')} <span dir="ltr" translate="no" className="font-mono">({data.returnWindow.decision})</span>
          </p>
        ) : (
          <p className="mt-1 mb-0 text-muted">
            {t('How many days after a first visit counts as a return is the organization’s decision, and it has not been set, so nobody is counted as converted.')}{' '}
            <span dir="ltr" translate="no" className="font-mono">({data.returnWindow.decision})</span>
          </p>
        )}
      </NotTrackedNote>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title="First visits by month">
          <BarList
            caption="First visits by month"
            rows={data.byMonth.map((m) => ({
              key: m.month,
              label: <span dir="ltr" className="font-mono">{m.month}</span>,
              value: m.firstVisits,
            }))}
            format={(v) => v}
          />
        </Section>
        <Section title="Conversion by month">
          <DataTable
            caption="First-visit conversion by month"
            columns={monthColumns}
            rows={data.byMonth}
            rowKey={(m) => m.month}
            empty={
              <p className="m-0 p-4 text-center text-[13px] text-muted">
                {t('No first visit was recorded in this period.')}
              </p>
            }
          />
        </Section>
      </div>
    </Section>
  )
}
