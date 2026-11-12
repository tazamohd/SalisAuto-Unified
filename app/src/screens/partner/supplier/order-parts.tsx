import { useEffect, useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { PartnerField } from '@/components/partner/PartnerField'
import { supplierApi, type SupplierDriverView, type SupplierOrderView } from '@/data/repository/apis-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useFailureText } from './shared'

/** The pieces the Orders and Delivery screens share: how an order's state is
 *  named, and the three small dialogs that move it (decline, hand to a driver,
 *  mark delivered). Each dialog calls the server and hands the caller back the
 *  order as the server now holds it; nothing is changed optimistically. */

export type OrderStage = 'new' | 'confirmed' | 'dispatched' | 'delivered' | 'declined' | 'other'

export function stageOf(order: SupplierOrderView): OrderStage {
  const s = order.fulfilment?.status
  if (!s) return order.status === 'sent' ? 'new' : 'other'
  return s
}

export const STAGE_LABEL: Record<OrderStage, string> = {
  new: 'Needs confirming',
  confirmed: 'Ready to prepare',
  dispatched: 'On the way',
  delivered: 'Delivered',
  declined: 'Declined',
  other: 'With the workshop',
}

export const STAGE_TONE: Record<OrderStage, StatusTone> = {
  new: 'attention',
  confirmed: 'progress',
  dispatched: 'progress',
  delivered: 'done',
  declined: 'neutral',
  other: 'neutral',
}

export function StageChip({ order }: { order: SupplierOrderView }) {
  const { t } = usePreferences()
  const stage = stageOf(order)
  return <StatusChip tone={STAGE_TONE[stage]}>{t(STAGE_LABEL[stage])}</StatusChip>
}

/** Failure line shown inside a dialog, with the alert role a screen reader needs. */
function DialogError({ message }: { message: string | null }) {
  return message ? (
    <Alert variant="warning" title={message}>
      {null}
    </Alert>
  ) : null
}

export function DeclineOrderModal({
  order,
  onClose,
  onDone,
}: {
  order: SupplierOrderView
  onClose: () => void
  onDone: (order: SupplierOrderView) => void
}) {
  const { t } = usePreferences()
  const failureText = useFailureText()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!reason.trim()) {
      setError(t('Say why you are declining, so the workshop can order elsewhere.'))
      return
    }
    setBusy(true)
    try {
      onDone(await supplierApi!.declineOrder(order.id, reason.trim()))
    } catch (cause) {
      setError(failureText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Decline this order"
      subject={order.code}
      description={order.workshopName}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="supplier-decline-order" loading={busy}>
            {t('Decline order')}
          </Button>
        </>
      }
    >
      <form id="supplier-decline-order" onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <PartnerField label={t('Reason')}>
          {(props) => <Textarea {...props} rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </PartnerField>
        <DialogError message={error} />
      </form>
    </Modal>
  )
}

export function DispatchOrderModal({
  order,
  onClose,
  onDone,
}: {
  order: SupplierOrderView
  onClose: () => void
  onDone: (order: SupplierOrderView) => void
}) {
  const { t } = usePreferences()
  const failureText = useFailureText()
  const [drivers, setDrivers] = useState<SupplierDriverView[] | null>(null)
  const [driverId, setDriverId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    supplierApi!
      .drivers()
      .then((list) => {
        if (!live) return
        setDrivers(list)
        setDriverId(list[0]?.memberId ?? '')
      })
      .catch((cause) => {
        if (live) {
          setDrivers([])
          setError(failureText(cause))
        }
      })
    return () => {
      live = false
    }
    // The failure text depends only on the language; loading once is the point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!driverId) return
    setBusy(true)
    try {
      onDone(await supplierApi!.dispatchOrder(order.id, driverId))
    } catch (cause) {
      setError(failureText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Hand to a driver"
      subject={order.code}
      description={order.workshopName}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="supplier-dispatch-order" loading={busy} disabled={!driverId}>
            {t('Assign driver')}
          </Button>
        </>
      }
    >
      <form id="supplier-dispatch-order" onSubmit={submit} className="flex flex-col gap-3" noValidate>
        {drivers !== null && drivers.length === 0 && !error ? (
          <Alert variant="info" title={t('No drivers on your team')}>
            {t('Invite a colleague with the delivery driver role from the team page, then assign the order.')}
          </Alert>
        ) : (
          <PartnerField label={t('Driver')}>
            {(props) => (
              <Select {...props} value={driverId} onChange={(e) => setDriverId(e.target.value)} disabled={drivers === null}>
                {(drivers ?? []).map((d) => (
                  <option key={d.memberId} value={d.memberId}>
                    {d.name}
                  </option>
                ))}
              </Select>
            )}
          </PartnerField>
        )}
        <DialogError message={error} />
      </form>
    </Modal>
  )
}

export function DeliverOrderModal({
  order,
  onClose,
  onDone,
}: {
  order: SupplierOrderView
  onClose: () => void
  onDone: (order: SupplierOrderView) => void
}) {
  const { t } = usePreferences()
  const failureText = useFailureText()
  const [receiver, setReceiver] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!receiver.trim()) {
      setError(t('Enter the name of the person who received the parts.'))
      return
    }
    setBusy(true)
    try {
      onDone(await supplierApi!.deliverOrder(order.id, receiver.trim(), note.trim() || undefined))
    } catch (cause) {
      setError(failureText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Confirm delivery"
      subject={order.code}
      description={order.workshopName}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="supplier-deliver-order" loading={busy}>
            {t('Delivered')}
          </Button>
        </>
      }
    >
      <form id="supplier-deliver-order" onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <PartnerField label={t('Received by')}>
          {(props) => <Input {...props} value={receiver} maxLength={200} onChange={(e) => setReceiver(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Delivery note')}>
          {(props) => <Textarea {...props} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
        </PartnerField>
        <DialogError message={error} />
      </form>
    </Modal>
  )
}

/** First line item plus a count of the rest. */
export function LinesSummary({ order }: { order: SupplierOrderView }) {
  const { t } = usePreferences()
  const first = order.lines[0]
  if (!first) return <span className="text-muted">{t('No lines')}</span>
  const more = order.lines.length - 1
  return (
    <span className="flex flex-col text-sm">
      <span>
        {first.description} × {first.qty}
      </span>
      {more > 0 ? (
        <span className="text-muted">
          +{more} {t('more')}
        </span>
      ) : null}
    </span>
  )
}
