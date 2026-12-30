import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type PricingRow } from '@/data/repository'
import { Halalas, LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { Pill } from '@/screens/compliance/shared'
import { MarginBandPanel, MarginCell, PriceChangeModal } from '@/screens/parts/pricing-kit'
import { MethodNote, PredictivePage } from './predictive-kit'

/** Intelligent Price Optimizer (BLK-013 wave 2, pack AJ; feature-map 067).
 *  Was a GapCard.
 *
 *  No model and no market data: nothing in this system records a competitor's
 *  price or a demand curve, so "below market" and "revenue uplift" are
 *  dropped. What it does is the organization's own margin policy applied to
 *  recorded figures. `GET /predictive/pricing?position=` places each part's
 *  gross margin (from its recorded cost and sell price) against the target
 *  band (D-212, D-213) and, outside it, suggests the price at the nearest edge.
 *  A suggestion is never applied: "Update price" opens the ordinary part
 *  update, for a person with `inventory:e`, prefilled with the suggestion. */
const PAGE_SIZE = 50

export function IntelligentPriceOptimizer() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [position, setPosition] = useState<'below' | 'above' | 'within'>('below')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<PricingRow | null>(null)
  const pricing = useQuery({
    queryKey: ['predictive', 'pricing', position, page],
    queryFn: () => predictiveApi!.pricing({ position, page, pageSize: PAGE_SIZE }),
    enabled: predictiveApi !== null,
  })

  const shell = (children: ReactNode) => (
    <PredictivePage icon="DollarSign" title="Intelligent Price Optimizer" subtitle="Parts priced outside the target margin band">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return shell(<LiveOnlyNotice endpoint="predictive/pricing" />)
  if (pricing.isError) return shell(<ErrorState description={pricing.error?.message} onRetry={() => void pricing.refetch()} />)
  const data = pricing.data

  const change = (r: PricingRow) => {
    if (r.suggestedPriceHalalas === null) return <span className="text-muted">—</span>
    const diff = r.suggestedPriceHalalas - r.priceHalalas
    return (
      <span dir="ltr" className="font-mono text-[12.5px]">
        {diff >= 0 ? '+' : '−'}
        <Halalas value={Math.abs(diff)} />
      </span>
    )
  }

  const columns: Column<PricingRow>[] = [
    { header: 'Item', cell: (r) => r.name },
    { header: 'SKU', cell: (r) => r.sku, code: true },
    { header: 'Cost', cell: (r) => <Halalas value={r.costHalalas} /> },
    { header: 'Current Price', cell: (r) => <Halalas value={r.priceHalalas} /> },
    { header: 'Margin', cell: (r) => <MarginCell row={r} /> },
    { header: 'Suggested', cell: (r) => <Halalas value={r.suggestedPriceHalalas} /> },
    { header: 'Change', cell: change },
    {
      header: 'Action',
      cell: (r) =>
        data?.mayChangePrice ? (
          <Button size="sm" variant="outline" onClick={() => setEditing(r)} aria-label={`${t('Update price')} · ${r.sku}`}>
            {t('Update price')}
          </Button>
        ) : null,
    },
  ]

  return shell(
    <>
      <MethodNote>
        {t('The organization’s target margin band applied to recorded figures: gross margin = (price − cost) ÷ price. Below the band, the suggestion is the lowest price that reaches the lowest target; above it, the highest price that stays within the highest target. No market or competitor prices are recorded, so none are used. Suggestions are never applied automatically.')}
      </MethodNote>

      {data ? <MarginBandPanel report={data} /> : null}

      {data && !data.costVisible ? (
        <EmptyState icon="DollarSign" title={t('Cost and margin are not shown to your role, so no price can be suggested.')} />
      ) : data && !data.bandConfigured ? (
        <EmptyState
          icon="DollarSign"
          title={data.invertedBand ? t('The lowest target margin is above the highest; correct the band to see suggestions.') : t('No suggestions until the target margin band is configured')}
        />
      ) : (
        <>
          {/* Three tiles side by side leave about 110px each at 390px, which
              is narrower than the labels; the phone pins them as a grid. */}
          {data && isMobile ? (
            <MobileTotals
              label="Totals"
              items={[
                { label: 'Below the band', value: String(data.summary.below ?? 0), attention: (data.summary.below ?? 0) > 0 },
                { label: 'Within the band', value: String(data.summary.within ?? 0) },
                { label: 'Above the band', value: String(data.summary.above ?? 0) },
              ]}
            />
          ) : data ? (
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <KpiCard label={t('Below the band')} value={String(data.summary.below ?? 0)} icon="TrendingDown" bg="var(--tint-orange)" fg="var(--salis-orange)" />
              <KpiCard label={t('Within the band')} value={String(data.summary.within ?? 0)} icon="CheckCircle" bg="var(--tint-blue)" fg="var(--salis-blue)" />
              <KpiCard label={t('Above the band')} value={String(data.summary.above ?? 0)} icon="TrendingUp" bg="var(--tint-bright)" fg="var(--salis-blue-bright)" />
            </div>
          ) : null}
          <label className={isMobile ? 'flex flex-col gap-1' : 'flex max-w-xs flex-col gap-1'}>
            <span className="text-[11px] font-medium text-muted">{t('Show parts')}</span>
            <Select
              value={position}
              onChange={(event) => {
                setPosition(event.target.value as 'below' | 'above' | 'within')
                setPage(1)
              }}
              aria-label={t('Show parts')}
            >
              <option value="below">{t('Below the band')}</option>
              <option value="above">{t('Above the band')}</option>
              <option value="within">{t('Within the band')}</option>
            </Select>
          </label>
          <DataTable
            caption="Price suggestions"
            columns={columns}
            rows={data?.rows ?? []}
            loading={pricing.isLoading}
            rowKey={(r) => r._id}
            empty={<EmptyState icon="DollarSign" title={t('No parts in this position')} />}
            pagination={data ? { page: data.page.page, pageSize: data.page.pageSize, total: data.page.total, onPageChange: setPage } : undefined}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.name} trailing={<Pill tone={position === 'below' ? 'orange' : 'blue'}><MarginCell row={r} /></Pill>} />
                <MobileCardRow label={t('Current Price')}>
                  <Halalas value={r.priceHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Suggested')}>
                  <Halalas value={r.suggestedPriceHalalas} />
                </MobileCardRow>
                {data?.mayChangePrice ? (
                  <Button size="sm" variant="outline" onClick={() => setEditing(r)}>
                    {t('Update price')}
                  </Button>
                ) : null}
              </>
            )}
          />
        </>
      )}
      <PriceChangeModal part={editing} onClose={() => setEditing(null)} />
    </>,
  )
}
