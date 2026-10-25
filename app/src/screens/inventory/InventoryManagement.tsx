import { useMemo } from 'react'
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
import { PartRequestsPanel } from './PartRequestsPanel'

/** Inventory Management (BLK-013). Previously an honest GAP state (BLK-004
 *  bucket C) on the belief that no `inventoryManagement` collection exists
 *  anywhere.
 *
 *  `parts` is real and already used, at length, by `Inventory.tsx`'s own
 *  "Inventory & Parts Management" — the full operational tool (stock
 *  movements, transfers, pricing, an auto-reorder note honestly stating that
 *  no reorder-rule storage exists). This screen is the same real collection
 *  read as the "master inventory dashboard" the design asked for: a
 *  KPI summary and the parts nearest their reorder point, not a duplicate of
 *  the operational tool's own tabs. Recording a movement or adding a part
 *  stays `Inventory.tsx`'s own action. Technicians' requests for more parts
 *  on a job are approved and issued here (`PartRequestsPanel`, GL-05). */

type Part = RowOf<'parts'>

function priceHalalasOf(part: Part): number {
  return typeof part.priceHalalas === 'number' ? part.priceHalalas : Math.round(parseSar(part.price) * 100)
}

export function InventoryManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { fieldHidden } = useSession()
  const { data: parts = [], isLoading, isError, error, refetch } = useCollection('parts')
  const hidePrice = fieldHidden('Supplier purchase price')

  const lowStock = useMemo(
    () =>
      parts
        .filter((p) => p.stock <= p.reorder)
        .slice()
        .sort((a, b) => b.reorder - b.stock - (a.reorder - a.stock)),
    [parts],
  )

  const stockValueHalalas = useMemo(
    () => parts.reduce((sum, p) => sum + priceHalalasOf(p) * p.stock, 0),
    [parts],
  )

  const kpis = [
    { label: t('Total Parts'), value: String(parts.length), icon: 'Package' },
    { label: t('Low Stock Alerts'), value: String(lowStock.length), icon: 'AlertTriangle' },
    hidePrice
      ? { label: t('Units On Hand'), value: String(parts.reduce((sum, p) => sum + p.stock, 0)), icon: 'Boxes' }
      : { label: t('Stock Value'), value: formatSar(stockValueHalalas / 100, { bare: true }), icon: 'Wallet' },
  ] as const

  const kpiRow = (
    <div className="grid grid-cols-3 gap-3 sm:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
      ))}
    </div>
  )

  if (isError) {
    return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>
  }

  const columns: Column<Part>[] = [
    { header: t('Part Name'), cell: (p) => p.name },
    { header: t('SKU'), cell: (p) => p.sku, code: true },
    { header: t('On Hand'), cell: (p) => p.stock, code: true },
    { header: t('Reorder At'), cell: (p) => p.reorder, code: true },
    {
      header: t('Shortfall'),
      cell: (p) => (
        <span className="font-mono text-[13px] font-semibold text-salis-orange-ink" dir="ltr">
          {Math.max(0, p.reorder - p.stock)}
        </span>
      ),
    },
    ...(hidePrice
      ? []
      : [{ header: t('Price'), cell: (p: Part) => <Money sar={priceHalalasOf(p) / 100} /> }]),
  ]

  const table = (
    <DataTable
      caption="Parts at or below their reorder point"
      columns={columns}
      rows={lowStock}
      rowKey={(p) => p.sku}
      loading={isLoading}
      empty={<EmptyState icon="ShieldCheck" title={t('No low stock alerts')} description={t('Every part is above its reorder point.')} />}
      mobileCard={(p) => (
        <>
          <MobileCardHeader
            title={p.name}
            trailing={<Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">{p.sku}</Badge>}
          />
          <MobileCardRow label={t('On Hand')}>{`${p.stock} / ${p.reorder}`}</MobileCardRow>
          <MobileCardRow label={t('Shortfall')}>{String(Math.max(0, p.reorder - p.stock))}</MobileCardRow>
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
