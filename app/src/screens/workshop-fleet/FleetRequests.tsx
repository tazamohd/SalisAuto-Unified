import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { useOnline } from '@/components/ui/OfflineBanner'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { EmptyState, Loading } from '@/components/ui/States'
import { FilterChips } from '@/components/ui/Tabs'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { CHECK_IN_ROUTE } from '@/data/design-nav'
import { fleetWorkshop, type FleetServiceRequest } from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  FLEET_KEY,
  FleetNoPermission,
  FleetNotLive,
  FleetReadFailure,
  FleetTabs,
  fleetReadBlock,
  useFleetErrorText,
  useFleetRead,
  writeBlock,
} from './shared'
import { FLEET_LOGISTICS_LABEL, FLEET_SERVICE_KIND_LABEL } from '@contract'

/** Service requests from fleets (`Workshop-Fleet-Requests`, `/fleet-requests`).
 *
 *  What a linked fleet sent this workshop: which vehicles, what for, how the
 *  car arrives, and the most the sender pre-authorised. The workshop answers a
 *  request once. Accepting leads on to the workshop's own flow, and does not
 *  copy it: «Book the visit» opens the appointment form with the customer and
 *  the first plate filled in, and «New job card» goes to check-in.
 *
 *  The answer API carries a decision and a note, so a proposed slot travels in
 *  the note, in the staff member's language, where the fleet reads it. The
 *  appointment itself is created by the booking form. A decline must say why;
 *  the server refuses it otherwise and so does the form. */

type Filter = 'waiting' | 'answered' | 'all'

const TONE: Record<FleetServiceRequest['status'], StatusTone> = {
  submitted: 'attention',
  accepted: 'done',
  declined: 'neutral',
  cancelled: 'neutral',
}
const STATUS_TEXT: Record<FleetServiceRequest['status'], string> = {
  submitted: 'Waiting for you',
  accepted: 'Accepted',
  declined: 'Declined',
  cancelled: 'Withdrawn by the fleet',
}

type Answer = { request: FleetServiceRequest; decision: 'accept' | 'decline' }

