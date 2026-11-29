import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type PricingRow } from '@/data/repository'
import { DateCell, Halalas, LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { Pill } from '@/screens/compliance/shared'
import { MethodNote, PredictivePage } from '@/screens/ai/predictive-kit'
import { MarginBandPanel, MarginCell, PriceChangeModal, PriceHistoryModal } from './pricing-kit'

/** Dynamic Pricing (BLK-013 wave 2, pack AJ). Was a GapCard: nothing served
 *  it, and "demand-based rules" that change prices by themselves are exactly
 *  what this product will not do.
 *
 *  `GET /predictive/pricing` shows, per part, the recorded cost against the
 *  sell price and the gross margin between them, and what the part has
 *  actually been invoiced at (count, range, last). Each part's full invoiced
 *  price history opens from its row. Where the organization has set a target
 *  margin band (D-212, D-213), each part is placed below, within or above it.
 *  Cost and margin are withheld from roles the field rule hides them from.
 *  Prices change only when a person with `inventory:e` changes them. There
 *  are no pricing rules and no "adjustments today": nothing records either. */
const PAGE_SIZE = 50

const POSITION = {
  below: { label: 'Below band', tone: 'orange' },
  within: { label: 'Within band', tone: 'blue' },
  above: { label: 'Above band', tone: 'bright' },
} as const

export function DynamicPricing() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [historyOf, setHistoryOf] = useState<PricingRow | null>(null)
  const [editing, setEditing] = useState<PricingRow | null>(null)
  const pricing = useQuery({
    queryKey: ['predictive', 'pricing', 'all', query, page],
    queryFn: () => predictiveApi!.pricing({ q: query || undefined, page, pageSize: PAGE_SIZE }),
    enabled: predictiveApi !== null,
  })

  const shell = (children: ReactNode) => (
    <PredictivePage icon="TrendingUp" title="Dynamic Pricing" subtitle="Cost, sell price, margin and invoiced price history">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return shell(<LiveOnlyNotice endpoint="predictive/pricing" />)
  if (pricing.isError) return shell(<ErrorState description={pricing.error?.message} onRetry={() => void pricing.refetch()} />)
  const data = pricing.data

  const columns: Column<PricingRow>[] = [
    { header: 'Part', cell: (r) => r.name },
    { header: 'SKU', cell: (r) => r.sku, code: true },
    ...(data?.costVisible === false ? [] : [{ header: 'Cost', cell: (r: PricingRow) => <Halalas value={r.costHalalas} /> }]),
    { header: 'Sell price', cell: (r) => <Halalas value={r.priceHalalas} /> },
    ...(data?.costVisible === false ? [] : [{ header: 'Margin', cell: (r: PricingRow) => <MarginCell row={r} /> }]),
    {
      header: 'Invoiced at',
      cell: (r) =>
        r.invoiced.lines === 0 ? (
          <span className="text-muted">{t('Not invoiced')}</span>
        ) : (
          <span className="flex flex-col gap-0.5 text-[12.5px]">
            <span>
              <Halalas value={r.invoiced.minUnitPriceHalalas} /> – <Halalas value={r.invoiced.maxUnitPriceHalalas} />
            </span>
            <span className="text-muted">
              {r.invoiced.lines} {t('lines')} · {t('last')} <Halalas value={r.invoiced.lastUnitPriceHalalas} />
            </span>
          </span>
        ),
    },
    { header: 'Last invoiced', cell: (r) => <DateCell value={r.invoiced.lastInvoicedAt} /> },
    ...(data?.bandConfigured && data.costVisible
      ? [
          {
            header: 'Band',
            cell: (r: PricingRow) =>
              r.position ? <Pill tone={POSITION[r.position].tone}>{t(POSITION[r.position].label)}</Pill> : <span className="text-muted">—</span>,
          },
        ]
      : []),
    {
      header: 'Actions',
      cell: (r) => (
        <span className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setHistoryOf(r)} aria-label={`${t('Price history')} · ${r.sku}`}>
            <Icon name="History" size={14} />
          </Button>
          {data?.mayChangePrice ? (
            <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={`${t('Change sell price')} · ${r.sku}`}>
              <Icon name="Tag" size={14} />
            </Button>
          ) : null}
        </span>
      ),
    },
  ]

  return shell(
    <>
      <MethodNote>
        {t('Gross margin on the sell price: (price − cost) ÷ price, from the cost and price each part records. "Invoiced at" is what the part was actually sold for on invoices that are not drafts or cancelled. No price changes by itself: a person with stock-edit access changes it.')}
      </MethodNote>

      {data ? <MarginBandPanel report={data} /> : null}

      {/* Four tiles are four screenfuls at 390px, so the phone pins the same
          four figures as a compact grid above the part cards. */}
      {data && isMobile ? (
        <MobileTotals
          label="Totals"
          items={[
            { label: 'Parts', value: String(data.summary.parts) },
            { label: 'With a recorded cost', value: data.summary.costRecorded === null ? '—' : String(data.summary.costRecorded) },
            { label: 'Invoiced parts', value: String(data.summary.invoicedParts) },
            {
              label: 'Below the target band',
              value: data.summary.below === null ? t('Not configured') : String(data.summary.below),
              attention: (data.summary.below ?? 0) > 0,
            },
          ]}
        />
      ) : data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <KpiCard label={t('Parts')} value={String(data.summary.parts)} icon="Package" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('With a recorded cost')} value={data.summary.costRecorded === null ? '—' : String(data.summary.costRecorded)} icon="Receipt" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Invoiced parts')} value={String(data.summary.invoicedParts)} icon="FileText" bg="var(--tint-neutral)" fg="var(--text-muted)" />
          <KpiCard
            label={t('Below the target band')}
            value={data.summary.below === null ? t('Not configured') : String(data.summary.below)}
            icon="TrendingDown"
            bg="var(--tint-orange)"
            fg="var(--salis-orange)"
          />
        </div>
      ) : null}

      {data && !data.costVisible ? <p className="m-0 text-[12.5px] text-muted">{t('Cost and margin are not shown to your role.')}</p> : null}

      <Input
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setPage(1)
        }}
        placeholder={t('Search parts...')}
        aria-label={t('Search parts')}
        className={isMobile ? undefined : 'max-w-xs'}
      />
      <DataTable
        caption="Part pricing"
        columns={columns}
        rows={data?.rows ?? []}
        loading={pricing.isLoading}
        rowKey={(r) => r._id}
        empty={<EmptyState icon="TrendingUp" title={t('No parts recorded yet')} />}
        pagination={data ? { page: data.page.page, pageSize: data.page.pageSize, total: data.page.total, onPageChange: setPage } : undefined}
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.name} trailing={r.position ? <Pill tone={POSITION[r.position].tone}>{t(POSITION[r.position].label)}</Pill> : null} />
            <MobileCardRow label={t('Sell price')}>
              <Halalas value={r.priceHalalas} />
            </MobileCardRow>
            {data?.costVisible ? (
              <MobileCardRow label={t('Margin')}>
                <MarginCell row={r} />
              </MobileCardRow>
            ) : null}
            <Button size="sm" variant="outline" onClick={() => setHistoryOf(r)}>
              {t('Price history')}
            </Button>
          </>
        )}
      />
      <PriceHistoryModal part={historyOf} onClose={() => setHistoryOf(null)} />
      <PriceChangeModal part={editing} onClose={() => setEditing(null)} />
    </>,
  )
}
