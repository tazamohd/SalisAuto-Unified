import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, Loading } from '@/components/ui/States'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import {
  MobileCardHeader,
  MobileCardRow,
  MobileFilterPills,
  MobilePageHeader,
  type MobileFilterPill,
} from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatSar } from '@/components/ui/Money'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type SupplierOverview } from '@/data/repository'
import { downloadCsv, toCsv } from '@/screens/accounting/reporting'
import { LiveOnlyNotice, PortalLoadError, sarFrom } from './portal-live'

type Order = SupplierOverview['purchaseOrders'][number]

/** The statuses an order sent to a supplier can be in. Drafts and approved
 *  orders the workshop has not sent never reach the supplier's overview. */
const STATUS_OPTIONS = ['all', 'sent', 'receiving', 'received', 'closed'] as const
type StatusOption = (typeof STATUS_OPTIONS)[number]

/** The same states, as the filter rail's pills: the phone scrolls them
 *  sideways instead of wrapping them down the screen. */
const STATUS_PILLS: readonly MobileFilterPill[] = STATUS_OPTIONS.map((st) => ({
  id: st,
  label: st === 'all' ? 'All' : st,
}))

/** Supplier order management -- search, filter, track and export the orders
 *  the workshop has sent this supplier. `SupplierPortalOrders.dc.html` is the
 *  design source.
 *
 *  Reads `GET /portal/supplier/overview`, narrowed by `r_external` to the
 *  supplier this login is. It used to read the staff `purchaseOrders`
 *  collection and call `total.toLocaleString()` on a field that collection
 *  does not serve, so the screen crashed for every supplier with an order. Its
 *  status filters (`pending`, `confirmed`, `shipped`, `delivered`) were not
 *  purchase-order statuses either, and its Export button had no handler; the
 *  export is now the rows on screen, as CSV. */
