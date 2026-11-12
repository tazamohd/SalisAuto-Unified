import { useState } from 'react'
import type { SupplierOrderView } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useToast } from '@/components/ui/Toast'
import { PartnerEmpty, PartnerLoading } from '@/components/partner/PartnerStates'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { DeliverOrderModal, DispatchOrderModal, LinesSummary, StageChip } from './order-parts'
import { SupplierBoundary, useSupplierGrants, useSupplierQuery } from './shared'

/** Delivery tracking and dispatch - SUPDelivery (module `partnersupplier`,
 *  screen `Partner-Supplier-Delivery`; the board calls it the driver app).
 *
 *  A manager sees the orders waiting for a driver and the ones on the road; a
 *  driver sees only the stops assigned to them (the server enforces that, this
 *  list is just what it sent). Completing a stop records who received the
 *  goods and a note. There is no map and no photo: the repository has neither
 *  a routing source nor a place to keep the picture, and a button that did
 *  nothing would be a placeholder. */

type Dialog = { kind: 'dispatch' | 'deliver'; order: SupplierOrderView } | null

export function SupplierDelivery() {
  const { t, language } = usePreferences()
  const toast = useToast()
  const { can, isDriver } = useSupplierGrants()
  const query = useSupplierQuery((api) => api.deliveries(), 'deliveries')
  const [dialog, setDialog] = useState<Dialog>(null)

  async function finished(title: string) {
    setDialog(null)
    toast.show({ title })
    await query.reload()
  }

  const stop = (order: SupplierOrderView, action: 'dispatch' | 'deliver' | null) => (
    <li key={order.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-col">
          <span className="font-semibold text-heading">{order.workshopName}</span>
          <span className="font-mono text-xs text-muted" dir="ltr">
            {order.code}
          </span>
        </span>
        <StageChip order={order} />
      </div>
      <LinesSummary order={order} />
      <span className="text-xs text-muted">
        {order.fulfilment?.driverName ? `${order.fulfilment.driverName} · ` : ''}
        {order.fulfilment?.etaAt
          ? `${t('Expected')} ${formatDate(order.fulfilment.etaAt, language)}`
          : order.expectedAt
            ? `${t('Needed by')} ${formatDate(order.expectedAt, language)}`
            : ''}
        {order.fulfilment?.deliveredAt ? `${formatDate(order.fulfilment.deliveredAt, language)} · ${order.fulfilment.receivedByName ?? ''}` : ''}
      </span>
      {action === 'dispatch' && can('e') && !isDriver ? (
        <span>
          <Button size="sm" onClick={() => setDialog({ kind: 'dispatch', order })}>
            {t('Assign driver')}
          </Button>
        </span>
      ) : null}
      {action === 'deliver' && can('c') ? (
        <span>
          <Button size="sm" onClick={() => setDialog({ kind: 'deliver', order })}>
            {t('Mark delivered')}
          </Button>
        </span>
      ) : null}
    </li>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('Driver app')}
        titleEn="Driver app"
        subtitle={t('Orders waiting for a driver, orders on the road, and what was delivered.')}
      />
      <SupplierBoundary query={query} loading={<PartnerLoading />}>
        {({ toDispatch, onTheWay, delivered }) =>
          toDispatch.length + onTheWay.length + delivered.length === 0 ? (
            <Card padded>
              <PartnerEmpty
                icon="Truck"
                title={isDriver ? t('Nothing assigned to you') : t('No deliveries yet')}
                description={
                  isDriver
                    ? t('When your manager assigns you an order, it appears here.')
                    : t('Confirm an order to see it here, ready for a driver.')
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {!isDriver ? (
                <Card padded className="flex flex-col gap-3">
                  <CardHeader icon="Package" title={t('Waiting for a driver')} />
                  <ul className="flex flex-col gap-3">{toDispatch.map((o) => stop(o, 'dispatch'))}</ul>
                  {toDispatch.length === 0 ? <p className="text-sm text-muted">{t('Nothing is waiting for a driver.')}</p> : null}
                </Card>
              ) : null}
              <Card padded className="flex flex-col gap-3">
                <CardHeader icon="Truck" title={t('On the way')} />
                <ul className="flex flex-col gap-3">{onTheWay.map((o) => stop(o, 'deliver'))}</ul>
                {onTheWay.length === 0 ? <p className="text-sm text-muted">{t('Nothing is on the road.')}</p> : null}
              </Card>
              <Card padded className="flex flex-col gap-3">
                <CardHeader icon="CheckCircle" title={t('Delivered')} />
                <ul className="flex flex-col gap-3">{delivered.map((o) => stop(o, null))}</ul>
                {delivered.length === 0 ? <p className="text-sm text-muted">{t('Nothing has been delivered yet.')}</p> : null}
              </Card>
            </div>
          )
        }
      </SupplierBoundary>

      {dialog?.kind === 'dispatch' ? (
        <DispatchOrderModal order={dialog.order} onClose={() => setDialog(null)} onDone={() => void finished(t('Driver assigned'))} />
      ) : null}
      {dialog?.kind === 'deliver' ? (
        <DeliverOrderModal order={dialog.order} onClose={() => setDialog(null)} onDone={() => void finished(t('Delivery recorded'))} />
      ) : null}
    </div>
  )
}
