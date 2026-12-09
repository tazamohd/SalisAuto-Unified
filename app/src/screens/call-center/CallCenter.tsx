// Design: project/workshop-flow/CallScreen.dc.html
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useCollection, useCreate, usePagedCollection, useUpdate } from '@/data/useCollection'
import {
  callCenterApi,
  isLive,
  RepositoryError,
  type CallLogFollowUps,
  type CallLogRow,
} from '@/data/repository'
import { riyadhToday } from '@/lib/riyadhDate'
import { refusalText } from '@/lib/refusal-text'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'
import {
  CALL_DIRECTIONS,
  CALL_DIRECTION_LABEL,
  CALL_DISPOSITIONS,
  CALL_DISPOSITION_LABEL,
  CALL_LOG_STATUSES,
  CALL_STATUS_LABEL,
  isoFromLocalInput,
  localDateTimeInput,
  type CallDirection,
  type CallDisposition,
  type CallLogStatus,
} from './call-log'

/** The follow-up queue's cache prefix. Deliberately **not** under
 *  `['callLogs']`: `useCreate`/`useUpdate` patch every list under that prefix
 *  optimistically and assume the `{ rows, page }` envelope, which the queue's
 *  `{ on, overdue, …, rows }` is not. A mutation that changes a follow-up
 *  invalidates both prefixes itself. */
const FOLLOW_UPS_KEY = ['call-center', 'follow-ups'] as const

/** A linkable row: only rows the API served carry the `_id` a link needs. */
interface LinkOption {
  id: string
  label: string
}

function linkOptions(
  rows: readonly unknown[] | undefined,
  label: (row: Record<string, unknown>) => string,
): LinkOption[] {
  const out: LinkOption[] = []
  for (const raw of rows ?? []) {
    const row = raw as Record<string, unknown>
    if (typeof row._id === 'string') out.push({ id: row._id, label: label(row) })
  }
  return out
}

const text = (value: unknown) => (typeof value === 'string' ? value : '')

/** Digits of a phone number, for comparing what was typed with what is stored. */
const phoneDigits = (value: string) => value.replace(/\D/g, '')

/** Whether the typed number really is the stored one — complete enough to act
 *  on without the agent. The server's `q` search matches by *containment*, so
 *  six typed digits can return a sole customer whose number merely contains
 *  them, and an auto-link on that match named the wrong caller. Digits-equal
 *  always counts; otherwise both must be full numbers (a Saudi subscriber
 *  number is 9 significant digits) agreeing on those last 9 — which lets
 *  local `05…` meet international `9665…` while a short prefix links nobody. */
function phoneMatchesTyped(stored: string, typed: string): boolean {
  const s = phoneDigits(stored)
  const t = phoneDigits(typed)
  if (!s || !t) return false
  if (s === t) return true
  if (s.length < 9 || t.length < 9) return false
  return s.slice(-9) === t.slice(-9)
}

