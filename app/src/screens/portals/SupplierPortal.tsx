import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, Loading } from '@/components/ui/States'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { portalApi, type SupplierOverview } from '@/data/repository'
import { LiveOnlyNotice, NotTrackedNote, PortalLoadError, sarFrom } from './portal-live'

type Order = SupplierOverview['purchaseOrders'][number]

/** A purchase order the supplier still has goods to deliver on: sent to it, or
 *  part-received. Drafts and approved-but-unsent orders never reach this
 *  endpoint — they are the workshop's own paperwork. */
export function isOpenOrder(order: Order): boolean {
  return order.status === 'sent' || order.status === 'receiving'
}

/** Every line of an order has arrived, as the workshop recorded it. */
export function isReceivedOrder(order: Order): boolean {
  return order.status === 'received' || order.status === 'closed'
}

/** Supplier portal home -- orders, deliveries and requests to quote.
 *  `SupplierPortal.dc.html` is the design source.
 *
 *  Reads `GET /portal/supplier/overview`, the supplier's own business narrowed
 *  by `r_external` to the supplier this login is (`drizzle/0069`). It used to
 *  read the staff `purchaseOrders` and `suppliers` collections and expected
 *  fields neither serves (`items`, `qty`, `dueDate`, `workshop`, a supplier
 *  `rating` and `totalRevenue`), so those cells were blank, and its
 *  "Performance Metrics" were constants typed into this file. Delivery
 *  performance is not shown now: an order records when it was expected, not
 *  when each delivery arrived, so an on-time rate would be invented. */
export function SupplierPortal() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const overview = useQuery<SupplierOverview>({
    queryKey: ['portal', 'supplier', 'overview'],
    queryFn: () => portalApi!.supplierOverview(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <div className="flex max-w-[1240px] animate-fade-up motion-reduce:animate-none flex-col gap-4">
      <h1 className="m-0 font-display text-2xl font-black text-heading">{t('Supplier Portal')}</h1>
      {body}
    </div>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/supplier/overview" />)
  if (overview.isError) return frame(<PortalLoadError error={overview.error} onRetry={() => void overview.refetch()} />)
  if (overview.isLoading || !overview.data) return frame(<Loading label={t('Loading orders...')} />)

  const data = overview.data
  if (!data.supplier) {
    return frame(
      <Card className="p-6">
        <EmptyState
          icon="Store"
          title={t('This login is not linked to a supplier')}
          description={t('The workshop links your login to your supplier record. Until then there are no orders of yours to show.')}
        />
      </Card>,
    )
  }

  const openOrders = data.purchaseOrders.filter(isOpenOrder)
  const awaiting = openOrders.filter((order) => order.receivedQty < order.qty)
  const openValue = openOrders.reduce((sum, order) => sum + order.totalHalalas, 0)
  const received = data.purchaseOrders.filter(isReceivedOrder).slice(0, 5)

  const stats = [
    { label: t('Open orders'), value: String(openOrders.length), icon: 'ShoppingCart' },
    { label: t('Pending Deliveries'), value: String(awaiting.length), icon: 'Truck' },
    { label: t('Open order value'), value: formatSar(sarFrom(openValue)), icon: 'Wallet' },
    { label: t('Requests to quote'), value: String(data.openRequests.length), icon: 'FileQuestion' },
  ]

  const columns: Column<Order>[] = [
    { header: t('Order #'), cell: (order) => <span dir="ltr" className="font-mono">{order.code}</span> },
    { header: t('Lines'), cell: (order) => order.lines },
    { header: t('Received'), cell: (order) => <span dir="ltr" className="font-mono">{order.receivedQty} / {order.qty}</span> },
    { header: t('Status'), cell: (order) => <StatusBadge value={order.status} label={t(order.status)} /> },
    { header: t('Expected'), cell: (order) => (order.expectedAt ? <span dir="ltr" className="font-mono">{order.expectedAt.slice(0, 10)}</span> : '—') },
    { header: t('Total'), cell: (order) => <span dir="ltr" className="font-mono">{formatSar(sarFrom(order.totalHalalas))}</span> },
  ]

  return frame(
    <>
      {/* Gradient hero -- the supplier this login is, and its key figures. */}
      <section
        aria-label={data.supplier.name}
        className="flex flex-col gap-3.5 rounded-2xl bg-salis-gradient p-4 text-white shadow-[0_8px_24px_rgba(10,94,215,.25)]"
      >
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/20 text-base font-extrabold"
          >
            {data.supplier.name.trim()[0] ?? '?'}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold leading-tight">
              {t('Welcome')}, {data.supplier.name}
            </p>
            <p className="font-mono text-xs leading-tight opacity-80" dir="ltr">{data.supplier.code}</p>
          </div>
        </div>
        <dl className={isMobile ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-4 gap-2'}>
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-[10px] bg-white/10 p-2.5 text-center">
              <span aria-hidden className="mb-1 inline-flex">
                <Icon name={stat.icon} size={16} />
              </span>
              <dd className="font-display text-xl font-black leading-none" dir="ltr">
                {stat.value}
              </dd>
              <dt className="mt-1 text-[10px] leading-tight opacity-80">{stat.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      {/* Orders the supplier still has goods to deliver on. */}
      <h2 className="m-0 font-display text-[13px] font-bold text-heading">{t('Active Orders')}</h2>
      <DataTable
        caption={t('Supplier active orders')}
        columns={columns}
        rows={openOrders.slice(0, 10)}
        rowKey={(order) => order.id}
        empty={
          <EmptyState
            icon="ShoppingCart"
            title={t('No active orders')}
            description={t('New purchase orders from workshops will appear here.')}
          />
        }
        mobileCard={(order) => (
          <>
            <MobileCardHeader title={order.code} trailing={<StatusBadge value={order.status} label={t(order.status)} />} />
            <MobileCardRow label={t('Lines')}>{String(order.lines)}</MobileCardRow>
            <MobileCardRow label={t('Received')}><span dir="ltr">{order.receivedQty} / {order.qty}</span></MobileCardRow>
            <MobileCardRow label={t('Expected')}><span dir="ltr">{order.expectedAt ? order.expectedAt.slice(0, 10) : '—'}</span></MobileCardRow>
            <MobileCardRow label={t('Total')}><span dir="ltr">{formatSar(sarFrom(order.totalHalalas))}</span></MobileCardRow>
          </>
        )}
      />

      {/* Orders whose every line has arrived. */}
      <h2 className="m-0 font-display text-[13px] font-bold text-heading">{t('Recent Deliveries')}</h2>
      {received.length === 0 ? (
        <Card className="p-5">
          <EmptyState icon="Truck" title={t('No recent deliveries')} description={t('Completed deliveries appear here.')} />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {received.map((order) => (
            <li key={order.id} className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3">
              <span className="flex flex-shrink-0 rounded-lg bg-tint-bright p-1.5 text-salis-bright-ink" aria-hidden>
                <Icon name="PackageCheck" size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-[12px] font-semibold text-heading" dir="ltr">
                  {order.code}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted">
                  {t('Received')} <span dir="ltr">{order.receivedQty} / {order.qty}</span>
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="font-mono text-[11px] text-muted" dir="ltr">{formatSar(sarFrom(order.totalHalalas))}</span>
                <StatusBadge value={order.status} label={t(order.status)} />
              </span>
            </li>
          ))}
        </ul>
      )}

      <NotTrackedNote>
        {t('Delivery performance is not shown: an order records when it was expected, but not when each delivery arrived, so an on-time rate would be invented.')}
      </NotTrackedNote>
    </>,
  )
}
