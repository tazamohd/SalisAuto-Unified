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
import { DateCell, Halalas, LiveOnlyNotice, OverdueBadge, PoStatusBadge, SourceNote } from './insights'

/** Delivery (BLK-013 wave 2). Was an honest gap: the design's rows (an Aramex
 *  tracking number against a fictional PO) were fixtures, and nothing records
 *  a carrier shipment for a purchase order.
 *
 *  What *is* recorded is enough for a delivery schedule: each order's expected
 *  date, its status, and — summed server-side from its lines — how many units
 *  have arrived against how many were ordered (`GET /procurement/deliveries`).
 *  "Overdue" is an expected date before today with goods still owed, from the
 *  order's own record rather than a threshold. Parts-network orders do record a
 *  tracking reference and a shipped date, so those are listed beside, with the
 *  reference exactly as recorded. No carrier, ETA or courier is shown for a
 *  purchase order, because none is recorded. */
function Progress({ order }: { order: DeliveryOrder }) {
  const { t } = usePreferences()
  const ratio = order.orderedQty > 0 ? Math.min(1, order.receivedQty / order.orderedQty) : 0
  return (
    <div className="flex min-w-[120px] flex-col gap-1">
      <span dir="ltr" className="font-mono text-[12.5px] text-body">
        {order.receivedQty} / {order.orderedQty}
      </span>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-tint-neutral"
        role="progressbar"
        aria-label={t('Units received')}
        aria-valuemin={0}
        aria-valuemax={order.orderedQty}
        aria-valuenow={order.receivedQty}
      >
        <div className="h-full rounded-full bg-salis-blue" style={{ width: `${Math.round(ratio * 100)}%` }} />
      </div>
    </div>
  )
}

export function PurchaseAgentDelivery() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const deliveries = useQuery({
    queryKey: ['procurement', 'deliveries', 'open'],
    queryFn: () => procurementInsights!.deliveries('open'),
    enabled: procurementInsights !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="Truck" title="Delivery" subtitle="Inbound purchase orders and their receipts" />
  ) : (
    <PageHeader icon="Truck" title={t('Delivery')} subtitle={t('Inbound purchase orders and their receipts')} />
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
        { label: t('Awaiting delivery'), value: String(data.counts.awaitingDelivery), icon: 'Truck', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Partially received'), value: String(data.counts.partiallyReceived), icon: 'PackageSearch', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Overdue'), value: String(data.counts.overdue), icon: 'AlertCircle', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
        { label: t('No expected date'), value: String(data.counts.noExpectedDate), icon: 'CalendarClock', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
      ]
    : []

  const columns: Column<DeliveryOrder>[] = [
    { header: t('Order'), cell: (o) => o.code, code: true },
    { header: t('Supplier'), cell: (o) => o.supplierName },
    { header: t('Status'), cell: (o) => <PoStatusBadge status={o.status} /> },
    {
      header: t('Expected'),
      cell: (o) => (
        <span className="inline-flex items-center gap-2">
          <DateCell value={o.expectedAt} />
          {o.overdue ? <OverdueBadge /> : null}
        </span>
      ),
    },
    { header: t('Received'), cell: (o) => <Progress order={o} /> },
    { header: t('Total'), cell: (o) => <Halalas value={o.totalHalalas} /> },
  ]

  const networkPartLabel = (o: DeliveryNetworkOrder) =>
    o.lineCount > 1 ? `${o.partName} ${t('+%n more').replace('%n', String(o.lineCount - 1))}` : o.partName

  const networkColumns: Column<DeliveryNetworkOrder>[] = [
    { header: t('Order'), cell: (o) => o.code, code: true },
    { header: t('Member'), cell: (o) => o.memberName },
    /* The report carries the order header only: line 1's part, with «+N more»
     * for the rest, and the quantity summed across every line. */
    { header: t('Part'), cell: (o) => networkPartLabel(o) },
    { header: t('Quantity'), cell: (o) => o.qty },
    { header: t('Status'), cell: (o) => <NetworkBadge dictionary="orderStatus" value={o.status} /> },
    { header: t('Tracking reference'), cell: (o) => (o.trackingRef ? <span dir="ltr" className="font-mono">{o.trackingRef}</span> : <span className="text-muted">—</span>) },
    {
      header: t('Expected'),
      cell: (o) => (
        <span className="inline-flex items-center gap-2">
          <DateCell value={o.expectedAt} />
          {o.overdue ? <OverdueBadge /> : null}
        </span>
      ),
    },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <SourceNote>
        {t('Expected dates, statuses and received quantities are read from the purchase orders themselves. Purchase orders record no carrier or tracking number, so none is shown for them.')}
      </SourceNote>

      {deliveries.isLoading || !data ? (
        <Loading label={t('Loading deliveries...')} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </div>

          <DataTable
            caption="Inbound purchase orders"
            columns={columns}
            rows={data.orders}
            rowKey={(o) => o._id}
            empty={<EmptyState icon="Truck" title={t('Nothing inbound')} description={t('No approved purchase order is waiting on goods.')} />}
            mobileCard={(o) => (
              <>
                <MobileCardHeader title={o.code} code trailing={<PoStatusBadge status={o.status} />} />
                <MobileCardRow label={t('Supplier')}>{o.supplierName}</MobileCardRow>
                <MobileCardRow label={t('Expected')}>
                  <DateCell value={o.expectedAt} /> {o.overdue ? <OverdueBadge /> : null}
                </MobileCardRow>
                <MobileCardRow label={t('Received')}>
                  <Progress order={o} />
                </MobileCardRow>
              </>
            )}
          />
          {data.truncated ? (
            <p className="m-0 text-[12.5px] text-muted">{t('Showing the first 200 inbound orders; the tiles count all of them.')}</p>
          ) : null}

          {data.networkIncluded ? (
            <section className="flex flex-col gap-2" aria-label={t('Parts-network orders in transit')}>
              <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Parts-network orders in transit')}</h2>
              <DataTable
                caption="Parts-network orders in transit"
                columns={networkColumns}
                rows={data.networkOrders}
                rowKey={(o) => o._id}
                empty={<EmptyState icon="Route" title={t('No network orders in transit')} />}
                mobileCard={(o) => (
                  <>
                    <MobileCardHeader title={o.code} code trailing={<NetworkBadge dictionary="orderStatus" value={o.status} />} />
                    <MobileCardRow label={t('Part')}>{networkPartLabel(o)}</MobileCardRow>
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