/* ---------- component ----------
 *
 * D-CallCenter, the Agent Console (BLK-013 pack R).
 *
 * This screen was MOCK_ONLY (BLK-004) — a fictional caller, an invented queue,
 * a made-up active call and hardcoded handle-time KPIs — and then an honest gap
 * state naming a `calls / callQueue / callLogs` source that did not exist. The
 * `callLogs` collection does now (`server/drizzle/0037`, `/call-logs`,
 * `GET /call-center/follow-ups`), and this console is what writes it:
 *
 *   - KPIs from server totals: open follow-ups (`page.total` of a one-row
 *     filtered read), due today / overdue (the follow-up endpoint's counts),
 *     and the signed-in agent's own logged calls. Never a count of rows held.
 *   - "Log a call": the facts of the call, an optional customer matched by
 *     phone (a sole match links itself with an Unlink affordance; two or more
 *     matches stay a suggestion the agent confirms, because two customers can
 *     share a number), their vehicle, appointment or job card,
 *     and whether a follow-up is owed. The server derives the agent, the code,
 *     the duration and every label, and refuses a link to another tenant's
 *     record with the same 404 as a missing one.
 *   - Today's follow-up queue, with resolve and reschedule.
 *   - Quick actions: real navigation to the screens that create customers,
 *     appointments and job cards, and to the call log.
 *
 * What it still does not show, and says so in its subtitle: a live queue, an
 * active call, wait or handle time. Those are measured by a telephony system,
 * and none is integrated — a tile for them would be a number nobody measured.
 *
 * DESIGN. Built against CallScreen.dc.html ("Incoming call", G-17): the navy
 * caller card leads, the call notes under it, quick actions and the desk's
 * figures beside them. The caller card is the call the agent is on, not a
 * ringing one: the board's ringing state, Answer / Decline / End call and the
 * running timer need inbound telephony, which nothing in the tree provides
 * (`docs/gov-access/telephony.md`), so they are absent rather than drawn
 * inert. The board's "today's appointment" line is real — the linked
 * customer's booking for today, read from `appointments` — and so is "Open
 * profile". The board's outcome tags are the call's disposition and outcome
 * selects, which are what `call_logs` records; the "Suggestion only" card has
 * no source and is left out. On a phone the shell's app bar carries the
 * title and the caller's name, over `PhoneBoard`'s `h1` and the sections.
 *
 * RBAC is the matrix as it stands: only the callcenter role holds
 * `callcenter:c`/`e`. Owner and manager view and export; advisor and front desk
 * view. The form says which, rather than failing on submit. In a demo build
 * (no API) the form is disabled and nothing is recorded — the fixture
 * repository would otherwise keep a call in memory that no server ever saw.
 */
