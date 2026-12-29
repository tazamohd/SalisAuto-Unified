import { KpiCard } from '@/components/ui/KpiCard'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, Loading, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MaybeHiddenMoney, formatHalalas } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { priceHalalasOf } from '../../feature/inventory/part-row'

type Part = RowOf<'parts'>

/* This screen was MOCK_ONLY (BLK-004): every KPI ("386 Total SKUs", "12
 * Low Stock Alerts", neither derived from the fixture rows below them) and
 * every inventory row (an invented category, warehouse and unit cost) was
 * hardcoded fixture data.
 *
 * Reads the real `parts` collection Inventory.tsx already reads. There is
 * no category or warehouse field on this collection, so those columns are
 * dropped rather than invented; "Status" and "Low Stock Alerts" use the
 * same `stock <= reorder` rule Inventory.tsx uses for its own alerts.
 *
 * Money is the part's sell price in integer halalas, the same reading
 * SparePartsList.tsx uses. The column used to say "Unit Cost" over the sell
 * price, and the value KPI summed floats into a hand-built "K SAR" string;
 * the cost basis is redacted from roles that may not see margin, so the
 * honest figure this role can always read is stock valued at sell price. */
export function PurchaseAgentInventory() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: parts = [], isLoading, isError, error, refetch } = useCollection('parts')

  const statusOf = (p: Part): 'In Stock' | 'Low Stock' | 'Out of Stock' =>
    p.stock <= 0 ? 'Out of Stock' : p.stock <= p.reorder ? 'Low Stock' : 'In Stock'

  const statusStyle: Record<string, { bg: string; fg: string }> = {
    'In Stock': { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    'Low Stock': { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
    'Out of Stock': { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  }

  const totalUnits = parts.reduce((sum, p) => sum + p.stock, 0)
  /* A withheld price makes the total unknown, never a smaller figure. */
  const totalValueHalalas = parts.reduce<number | null>((sum, p) => {
    const price = priceHalalasOf(p)
    return sum === null || price === null ? null : sum + p.stock * price
  }, 0)
  const lowStockCount = parts.filter((p) => p.stock <= p.reorder).length

  const kpis = [
    { label: t('Total SKUs'), value: parts.length.toLocaleString('en-US'), icon: 'Package', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Units on Hand'), value: totalUnits.toLocaleString('en-US'), icon: 'Boxes', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
    { label: t('Retail value'), value: totalValueHalalas === null ? t('Hidden for your role') : formatHalalas(totalValueHalalas), icon: 'DollarSign', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Low Stock Alerts'), value: String(lowStockCount), icon: 'AlertTriangle', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  ]

  const columns: Column<Part>[] = [
    { header: t('Part Name'), cell: (p) => p.name },
    { header: t('Part #'), cell: (p) => p.sku, code: true },
    { header: t('Qty'), cell: (p) => p.stock.toLocaleString('en-US') },
    { header: t('Reorder Lvl'), cell: (p) => p.reorder },
    { header: t('Unit Price'), cell: (p) => <MaybeHiddenMoney halalas={priceHalalasOf(p)} /> },
    { header: t('Status'), cell: (p) => <Badge background={statusStyle[statusOf(p)].bg} color={statusStyle[statusOf(p)].fg}>{t(statusOf(p))}</Badge> },
  ]

  if (isLoading) return <Loading label={t('Loading inventory...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {isMobile ? (
        <MobilePageHeader icon="Package" title="Inventory Overview" subtitle="Current stock levels" />
      ) : (
        <PageHeader icon="Package" title={t('Inventory Overview')} subtitle={t('Current stock levels')} />
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <DataTable
        caption="Inventory overview"
        columns={columns}
        rows={parts}
        rowKey={(p) => p.sku}
        empty={<EmptyState icon="Package" title={t('No parts in stock records')} description={t('Parts appear here once they are added to inventory.')} />}
        mobileCard={(p) => (
          <>
            <MobileCardHeader title={p.name} trailing={<Badge background={statusStyle[statusOf(p)].bg} color={statusStyle[statusOf(p)].fg}>{t(statusOf(p))}</Badge>} />
            <MobileCardRow label={t('Part #')}>{p.sku}</MobileCardRow>
            <MobileCardRow label={t('Qty on Hand')}>{p.stock.toLocaleString('en-US')}</MobileCardRow>
            <MobileCardRow label={t('Unit Price')}><MaybeHiddenMoney halalas={priceHalalasOf(p)} /></MobileCardRow>
          </>
        )}
      />
    </div>
  )
}
