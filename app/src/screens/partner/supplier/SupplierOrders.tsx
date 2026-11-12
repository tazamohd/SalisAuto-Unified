import { useMemo, useState } from 'react'
import type { SupplierOrderTab, SupplierOrderView } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { FilterChips } from '@/components/ui/Tabs'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { PartnerEmpty, PartnerLoading } from '@/components/partner/PartnerStates'
import { supplierApi } from '@/data/repository/apis-partner'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { DeclineOrderModal, DeliverOrderModal, DispatchOrderModal, LinesSummary, StageChip, stageOf } from './order-parts'
import { SupplierBoundary, useFailureText, useSupplierGrants, useSupplierQuery } from './shared'

/** Purchase orders - SUPOrders (module `partnersupplier`, screen
 *  `Partner-Supplier-Orders`).
 *
 *  The workshop's order, as the supplier sees it once the workshop has sent
 *  it. The supplier confirms or declines it, hands it to a driver, and when it
 *  has arrived raises the invoice. The order itself is never edited here: what
 *  the supplier does is recorded beside it. */

type Dialog = { kind: 'decline' | 'dispatch' | 'deliver'; order: SupplierOrderView } | null

export function SupplierOrders() {
  const { t, language } = usePreferences()
  const toast = useToast()
  const failureText = useFailureText()
  const { can, isDriver } = useSupplierGrants()
  const [tab, setTab] = useState<SupplierOrderTab>('confirm')
  const query = useSupplierQuery((api) => api.orders(tab), tab)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const counts = query.state.status === 'ready' ? query.state.data.counts : null
  const options = useMemo(
    () => [
      { id: 'confirm', label: 'To confirm', count: counts?.confirm },
      { id: 'deliver', label: 'To prepare and deliver', count: counts?.deliver },
      { id: 'delivered', label: 'Delivered', count: counts?.delivered },
      { id: 'declined', label: 'Declined', count: counts?.declined },
      { id: 'all', label: 'All', count: counts?.all },
    ],
    [counts],
  )

  const mayChange = can('e') && !isDriver

  async function finished(title: string) {
    setDialog(null)
    toast.show({ title })
    await query.reload()
  }

  async function confirm(order: SupplierOrderView) {
    setBusyId(order.id)
    try {
      await supplierApi?.confirmOrder(order.id)
      await finished(t('Order confirmed'))
    } catch (cause) {
      toast.show({ title: t('Error'), description: failureText(cause), error: true })
    } finally {
      setBusyId(null)
    }
  }

  async function invoice(order: SupplierOrderView) {
    setBusyId(order.id)
    try {
      await supplierApi?.createInvoice({ purchaseOrderId: order.id, termDays: 30 })
      await finished(t('Invoice issued'))
    } catch (cause) {
      toast.show({ title: t('Error'), description: failureText(cause), error: true })
    } finally {
      setBusyId(null)
    }
  }

  const actions = (order: SupplierOrderView) => {
    const stage = stageOf(order)
    return (
      <span className="flex flex-wrap gap-2">
        {stage === 'new' && mayChange ? (
          <>
            <Button size="sm" loading={busyId === order.id} onClick={() => void confirm(order)}>
              {t('Confirm')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'decline', order })}>
              {t('Decline')}
            </Button>
          </>
        ) : null}
        {stage === 'confirmed' && mayChange ? (
          <Button size="sm" onClick={() => setDialog({ kind: 'dispatch', order })}>
            {t('Assign driver')}
          </Button>
        ) : null}
        {stage === 'dispatched' && can('c') ? (
          <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'deliver', order })}>
            {t('Mark delivered')}
          </Button>
        ) : null}
        {stage === 'delivered' && !order.invoiceId && mayChange ? (
          <Button size="sm" loading={busyId === order.id} onClick={() => void invoice(order)}>
            {t('Issue invoice')}
          </Button>
        ) : null}
      </span>
    )
  }

  const progress = (order: SupplierOrderView) => {
    const f = order.fulfilment
    if (!f) return order.expectedAt ? `${t('Expected')} ${formatDate(order.expectedAt, language)}` : ''
    if (f.status === 'declined') return f.declineReason ?? ''
    if (f.status === 'delivered' && f.deliveredAt) return `${formatDate(f.deliveredAt, language)} · ${f.receivedByName ?? ''}`
    if (f.status === 'dispatched') return f.driverName ?? ''
    return ''
  }

  const columns: Column<SupplierOrderView>[] = [
    {
      header: 'Order',
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-mono font-semibold text-heading" dir="ltr">
            {row.code}
          </span>
          <span className="text-xs text-muted">{row.workshopName}</span>
        </span>
      ),
    },
    { header: 'Items', cell: (row) => <LinesSummary order={row} /> },
    { header: 'Total', cell: (row) => <Money halalas={row.totalHalalas} />, align: 'end' },
    {
      header: 'Status',
      cell: (row) => (
        <span className="flex flex-col gap-1">
          <StageChip order={row} />
          <span className="text-xs text-muted">{progress(row)}</span>
        </span>
      ),
    },
    { header: 'Action', cell: actions },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('Orders and delivery')}
        titleEn="Orders and delivery"
        subtitle={t('Purchase orders from your linked workshops, from confirmation to the invoice.')}
      />
      <FilterChips label="Filter orders" options={options} value={tab} onChange={(id) => setTab(id as SupplierOrderTab)} />

      <Card padded className="flex flex-col gap-4">
        <SupplierBoundary query={query} loading={<PartnerLoading />}>
          {({ orders }) =>
            orders.length === 0 ? (
              <PartnerEmpty
                icon="Truck"
                title={tab === 'confirm' ? t('No orders waiting for you') : t('No orders here')}
                description={t('When a linked workshop sends you a purchase order, it appears here.')}
              />
            ) : (
              <DataTable
                caption="Purchase orders"
                columns={columns}
                rows={orders}
                rowKey={(row) => row.id}
                mobileCard={(row) => (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex flex-col">
                        <span className="font-mono font-semibold text-heading" dir="ltr">
                          {row.code}
                        </span>
                        <span className="text-xs text-muted">{row.workshopName}</span>
                      </span>
                      <StageChip order={row} />
                    </div>
                    <LinesSummary order={row} />
                    <Money halalas={row.totalHalalas} />
                    {actions(row)}
                  </div>
                )}
              />
            )
          }
        </SupplierBoundary>
      </Card>

      {dialog?.kind === 'decline' ? (
        <DeclineOrderModal order={dialog.order} onClose={() => setDialog(null)} onDone={() => void finished(t('Order declined'))} />
      ) : null}
      {dialog?.kind === 'dispatch' ? (
        <DispatchOrderModal order={dialog.order} onClose={() => setDialog(null)} onDone={() => void finished(t('Driver assigned'))} />
      ) : null}
      {dialog?.kind === 'deliver' ? (
        <DeliverOrderModal order={dialog.order} onClose={() => setDialog(null)} onDone={() => void finished(t('Delivery recorded'))} />
      ) : null}
    </div>
  )
}