export function CallCenter() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const toast = useToast()
  const client = useQueryClient()
  const { can, user } = useSession()
  const canCreate = can('callcenter', 'c')
  const canEdit = can('callcenter', 'e')
  const canRecord = isLive && canCreate

  /* "Today" is the workshop's calendar date (Asia/Riyadh) — the same clock
   * the follow-up dates were typed against — fixed for the life of the screen
   * so the queue key does not churn on every render. The device's own date
   * was used before, and on a device set west of Riyadh (UTC included) the
   * queue was asked for yesterday, so a follow-up due today never showed. */
  const [today] = useState(() => riyadhToday())

  /* ---- KPIs: server totals ---- */
  const openFollowUps = usePagedCollection('callLogs', { pageSize: 1, filter: { status: 'follow_up_required' } })
  const myCalls = usePagedCollection('callLogs', { pageSize: 1, filter: { agentId: user?.id ?? '' } }, { enabled: !!user })
  const followUps = useQuery<CallLogFollowUps, RepositoryError>({
    queryKey: [...FOLLOW_UPS_KEY, today],
    queryFn: () => callCenterApi!.followUps(today),
    enabled: callCenterApi !== null,
  })

  const create = useCreate('callLogs')
  const update = useUpdate('callLogs')

  /* ---- the log-a-call form ---- */
  const [direction, setDirection] = useState<CallDirection>('inbound')
  const [phone, setPhone] = useState('')
  const [disposition, setDisposition] = useState<CallDisposition>('answered')
  const [status, setStatus] = useState<CallLogStatus>('logged')
  const [startedAt, setStartedAt] = useState(() => localDateTimeInput())
  const [endedAt, setEndedAt] = useState('')
  const [customer, setCustomer] = useState<LinkOption | null>(null)
  const [vehicleId, setVehicleId] = useState('')
  const [appointmentId, setAppointmentId] = useState('')
  const [jobCardId, setJobCardId] = useState('')
  const [notes, setNotes] = useState('')
  const [followUpDue, setFollowUpDue] = useState('')
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null)

  /* Caller match by phone: the server searches name, phone and email over
   * every customer. Held until the number is long enough to mean something. */
  const phoneQuery = phone.trim()
  const matches = useCollection(
    'customers',
    { q: phoneQuery, pageSize: 5 },
    { enabled: canRecord && phoneQuery.length >= 6 },
  )
  const customerId = customer?.id ?? ''
  const customerName = customer?.label ?? ''
  const vehicles = useCollection('vehicles', { filter: { customerId }, pageSize: 50 }, { enabled: canRecord && !!customerId })
  const appointments = useCollection('appointments', { q: customerName, pageSize: 20 }, { enabled: canRecord && !!customerName })
  const jobs = useCollection(
    'jobs',
    { q: customerName, pageSize: 20, sort: 'createdAt:desc' },
    { enabled: canRecord && !!customerName },
  )

  const matchOptions = linkOptions(matches.data, (r) => text(r.name))

  /* ── audit: "call not linked to the customer it matched" ──
   * Exactly one customer carries the typed number: that customer is the
   * caller, and waiting for a Link click dropped the link on most calls —
   * saved rows carried `customerId: null` beside the match on screen. So a
   * sole match links itself, shown in the same linked-customer chip with the
   * same Unlink button; unlinking it stays unlinked until the number changes.
   * Two or more matches still need the agent's choice — numbers are shared.
   *
   * Vercel review, PR 316: the match list comes from the containment `q`
   * search, so the sole match is only trusted when its stored number really is
   * the typed one (`phoneMatchesTyped`) — six digits that merely appear inside
   * a longer number link nobody. And an auto-set link follows the number:
   * `autoLink` remembers which link the effect made (and the number it was
   * made on), so when the agent keeps typing and the completed number no
   * longer matches, that link comes off — but never one picked by hand. */
  const [autoLinkOff, setAutoLinkOff] = useState(false)
  const [autoLink, setAutoLink] = useState<{ id: string; phone: string } | null>(null)
  const soleMatch = matchOptions.length === 1 ? matchOptions[0]! : null
  const soleMatchId = soleMatch?.id
  const soleMatchLabel = soleMatch?.label
  const soleMatchPhone = text(
    ((matches.data ?? []) as unknown as readonly Record<string, unknown>[]).find((row) => row._id === soleMatchId)
      ?.phone,
  )
  useEffect(() => {
    if (!soleMatchId || soleMatchLabel === undefined || autoLinkOff) return
    if (customer || !phoneMatchesTyped(soleMatchPhone, phoneQuery)) return
    setCustomer({ id: soleMatchId, label: soleMatchLabel })
    setAutoLink({ id: soleMatchId, phone: soleMatchPhone })
  }, [soleMatchId, soleMatchLabel, soleMatchPhone, phoneQuery, customer, autoLinkOff])
  useEffect(() => {
    if (!autoLink || phoneMatchesTyped(autoLink.phone, phoneQuery)) return
    setAutoLink(null)
    if (customer?.id === autoLink.id) {
      setCustomer(null)
      setVehicleId('')
      setAppointmentId('')
      setJobCardId('')
    }
  }, [autoLink, customer, phoneQuery])
  const vehicleOptions = linkOptions(vehicles.data, (r) => `${text(r.make)} · ${text(r.plate)}`)
  const appointmentOptions = linkOptions(
    appointments.data,
    (r) => `${text(r.scheduledDate)} ${text(r.time)} · ${text(r.veh)}`,
  )
  const jobOptions = linkOptions(jobs.data, (r) => `${text(r.id)} · ${text(r.veh)}`)

  const linkCustomer = (option: LinkOption | null) => {
    /* The agent's own choice, never the effect's — so the stale-match sweep
     * above has no claim on it. */
    setAutoLink(null)
    setCustomer(option)
    setVehicleId('')
    setAppointmentId('')
    setJobCardId('')
  }

  const resetForm = () => {
    setDirection('inbound')
    setPhone('')
    setDisposition('answered')
    setStatus('logged')
    setStartedAt(localDateTimeInput())
    setEndedAt('')
    linkCustomer(null)
    setAutoLinkOff(false)
    setNotes('')
    setFollowUpDue('')
    setFieldError(null)
  }

  const invalidateFollowUps = () => void client.invalidateQueries({ queryKey: FOLLOW_UPS_KEY })

  const submit = () => {
    if (!canRecord) return
    const started = isoFromLocalInput(startedAt)
    if (!phoneQuery) {
      setFieldError({ field: 'phone', message: t('Enter the caller’s phone number.') })
      return
    }
    if (!started) {
      setFieldError({ field: 'startedAt', message: t('Enter when the call started.') })
      return
    }
    if (status === 'follow_up_required' && !followUpDue) {
      setFieldError({ field: 'followUpDue', message: t('A follow-up needs a due date.') })
      return
    }
    const ended = isoFromLocalInput(endedAt)
    const input: Partial<CallLogRow> = {
      direction,
      phone: phoneQuery,
      disposition,
      status,
      startedAt: started,
      ...(ended ? { endedAt: ended } : {}),
      ...(customerId ? { customerId } : {}),
      ...(vehicleId ? { vehicleId } : {}),
      ...(appointmentId ? { appointmentId } : {}),
      ...(jobCardId ? { jobCardId } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(status === 'follow_up_required' ? { followUpDue } : {}),
    }
    setFieldError(null)
    create.mutate(
      { input },
      {
        onSuccess: (row) => {
          toast.show({ title: t('Call logged'), description: row.code })
          resetForm()
          invalidateFollowUps()
        },
        onError: (error) => {
          if (error instanceof RepositoryError && error.field) {
            /* The field refusal keeps the server's own sentence — in the
             * reader's language when it sent both. */
            setFieldError({ field: error.field, message: refusalMessage(error, rtl) })
          } else {
            toast.show({ title: t('Could not log the call'), description: refusalText(error, t, rtl), error: true })
          }
        },
      },
    )
  }

  const patchFollowUp = (row: CallLogRow, patch: Partial<CallLogRow>, done: string) => {
    if (!row._id) return
    update.mutate(
      { id: row._id, patch, options: { version: row._version } },
      {
        onSuccess: () => {
          toast.show({ title: done })
          invalidateFollowUps()
        },
        onError: (error) => {
          toast.show({ title: t('Could not update the follow-up'), description: refusalText(error, t, rtl), error: true })
          invalidateFollowUps()
        },
      },
    )
  }

  const errorFor = (field: string) =>
    fieldError?.field === field ? (
      <p role="alert" className="mt-1 text-xs text-salis-orange-ink">
        {fieldError.message}
      </p>
    ) : null

  /* ---- KPI row ---- */
  const dash = '—'
  const kpis = [
    {
      label: t('Open follow-ups'),
      labelEn: 'Open follow-ups',
      value: openFollowUps.data ? String(openFollowUps.data.page.total) : dash,
      icon: 'CalendarClock',
      tone: 'attention' as const,
    },
    {
      label: t('Due today / overdue'),
      labelEn: 'Due today / overdue',
      value: followUps.data ? `${followUps.data.dueToday} / ${followUps.data.overdue}` : dash,
      icon: 'Clock',
    },
    {
      label: t('My logged calls'),
      labelEn: 'My logged calls',
      value: user && myCalls.data ? String(myCalls.data.page.total) : dash,
      icon: 'PhoneCall',
    },
  ]

  /* ---- the form ---- */
  const formNote = !isLive
    ? t("Calls are recorded on the workshop's server, which this build is not connected to. This demo build records nothing.")
    : !canCreate
      ? t('Your role can view call logs but cannot record calls.')
      : null

  const logForm = (
    <Card className={isMobile ? 'p-4' : 'p-5'}>
      <SectionTitle icon="PhoneCall" title="Log a call" />
      {formNote ? (
        <p className="mb-3 flex items-center gap-1.5 rounded-lg border border-blue-tint-border bg-blue-tint px-3 py-2 text-[13px] text-blue-ink">
          <Icon name="Info" size={14} className="flex-shrink-0" />
          {formNote}
        </p>
      ) : null}
      <fieldset disabled={!canRecord || create.isPending} className="grid gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('Direction')}>
          {CALL_DIRECTIONS.map((value) => (
            <Button
              key={value}
              size="sm"
              variant="secondary"
              aria-pressed={direction === value}
              className={direction === value ? 'border-salis-blue bg-blue-tint text-blue-ink hover:bg-blue-tint' : undefined}
              onClick={() => setDirection(value)}
            >
              <Icon name={value === 'inbound' ? 'PhoneIncoming' : 'PhoneOutgoing'} size={14} />
              {t(CALL_DIRECTION_LABEL[value])}
            </Button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="call-phone">{t('Phone')}</FieldLabel>
            <Input
              id="call-phone"
              dir="ltr"
              inputMode="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                setAutoLinkOff(false)
              }}
              inputSize="sm"
              maxLength={24}
              invalid={fieldError?.field === 'phone'}
            />
            {errorFor('phone')}
          </div>
          <div>
            <FieldLabel htmlFor="call-disposition">{t('Disposition')}</FieldLabel>
            <Select
              id="call-disposition"
              value={disposition}
              onChange={(event) => setDisposition(event.target.value as CallDisposition)}
              className="w-full"
            >
              {CALL_DISPOSITIONS.map((value) => (
                <option key={value} value={value}>
                  {t(CALL_DISPOSITION_LABEL[value])}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="call-started">{t('Started')}</FieldLabel>
            <Input
              id="call-started"
              type="datetime-local"
              value={startedAt}
              onChange={(event) => setStartedAt(event.target.value)}
              inputSize="sm"
              invalid={fieldError?.field === 'startedAt'}
            />
            {errorFor('startedAt')}
          </div>
          <div>
            <FieldLabel htmlFor="call-ended">{t('Ended')}</FieldLabel>
            <Input
              id="call-ended"
              type="datetime-local"
              value={endedAt}
              onChange={(event) => setEndedAt(event.target.value)}
              inputSize="sm"
              invalid={fieldError?.field === 'endedAt'}
            />
            {errorFor('endedAt')}
          </div>
        </div>

        {/* Caller match — a sole match is linked already (Unlink rejects it);
            several are a suggestion the agent confirms with Link. */}
        <div>
          <FieldLabel>{t('Customer')}</FieldLabel>
          {customer ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip tone="progress">{customer.label}</StatusChip>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  /* An unlinked sole match stays unlinked — re-linking it on
                   * the next render would make Unlink a button that does
                   * nothing. Typing a different number re-arms the match. */
                  setAutoLinkOff(true)
                  linkCustomer(null)
                }}
              >
                {t('Unlink')}
              </Button>
            </div>
          ) : phoneQuery.length >= 6 && matchOptions.length > 0 ? (
            <ul className="grid gap-1.5">
              {matchOptions.map((option) => (
                <li
                  key={option.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5"
                >
                  <span className="text-[13px] text-heading">{option.label}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${t('Link customer')}: ${option.label}`}
                    onClick={() => linkCustomer(option)}
                  >
                    <Icon name="Link" size={13} />
                    {t('Link')}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted">
              {phoneQuery.length >= 6 && matches.isSuccess
                ? t('No customer has this number. Link one later, or create the customer first.')
                : t('Enter the caller’s number to look for a matching customer.')}
            </p>
          )}
          {errorFor('customerId')}
        </div>

        {customer ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <LinkSelect
              id="call-vehicle"
              label={t('Vehicle')}
              value={vehicleId}
              onChange={setVehicleId}
              options={vehicleOptions}
              none={t('No vehicle')}
              error={errorFor('vehicleId')}
            />
            <LinkSelect
              id="call-appointment"
              label={t('Appointment')}
              value={appointmentId}
              onChange={setAppointmentId}
              options={appointmentOptions}
              none={t('No appointment')}
              error={errorFor('appointmentId')}
            />
            <LinkSelect
              id="call-job"
              label={t('Job card')}
              value={jobCardId}
              onChange={setJobCardId}
              options={jobOptions}
              none={t('No job card')}
              error={errorFor('jobCardId')}
            />
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="call-notes">{t('Notes')}</FieldLabel>
          <Textarea
            id="call-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={4000}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="call-status">{t('Outcome')}</FieldLabel>
            <Select
              id="call-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as CallLogStatus)}
              className="w-full"
            >
              {CALL_LOG_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(CALL_STATUS_LABEL[value])}
                </option>
              ))}
            </Select>
          </div>
          {status === 'follow_up_required' ? (
            <div>
              <FieldLabel htmlFor="call-follow-up">{t('Follow-up due')}</FieldLabel>
              <Input
                id="call-follow-up"
                type="date"
                required
                value={followUpDue}
                onChange={(event) => setFollowUpDue(event.target.value)}
                inputSize="sm"
                invalid={fieldError?.field === 'followUpDue'}
              />
              {errorFor('followUpDue')}
            </div>
          ) : null}
        </div>

        <div>
          <Button variant="primary" onClick={submit} disabled={!canRecord} loading={create.isPending}>
            {t('Log call')}
          </Button>
        </div>
      </fieldset>
    </Card>
  )

  /* ---- today's follow-ups ---- */
  let queueBody: ReactNode
  if (callCenterApi === null) {
    queueBody = (
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Icon name="Info" size={13} className="flex-shrink-0 text-salis-blue" />
        {t("The follow-up queue is read from the workshop's server, which this build is not connected to. This demo build has none to show.")}
      </p>
    )
  } else if (followUps.isLoading) {
    queueBody = <Loading label={t('Loading follow-ups…')} />
  } else if (followUps.isError || !followUps.data) {
    queueBody = (
      <ErrorState
        title={t('Could not load the follow-up queue')}
        description={followUps.error?.message}
        onRetry={() => void followUps.refetch()}
      />
    )
  } else if (followUps.data.rows.length === 0) {
    queueBody = (
      <EmptyState
        icon="CheckCircle"
        title={t('No follow-ups due today')}
        description={t('Calls marked as needing a follow-up appear here on the day they are due.')}
      />
    )
  } else {
    const data = followUps.data
    queueBody = (
      <div className="grid gap-2">
        {data.truncated ? (
          <p className="rounded-lg border border-orange-tint-border bg-orange-tint px-3 py-2 text-xs text-orange-ink">
            {t('The oldest follow-ups are listed first and more are due than fit here. The counts above include them all.')}
          </p>
        ) : null}
        <ul className="grid gap-2">
          {data.rows.map((row) => (
            <FollowUpItem
              key={row._id ?? row.code}
              row={row}
              today={data.on}
              canEdit={canEdit && isLive}
              busy={update.isPending}
              onResolve={() => patchFollowUp(row, { status: 'resolved' }, t('Follow-up resolved'))}
              onReschedule={(due) => patchFollowUp(row, { followUpDue: due }, t('Follow-up rescheduled'))}
            />
          ))}
        </ul>
      </div>
    )
  }

  const queue = (
    <Card className={isMobile ? 'p-4' : 'p-5'}>
      <SectionTitle icon="CalendarClock" title="Today’s follow-ups" />
      {queueBody}
    </Card>
  )

  /* ---- the caller panel (CallScreen.dc.html): who is on the line ----
   * No telephony is integrated, so there is no ringing call to show. The
   * panel is the call the agent is handling: the number they typed, the
   * customer on the call — a sole phone match, or the one the agent chose —
   * that customer's cars and latest job card, and the quick actions. */
  const linkedVehicles = (vehicles.data ?? []).filter((row) => typeof row._id === 'string')
  const lastJob = customer
    ? (jobs.data ?? []).find((row) => typeof row._id === 'string' && row.cust === customer.label)
    : undefined
  const lastJobStage = lastJob ? text((lastJob as { stage?: unknown }).stage) || lastJob.st : ''

  /* The linked customer's booking for today, if any — the board's line under
   * the caller's number. Read from the same `appointments` lookup the link
   * selects use; a booking for another day is not "today's". */
  const todaysBooking = customer
    ? (appointments.data ?? []).find(
        (row) => typeof row._id === 'string' && text(row.scheduledDate) === today && row.cust === customer.label,
      )
    : undefined

  const callerPanel = (
    <section
      aria-label={t('Incoming call')}
      className="flex flex-col items-center gap-2.5 rounded-lg bg-salis-navy px-5 py-7 text-center text-white"
    >
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/70">
        <Icon name="PhoneIncoming" size={14} />
        {t('Incoming call')}
      </span>
      {customer ? (
        <>
          <span
            aria-hidden
            className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-salis-blue text-[22px] font-bold text-white"
          >
            {initials(customer.label)}
          </span>
          <span className="text-xl font-bold">{customer.label}</span>
        </>
      ) : null}
      {phoneQuery ? (
        <span dir="ltr" className="font-mono text-lg font-semibold">
          {phoneQuery}
        </span>
      ) : (
        <p className="m-0 max-w-[420px] text-[13px] text-white/70">
          {t('No telephony is integrated, so the call is the one you are on: type the number and confirm the customer.')}
        </p>
      )}
      {customer ? (
        <div className="flex w-full flex-col items-center gap-2 text-[13px] text-white/80">
          {todaysBooking ? (
            <span>
              {t('Booked today')} <span dir="ltr" className="font-mono">{todaysBooking.time}</span> · {todaysBooking.veh}
              {todaysBooking.svc ? ` · ${t(todaysBooking.svc)}` : ''}
            </span>
          ) : null}
          {linkedVehicles.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
              {linkedVehicles.slice(0, 3).map((row) => (
                <li key={row._id} className="flex items-center gap-2">
                  <PlateTag plate={text(row.plate)} />
                  <span>{text(row.make)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span>{vehicles.isLoading ? t('Loading…') : t('No vehicle')}</span>
          )}
          {lastJob ? (
            <span className="flex flex-wrap items-center justify-center gap-2">
              <span>{t('Last job card')}</span>
              <MonoId id={lastJob.id} to={`/job-card-detail?id=${encodeURIComponent(lastJob.id)}`} />
              {lastJobStage ? <StatusChip tone={toneOf(lastJobStage)}>{t(lastJob.st)}</StatusChip> : null}
            </span>
          ) : null}
        </div>
      ) : null}
    </section>
  )

  /* Quick actions as the artboard's aside card: real navigation only. */
  const bookingLink = customer
    ? `/book-appointment?${new URLSearchParams({ customerId: customer.id, customerName: customer.label }).toString()}`
    : '/book-appointment'
  const quickActions = (
    <Card className={isMobile ? 'p-4' : 'p-5'}>
      <SectionTitle icon="ListChecks" title="Quick Actions" />
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="secondary" onClick={() => navigate(bookingLink)}>
          <Icon name="CalendarPlus" size={15} />
          {t('Book Appointment')}
        </Button>
        {customer ? (
          <Button variant="secondary" onClick={() => navigate(`/customer-detail?id=${encodeURIComponent(customer.id)}`)}>
            <Icon name="User" size={15} />
            {t('Open profile')}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => navigate('/customers')}>
            <Icon name="UserPlus" size={15} />
            {t('New customer')}
          </Button>
        )}
        <Button variant="secondary" onClick={() => navigate('/job-cards')}>
          <Icon name="ClipboardPlus" size={15} />
          {t('New Job Card')}
        </Button>
        <Button variant="ghost" onClick={() => navigate('/call-center/logs')}>
          <Icon name="List" size={15} />
          {t('View call logs')}
        </Button>
      </div>
    </Card>
  )

  /* The desk's figures — server totals, never a count of rows held. The board
   * draws none; they are the console's own and sit in the aside. */
  const desk = (
    <Card className={isMobile ? 'p-4' : 'p-5'}>
      <SectionTitle icon="Gauge" title="Your desk" />
      <dl className="m-0 grid gap-2">
        {kpis.map((kpi) => (
          <div key={kpi.labelEn} className="flex items-center justify-between gap-3 text-[13px]">
            <dt className="flex items-center gap-1.5 text-muted">
              <Icon name={kpi.icon} size={14} />
              {kpi.label}
            </dt>
            <dd dir="ltr" className={cn('m-0 font-mono text-base font-semibold', kpi.tone === 'attention' ? 'text-orange-ink' : 'text-heading')}>
              {kpi.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )

  const columns = (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-6">
        {callerPanel}
        {logForm}
      </div>
      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
        {quickActions}
        {desk}
        {queue}
      </div>
    </div>
  )

  if (isMobile) {
    return (
      <MobileCallFrame subtitle={customer?.label}>
        {callerPanel}
        {logForm}
        {quickActions}
        {desk}
        {queue}
      </MobileCallFrame>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumb={[{ label: 'Inbox', to: '/inbox' }, { label: 'Incoming call' }]}
        title="Call Center"
        titleEn="Call Center"
        subtitle="Record the calls you handle and work today’s follow-ups. A live queue, the active call and wait or handle times come from a telephony system, and none is integrated here."
      />
      {columns}
    </div>
  )
}

/** CallScreen.Mobile.dc.html — the caller's name under the title, then the
 *  sections. The way back to the inbox is the shell app bar's. */
function MobileCallFrame({ subtitle, children }: { subtitle?: string; children: ReactNode }) {
  return (
    <PhoneBoard title="Incoming call" subtitle={subtitle}>
      {children}
    </PhoneBoard>
  )
}

/** Up to two initials for the caller's avatar (CallScreen.dc.html). */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
}

function SectionTitle({ icon, title }: { icon: string; title: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="flex rounded-md bg-blue-tint p-1.5 text-blue-ink" aria-hidden>
        <Icon name={icon} size={16} />
      </span>
      <Bilingual en={title} as="h2" inline className="m-0 font-display text-base font-bold text-heading" />
    </div>
  )
}

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-muted">
      {children}
    </label>
  )
}

function LinkSelect({
  id,
  label,
  value,
  onChange,
  options,
  none,
  error,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly LinkOption[]
  none: string
  error: ReactNode
}) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="w-full">
        <option value="">{none}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </Select>
      {error}
    </div>
  )
}

/** One open follow-up. `today` is the date the queue was read for, so the
 *  overdue badge and the server's overdue count agree by construction. */
function FollowUpItem({
  row,
  today,
  canEdit,
  busy,
  onResolve,
  onReschedule,
}: {
  row: CallLogRow
  today: string
  canEdit: boolean
  busy: boolean
  onResolve: () => void
  onReschedule: (due: string) => void
}) {
  const { t } = usePreferences()
  const [due, setDue] = useState(row.followUpDue ?? '')
  const overdue = row.followUpDue !== null && row.followUpDue < today

  return (
    <li className="rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span dir="ltr" translate="no" className="font-mono text-xs text-muted">
            {row.code}
          </span>
          <span className="truncate text-[13px] font-semibold text-heading">{row.customerName || row.phone}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {overdue ? (
            <StatusChip tone="attention">{t('Overdue')}</StatusChip>
          ) : null}
          <span dir="ltr" className="font-mono text-xs text-body">
            {row.followUpDue}
          </span>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">
        <span dir="ltr" translate="no">
          {row.phone}
        </span>
        {row.agentName ? ` · ${row.agentName}` : ''}
      </p>
      {row.notes ? <p className="mt-1 text-xs text-body">{row.notes}</p> : null}
      {canEdit ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={onResolve} disabled={busy} aria-label={`${t('Mark resolved')}: ${row.code}`}>
            <Icon name="CheckCircle" size={13} />
            {t('Mark resolved')}
          </Button>
          <Input
            type="date"
            value={due}
            onChange={(event) => setDue(event.target.value)}
            aria-label={`${t('New follow-up date')}: ${row.code}`}
            inputSize="sm"
            className="w-[150px]"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !due || due === row.followUpDue}
            onClick={() => onReschedule(due)}
            aria-label={`${t('Reschedule')}: ${row.code}`}
          >
            {t('Reschedule')}
          </Button>
        </div>
      ) : null}
    </li>
  )
}
