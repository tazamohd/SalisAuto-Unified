import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type ForecastRow } from '@/data/repository'
import { LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { Pill } from '@/screens/compliance/shared'
import { MethodNote, Num, PredictivePage, SettingsPanel } from './predictive-kit'

/** Smart Inventory Forecasting (BLK-013 wave 2, pack AJ; feature-map 059).
 *  Rendered the kit's all-zero tiles: nothing forecast anything.
 *
 *  `GET /predictive/inventory-forecast` reads what the stock ledger records
 *  leaving the shelf — `out` movements — in rolling weeks, and forecasts next
 *  week by the organization's chosen method (moving average or simple
 *  exponential smoothing, D-200..D-202). Days of cover, need over the horizon
 *  (D-203) and a suggested reorder point over the reorder lead time (pack AB's
 *  D-030) follow from it. The suggestion is shown beside the part's own reorder
 *  rule, if it has one; this screen never writes a rule or a requisition —
 *  that stays on Automated Reordering, done by a person. */
const PAGE_SIZE = 50

export function SmartInventoryForecasting() {
  const { t } = usePreferences()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const forecast = useQuery({
    queryKey: ['predictive', 'inventory-forecast', query, page],
    queryFn: () => predictiveApi!.inventoryForecast({ q: query || undefined, page, pageSize: PAGE_SIZE }),
    enabled: predictiveApi !== null,
  })

  const shell = (children: ReactNode) => (
    <PredictivePage icon="LineChart" title="Smart Inventory Forecasting" subtitle="Parts demand forecast from recorded stock issues">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return shell(<LiveOnlyNotice endpoint="predictive/inventory-forecast" />)
  if (forecast.isError) return shell(<ErrorState description={forecast.error?.message} onRetry={() => void forecast.refetch()} />)

  const data = forecast.data
  const methodLabel =
    data?.settings.method.value === 'exponential_smoothing'
      ? t('Simple exponential smoothing of weekly issues')
      : data?.settings.method.value === 'moving_average'
        ? t('Moving average of weekly issues')
        : t('No forecasting method chosen')

  const columns: Column<ForecastRow>[] = [
    { header: 'Part', cell: (r) => r.name },
    { header: 'SKU', cell: (r) => r.sku, code: true },
    { header: 'Available', cell: (r) => <Num>{r.available}</Num> },
    { header: 'Weekly issues (oldest first)', cell: (r) => <Num>{r.weeklySeries.join(' · ')}</Num> },
    { header: 'Forecast / week', cell: (r) => <Num>{r.weeklyForecast ?? '—'}</Num> },
    {
      header: 'Days of cover',
      cell: (r) =>
        r.daysOfCover === null ? (
          <span className="text-muted">{t('No recorded demand')}</span>
        ) : (
          <Num>{r.daysOfCover}</Num>
        ),
    },
    {
      header: 'Need over horizon',
      cell: (r) =>
        r.projectedNeed === null ? (
          <span className="text-muted">—</span>
        ) : r.shortfall ? (
          <Pill tone="orange">
            {r.projectedNeed} · {t('short by')} {r.shortfall}
          </Pill>
        ) : (
          <Num>{r.projectedNeed}</Num>
        ),
    },
    {
      header: 'Suggested reorder point',
      cell: (r) => (
        <span className="flex flex-col gap-0.5">
          <Num>{r.suggestedReorderPoint ?? '—'}</Num>
          {r.reorderRule ? (
            <span className="text-[11.5px] text-muted">
              {t('Rule:')} <Num>{r.reorderRule.reorderPoint}</Num>
            </span>
          ) : null}
        </span>
      ),
    },
  ]

  return shell(
    <>
      <MethodNote>
        {methodLabel}.{' '}
        {t('Demand is the stock issued from the shelf (out movements) in each of the last N rolling weeks; a week with no issues counts as zero. Transfers, damage and adjustments are not demand. Days of cover = available ÷ forecast daily demand. The suggested reorder point covers the reorder lead time at the forecast rate, with no safety stock added. Nothing here creates a reorder rule or a requisition.')}
      </MethodNote>

      {data ? (
        <SettingsPanel
          title="Forecast parameters"
          refresh={['predictive', 'inventory-forecast']}
          specs={[
            {
              setting: data.settings.method,
              label: 'Forecasting method',
              module: 'inventory',
              kind: 'select',
              options: [
                { value: 'moving_average', label: 'Moving average' },
                { value: 'exponential_smoothing', label: 'Simple exponential smoothing' },
              ],
            },
            { setting: data.settings.window, label: 'Window (weeks)', module: 'inventory', kind: 'number', min: 1, max: 104 },
            { setting: data.settings.alpha, label: 'Smoothing factor (%)', module: 'inventory', kind: 'number', min: 1, max: 99 },
            { setting: data.settings.horizon, label: 'Horizon (days)', module: 'inventory', kind: 'number', min: 1, max: 365 },
            { setting: data.settings.leadTime, label: 'Reorder lead time (days)', module: 'procurement', kind: 'number', min: 0, max: 365 },
          ]}
        />
      ) : null}

      {data?.summary ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <KpiCard label={t('Parts')} value={String(data.summary.parts)} icon="Package" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('With recorded demand')} value={String(data.summary.withDemand)} icon="LineChart" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard
            label={t('Short over horizon')}
            value={data.summary.shortfalls === null ? t('Not configured') : String(data.summary.shortfalls)}
            icon="AlertCircle"
            bg="var(--tint-orange)"
            fg="var(--salis-orange)"
          />
          <KpiCard label={t('Units issued in window')} value={String(data.summary.unitsIssuedInWindow)} icon="PackageMinus" bg="var(--tint-neutral)" fg="var(--text-muted)" />
        </div>
      ) : null}

      {data && !data.configured ? (
        <EmptyState icon="LineChart" title={t('No forecast until the method and window are configured')} />
      ) : (
        <>
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            placeholder={t('Search parts...')}
            aria-label={t('Search parts')}
            className="max-w-xs"
          />
          <DataTable
            caption="Parts demand forecast"
            columns={columns}
            rows={data?.rows ?? []}
            loading={forecast.isLoading}
            rowKey={(r) => r._id}
            empty={<EmptyState icon="LineChart" title={t('No parts recorded yet')} />}
            pagination={data ? { page: data.page.page, pageSize: data.page.pageSize, total: data.page.total, onPageChange: setPage } : undefined}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.name} trailing={r.shortfall ? <Pill tone="orange">{t('Short')}</Pill> : null} />
                <MobileCardRow label={t('SKU')}>{r.sku}</MobileCardRow>
                <MobileCardRow label={t('Forecast / week')}>{r.weeklyForecast ?? '—'}</MobileCardRow>
                <MobileCardRow label={t('Days of cover')}>{r.daysOfCover ?? t('No recorded demand')}</MobileCardRow>
              </>
            )}
          />
        </>
      )}
    </>,
  )
}
