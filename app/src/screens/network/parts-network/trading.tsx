import { useState } from 'react'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, ReadOnlyNotice } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { RepositoryError, useCollection, useUpdate } from '@/data/useCollection'
import { rowId } from '../../registry/writes'
import { NetworkBadge, OrderParts, OrderQty, orderPartsLabel, type NetworkOrder } from './bits'

/* Quotations moved to `./quotations.tsx` with its port to the PartsQuotes
 * board; re-exported so the `PartsNetwork` barrel is unchanged. */
export { PartsNetworkQuotations } from './quotations'

// ── Orders ──────────────────────────────────────────────────────────────────
export function PartsNetworkOrders() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const update = useUpdate('partsNetworkOrders')
  const orders = useCollection('partsNetworkOrders')
  const [busyId, setBusyId] = useState<string | null>(null)

  const mayEdit = can('network', 'e')
  const rows = orders.data ?? []

  const stats: Stat[] = [
    { label: 'Orders', value: rows.length, caption: 'All records', highlight: true },
    {
      label: 'In Transit',
      value: rows.filter((o) => o.status === 'shipped').length,
      caption: 'Shipped, not received',
      tone: 'info',
    },
    {
      label: 'Awaiting Dispatch',
      value: rows.filter((o) => o.status === 'placed').length,
      caption: 'Placed',
      tone: rows.some((o) => o.status === 'placed') ? 'warning' : 'info',
    },
    {
      label: 'Received',
      value: rows.filter((o) => o.status === 'received').length,
      caption: 'Completed',
    },
  ]

  const move = async (order: NetworkOrder, status: NetworkOrder['status'], message: string) => {
    const id = rowId(order)
    if (!id) return
    setBusyId(id)
    try {
      await update.mutateAsync({ id, patch: { status } as Partial<NetworkOrder> })
      toast.show({ title: t(message), description: order.code })
    } catch (cause) {
      toast.show({
        title: t('Could not update order'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  const columns: Column<NetworkOrder>[] = [
    { header: 'Order', cell: (o) => <span dir="ltr">{o.code}</span> },
    { header: 'Member', cell: (o) => o.memberName },
    /* An order of several lines lists each with its own quantity. */
    { header: 'Part', cell: (o) => <OrderParts order={o} /> },
    { header: 'Qty', cell: (o) => <OrderQty order={o} /> },
    { header: 'Total', cell: (o) => <span dir="ltr">{o.total}</span> },
    {
      header: 'Direction',
      cell: (o) => (
        <span className="text-[13px] text-body">
          {t(o.direction === 'outbound' ? 'We buy' : 'We fulfil')}
        </span>
      ),
    },
    { header: 'Status', cell: (o) => <NetworkBadge dictionary="orderStatus" value={o.status} /> },
    { header: 'Expected', cell: (o) => o.expectedAt ?? '—' },
    {
      header: 'Tracking',
      cell: (o) =>
        o.trackingRef ? (
          <span dir="ltr" className="font-mono text-[12px] text-body">
            {o.trackingRef}
          </span>
        ) : (
          '—'
        ),
    },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (o: NetworkOrder) => (
              <div className="flex items-center gap-2">
                {o.status === 'placed' ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => void move(o, 'shipped', 'Order marked as shipped')}
                    disabled={busyId === rowId(o)}
                  >
                    <Icon name="Truck" size={13} />
                    {t('Mark Shipped')}
                  </Button>
                ) : null}
                {o.status === 'shipped' ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => void move(o, 'received', 'Order marked as received')}
                    disabled={busyId === rowId(o)}
                  >
                    <Icon name="Check" size={13} />
                    {t('Mark Received')}
                  </Button>
                ) : null}
                {o.status === 'placed' || o.status === 'shipped' ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => void move(o, 'cancelled', 'Order cancelled')}
                    disabled={busyId === rowId(o)}
                  >
                    <Icon name="X" size={13} />
                    {t('Cancel')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  if (orders.isError) {
    return <ErrorState description={orders.error?.message} onRetry={() => void orders.refetch()} />
  }

  return (
    <>
      <FeatureHeader
        icon="ShoppingCart"
        title={t('Orders')}
        subtitle={t('Parts ordered through the network')}
      />

      <StatRow stats={stats} />

      {mayEdit ? null : <ReadOnlyNotice message={t('You may view network orders but not update them.')} />}

      <DataTable
        caption="Network orders"
        columns={columns}
        rows={rows}
        rowKey={(o) => rowId(o) ?? o.code}
        loading={orders.isLoading}
        mobileCard={(o) => (
          <>
            <MobileCardHeader
              title={orderPartsLabel(o, t)}
              trailing={<NetworkBadge dictionary="orderStatus" value={o.status} />}
            />
            <MobileCardRow label={t('Member')}>{o.memberName}</MobileCardRow>
            <MobileCardRow label={t('Total')}>{o.total}</MobileCardRow>
          </>
        )}
        empty={
          <EmptyState
            icon="ShoppingCart"
            title={t('No network orders yet')}
            description={t('Accepting a quotation places an order, and it appears here.')}
          />
        }
      />
    </>
  )
}
