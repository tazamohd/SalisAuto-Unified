import { useMemo, useState } from 'react'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, ReadOnlyNotice } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { RepositoryError, useCollection, useUpdate } from '@/data/useCollection'
import { partsNetwork } from '@/data/repository'
import { rowId } from '../../registry/writes'
import { NetworkBadge, type NetworkOrder, type NetworkRequest, type Quotation } from './bits'
import { CAN_ACCEPT_LIVE, useNetworkErrors } from './shared'

// ── Quotations ──────────────────────────────────────────────────────────────
export function PartsNetworkQuotations() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const update = useUpdate('partsNetworkQuotations')
  const quotations = useCollection('partsNetworkQuotations')
  const requests = useCollection('partsNetworkRequests')
  const [busyId, setBusyId] = useState<string | null>(null)

  const mayEdit = can('network', 'e')
  /* Accepting commits money, so it takes approval authority on the module —
   * `a`, not `e`. Under the enforced matrix that is owner, procurement and
   * test: a Branch Manager or a Parts Manager may compare quotes and reject
   * one, but not place the order. */
  const mayAccept = can('network', 'a')

  const requestByRef = useMemo(() => {
    const map = new Map<string, NetworkRequest>()
    for (const r of requests.data ?? []) {
      const id = rowId(r)
      if (id) map.set(id, r)
    }
    return map
  }, [requests.data])

  const rows = quotations.data ?? []
  const failure = useNetworkErrors(quotations, requests)

  const handleAccept = async (quotation: Quotation) => {
    const id = rowId(quotation)
    if (!id || !partsNetwork) return
    const agreed = await confirm({
      title: t('Accept Quotation?'),
      description: t(
        'Accepting places the order with this member and rejects every other quotation on the request.',
      ),
      icon: 'Check',
      confirmLabel: t('Accept & Order'),
      variant: 'lifecycle',
    })
    if (!agreed) return
    setBusyId(id)
    try {
      const result = await partsNetwork.acceptQuotation(id)
      await quotations.refetch()
      await requests.refetch()
      toast.show({
        title: t('Order placed'),
        description: `${result.order.code} — ${quotation.memberName}`,
      })
    } catch (cause) {
      toast.show({
        title: t('Could not accept quotation'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleReject = async (quotation: Quotation) => {
    const id = rowId(quotation)
    if (!id) return
    setBusyId(id)
    try {
      await update.mutateAsync({ id, patch: { status: 'rejected' } as Partial<Quotation> })
      toast.show({ title: t('Quotation rejected'), description: quotation.memberName })
    } catch (cause) {
      toast.show({
        title: t('Could not update quotation'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  const columns: Column<Quotation>[] = [
    { header: 'Quotation', kind: 'id', cell: (q) => q.code },
    {
      header: 'Request',
      cell: (q) => {
        const request = requestByRef.get(q.requestId)
        return (
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-heading">{request?.partName ?? t('Unknown request')}</span>
            {request ? (
              <MonoId id={request.code} to={`/parts-quotes/${encodeURIComponent(request.code)}`} className="text-[12px]" />
            ) : null}
          </div>
        )
      },
    },
    { header: 'Member', cell: (q) => q.memberName },
    { header: 'Unit Price', cell: (q) => <span dir="ltr">{q.unitPrice}</span> },
    { header: 'Available', cell: (q) => q.qtyAvailable },
    { header: 'Lead Time', cell: (q) => (q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`) },
    { header: 'Condition', cell: (q) => <NetworkBadge dictionary="condition" value={q.condition} /> },
    { header: 'Status', cell: (q) => <NetworkBadge dictionary="quotationStatus" value={q.status} /> },
    ...(mayAccept || mayEdit
      ? [
          {
            header: 'Actions',
            cell: (q: Quotation) =>
              q.status === 'pending' ? (
                <div className="flex items-center gap-2">
                  {mayAccept && CAN_ACCEPT_LIVE ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleAccept(q)}
                      disabled={busyId === rowId(q)}
                    >
                      <Icon name="Check" size={13} />
                      {t('Accept & Order')}
                    </Button>
                  ) : null}
                  {mayEdit ? (
                    <Button
                      size="sm"
                      variant="subtle"
                      onClick={() => void handleReject(q)}
                      disabled={busyId === rowId(q)}
                    >
                      <Icon name="X" size={13} />
                      {t('Reject')}
                    </Button>
                  ) : null}
                </div>
              ) : null,
          },
        ]
      : []),
  ]

  if (failure) return <ErrorState description={failure} onRetry={() => void quotations.refetch()} />

  return (
    <>
      <FeatureHeader
        icon="FileText"
        title={t('Quotations')}
        subtitle={t('Compare quotes received from the network')}
      />

      {mayAccept && !CAN_ACCEPT_LIVE ? (
        <ReadOnlyNotice
          message={t(
            'Accepting a quotation places the order and rejects the others in one server transaction, so it needs a live connection.',
          )}
        />
      ) : null}
      {mayAccept ? null : (
        <ReadOnlyNotice message={t('Placing an order against a quotation needs approval authority on the network.')} />
      )}

      <Section title={t('Quotations')}>
        <DataTable
          caption="Network quotations"
          columns={columns}
          rows={rows}
          rowKey={(q) => rowId(q) ?? q.code}
          loading={quotations.isLoading || requests.isLoading}
          mobileCard={(q) => (
            <>
              <MobileCardHeader
                title={q.memberName}
                trailing={<NetworkBadge dictionary="quotationStatus" value={q.status} />}
              />
              <MobileCardRow label={t('Unit Price')}>{q.unitPrice}</MobileCardRow>
              <MobileCardRow label={t('Available')}>{q.qtyAvailable}</MobileCardRow>
            </>
          )}
          empty={
            <EmptyState
              icon="FileText"
              title={t('No quotations yet')}
              description={t('Quotes appear here once a member answers one of your requests.')}
            />
          }
        />
      </Section>
    </>
  )
}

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
    { header: 'Part', cell: (o) => o.partName },
    { header: 'Qty', cell: (o) => o.qty },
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
              title={o.partName}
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
