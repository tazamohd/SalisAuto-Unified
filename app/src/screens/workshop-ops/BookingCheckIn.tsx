import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { PlateTag } from '@/components/ui/PlateTag'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { appointmentsApi, workshopFloorApi, type AppointmentRow, type ReceptionQueueEntry } from '@/data/repository'
import { queryKeys, useCollection, useRecord } from '@/data/useCollection'
import { parseVehicleLabel } from '@/data/vehicle-catalog'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { guessJobService, JOB_PRIORITY_OPTIONS, JOB_SERVICE_OPTIONS } from '@/screens/workshop/job-service'
import { stageScreenFor } from '@/screens/workshop/stages'
import { Labeled } from './OpsKit'

/** The card a booking became, as much of it as this dialog uses. */
type BookingCard = { id: string; _id?: string; stage?: string }

/** Checks in a visitor who came for a booking (audit WF2).
 *
 *  The booking itself becomes the job card (`POST /appointments/:id/job-card`),
 *  so the customer, car, year, plate and technician are copied by the server
 *  and only shown here. The ticket is then served with the card's id, and the
 *  card opens at check-in, where the odometer is recorded.
 *
 *  Those are two requests, so the second can fail alone. The dialog then says
 *  the card exists, links to it, and its button only serves the ticket. A card
 *  the booking already has, from another counter, the calendar or an answer
 *  that never arrived, is found by `filter[appointmentId]` and treated the same
 *  way; the server refuses a second one whatever this screen knows. */
