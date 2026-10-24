import { useState } from 'react'
import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { biReports, type KpiFigure } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote, ReportState, formatBps } from '@/screens/accounting/PeriodControls'
import { ReportGap, ServerTotalsNote } from '@/screens/accounting/ReportControls'
import { DataModeBadge } from '@/components/shell/DataModeBadge'
import { useKpiReport } from './useBiReports'

/** KPI Dashboard (BLK-013 wave 2, pack AA), from `GET /bi/reports/kpis`.
 *
 *  One month's key figures against the organization's own targets. Every
 *  actual is derived — revenue from the posted ledger, job cards opened,
 *  average invoice and collection rate from the invoices raised, average
 *  rating from customer feedback, net margin from the ledger — and arrives with
 *  the integers it is made of. Every target is an organization setting with no
 *  default (D-010 … D-015): until one is set, its card says "target not
 *  configured" and names the decision, rather than measuring the month against
 *  a number this code chose. An actual with nothing to divide (no invoices, no
 *  ratings, no revenue) is shown as a dash, not a zero. */
const KPI_META: Record<string, { label: string; icon: string; caption: string }> = {
  revenue: { label: 'Revenue', icon: 'Wallet', caption: 'Posted to the ledger this month' },
  jobsOpened: { label: 'Job Cards Opened', icon: 'ClipboardList', caption: 'Opened this month' },
  averageInvoice: { label: 'Average Invoice', icon: 'Receipt', caption: 'Invoiced value over invoices raised' },
  collectionRate: { label: 'Collection Rate', icon: 'Banknote', caption: 'Paid over invoiced, for this month’s invoices' },
  customerRating: { label: 'Customer Rating', icon: 'Star', caption: 'Average of feedback given this month' },
  netMargin: { label: 'Net Margin', icon: 'TrendingUp', caption: 'Net income over revenue' },
}

function formatValue(unit: KpiFigure['unit'], value: number | null): string {
  if (value === null) return '—'
  switch (unit) {
    case 'halalas':
      return formatSar(fromHalalas(value))
    case 'bps':
      return formatBps(value)
    case 'tenths':
      return (value / 10).toFixed(1)
    default:
      return String(value)
  }
}

export function KPIDashboard() {
  const { t } = usePreferences()
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const report = useKpiReport(month)
  const data = report.data

  const header = (
    <FeatureHeader
      icon="Gauge"
      title="KPI Dashboard"
      subtitle="A month's key figures against the organization's targets"
      badge={<DataModeBadge screen="KPI-Dashboard" apiConfigured={biReports !== null} />}
      actions={
        biReports ? (
          <label className="inline-flex items-center gap-2">
            <span className="text-[12px] font-medium text-muted">{t('Month')}</span>
            <Input
              type="month"
              inputSize="md"
              dir="ltr"
              aria-label={t('Reporting month')}
              value={month}
              onChange={(event) => event.target.value && setMonth(event.target.value)}
            />
          </label>
        ) : null
      }
    />
  )

  if (biReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Gauge"
          title="KPI Dashboard"
          collection="GET /bi/reports/kpis"
          detail="Each KPI is derived by the server and compared with the organization's configured target. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  const unset = data?.kpis.filter((k) => !k.targetConfigured) ?? []
  /* A month with nothing recorded: every actual is zero, or a dash because
   * there was nothing to divide. Tiles of zeros against targets would read as
   * a month measured and missed; the month picker above stays so another can
   * be chosen. Targets not configured are still named below. */
  const quietMonth = data ? data.kpis.every((k) => k.actual === null || k.actual === 0) : false

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading KPIs..."
      />
      {data ? (
        <>
          <p className="m-0 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <Icon name="CalendarDays" size={14} className="text-salis-blue" />
            {t('Month')}:{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">
              {data.period.from} → {data.period.to}
            </span>
          </p>
          <ServerTotalsNote endpoint="GET /bi/reports/kpis" />
          {unset.length > 0 ? (
            <NotTrackedNote title="Some targets are not configured">
              {t('A target is the organization’s decision, so none is assumed. Each KPI without one shows its actual only, with the decision that would set it:')}{' '}
              <span dir="ltr" translate="no" className="font-mono">
                {unset.map((k) => k.decision).join(', ')}
              </span>
            </NotTrackedNote>
          ) : null}
          {quietMonth ? (
            <Card className="p-6">
              <EmptyState
                icon="Gauge"
                title="Nothing recorded in this month"
                description="No revenue, job card, invoice or customer feedback falls in this month. Choose another month above."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.kpis.map((kpi) => (
                <KpiTile key={kpi.key} kpi={kpi} />
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}

function KpiTile({ kpi }: { kpi: KpiFigure }) {
  const { t } = usePreferences()
  const meta = KPI_META[kpi.key] ?? { label: kpi.key, icon: 'Target', caption: '' }
  /* Progress towards a configured target, as drawn — the figure itself is the
   * actual and the target, both shown. */
  const progress =
    kpi.targetConfigured && kpi.target !== null && kpi.target > 0 && kpi.actual !== null
      ? Math.max(0, Math.min(1, kpi.actual / kpi.target))
      : null
  const met = kpi.targetConfigured && kpi.target !== null && kpi.actual !== null && kpi.actual >= kpi.target

  return (
    <Card className="flex flex-col gap-3 rounded-lg p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-[13px] font-medium text-muted">{t(meta.label)}</p>
          <p className="m-0 mt-1.5 font-display text-[26px] font-black leading-none text-heading" dir="ltr">
            {formatValue(kpi.unit, kpi.actual)}
          </p>
          {meta.caption ? <p className="m-0 mt-1.5 text-xs text-muted">{t(meta.caption)}</p> : null}
        </div>
        <span className="flex flex-shrink-0 text-salis-blue">
          <Icon name={meta.icon} size={22} />
        </span>
      </div>
      {kpi.targetConfigured ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-muted">{t('Target')}</span>
            <span dir="ltr" className={`font-mono font-semibold ${met ? 'text-salis-blue' : 'text-salis-orange'}`}>
              {formatValue(kpi.unit, kpi.target)}
            </span>
          </div>
          {progress !== null ? (
            <span className="h-2 overflow-hidden rounded-full bg-inset">
              <span
                className={`block h-full rounded-full ${met ? 'bg-salis-blue' : 'bg-salis-orange'}`}
                style={{ width: `${progress * 100}%` }}
              />
            </span>
          ) : null}
        </div>
      ) : (
        <p className="m-0 text-[12px] text-muted">
          {t('Target not configured')}{' '}
          <span dir="ltr" translate="no" className="font-mono">({kpi.decision})</span>
        </p>
      )}
    </Card>
  )
}
