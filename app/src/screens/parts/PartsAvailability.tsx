import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { ErrorState, EmptyState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { procurementInsights, type AvailabilityRow } from '@/data/repository'
import { Halalas, LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'

/** Parts Availability (BLK-013 wave 2, feature-map 055). Rendered the kit's
 *  all-zero tiles and an empty table: nothing served it.
 *
 *  `GET /inventory/reports/availability` serves every part in the caller's
 *  scope with the stock it records — on hand, reserved, and the available
 *  figure `parts`' own presenter derives — its bay and branch, and whether it
 *  sits at or below its recorded reorder level. Two columns depend on what
 *  else the caller may see, and each is withheld (and said to be) rather than
 *  shown as zero: what is already on order from open purchase orders needs
 *  `procurement:v`, and pending parts-network quotations offering the part need
 *  `network:v`. The tiles count every part, not the page. */
const PAGE_SIZE = 50

const STOCK: Record<AvailabilityRow['stockStatus'], { label: string; bg: string; fg: string }> = {
  ok: { label: 'In stock', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  low: { label: 'Low stock', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
  out: { label: 'Out of stock', bg: 'var(--tint-navy)', fg: 'var(--salis-navy)' },
}

function StockBadge({ status }: { status: AvailabilityRow['stockStatus'] }) {
  const { t } = usePreferences()
  const entry = STOCK[status]
  return (
    <Badge background={entry.bg} color={entry.fg}>
      {t(entry.label)}
    </Badge>
  )
}

function Offers({ row }: { row: AvailabilityRow }) {
  const { t } = usePreferences()
  if (row.networkOffers === null) return <span className="text-muted">—</span>
  const [best] = row.networkOffers
  if (!best) return <span className="text-muted">{t('None')}</span>
  return (
    <span className="flex flex-col gap-0.5 text-[12.5px]">
      <span>
        {best.memberName} · <Halalas value={best.unitPriceHalalas} />
      </span>
      <span className="text-muted">
        {row.networkOfferCount} {t('pending offers')}
      </span>
    </span>
  )
}

export function PartsAvailability() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const availability = useQuery({
    queryKey: ['inventory', 'availability', query, page],
    queryFn: () => procurementInsights!.availability({ q: query || undefined, page, pageSize: PAGE_SIZE }),
    enabled: procurementInsights !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="PackageSearch" title={t('Parts Availability')} subtitle={t('Stock on hand, reserved and available')} />
  ) : (
    <PageHeader icon="PackageSearch" title={t('Parts Availability')} subtitle={t('Stock on hand, reserved and available')} />
  )
  const shell = isMobile ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none' : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  if (procurementInsights === null) {
    return (
      <div className={shell}>
        {header}
        <LiveOnlyNotice endpoint="inventory/reports/availability" />
      </div>
    )
  }
  if (availability.isError) {
    return <ErrorState description={availability.error?.message} onRetry={() => void availability.refetch()} />
  }

  const data = availability.data
  const kpis = data
    ? [
        { label: t('Parts tracked'), value: String(data.summary.tracked), icon: 'Package', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('In stock'), value: String(data.summary.inStock), icon: 'PackageCheck', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Low stock'), value: String(data.summary.low), icon: 'AlertCircle', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
        { label: t('Out of stock'), value: String(data.summary.outOfStock), icon: 'PackageSearch', bg: 'var(--tint-navy)', fg: 'var(--salis-navy)' },
        ...(data.summary.onOrder === null
          ? []
          : [{ label: t('On order'), value: String(data.summary.onOrder), icon: 'Truck', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' }]),
      ]
    : []

  const columns: Column<AvailabilityRow>[] = [
    { header: t('Part'), cell: (p) => p.name },
    { header: 'SKU', kind: 'id', cell: (p) => p.sku, to: (p) => `/parts/${encodeURIComponent(p.sku)}` },
    { header: t('Branch'), cell: (p) => p.branchName ?? <span className="text-muted">{t('Organization-wide')}</span> },
    { header: t('Zone'), cell: (p) => (p.zoneCode ? <span dir="ltr" className="font-mono">{p.zoneCode}</span> : <span className="text-muted">—</span>) },
    { header: t('On Hand'), cell: (p) => p.onHand },
    { header: t('Reserved'), cell: (p) => p.reserved },
    { header: t('Available'), cell: (p) => <span className="font-semibold">{p.available}</span> },
    { header: t('Status'), cell: (p) => <StockBadge status={p.stockStatus} /> },
    ...(data?.onOrderTracked ? [{ header: t('On order'), cell: (p: AvailabilityRow) => p.onOrderQty ?? 0 }] : []),
    ...(data?.networkIncluded ? [{ header: t('Network offers'), cell: (p: AvailabilityRow) => <Offers row={p} /> }] : []),
  ]

  return (
    <div className={shell}>
      {header}
      <SourceNote>
        {t('Available is on hand minus reserved, as each part records it. Low stock means at or below the part’s own recorded reorder level.')}
      </SourceNote>

      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} {...k} />
          ))}
        </div>
      ) : null}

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

      {data && (!data.onOrderTracked || !data.networkIncluded) ? (
        <p className="m-0 text-[12.5px] text-muted">
          {!data.onOrderTracked ? t('On-order quantities are not shown: they need access to procurement.') : null}{' '}
          {!data.networkIncluded ? t('Parts-network offers are not shown: they need access to the parts network.') : null}
        </p>
      ) : null}

      <DataTable
        caption="Parts availability"
        columns={columns}
        rows={data?.rows ?? []}
        loading={availability.isLoading}
        rowKey={(p) => p._id}
        empty={<EmptyState icon="PackageSearch" title={t('No parts tracked yet')} />}
        pagination={
          data ? { page: data.page.page, pageSize: data.page.pageSize, total: data.page.total, onPageChange: setPage } : undefined
        }
        mobileCard={(p) => (
          <>
            <MobileCardHeader title={p.name} trailing={<StockBadge status={p.stockStatus} />} />
            <MobileCardRow label={t('SKU')}>{p.sku}</MobileCardRow>
            <MobileCardRow label={t('Available')}>
              {p.available} / {p.onHand}
            </MobileCardRow>
            {p.onOrderQty !== null ? <MobileCardRow label={t('On order')}>{p.onOrderQty}</MobileCardRow> : null}
          </>
        )}
      />
    </div>
  )
}