export function BookingCheckIn({
  entry,
  appointmentId,
  onClose,
}: {
  entry: ReceptionQueueEntry
  appointmentId: string
  onClose: () => void
}) {
  const { t, rtl } = usePreferences()
  const { canScreen } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const client = useQueryClient()
  const record = useRecord('appointments', appointmentId, { orFirst: false })
  const booking = record.data as AppointmentRow | undefined
  const cards = useCollection('jobs', { filter: { appointmentId }, pageSize: 1 })
  const [made, setMade] = useState<BookingCard | null>(null)
  const [service, setService] = useState<string | null>(null)
  const [priority, setPriority] = useState('medium')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  const card: BookingCard | undefined = made ?? cards.data?.[0]
  const chosenService = service ?? guessJobService(booking?.svc ?? entry.reason ?? '')
  const notKept = booking?.status === 'cancelled' || booking?.status === 'no-show'
  const reading = record.isLoading || cards.isLoading

  /** The booking's card: the one it has, or a new one. `null` when the server
   *  refused and the booking has none. */
  async function bookingCard(): Promise<BookingCard | null> {
    if (card) return card
    try {
      return await appointmentsApi!.openJobCard(appointmentId, { service: chosenService, priority })
    } catch (cause) {
      /* Refused because the booking has a card, or an answer lost on the way:
       * both leave a card to be found. The next press serves the ticket. */
      const found = (await cards.refetch()).data?.[0]
      if (!found) setRefusal(refusalText(cause, t, rtl))
      return null
    }
  }

  async function checkIn() {
    setBusy(true)
    setRefusal(null)
    try {
      const opened = await bookingCard()
      if (!opened) return
      try {
        await workshopFloorApi!.moveTicket(entry.id, 'served', opened._id ?? opened.id)
      } catch (cause) {
        setMade(opened)
        setRefusal(refusalText(cause, t, rtl))
        return
      }
      toast.show({ title: t('Job card opened'), description: opened.id })
      onClose()
      navigate(stageScreenFor(opened, canScreen)?.href ?? cardPath(opened))
    } finally {
      for (const queryKey of [['workshop-floor'], queryKeys.all('jobs'), queryKeys.all('appointments')]) {
        void client.invalidateQueries({ queryKey })
      }
      setBusy(false)
    }
  }

  let body: ReactNode
  if (card) {
    body = (
      <Notice alert={Boolean(refusal)}>
        <span className="font-semibold">
          {t(
            made
              ? 'The job card was opened, but the ticket was not updated.'
              : 'This booking already has a job card. A second one will not be made.',
          )}
        </span>
        {refusal ? <span>{refusal}</span> : null}
        <Link to={cardPath(card)} className="inline-flex min-h-11 items-center gap-1 text-link">
          {t('Open job card')} <bdi dir="ltr" className="font-mono">{card.id}</bdi>
        </Link>
      </Notice>
    )
  } else if (reading) {
    body = <Loading label={t('Reading the booking...')} />
  } else if (!booking) {
    body = (
      <ErrorState
        title={t('Could not open the booking')}
        description={refusalText(record.error, t, rtl)}
        onRetry={record.refetch}
      />
    )
  } else if (notKept) {
    body = (
      <Notice>
        {t('This booking was cancelled or marked a no-show, so it cannot become a job card. Add the visitor as a walk-in.')}
      </Notice>
    )
  } else {
    body = (
      <>
        <BookingFacts booking={booking} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Labeled label={t('Service')}>
            <Select value={chosenService} disabled={busy} onChange={(event) => setService(event.target.value)}>
              {JOB_SERVICE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
            </Select>
          </Labeled>
          <Labeled label={t('Priority')}>
            <Select value={priority} disabled={busy} onChange={(event) => setPriority(event.target.value)}>
              {JOB_PRIORITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
            </Select>
          </Labeled>
        </div>
        {refusal ? (
          <Notice alert>
            <span className="font-semibold">{t('Could not open the job card')}</span>
            <span>{refusal}</span>
          </Notice>
        ) : null}
      </>
    )
  }

  const ready = Boolean(card) || (!reading && Boolean(booking) && !notKept)
  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="ClipboardList"
      title="Start check-in"
      description={
        card ? undefined : t('The job card opens with what the booking holds. Choose the service and the priority.')
      }
      dismissible={!busy}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void checkIn()} disabled={busy || !ready}>
            <Icon name="ClipboardPlus" size={16} aria-hidden />
            {busy ? t('Opening...') : t(card ? 'Serve the ticket and continue' : 'Open Job Card')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">{body}</div>
    </Modal>
  )
}

const cardPath = (card: BookingCard) => `/job-card-detail?id=${encodeURIComponent(card.id)}`

/** What the server copies onto the card, read from the booking. */
function BookingFacts({ booking }: { booking: AppointmentRow }) {
  const { t } = usePreferences()
  const missing = <span className="text-muted">{t('Not on the booking')}</span>
  const year = booking.vehicleYear ?? parseVehicleLabel(booking.veh).year
  const facts: readonly (readonly [string, ReactNode])[] = [
    ['Customer', <bdi key="customer">{booking.cust}</bdi>],
    ['Vehicle', booking.veh ? <bdi key="vehicle">{booking.veh}</bdi> : missing],
    ['Year', year ? <bdi key="year">{year}</bdi> : missing],
    ['Plate', booking.plate ? <PlateTag key="plate" plate={booking.plate} /> : missing],
    ['Technician', booking.tech ? <bdi key="technician">{booking.tech}</bdi> : missing],
  ]
  return (
    <section aria-label={t('Copied from the booking')} className="rounded-lg border border-solid border-border bg-inset p-4">
      <h3 className="m-0 mb-3 text-sm font-semibold text-heading">{t('Copied from the booking')}</h3>
      <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-muted">{t(label)}</dt>
            <dd className="m-0 text-sm text-heading [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Notice({ alert, children }: { alert?: boolean; children: ReactNode }) {
  return (
    <div role={alert ? 'alert' : 'status'} className="flex items-start gap-2 rounded bg-orange-tint px-3 py-2 text-[13px] text-orange-ink">
      <Icon name={alert ? 'AlertTriangle' : 'Info'} size={15} className="mt-0.5 flex-shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5">{children}</div>
    </div>
  )
}
