import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, workshopSupplierApi, type WorkshopDeliveryView } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { StageChip, useSupplierName, useWhen } from './shared'

/** The supplier's record for one order as four dated steps, ending in the
 *  proof of delivery (who signed for the goods). A step with no date has not
 *  happened; nothing here is estimated. */
export function DeliveryTimeline({ delivery }: { delivery: WorkshopDeliveryView }) {
  const { t } = usePreferences()
  const when = useWhen()
  const declined = delivery.stage === 'declined'
  const steps: { id: string; label: string; at: string | null }[] = [
    { id: 'sent', label: 'Order sent', at: delivery.orderedAt },
    { id: 'confirmed', label: 'Supplier confirmed', at: delivery.confirmedAt },
    ...(declined
      ? [{ id: 'declined', label: 'Supplier declined', at: delivery.confirmedAt ?? delivery.orderedAt }]
      : [
          { id: 'dispatched', label: 'On the road', at: delivery.dispatchedAt },
          { id: 'delivered', label: 'Delivered', at: delivery.deliveredAt },
        ]),
  ]
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Delivery progress')}>
        {steps.map((step) => (
          <li key={step.id} className="flex items-center gap-3 text-sm">
            <span
              className={step.at ? 'flex text-salis-blue' : 'flex text-muted'}
              aria-hidden="true"
            >
              <Icon name={step.at ? 'CheckCircle2' : 'Circle'} size={18} />
            </span>
            <span className={step.at ? 'font-semibold text-heading' : 'text-muted'}>{t(step.label)}</span>
            <span className="ms-auto text-muted">{step.at ? when(step.at) : t('Not yet')}</span>
          </li>
        ))}
      </ol>
      {declined && delivery.declineReason ? (
        <p className="m-0 rounded border border-orange-tint-border bg-orange-tint px-3 py-2 text-sm text-orange-ink">
          {t('Reason')}: {delivery.declineReason}
        </p>
      ) : null}
      {delivery.stage === 'on_the_road' || delivery.stage === 'delivered' ? (
        <dl className="m-0 flex flex-col gap-1 text-sm">
          {delivery.driverName ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t('Driver')}</dt>
              <dd className="m-0 text-heading">{delivery.driverName}</dd>
            </div>
          ) : null}
          {delivery.etaAt && delivery.stage === 'on_the_road' ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t('Expected arrival')}</dt>
              <dd className="m-0 text-heading">{when(delivery.etaAt)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {delivery.stage === 'delivered' ? (
        <div className="rounded border border-blue-tint-border bg-blue-tint px-3 py-2 text-sm text-blue-ink">
          <p className="m-0 font-semibold">{t('Proof of delivery')}</p>
          <p className="m-0">
            {t('Received by')}: {delivery.receivedByName}
            {delivery.deliveredAt ? ` · ${when(delivery.deliveredAt)}` : ''}
          </p>
          {delivery.deliveryNote ? <p className="m-0">{delivery.deliveryNote}</p> : null}
        </div>
      ) : null}
    </div>
  )
}

/** The panel on the receiving screen: what the supplier says about this order
 *  before the storekeeper counts the goods. It reads
 *  `GET /procurement/purchase-orders/:id/fulfilment`; an order with no partner
 *  supplier shows nothing at all, because it has no record to show. An approved
 *  order can be sent to its partner supplier from here (`procurement:e`). */
export function SupplierDeliveryPanel({ poRef }: { poRef: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const queryClient = useQueryClient()
  const nameOf = useSupplierName()
  const key = ['workshop-supplier-fulfilment', poRef]
  const query = useQuery({
    queryKey: key,
    queryFn: () => workshopSupplierApi!.fulfilment(poRef),
    enabled: Boolean(workshopSupplierApi) && Boolean(poRef) && can('procurement', 'v'),
  })
  const send = useMutation({
    mutationFn: () => workshopSupplierApi!.sendOrder(poRef),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: ['workshop-supplier-deliveries'] }),
        queryClient.invalidateQueries({ queryKey: ['purchaseOrders'] }),
      ])
      toast.show({ title: t('Order sent to the supplier') })
    },
    onError: (cause) =>
      toast.show({
        title: t('Could not send the order'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      }),
  })

  if (!workshopSupplierApi || !can('procurement', 'v')) return null
  if (query.isLoading) {
    return (
      <Card>
        <Loading label={t('Loading…')} />
      </Card>
    )
  }
  if (query.isError) {
    return (
      <Card padded>
        <ReadOnlyNotice message={t("Couldn't load the supplier's delivery record.")} />
      </Card>
    )
  }
  const delivery = query.data?.delivery
  if (!delivery) return null

  const mayNotSend = !can('procurement', 'e')
  return (
    <Card padded className="flex flex-col gap-4" data-testid="supplier-delivery-panel">
      <CardHeader icon="Truck" title={<Bilingual en="Supplier delivery" inline />} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-heading">{nameOf(delivery)}</span>
        <StageChip stage={delivery.stage} />
      </div>
      {delivery.poStatus === 'approved' ? (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm text-muted">{t('This order is approved but the supplier cannot see it until you send it.')}</p>
          {mayNotSend ? <ReadOnlyNotice message={t('Sending an order to a supplier needs the right to edit procurement.')} /> : null}
          <Button loading={send.isPending} disabled={mayNotSend} onClick={() => send.mutate()}>
            <Icon name="Send" size={16} />
            <Bilingual en="Send to supplier" inline />
          </Button>
        </div>
      ) : delivery.poStatus === 'draft' ? (
        <p className="m-0 text-sm text-muted">{t('Approve this order first; then it can be sent to the supplier.')}</p>
      ) : (
        <DeliveryTimeline delivery={delivery} />
      )}
      {delivery.stage === 'delivered' && delivery.poStatus !== 'received' && delivery.poStatus !== 'closed' ? (
        <p className="m-0 text-sm text-body">{t('The supplier reports this delivered. Count the goods below and book what actually arrived.')}</p>
      ) : null}
      {delivery.invoiceId ? (
        <Link to={`/supplier-invoice?id=${encodeURIComponent(delivery.invoiceId)}`} className="text-sm font-semibold">
          {t('Open the supplier invoice')}
        </Link>
      ) : null}
    </Card>
  )
}