function AnswerModal({ answer, onClose, onDone }: { answer: Answer; onClose: () => void; onDone: (request: FleetServiceRequest, slot: string) => void }) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const online = useOnline()
  const errorText = useFleetErrorText()
  const accepting = answer.decision === 'accept'
  const [slot, setSlot] = useState('')
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function send() {
    if (!fleetWorkshop) return
    const typed = note.trim()
    if (!accepting && typed === '') {
      setNoteError(t('Say why you are declining the request.'))
      return
    }
    setNoteError(null)
    setError(null)
    const slotText = accepting && slot ? `${t('Proposed slot')}: ${formatDate(slot, language, DATE_TIME)}` : ''
    const text = [slotText, typed].filter(Boolean).join('. ')
    if (text.length > 500) {
      setNoteError(t('Keep the note under 500 characters.'))
      return
    }
    setBusy(true)
    try {
      await fleetWorkshop.respond(answer.request.id, { decision: answer.decision, note: text || undefined })
      void client.invalidateQueries({ queryKey: FLEET_KEY })
      toast.show({ title: accepting ? t('Request accepted') : t('Request declined'), description: answer.request.code })
      onDone(answer.request, slot)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={accepting ? 'Accept this request' : 'Decline this request'}
      subject={answer.request.code}
      icon={accepting ? 'Check' : 'X'}
      variant="crud"
      description={
        accepting
          ? t('The fleet is told you accepted. Propose a slot if you have one; you book the visit next.')
          : t('The fleet reads your reason. A request is answered once.')
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button loading={busy} disabled={!online} onClick={() => void send()}>
            {accepting ? t('Accept') : t('Decline')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {!online ? <Alert variant="warning">{t('You are offline')}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {accepting ? (
          <label className="flex flex-col gap-2 text-sm font-semibold text-heading">
            {t('Proposed slot (optional)')}
            <Input type="datetime-local" dir="ltr" value={slot} onChange={(e) => setSlot(e.target.value)} />
          </label>
        ) : null}
        <label className="flex flex-col gap-2 text-sm font-semibold text-heading">
          {accepting ? t('Note to the fleet (optional)') : t('Why are you declining?')}
          <Textarea
            value={note}
            maxLength={500}
            invalid={Boolean(noteError)}
            aria-label={accepting ? t('Note to the fleet (optional)') : t('Why are you declining?')}
            onChange={(e) => setNote(e.target.value)}
          />
          {noteError ? <span className="text-[13px] font-medium text-orange-ink">{noteError}</span> : null}
        </label>
      </div>
    </Modal>
  )
}

export function FleetRequests() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const online = useOnline()
  const [filter, setFilter] = useState<Filter>('waiting')
  const [answering, setAnswering] = useState<Answer | null>(null)
  const [booking, setBooking] = useState<{ request: FleetServiceRequest; date?: string } | null>(null)

  const mayView = can('partnerlinks', 'v')
  const mayAnswer = can('partnerlinks', 'e')
  const requests = useFleetRead('requests', () => fleetWorkshop!.requests(), mayView)
  const accounts = useFleetRead('accounts', () => fleetWorkshop!.accounts(), mayView)
  const block = writeBlock({ allowed: mayAnswer, online, t })

  const all = requests.data ?? []
  const shown = useMemo(
    () =>
      all.filter((r) => (filter === 'all' ? true : filter === 'waiting' ? r.status === 'submitted' : r.status !== 'submitted')),
    [all, filter],
  )
  const waiting = all.filter((r) => r.status === 'submitted').length

  /* The customer account the fleet is tied to, so a booking opens already
   * pointed at them. Absent when no account is tied yet: the booking form is
   * then opened with only the plate, and the page says why. */
  const accountFor = (request: FleetServiceRequest) => accounts.data?.find((a) => a.partnerOrgId === request.partnerOrgId)

  function startBooking(request: FleetServiceRequest, slot?: string) {
    setBooking({ request, date: slot ? slot.slice(0, 10) : request.preferredAt?.slice(0, 10) })
  }

  const blocked = fleetReadBlock(mayView)
  const when = (iso: string | null) => (iso ? <span dir="ltr">{formatDate(iso, language, DATE_TIME)}</span> : t('No preferred time'))

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Fleet service requests"
        titleEn="Fleet service requests"
        subtitle={t('Work that linked fleets have asked your workshop to take')}
      />
      {block && mayView ? (
        <p className="m-0 text-sm text-muted" role="note">
          {block}
        </p>
      ) : null}
      <FleetTabs current="requests" />

      {blocked === 'live' ? (
        <FleetNotLive />
      ) : blocked === 'permission' ? (
        <FleetNoPermission />
      ) : requests.isLoading ? (
        <Loading label="Loading..." />
      ) : requests.isError ? (
        <FleetReadFailure error={requests.error} onRetry={() => void requests.refetch()} />
      ) : (
        <>
          <FilterChips
            label="Filter requests"
            value={filter}
            onChange={(id) => setFilter(id as Filter)}
            options={[
              { id: 'waiting', label: 'Waiting for you', count: waiting },
              { id: 'answered', label: 'Answered' },
              { id: 'all', label: 'All' },
            ]}
          />
          {shown.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon="Inbox"
                title={filter === 'waiting' ? 'No request is waiting' : 'No requests here'}
                description={
                  filter === 'waiting'
                    ? 'When a linked fleet asks for a service, it appears here.'
                    : 'Requests you have answered appear here.'
                }
              />
            </Card>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {shown.map((r) => {
                const account = accountFor(r)
                return (
                  <li key={r.id}>
                    <Card className="flex flex-col gap-4 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <MonoId id={r.code} />
                          <span className="text-sm font-semibold text-heading">{r.partnerName}</span>
                        </div>
                        <StatusChip tone={TONE[r.status]}>{t(STATUS_TEXT[r.status])}</StatusChip>
                      </div>

                      <dl className="m-0 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-xs text-muted">{t('Service')}</dt>
                          <dd className="m-0 text-heading">{t(FLEET_SERVICE_KIND_LABEL[r.serviceKind])}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">{t('How the car arrives')}</dt>
                          <dd className="m-0 text-heading">{t(FLEET_LOGISTICS_LABEL[r.logistics])}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">{t('Preferred time')}</dt>
                          <dd className="m-0 text-heading">{when(r.preferredAt)}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">{t('Pre-authorised budget')}</dt>
                          <dd className="m-0 text-heading">
                            {r.budgetHalalas != null ? <Money halalas={r.budgetHalalas} /> : t('None given')}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">{t('Requested by')}</dt>
                          <dd className="m-0 text-heading">{r.requesterName}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">{t('Sent')}</dt>
                          <dd className="m-0 text-heading">{when(r.createdAt)}</dd>
                        </div>
                      </dl>

                      <div>
                        <p className="m-0 mb-2 text-xs text-muted">{t('Vehicles')}</p>
                        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                          {r.vehicles.map((v) => (
                            <li key={v.fleetVehicleId} className="rounded-lg bg-chip px-3 py-2 text-sm text-body">
                              <span dir="ltr" className="font-mono font-semibold text-heading">
                                {v.plate}
                              </span>{' '}
                              · {v.makeModel} ·{' '}
                              <span dir="ltr">
                                {v.odometerKm.toLocaleString('en')} {t('km')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {r.notes ? <p className="m-0 text-sm text-body">{r.notes}</p> : null}

                      {r.responseNote ? (
                        <p className="m-0 rounded-lg bg-blue-tint p-3 text-sm text-blue-ink">
                          <span className="font-semibold">{t('Your answer')}:</span> {r.responseNote}
                        </p>
                      ) : null}

                      {r.status === 'submitted' ? (
                        <div className="flex flex-wrap gap-3">
                          <Button disabled={Boolean(block)} onClick={() => setAnswering({ request: r, decision: 'accept' })}>
                            <Icon name="Check" size={16} />
                            {t('Accept')}
                          </Button>
                          <Button variant="secondary" disabled={Boolean(block)} onClick={() => setAnswering({ request: r, decision: 'decline' })}>
                            <Icon name="X" size={16} />
                            {t('Decline')}
                          </Button>
                        </div>
                      ) : null}

                      {r.status === 'accepted' ? (
                        <div className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-4">
                          <div className="flex flex-wrap gap-3">
                            {can('appointments', 'c') ? (
                              <Button variant="secondary" onClick={() => startBooking(r)}>
                                <Icon name="CalendarPlus" size={16} />
                                {t('Book the visit')}
                              </Button>
                            ) : null}
                            {can('jobcards', 'c') ? (
                              <Button variant="secondary" onClick={() => navigate(CHECK_IN_ROUTE)}>
                                <Icon name="ClipboardList" size={16} />
                                {t('New job card')}
                              </Button>
                            ) : null}
                          </div>
                          {accounts.isSuccess && !account ? (
                            <p className="m-0 text-[13px] text-muted">
                              {t('No customer account is tied to this fleet yet, so the booking will not name a customer.')}{' '}
                              <button
                                type="button"
                                className="cursor-pointer border-0 bg-transparent p-0 text-link underline"
                                onClick={() => navigate('/fleet-accounts')}
                              >
                                {t('Tie an account')}
                              </button>
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </Card>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}

      {answering ? (
        <AnswerModal
          answer={answering}
          onClose={() => setAnswering(null)}
          onDone={(request, slot) => {
            const accepted = answering.decision === 'accept'
            setAnswering(null)
            if (accepted && can('appointments', 'c')) startBooking(request, slot)
          }}
        />
      ) : null}

      {booking ? (
        <AppointmentForm
          open
          onClose={() => setBooking(null)}
          defaultDate={booking.date}
          prefill={{
            customerName: accountFor(booking.request)?.customerName || undefined,
            customerId: accountFor(booking.request)?.customerId,
            plate: booking.request.vehicles[0]?.plate,
          }}
        />
      ) : null}
    </div>
  )
}
