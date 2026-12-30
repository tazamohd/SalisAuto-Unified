import { KpiCard } from '@/components/ui/KpiCard'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Loading, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { formatDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Money, formatHalalas } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { procurementInsights } from '@/data/repository'
import { useOpenPayables } from '@/data/stock-reports'
import { useCollectionOpenOrders } from '@/screens/feature/inventory/stock-list'

type PurchaseOrder = RowOf<'purchaseOrders'>

const STATUS_LABEL: Record<PurchaseOrder['status'], string> = {
  draft: 'Draft',
  approved: 'Approved',
  sent: 'Sent',
  receiving: 'Receiving',
  received: 'Received',
  closed: 'Closed',
}

const STATUS_STYLES: Record<PurchaseOrder['status'], { bg: string; fg: string }> = {
  draft: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  approved: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  sent: { bg: 'rgba(10,94,215,.15)', fg: 'var(--salis-blue)' },
  receiving: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  received: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  closed: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
}

/* This screen was MOCK_ONLY (BLK-004): every KPI and every "recent order"
 * row (a fictional Al-Futtaim Parts order, ...) was a hardcoded fixture.
 *
 * Reads the same `purchaseOrders`, `suppliers` and `requisitions`
 * collections `ProcurementPortal` (Procurement.tsx) already reads, using
 * the server's own status vocabulary (draft/approved/sent/receiving/
 * received/closed) the same way PurchaseOrdersList.tsx does — not the
 * design's unrelated one. "Monthly Spend" (a figure this API doesn't
 * compute) becomes "Open Order Value": the real total of orders still
 * with a supplier. */
export function PurchaseAgentDashboard() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const orders = useCollection('purchaseOrders')
  const suppliers = useCollection('suppliers')
  const requisitions = useCollection('requisitions', { filter: { status: 'submitted' } })

  /* `procurementInsights` is null on a build with no server — a different
   * statement from "not read yet", and not one to overwrite with a number. */
  const reports = procurementInsights
  /* The server owns the two open-order figures (D-11): its open-payables
   * report aggregates every open order in scope. The register's first page
   * used to be summed here instead, so a workshop with more than 25 open
   * orders saw 25 orders' worth of money as the whole — a total made from one
   * page, looking like a total. The page-1 read above now feeds only the
   * recent list. */
  const openPayables = useOpenPayables(reports, {})
  /* The collection read is the fallback for a build with no server. Its
   * collection holds the whole dataset on that build, so the figures over it
   * are the whole commitment — the one case where a browser sum is not a
   * page's worth of it. On a live build this read is not made at all. */
  const collectionOrders = useCollectionOpenOrders(reports === null)
  /* The server's aggregates are the whole figure even when the list it sends
   * is truncated, so only the fallback's count can be a lower bound — and
   * then it is shown as one, the way the inventory board shows it. */
  const openOrders = openPayables.data
    ? {
        count: openPayables.data.openPurchaseOrders.count,
        countIsLowerBound: false,
        totalHalalas: openPayables.data.openPurchaseOrders.totalHalalas,
        isError: false,
      }
    : reports === null
      ? collectionOrders
      : { count: null, countIsLowerBound: false, totalHalalas: null, isError: openPayables.isError }
  /* Absent while the figures are still being read; absent too when a server
   * answered with an error, because a number nobody counted is worse than
   * no number. `openPayables.isLoading` is deliberately not consulted: on a
   * build with no server that query is disabled and never "loads". */
  const openFiguresPending = !openOrders.isError && openOrders.count === null

  const rows = (orders.data ?? []) as readonly PurchaseOrder[]
  const recent = rows.slice(0, 5)

  const loading = orders.isLoading || suppliers.isLoading || requisitions.isLoading

  const kpis = [
    {
      /* The open purchase orders — the ones whose goods have not all arrived.
       * The server's own figures, on the one list in the contract, so this
       * tile counts the same orders the procurement portal does. */
      label: t('Open purchase orders'),
      value: openFiguresPending
        ? '…'
        : openOrders.count === null
          ? '—'
          : `${openOrders.count}${openOrders.countIsLowerBound ? '+' : ''}`,
      icon: 'ShoppingCart',
      bg: 'var(--tint-blue)',
      fg: 'var(--salis-blue)',
    },
    {
      label: t('Open Order Value'),
      value: openFiguresPending
        ? '…'
        : openOrders.totalHalalas === null
          ? '—'
          : formatHalalas(openOrders.totalHalalas),
      icon: 'Wallet',
      bg: 'var(--tint-bright)',
      fg: 'var(--salis-bright-ink)',
    },
    { label: t('Pending Approvals'), value: loading ? '…' : String(requisitions.data?.length ?? 0), icon: 'Clock', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
    { label: t('Active Suppliers'), value: loading ? '…' : String(suppliers.data?.length ?? 0), icon: 'Users', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  ]

  const columns: Column<PurchaseOrder>[] = [
    { header: t('Order'), cell: (o) => o.code, code: true },
    { header: t('Supplier'), cell: (o) => o.supplierName },
    { header: t('Total'), cell: (o) => <Money sar={o.totalHalalas / 100} /> },
    { header: t('Ordered'), cell: (o) => o.orderedAt ? formatDate(o.orderedAt, language) : '—' },
    { header: t('Status'), cell: (o) => <Badge background={STATUS_STYLES[o.status].bg} color={STATUS_STYLES[o.status].fg}>{t(STATUS_LABEL[o.status])}</Badge> },
  ]

  if (orders.isLoading) return <Loading label={t('Loading purchase orders...')} />
  if (orders.isError) return <ErrorState description={orders.error?.message} onRetry={() => void orders.refetch()} />

  return (
    <div className={'flex animate-fade-up flex-col motion-reduce:animate-none ' + (isMobile ? 'gap-4' : 'gap-6')}>
      {isMobile ? (
        <MobilePageHeader icon="ShoppingCart" title="Purchase Dashboard" subtitle="Purchase agent overview and KPIs" />
      ) : (
        <PageHeader icon="ShoppingCart" title={t('Purchase Dashboard')} subtitle={t('Purchase agent overview and KPIs')} />
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <DataTable
        caption="Recent purchase orders"
        columns={columns}
        rows={recent}
        rowKey={(o) => o.id}
        empty={<p className="py-8 text-center text-sm text-muted">{t('No purchase orders found')}</p>}
        mobileCard={(o) => (
          <>
            <MobileCardHeader title={o.code} code trailing={<Badge background={STATUS_STYLES[o.status].bg} color={STATUS_STYLES[o.status].fg}>{t(STATUS_LABEL[o.status])}</Badge>} />
            <MobileCardRow label={t('Supplier')}>{o.supplierName}</MobileCardRow>
            <MobileCardRow label={t('Total')}><Money sar={o.totalHalalas / 100} /></MobileCardRow>
          </>
        )}
      />
    </div>
  )
}
