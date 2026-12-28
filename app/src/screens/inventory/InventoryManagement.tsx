import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { procurementInsights } from '@/data/repository'
import {
  useLowStock,
  useStockValuation,
  type LowStockReader,
  type ValuationReader,
} from '@/data/stock-reports'
import {
  figuresFromCollection,
  figuresFromValuation,
  type StockFiguresData,
} from '@/screens/feature/inventory/stock-list'
import { PartRequestsPanel } from './PartRequestsPanel'

/** Inventory Management (BLK-013, F-054). The master inventory dashboard.
 *
 *  The figures and the list are the **server's** (§A10): its valuation counts
 *  every part in scope and prices the stock in integer halalas, and its
 *  low-stock list is paginated by the server. The screen used to read one
 *  page of the parts collection and add it up in the browser, so a shop with
 *  more than 25 parts saw 25 parts' worth of stock — and 25 parts' worth of
 *  money — as the whole.
 *
 *  A build with no server has no aggregate to read and states the same
 *  figures over its own **whole** collection, which on that build holds every
 *  part: the one case where a browser sum is not a page's worth of stock. A
 *  live build never takes that path.
 *
 *  Recording a movement or adding a part stays the Inventory screen's own
 *  action. Technicians' requests for more parts on a job are approved and
 *  issued here (PartRequestsPanel, GL-05). */

/** The reads this screen makes of the server. */
export type InventoryManagementReader = ValuationReader & LowStockReader

type Part = RowOf<'parts'>

/** One row of the low-stock table, whichever way it was stated. */
interface LowStockView {
  key: string
  name: string
  sku: string
  onHand: number
  reorder: number
  shortfall: number
  /** Null when the role may not see the sell price. */
  priceHalalas: number | null
}

const PAGE_SIZE = 25

/** The sell price of a part, in halalas, as the collection records it. */
function priceHalalasOf(part: Part): number | null {
  if (typeof part.priceHalalas === 'number') return part.priceHalalas
  return part.price === null ? null : Math.round(parseSar(part.price) * 100)
}

export function InventoryManagement({ reader }: { reader?: InventoryManagementReader | null } = {}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { fieldHidden } = useSession()
  const hidePrice = fieldHidden('Supplier purchase price')
  const hideCost = fieldHidden('Part cost / margin')

  /* "undefined" means "not injected" — the production path. "null" means
   * "there is no server", which is a different statement and must not be
   * overwritten by the real one. */
  const reports = reader === undefined ? procurementInsights : reader
  const valuation = useStockValuation(reports)
  const [page, setPage] = useState(1)
  const lowStock = useLowStock(reports, { page, pageSize: PAGE_SIZE })

  /* The collection read is the fallback for a build with no server, and only
   * there: a live build asks the server for the parts at or below their
   * reorder point, paginated, rather than holding every part in the browser
   * to filter them itself. */
  const collection = useCollection('parts', undefined, { enabled: reports === null })
  const parts = collection.data ?? []

  const fixtureRows = useMemo<LowStockView[]>(
    () =>
      parts
        .filter((part) => part.stock <= part.reorder)
        .slice()
        .sort((a, b) => b.reorder - b.stock - (a.reorder - a.stock))
        .map((part) => ({
          key: part._id ?? part.sku,
          name: part.name,
          sku: part.sku,
          onHand: part.stock,
          reorder: part.reorder,
          shortfall: Math.max(0, part.reorder - part.stock),
          priceHalalas: hidePrice ? null : priceHalalasOf(part),
        })),
    [parts, hidePrice],
  )

  const serverRows = useMemo<LowStockView[]>(
    () =>
      (lowStock.data?.rows ?? []).map((row) => ({
        key: row._id,
        name: row.name,
        sku: row.sku,
        onHand: row.onHand,
        reorder: row.reorderLevel,
        shortfall: row.shortfall,
        priceHalalas: row.priceHalalas,
      })),
    [lowStock.data],
  )

  /* The figures, from the server when it answered and from the whole
   * collection when there is no server. */
  const figures: StockFiguresData | null =
    reports === null
      ? figuresFromCollection(parts, hidePrice, hideCost)
      : valuation.data
        ? figuresFromValuation(valuation.data)
        : null

  const rows = reports === null ? fixtureRows : serverRows
  const loading = reports === null ? collection.isLoading : lowStock.isLoading

  const unitsOnHand = figures?.unitsOnHand ?? parts.reduce((sum, part) => sum + part.stock, 0)
  const kpis = [
    { label: t('Total Parts'), value: String(figures?.trackedSkus ?? parts.length), icon: 'Package' },
    { label: t('Low Stock Alerts'), value: String(figures?.lowCount ?? fixtureRows.length), icon: 'AlertTriangle' },
    figures && figures.basis === 'units'
      ? { label: t('Units On Hand'), value: String(unitsOnHand), icon: 'Boxes' }
      : hidePrice
        ? { label: t('Units On Hand'), value: String(unitsOnHand), icon: 'Boxes' }
        : {
            label: figures?.basis === 'retail' ? t('Retail value') : t('Stock Value'),
            value: figures?.valueHalalas == null ? '—' : formatSar(figures.valueHalalas / 100, { bare: true }),
            icon: 'Wallet',
          },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-3 gap-3 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
      ))}
    </div>
  )

  if (reports !== null && lowStock.isError) {
    return (
      <Card className="p-6">
        <ErrorState description={lowStock.error?.message} onRetry={() => void lowStock.refetch()} />
      </Card>
    )
  }

  const columns: Column<LowStockView>[] = [
    { header: t('Part Name'), cell: (p) => p.name },
    { header: t('SKU'), cell: (p) => p.sku, code: true },
    { header: t('On Hand'), cell: (p) => p.onHand, code: true },
    { header: t('Reorder At'), cell: (p) => p.reorder, code: true },
    {
      header: t('Shortfall'),
      cell: (p) => (
        <span className="font-mono text-[13px] font-semibold text-salis-orange-ink" dir="ltr">
          {p.shortfall}
        </span>
      ),
    },
    ...(hidePrice
      ? []
      : [
          {
            header: t('Price'),
            cell: (p: LowStockView) =>
              p.priceHalalas === null ? (
                <span className="text-muted">—</span>
              ) : (
                <Money sar={p.priceHalalas / 100} />
              ),
          },
        ]),
  ]

  const table = (
    <DataTable
      caption="Parts at or below their reorder point"
      columns={columns}
      rows={rows}
      rowKey={(p) => p.key}
      loading={loading}
      empty={<EmptyState icon="ShieldCheck" title={t('No low stock alerts')} description={t('Every part is above its reorder point.')} />}
      pagination={
        reports !== null && lowStock.data
          ? {
              page: lowStock.data.page.page,
              pageSize: lowStock.data.page.pageSize,
              total: lowStock.data.page.total,
              onPageChange: setPage,
            }
          : undefined
      }
      mobileCard={(p) => (
        <>
          <MobileCardHeader
            title={p.name}
            trailing={<Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">{p.sku}</Badge>}
          />
          <MobileCardRow label={t('On Hand')}>{p.onHand + ' / ' + p.reorder}</MobileCardRow>
          <MobileCardRow label={t('Shortfall')}>{String(p.shortfall)}</MobileCardRow>
        </>
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Package" title={t('Inventory Management')} subtitle={t('Master inventory dashboard')} />
        {kpiRow}
        {table}
        <PartRequestsPanel />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Package" title={t('Inventory Management')} subtitle={t('Master inventory dashboard')} />
      {kpiRow}
      {table}
      <PartRequestsPanel />
    </div>
  )
}
