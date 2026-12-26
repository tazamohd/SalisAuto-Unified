// Design: project/workshop-flow/ReportsHome.dc.html (and .Mobile)
import { useState, type ReactNode } from 'react'
import { Bilingual } from '@/components/ui/Bilingual'
import { BarList } from '@/components/ui/Charts'
import { Card } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { Unavailable } from '@/components/ui/Unavailable'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { financeReports, type InvoiceSummary } from '@/data/repository'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { invoiceStatusLabel } from '@/screens/finance/invoice-status'
import { fromHalalas } from '@/screens/finance/money'
import { fillText } from '@/screens/finance/sentence'
import { useInvoicesSummary } from '../useFinanceReports'

/** The reports home board: a period, a strip of key figures, the revenue
 *  picture and then the library of reports (which `Reports` renders below).
 *
 *  Every figure is a total `GET /invoices/summary` computed for the period.
 *  The board's daily-revenue bars, gross margin, bay utilisation and customer
 *  satisfaction have no endpoint the app calls, so each is an `Unavailable`
 *  region rather than a number. The board's «Revenue mix» is a split by
 *  service line, which the summary does not carry, so it is unavailable too;
 *  the split the summary does carry — by invoice status — is drawn under its
 *  own heading rather than passed off as the mix. The «Suggestion only» card
 *  has no source and is a `NotAvailable` region. */

export type Period = 'month' | 'quarter' | 'year'
export const PERIODS: readonly Period[] = ['month', 'quarter', 'year']

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** The inclusive `YYYY-MM-DD` bounds of the period that contains `now`, on
 *  this device's calendar, ending today. */
export function periodRange(period: Period, now: Date = new Date()): { from: string; to: string } {
  const startMonth = period === 'month' ? now.getMonth() : period === 'quarter' ? Math.floor(now.getMonth() / 3) * 3 : 0
  return { from: ymd(new Date(now.getFullYear(), startMonth, 1)), to: ymd(now) }
}

function Kpi({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-card p-4">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <div className="min-w-0 text-xl font-semibold text-heading">{children}</div>
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  )
}

export function PeriodTabs({ value, onChange }: { value: Period; onChange: (next: Period) => void }) {
  const { t } = usePreferences()
  const labels: Record<Period, string> = {
    month: t('This month'),
    quarter: t('This quarter'),
    year: t('This year'),
  }
  return (
    <div role="tablist" aria-label={t('Period')} className="inline-flex rounded-lg border border-border bg-card p-1">
      {PERIODS.map((period) => (
        <button
          key={period}
          type="button"
          role="tab"
          aria-selected={value === period}
          onClick={() => onChange(period)}
          className={cn(
            'min-h-11 rounded-md px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue',
            value === period ? 'bg-salis-blue text-white' : 'text-body hover:bg-chip',
          )}
        >
          {labels[period]}
        </button>
      ))}
    </div>
  )
}

const CASH_NOT_SERVED = 'The server did not send the notes and payments of this period.'

/** The strip and the revenue panels for one period's summary, or for none:
 *  `summary` undefined renders every figure as unavailable. */
export function OverviewView({ summary, reason }: { summary?: InvoiceSummary; reason: string }) {
  const collected = summary?.period?.collectedHalalas
  const { t } = usePreferences()
  const none = (label: string) => <Unavailable label={label} reason={reason} />
  return (
    <>
      <section aria-label={t('Key figures')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi label={t('Invoiced (incl. VAT)')} hint={summary ? t('Server total for the period') : undefined}>
          {summary ? <Money halalas={summary.invoicedHalalas} /> : none('Invoiced (incl. VAT)')}
        </Kpi>
        <Kpi label={t('Invoices')}>
          {summary ? <span dir="ltr" className="font-mono">{summary.count}</span> : none('Invoices')}
        </Kpi>
        <Kpi
          label={t('Collected')}
          hint={collected != null ? t('Paid in the period, less refunds') : undefined}
        >
          {collected != null ? (
            <Money halalas={collected} />
          ) : (
            <Unavailable label="Collected" reason={summary ? CASH_NOT_SERVED : reason} />
          )}
        </Kpi>
        <Kpi label={t('Credit notes')} hint={summary?.period ? t('Issued in the period') : undefined}>
          {summary?.period ? (
            <Money halalas={summary.period.creditNoteHalalas} />
          ) : (
            <Unavailable label="Credit notes" reason={summary ? CASH_NOT_SERVED : reason} />
          )}
        </Kpi>
        <Kpi
          label={t('Net invoiced')}
          hint={summary?.period ? t('Invoices and debit notes, less credit notes') : undefined}
        >
          {summary?.period ? (
            <Money halalas={summary.period.netInvoicedHalalas} />
          ) : (
            <Unavailable label="Net invoiced" reason={summary ? CASH_NOT_SERVED : reason} />
          )}
        </Kpi>
        <Kpi label={t('Gross margin')}>
          <Unavailable label="Gross margin" reason="The server holds no cost figures to work a margin from." />
        </Kpi>
        <Kpi label={t('Bay utilisation')}>
          <Unavailable label="Bay utilisation" reason="No bay utilisation figure is served to this report." />
        </Kpi>
        <Kpi label={t('Customer satisfaction')}>
          <Unavailable label="Customer satisfaction" reason="No satisfaction score is served to this report." />
        </Kpi>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <Card className="flex min-w-0 flex-[999_1_480px] flex-col gap-3 p-6">
          <Bilingual en="Daily revenue" as="h2" className="font-display text-xl font-bold text-heading" />
          <Unavailable
            label="Daily revenue"
            reason="The server returns one total for the period, not a figure per day."
          />
        </Card>
        <Card className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 p-6">
          <Bilingual en="Revenue mix" as="h2" className="font-display text-xl font-bold text-heading" />
          <Unavailable
            label="Revenue mix"
            reason="The invoice summary is not split by service line."
          />
        </Card>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <Card className="flex min-w-0 flex-[999_1_480px] flex-col gap-3 p-6">
          <Bilingual en="Invoiced by status" as="h2" className="font-display text-xl font-bold text-heading" />
          {summary ? (
            summary.byStatus.length ? (
              <BarList
                rows={summary.byStatus.map((row) => ({
                  label: fillText(t('{status}: {count} invoices'), {
                    status: t(invoiceStatusLabel(row.status)),
                    count: row.count,
                  }),
                  value: fromHalalas(row.invoicedHalalas),
                }))}
              />
            ) : (
              <p className="m-0 text-sm text-muted">{t('No invoices in range')}</p>
            )
          ) : (
            none('Invoiced by status')
          )}
        </Card>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col">
          <NotAvailable title="Suggestions" reason="There is no source for suggestions yet." />
        </div>
      </div>
    </>
  )
}

/** Container: owns the period and the one `GET /invoices/summary` read. */
export function ReportsOverview() {
  const { t } = usePreferences()
  const [period, setPeriod] = useState<Period>('month')
  const range = periodRange(period)
  const query = useInvoicesSummary(range)

  return (
    <section aria-label={t('Reports overview')} className="flex flex-col gap-6">
      <PeriodTabs value={period} onChange={setPeriod} />
      {financeReports === null ? (
        <OverviewView reason={t('Needs the live server')} />
      ) : query.isLoading ? (
        <Loading label={t('Summing the period…')} />
      ) : query.error || !query.data ? (
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      ) : (
        <OverviewView summary={query.data} reason="" />
      )}
    </section>
  )
}
