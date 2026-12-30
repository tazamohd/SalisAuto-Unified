import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { StatusBadge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { formatSar } from '@/components/ui/Money'
import { EmptyState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { portalApi, type SupplierOverview } from '@/data/repository'
import { LiveOnlyNotice, NotTrackedNote, PortalLoadError, PortalPage, sarFrom } from '../portal-live'

/** Vendor Portal (BLK-013 wave 2, pack AE).
 *
 *  Was a gap state because nothing served a supplier *its own* business. It
 *  reads `GET /portal/supplier/overview`, and every row there is narrowed by
 *  `r_external` (`drizzle/0069_portal_scopes.sql`) to the supplier this login
 *  is: its own directory entry, the purchase orders the workshop has *sent* it
 *  (drafts stay the workshop's own paperwork), the network requests addressed
 *  to it or broadcast to the network, and its own quotations — never a
 *  competitor's price. Order totals by status are summed by the server.
 *
 *  Delivery performance (on-time rate, lead time) is not shown: a purchase
 *  order records when it was expected, but not when each delivery arrived. */
type Order = SupplierOverview['purchaseOrders'][number]
type Request = SupplierOverview['openRequests'][number]
type Quote = SupplierOverview['quotations'][number]

export function VendorSupplierPortal() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const overview = useQuery<SupplierOverview>({
    queryKey: ['portal', 'supplier', 'overview'],
    queryFn: () => portalApi!.supplierOverview(),
    enabled: portalApi !== null,
  })

  /* A list block. On a desktop each list sits in its own card around a table;
   * on a phone the rows are already cards, so the block is a bare titled
   * section instead of a card holding cards. */
  const block = (title: string, body: ReactNode) =>
    isMobile ? (
      <section className="flex flex-col gap-3">
        <h2 className="m-0 text-sm font-semibold text-heading">{t(title)}</h2>
        {body}
      </section>
    ) : (
      <Card className="rounded-2xl p-4 shadow-sm">
        <h2 className="mb-3 mt-0 text-sm font-semibold text-heading">{t(title)}</h2>
        {body}
      </Card>
    )

  const frame = (body: ReactNode) => (
    <PortalPage icon="Store" title={t('Vendor Portal')} subtitle={t('Orders, deliveries, and performance metrics')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/supplier/overview" />)
  if (overview.isError) return frame(<PortalLoadError error={overview.error} onRetry={() => void overview.refetch()} />)
  if (overview.isLoading || !overview.data) return frame(<Loading />)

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

  const openOrders = data.ordersByStatus.filter((s) => s.status === 'sent' || s.status === 'receiving')
  const openValue = openOrders.reduce((sum, s) => sum + s.totalHalalas, 0)
  const openCount = openOrders.reduce((sum, s) => sum + s.orders, 0)
  const allValue = data.ordersByStatus.reduce((sum, s) => sum + s.totalHalalas, 0)

  const kpis = [
    { label: t('Open orders'), value: String(openCount), icon: 'ShoppingCart', tone: TONES.blue },
    { label: t('Open order value'), value: formatSar(sarFrom(openValue)), icon: 'Wallet', tone: TONES.navy, mono: true },
    { label: t('All orders value'), value: formatSar(sarFrom(allValue)), icon: 'Receipt', tone: TONES.bright, mono: true },
    { label: t('Requests to quote'), value: String(data.openRequests.length), icon: 'FileQuestion', tone: TONES.orange },
  ]

  const orderColumns: Column<Order>[] = [
    { header: 'Order #', cell: (o) => <span dir="ltr" className="font-mono">{o.code}</span> },
    { header: 'Status', cell: (o) => <StatusBadge value={o.status} label={t(o.status)} /> },
    { header: 'Lines', cell: (o) => o.lines },
    { header: 'Received', cell: (o) => <span dir="ltr" className="font-mono">{o.receivedQty} / {o.qty}</span> },
    { header: 'Expected', cell: (o) => (o.expectedAt ? <span dir="ltr" className="font-mono">{o.expectedAt.slice(0, 10)}</span> : '—') },
    { header: 'Total', cell: (o) => <span dir="ltr" className="font-mono">{formatSar(sarFrom(o.totalHalalas))}</span> },
  ]
  const requestColumns: Column<Request>[] = [
    { header: 'Request', cell: (r) => <span dir="ltr" className="font-mono">{r.code}</span> },
    { header: 'Part', cell: (r) => r.partName },
    { header: 'Qty', cell: (r) => r.qty },
    { header: 'Needed by', cell: (r) => (r.neededBy ? <span dir="ltr" className="font-mono">{r.neededBy}</span> : '—') },
    { header: 'Sent to', cell: (r) => (r.addressedToYou ? t('You') : t('Whole network')) },
    { header: 'Status', cell: (r) => <StatusBadge value={r.status} label={t(r.status)} /> },
  ]
  const quoteColumns: Column<Quote>[] = [
    { header: 'Quotation', cell: (q) => <span dir="ltr" className="font-mono">{q.code}</span> },
    { header: 'Request', cell: (q) => (q.requestCode ? <span dir="ltr" className="font-mono">{q.requestCode}</span> : '—') },
    { header: 'Part', cell: (q) => q.partName ?? '—' },
    { header: 'Unit price', cell: (q) => <span dir="ltr" className="font-mono">{formatSar(sarFrom(q.unitPriceHalalas))}</span> },
    { header: 'Status', cell: (q) => <StatusBadge value={q.status} label={t(q.status)} /> },
  ]

  return frame(
    <>
      <Card className="rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-tint-blue text-salis-blue" aria-hidden>
            <Icon name="Store" size={20} />
          </span>
          <div className="min-w-0">
            <p className="m-0 text-[15px] font-bold text-heading">{data.supplier.name}</p>
            <p className="m-0 font-mono text-[12px] text-muted" dir="ltr">{data.supplier.code}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} mono={k.mono} />
        ))}
      </div>

      {block(
        'Purchase orders sent to you',
        data.purchaseOrders.length === 0 ? (
          <EmptyState icon="ShoppingCart" title={t('No purchase orders yet')} description={t('Orders the workshop sends you appear here.')} />
        ) : (
          <DataTable
            caption="Purchase orders sent to you"
            columns={orderColumns}
            rows={data.purchaseOrders}
            rowKey={(o) => o.id}
            mobileCard={(o) => (
              <>
                <MobileCardHeader title={o.code} trailing={<StatusBadge value={o.status} label={t(o.status)} />} />
                <MobileCardRow label={t('Received')} value={<span dir="ltr" className="font-mono">{o.receivedQty} / {o.qty}</span>} />
                <MobileCardRow label={t('Expected')} value={o.expectedAt ? <span dir="ltr" className="font-mono">{o.expectedAt.slice(0, 10)}</span> : '—'} />
                <MobileCardRow label={t('Total')} value={<span dir="ltr" className="font-mono">{formatSar(sarFrom(o.totalHalalas))}</span>} />
              </>
            )}
          />
        ),
      )}

      {block(
        'Open parts requests',
        data.openRequests.length === 0 ? (
          <EmptyState icon="FileQuestion" title={t('No open requests')} description={t('Parts requests addressed to you or broadcast to the network appear here.')} />
        ) : (
          <DataTable
            caption="Open parts requests"
            columns={requestColumns}
            rows={data.openRequests}
            rowKey={(r) => r.id}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.partName} trailing={<StatusBadge value={r.status} label={t(r.status)} />} />
                <MobileCardRow label={t('Request')} value={r.code} />
                <MobileCardRow label={t('Qty')} value={String(r.qty)} />
                <MobileCardRow label={t('Needed by')} value={r.neededBy ? <span dir="ltr" className="font-mono">{r.neededBy}</span> : '—'} />
                <MobileCardRow label={t('Sent to')} value={r.addressedToYou ? t('You') : t('Whole network')} />
              </>
            )}
          />
        ),
      )}

      {block(
        'Your quotations',
        data.quotations.length === 0 ? (
          <EmptyState icon="Tag" title={t('No quotations yet')} description={t('Quotations you send on network requests appear here.')} />
        ) : (
          <DataTable
            caption="Your quotations"
            columns={quoteColumns}
            rows={data.quotations}
            rowKey={(q) => q.id}
            mobileCard={(q) => (
              <>
                <MobileCardHeader title={q.code} trailing={<StatusBadge value={q.status} label={t(q.status)} />} />
                <MobileCardRow label={t('Unit price')} value={formatSar(sarFrom(q.unitPriceHalalas))} />
              </>
            )}
          />
        ),
      )}

      <NotTrackedNote>
        {t('Delivery performance is not shown: an order records when it was expected, but not when each delivery arrived, so an on-time rate would be invented.')}
      </NotTrackedNote>
    </>,
  )
}