export function SupplierPortalOrders() {
  const { t } = usePreferences()
  const toast = useToast()
  const isMobile = useIsMobile()
  const overview = useQuery<SupplierOverview>({
    queryKey: ['portal', 'supplier', 'overview'],
    queryFn: () => portalApi!.supplierOverview(),
    enabled: portalApi !== null,
  })

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusOption>('all')

  const filtered = useMemo(() => {
    let rows = overview.data?.purchaseOrders ?? []
    if (statusFilter !== 'all') rows = rows.filter((r) => r.status === statusFilter)
    const q = search.trim().toLowerCase()
    if (q) rows = rows.filter((r) => r.code.toLowerCase().includes(q))
    return rows
  }, [overview.data, search, statusFilter])

  const exportCsv = () => {
    const csv = toCsv(
      ['Order #', 'Status', 'Lines', 'Ordered qty', 'Received qty', 'Total (SAR)', 'Ordered', 'Expected'],
      filtered.map((o) => [
        o.code,
        o.status,
        o.lines,
        o.qty,
        o.receivedQty,
        sarFrom(o.totalHalalas).toFixed(2),
        o.orderedAt?.slice(0, 10) ?? '',
        o.expectedAt?.slice(0, 10) ?? '',
      ]),
    )
    if (!downloadCsv(`supplier-orders-${new Date().toISOString().slice(0, 10)}.csv`, csv)) {
      toast.show({ title: t('Could not export the orders'), error: true })
    }
  }

  const columns: Column<Order>[] = [
    { header: t('Order #'), cell: (order) => <span dir="ltr" className="font-mono">{order.code}</span> },
    { header: t('Lines'), cell: (order) => order.lines },
    { header: t('Received'), cell: (order) => <span dir="ltr" className="font-mono">{order.receivedQty} / {order.qty}</span> },
    { header: t('Total (SAR)'), cell: (order) => <span dir="ltr" className="font-mono">{formatSar(sarFrom(order.totalHalalas))}</span> },
    { header: t('Status'), cell: (order) => <StatusBadge value={order.status} label={t(order.status)} /> },
    { header: t('Ordered'), cell: (order) => (order.orderedAt ? <span dir="ltr" className="font-mono">{order.orderedAt.slice(0, 10)}</span> : '—') },
    { header: t('Expected'), cell: (order) => (order.expectedAt ? <span dir="ltr" className="font-mono">{order.expectedAt.slice(0, 10)}</span> : '—') },
  ]

  /* The filters: the search box and the state pills. On a phone the pills
   * are the shell's filter rail, scrolled sideways rather than wrapped down
   * the screen. */
  const filters = isMobile ? (
    <div className="flex flex-col gap-3">
      <Input
        icon="Search"
        inputSize="sm"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('Search orders...')}
        className="w-full"
        aria-label={t('Search orders')}
      />
      <MobileFilterPills
        pills={STATUS_PILLS}
        active={statusFilter}
        onPick={(id) => setStatusFilter(id as StatusOption)}
        label="Filter by status"
      />
    </div>
  ) : (
    <div className="flex flex-wrap items-center gap-3">
      <Input
        icon="Search"
        inputSize="sm"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('Search orders...')}
        className="w-full sm:w-72"
        aria-label={t('Search orders')}
      />
      {/* Wraps: five status pills are wider than a phone's row, so on a
          phone the last one would sit off the edge of the screen with
          nothing to scroll it back into view. */}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('Status')}>
        {STATUS_OPTIONS.map((st) => (
          <button
            key={st}
            type="button"
            aria-pressed={statusFilter === st}
            onClick={() => setStatusFilter(st)}
            className={
              'inline-flex h-8 cursor-pointer items-center rounded-full border px-3 font-action text-[12px] font-medium capitalize transition-colors ' +
              (statusFilter === st
                ? 'border-salis-blue bg-tint-blue text-salis-blue-ink'
                : 'border-border bg-card text-muted')
            }
          >
            {st === 'all' ? t('All') : t(st)}
          </button>
        ))}
      </div>
    </div>
  )

  const ordersTable = (
    <DataTable
      caption={t('Supplier purchase orders')}
      columns={columns}
      rows={filtered}
      rowKey={(order) => order.id}
      empty={
        <EmptyState
          icon="ClipboardList"
          title={t('No orders found')}
          description={t('No orders match the current filters.')}
        />
      }
      mobileCard={(order) => (
        <>
          <MobileCardHeader title={order.code} trailing={<StatusBadge value={order.status} label={t(order.status)} />} />
          <MobileCardRow label={t('Lines')}>{String(order.lines)}</MobileCardRow>
          <MobileCardRow label={t('Received')}><span dir="ltr">{order.receivedQty} / {order.qty}</span></MobileCardRow>
          <MobileCardRow label={t('Total')}><span dir="ltr">{formatSar(sarFrom(order.totalHalalas))}</span></MobileCardRow>
          <MobileCardRow label={t('Expected')}><span dir="ltr">{order.expectedAt ? order.expectedAt.slice(0, 10) : '—'}</span></MobileCardRow>
        </>
      )}
    />
  )

  const ready = portalApi !== null && overview.data?.supplier != null
  let body: ReactNode
  if (portalApi === null) body = <LiveOnlyNotice endpoint="portal/supplier/overview" />
  else if (overview.isError) body = <PortalLoadError error={overview.error} onRetry={() => void overview.refetch()} />
  else if (overview.isLoading || !overview.data) body = <Loading label={t('Loading orders...')} />
  else if (!overview.data.supplier) {
    body = (
      <EmptyState
        icon="Store"
        title={t('This login is not linked to a supplier')}
        description={t('The workshop links your login to your supplier record. Until then there are no orders of yours to show.')}
      />
    )
  } else {
    body = (
      <>
        {filters}
        {ordersTable}
      </>
    )
  }

  if (isMobile) {
    return (
      <>
        <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
          <MobilePageHeader icon="ClipboardList" title="Orders" subtitle="Manage your purchase orders" />
          {body}
        </div>

        {/* The one action the page has, in the action bar at the foot of a
            phone rather than beside the title. */}
        {ready ? (
          <BottomActionBar>
            <Button size="lg" className="flex-1" onClick={exportCsv} disabled={filtered.length === 0}>
              <Icon name="Download" size={16} />
              {t('Export')}
            </Button>
          </BottomActionBar>
        ) : null}
      </>
    )
  }

  return (
    <div className="flex max-w-[1240px] animate-fade-up motion-reduce:animate-none flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
            <Icon name="ClipboardList" size={24} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-black text-heading">{t('Orders')}</h1>
            <p className="mt-1 text-sm text-muted">{t('Manage your purchase orders')}</p>
          </div>
        </div>
        {ready ? (
          <Button onClick={exportCsv} disabled={filtered.length === 0}>
            <Icon name="Download" size={16} />
            {t('Export')}
          </Button>
        ) : null}
      </div>
      {body}
    </div>
  )
}
