import { useQuery } from '@tanstack/react-query'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { procurementInsights, type DeliveryNetworkOrder, type DeliveryOrder } from '@/data/repository'
import { NetworkBadge } from '@/screens/network/parts-network/bits'
import { DateCell, LiveOnlyNotice, OverdueBadge, PoStatusBadge, SourceNote } from './insights'

/** Tracking (BLK-013 wave 2). Was an honest gap: its shipment rows and their
 *  `PO-2026-08xx` numbering were fixtures matching nothing the server issues.
 *
 *  Tracking here is each order's own recorded milestones, from
 *  `GET /procurement/deliveries?view=all`: raised, ordered, approved, expected
 *  and received — every date one the order actually carries (`approvedAt` and
 *  `receivedAt` are written by the server at the transition, never typed in).
 *  A milestone that has not happened shows a dash. Parts-network orders add
 *  the two facts they record that a purchase order does not: a shipped date
 *  and the supplier's tracking reference. There is no carrier feed behind
 *  either, and the screen does not pretend there is. */
export function PurchaseAgentTracking() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const deliveries = useQuery({
    queryKey: ['procurement', 'deliveries', 'all'],
    queryFn: () => procurementInsights!.deliveries('all'),
    enabled: procurementInsights !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="MapPin" title="Tracking" subtitle="Purchase order milestones as recorded" />
  ) : (
    <PageHeader icon="MapPin" title={t('Tracking')} subtitle={t('Purchase order milestones as recorded')} />
  )

  if (procurementInsights === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <LiveOnlyNotice endpoint="procurement/deliveries" />
      </div>
    )
  }
  if (deliveries.isError) {
    return <ErrorState description={deliveries.error?.message} onRetry={() => void deliveries.refetch()} />
  }

  const data = deliveries.data
  const kpis = data
    ? [
        { label: t('Awaiting approval'), value: String(data.counts.awaitingApproval), icon: 'ShieldCheck', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
        { label: t('In progress'), value: String(data.counts.awaitingDelivery + data.counts.partiallyReceived), icon: 'Truck', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Received'), value: String(data.counts.received + data.counts.closed), icon: 'PackageCheck', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Overdue'), value: String(data.counts.overdue), icon: 'AlertCircle', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
      ]
    : []

  const columns: Column<DeliveryOrder>[] = [
    { header: t('Order'), cell: (o) => o.code, code: true },
    { header: t('Supplier'), cell: (o) => o.supplierName },
    { header: t('Status'), cell: (o) => <PoStatusBadge status={o.status} /> },
    { header: t('Raised'), cell: (o) => <DateCell value={o.createdAt} /> },
    { header: t('Ordered'), cell: (o) => <DateCell value={o.orderedAt} /> },
    { header: t('Approved'), cell: (o) => <DateCell value={o.approvedAt} /> },
    {
      header: t('Expected'),
      cell: (o) => (
        <span className="inline-flex items-center gap-2">
          <DateCell value={o.expectedAt} />
          {o.overdue ? <OverdueBadge /> : null}
        </span>
      ),
    },
    { header: t('Received'), cell: (o) => <DateCell value={o.receivedAt} /> },
  ]

  const networkColumns: Column<DeliveryNetworkOrder>[] = [
    { header: t('Order'), cell: (o) => o.code, code: true },
    { header: t('Member'), cell: (o) => o.memberName },
    { header: t('Status'), cell: (o) => <NetworkBadge dictionary="orderStatus" value={o.status} /> },
    { header: t('Placed'), cell: (o) => <DateCell value={o.createdAt} /> },
    { header: t('Shipped'), cell: (o) => <DateCell value={o.shippedAt} /> },
    { header: t('Expected'), cell: (o) => <DateCell value={o.expectedAt} /> },
    { header: t('Received'), cell: (o) => <DateCell value={o.receivedAt} /> },
    { header: t('Tracking reference'), cell: (o) => (o.trackingRef ? <span dir="ltr" className="font-mono">{o.trackingRef}</span> : <span className="text-muted">—</span>) },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <SourceNote>
        {t('Every date here is one the order itself records; a milestone that has not happened shows a dash. There is no carrier feed behind this view.')}
      </SourceNote>

      {deliveries.isLoading || !data ? (
        <Loading label={t('Loading orders...')} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </div>

          <DataTable
            caption="Purchase order milestones"
            columns={columns}
            rows={data.orders}
            rowKey={(o) => o._id}
            empty={<EmptyState icon="MapPin" title={t('No purchase orders yet')} />}
            mobileCard={(o) => (
              <>
                <MobileCardHeader title={o.code} code trailing={<PoStatusBadge status={o.status} />} />
                <MobileCardRow label={t('Supplier')}>{o.supplierName}</MobileCardRow>
                <MobileCardRow label={t('Approved')}>
                  <DateCell value={o.approvedAt} />
                </MobileCardRow>
                <MobileCardRow label={t('Expected')}>
                  <DateCell value={o.expectedAt} />
                </MobileCardRow>
                <MobileCardRow label={t('Received')}>
                  <DateCell value={o.receivedAt} />
                </MobileCardRow>
              </>
            )}
          />
          {data.truncated ? (
            <p className="m-0 text-[12.5px] text-muted">{t('Showing the 200 most recent orders; the tiles count all of them.')}</p>
          ) : null}

          {data.networkIncluded ? (
            <section className="flex flex-col gap-2" aria-label={t('Parts-network orders')}>
              <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Parts-network orders')}</h2>
              <DataTable
                caption="Parts-network order milestones"
                columns={networkColumns}
                rows={data.networkOrders}
                rowKey={(o) => o._id}
                empty={<EmptyState icon="Route" title={t('No parts-network orders yet')} />}
                mobileCard={(o) => (
                  <>
                    <MobileCardHeader title={o.code} code trailing={<NetworkBadge dictionary="orderStatus" value={o.status} />} />
                    <MobileCardRow label={t('Member')}>{o.memberName}</MobileCardRow>
                    <MobileCardRow label={t('Shipped')}>
                      <DateCell value={o.shippedAt} />
                    </MobileCardRow>
                    <MobileCardRow label={t('Tracking reference')}>{o.trackingRef ?? '—'}</MobileCardRow>
                  </>
                )}
              />
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}
