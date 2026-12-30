// Design: project/workshop-flow/FleetPortal.dc.html
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas, Money } from '@/components/ui/Money'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { Unavailable } from '@/components/ui/Unavailable'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { BoardPage } from '@/components/shell/BoardPage'
import { PhoneAppPage } from '@/components/shell/PhoneAppPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import {
  fleetPortalApi,
  type FleetPortalAwaitingEstimate,
  type FleetPortalBudget,
  type FleetPortalDecision,
  type FleetPortalGroupVisit,
  type FleetPortalQuestion,
  type FleetPortalStatement,
  type FleetPortalWorkshopVehicle,
  type FleetVehicleState,
  type RepositoryError,
} from '@/data/repository'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { useDateFormat } from '@/lib/formatDate'
import { fill } from '@/lib/fill'
import { greetingBeforeName } from '@/lib/greeting'
import { refusalText } from '@/lib/refusal-text'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** «بوابة الأسطول · Fleet portal» (`FleetPortal{,.Mobile}.dc.html`) — what a
 *  fleet manager sees: the estimates waiting on them, the fleet's vehicles in
 *  the workshop now, this month's budget, the unpaid invoices and the next day
 *  several cars are booked.
 *
 *  Every figure is the server's (`GET /portal/fleet/overview`), integer halalas
 *  end to end; the browser adds, subtracts and multiplies nothing. The budget's
 *  remainder is signed: an over-budget fleet shows a negative number and says
 *  so.
 *
 *  A decision is the fleet's side of an estimate (`POST
 *  /portal/fleet/estimates/:id/decision`). It does not authorise the spend —
 *  the workshop still does — and the confirmation says exactly that. A question
 *  is not a decision: the choices stay open while the workshop answers it.
 *
 *  «Pay» keeps its place as unavailable: one payment is taken for one invoice,
 *  and the statement is several.
 *
 *  Below 860px the regions stack in the phone board's order — estimates,
 *  budget, vehicles, invoices — and Send spans its card. */
type Pick = FleetPortalDecision | ''

const CHOICES: ReadonlyArray<{ value: FleetPortalDecision; label: string; hint: string | null }> = [
  /* The amount approved stands where the others have their line. */
  { value: 'approve', label: 'Approve', hint: null },
  { value: 'ask', label: 'Ask the workshop a question', hint: 'Before you decide' },
  { value: 'decline', label: 'Decline', hint: 'Return the car as it is' },
]

const SENT_LINE: Record<FleetPortalDecision, string> = {
  approve: 'Approved. The workshop will confirm and start the work.',
  ask: 'Your question is with the workshop. The answer appears here.',
  decline: 'Declined. The workshop will not proceed.',
}

/** The contract's limit on a note (`fleetPortalDecisionBody`). */
const NOTE_MAX = 1000
const PHOTOS_SHOWN = 4

const DISCLOSURE =
  'flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-link focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

function Plate({ plate }: { plate: string | null }) {
  return plate ? <span dir="ltr" className="font-mono">{plate}</span> : null
}

function EstimatePhotos({ photoIds, vehicle }: { photoIds: string[]; vehicle: string }) {
  const { t } = usePreferences()
  const [all, setAll] = useState(false)
  if (photoIds.length === 0) return null
  const shown = all ? photoIds : photoIds.slice(0, PHOTOS_SHOWN)
  return (
    <div className="flex flex-col gap-2">
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4" aria-label={t('Inspection photos')}>
        {shown.map((id, index) => (
          <li key={id}>
            <Photo id={id} alt={`${t('Inspection photo')} ${index + 1} · ${vehicle}`} />
          </li>
        ))}
      </ul>
      {photoIds.length > PHOTOS_SHOWN && !all ? (
        <Button variant="outline" size="sm" className="min-h-11 self-start" onClick={() => setAll(true)}>
          {fill(t('Show all photos ({count})'), { count: photoIds.length })}
        </Button>
      ) : null}
    </div>
  )
}

function Photo({ id, alt }: { id: string; alt: string }) {
  const { src } = useAuthenticatedMediaUrl(`portal/fleet/photos/${encodeURIComponent(id)}/file`)
  const frame = 'block h-[120px] w-full rounded-lg border border-border'
  return src ? (
    <img src={src} alt={alt} className={`${frame} object-cover`} />
  ) : (
    <span role="img" aria-label={alt} className={`${frame} flex items-center justify-center bg-inset text-muted`}>
      <Icon name="Camera" size={22} />
    </span>
  )
}

function QuestionItem({ question: q, about }: { question: FleetPortalQuestion; about?: ReactNode }) {
  const { t } = usePreferences()
  const dates = useDateFormat()
  return (
    <li className="flex flex-col gap-1.5 rounded-lg border border-border bg-inset p-3 text-sm">
      {about ? <span className="text-xs text-muted">{about}</span> : null}
      <span className="whitespace-pre-wrap break-words text-heading"><bdi>{q.question}</bdi></span>
      {q.answer !== null ? (
        <span className="flex flex-col gap-0.5 border-0 border-s-2 border-solid border-salis-blue ps-3">
          <span className="text-xs font-semibold text-blue-ink">
            {t('The workshop answered')}
            {q.answeredAt ? ` · ${dates.dateTime(q.answeredAt)}` : ''}
          </span>
          <span className="whitespace-pre-wrap break-words text-heading"><bdi>{q.answer}</bdi></span>
        </span>
      ) : (
        <span className="text-xs text-muted">
          {t('Waiting for the workshop to answer')} · {dates.dateTime(q.askedAt)}
        </span>
      )}
    </li>
  )
}

function Questions({ questions }: { questions: FleetPortalQuestion[] }) {
  const { t } = usePreferences()
  if (questions.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <h4 className="m-0 text-[13px] font-bold text-heading">{t('Your questions')}</h4>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {questions.map((q) => (
          <QuestionItem key={q.id} question={q} />
        ))}
      </ul>
    </section>
  )
}

function EstimateCard({
  estimate,
  limitHalalas,
  onDecided,
}: {
  estimate: FleetPortalAwaitingEstimate
  limitHalalas: number | null
  /** A final decision landed: the next overview no longer carries this card. */
  onDecided: () => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const [pick, setPick] = useState<Pick>('')
  const [note, setNote] = useState('')
  const [sent, setSent] = useState<FleetPortalDecision | null>(null)

  const send = useMutation({
    mutationFn: (decision: FleetPortalDecision) =>
      fleetPortalApi!.fleetDecide(estimate.estimateId, {
        decision,
        ...(decision === 'ask' ? { note: note.trim() } : {}),
      }),
    onSuccess: (result, decision) => {
      setSent(decision)
      if (decision === 'ask') {
        setPick('')
        setNote('')
      } else {
        onDecided()
      }
      toast.show({
        title: t(SENT_LINE[decision]),
        description: result.overBudget ? t('This takes the fleet over this month’s budget.') : undefined,
      })
      void queryClient.invalidateQueries({ queryKey: ['fleet-portal'] })
    },
    onError: (error: RepositoryError) =>
      toast.show({ title: t('Could not send your decision'), description: refusalText(error, t, rtl), error: true }),
  })

  const blocked = pick === '' || (pick === 'ask' && !note.trim()) || send.isPending
  const final = sent === 'approve' || sent === 'decline'
  const titleId = `fleet-estimate-${estimate.estimateId}`

  return (
    <Card className={isMobile ? 'flex min-w-0 flex-col gap-4 p-4' : 'flex min-w-0 flex-col gap-4 p-5'}>
      <header className="flex flex-col gap-1">
        {final ? null : <span className="text-xs font-semibold text-orange-ink">{t('Needs your approval')}</span>}
        <h3 id={titleId} className="m-0 text-lg font-bold text-heading">
          {estimate.vehicleLabel}
          {estimate.plate ? <> · <Plate plate={estimate.plate} /></> : null}
        </h3>
        {estimate.complaint ? <span className="text-[13px] text-body"><bdi>{estimate.complaint}</bdi></span> : null}
        <span className="text-[13px] text-muted">
          {estimate.customerName} · <span dir="ltr" className="font-mono">{estimate.code}</span>
          {limitHalalas ? (
            <>
              {' · '}
              {t('Above the auto-approval limit')} <Money halalas={limitHalalas} />
            </>
          ) : null}
        </span>
      </header>

      <EstimatePhotos photoIds={estimate.photoIds} vehicle={estimate.vehicleLabel} />

      <ul className="m-0 flex list-none flex-col p-0">
        {estimate.lines.map((line, index) => (
          <li key={`${line.description}-${index}`} className="flex min-h-9 items-center justify-between gap-3 border-0 border-t border-solid border-border py-1.5 text-sm text-heading">
            <span className="min-w-0 break-words">
              {rtl && line.descriptionAr ? line.descriptionAr : line.description}
              {line.qty === 1 ? null : (
                <span className="text-[13px] text-muted">
                  {' '}
                  <span dir="ltr" className="font-mono">{line.qty} × {formatHalalas(line.unitPriceHalalas, { bare: true })}</span>
                </span>
              )}
            </span>
            <Money halalas={line.totalHalalas} className="flex-shrink-0" />
          </li>
        ))}
        {estimate.discountHalalas > 0 ? (
          <li className="flex min-h-9 items-center justify-between gap-3 border-0 border-t border-solid border-border py-1.5 text-sm text-body">
            <span>{t('Discount')}</span>
            <Money halalas={-estimate.discountHalalas} />
          </li>
        ) : null}
        <li className="flex min-h-9 items-center justify-between gap-3 border-0 border-t border-solid border-border py-1.5 text-sm text-body">
          <span>{t('VAT')}</span>
          <Money halalas={estimate.taxHalalas} />
        </li>
        <li className="flex items-baseline justify-between gap-3 border-0 border-t border-solid border-border pt-3 text-[15px] font-bold text-heading">
          <span>{t('Total including VAT')}</span>
          <Money halalas={estimate.totalHalalas} />
        </li>
      </ul>

      <Questions questions={estimate.questions} />

      {sent ? (
        <p role="status" className="m-0 flex items-center gap-2 rounded-lg bg-blue-tint p-3 text-sm font-semibold text-blue-ink">
          <Icon name="Check" size={16} className="flex-shrink-0" />
          {t(SENT_LINE[sent])}
        </p>
      ) : null}
      {final ? null : (
        <>
          <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-2 sm:flex-row">
            {CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={pick === choice.value}
                onClick={() => setPick(choice.value)}
                className={
                  'flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col items-start justify-center gap-0.5 rounded-lg border px-3 py-2 text-start text-sm font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright ' +
                  (pick === choice.value
                    ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink'
                    : 'border-border bg-card text-heading')
                }
              >
                <span>{t(choice.label)}</span>
                <span className="text-xs font-normal">
                  {choice.hint === null ? (
                    <>
                      <Money halalas={estimate.totalHalalas} /> {t('incl. VAT')}
                    </>
                  ) : (
                    t(choice.hint)
                  )}
                </span>
              </button>
            ))}
          </div>
          {pick === 'ask' ? (
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-heading">
              {t('Your question')}
              <Textarea rows={2} maxLength={NOTE_MAX} value={note} onChange={(event) => setNote(event.target.value)} aria-label={t('Your question')} />
            </label>
          ) : null}
          <Button
            className={isMobile ? 'min-h-12 w-full' : 'min-h-12 self-start'}
            disabled={blocked}
            loading={send.isPending}
            onClick={() => {
              if (pick !== '') send.mutate(pick)
            }}
          >
            {t('Send')}
          </Button>
        </>
      )}
    </Card>
  )
}

const CAR_STATE: Record<FleetVehicleState, { label: string; tone: StatusTone }> = {
  awaiting_approval: { label: 'Waiting for your approval', tone: 'attention' },
  question_open: { label: 'The workshop has your question', tone: 'attention' },
  declined: { label: 'You declined the work', tone: 'attention' },
  declined_ready: { label: 'Declined · ready for pickup', tone: 'attention' },
  waiting_parts: { label: 'Waiting for parts', tone: 'neutral' },
  approved_in_repair: { label: 'Approved · in repair', tone: 'done' },
  checkin: { label: 'Checked in', tone: 'neutral' },
  inspection: { label: 'Being inspected', tone: 'progress' },
  estimate: { label: 'Estimate being prepared', tone: 'progress' },
  repair: { label: 'In repair', tone: 'progress' },
  qc: { label: 'Quality check', tone: 'progress' },
  ready: { label: 'Ready for pickup', tone: 'done' },
}
const IS_READY: readonly FleetVehicleState[] = ['ready', 'declined_ready']

function WorkshopRow({ vehicle }: { vehicle: FleetPortalWorkshopVehicle }) {
  const { t } = usePreferences()
  const dates = useDateFormat()
  const state = CAR_STATE[vehicle.state]
  return (
    <li className="flex min-h-[60px] flex-wrap items-center gap-x-3 gap-y-1.5 border-0 border-t border-solid border-border py-2.5 text-sm first:border-t-0">
      {vehicle.plate ? (
        <span dir="ltr" className="min-w-[76px] font-mono text-[13px] font-semibold text-heading">{vehicle.plate}</span>
      ) : null}
      <span className="flex min-w-0 flex-1 basis-40 flex-col">
        <span className="break-words font-semibold text-heading">
          {vehicle.vehicleLabel}
          {vehicle.complaint ? <> · <bdi>{vehicle.complaint}</bdi></> : null}
        </span>
        <span className="text-[13px] text-muted">
          {vehicle.customerName}
          {vehicle.promisedAt && !IS_READY.includes(vehicle.state)
            ? ` · ${t('Promised for')} ${dates.dateTime(vehicle.promisedAt)}`
            : ''}
        </span>
      </span>
      <StatusChip tone={state.tone}>{t(state.label)}</StatusChip>
    </li>
  )
}

function InvoicesCard({ statement, groupVisits }: { statement: FleetPortalStatement; groupVisits: FleetPortalGroupVisit[] }) {
  const { t } = usePreferences()
  const dates = useDateFormat()
  const late = statement.overdueDays > 0
  const next = groupVisits[0]
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <h2 className="m-0 text-base font-bold text-heading">{t('Invoices')}</h2>
      {statement.invoices.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No unpaid invoices')}</p>
      ) : (
        <>
          <div
            className={`flex flex-col gap-1 rounded-lg border p-3 ${late ? 'border-orange-ink bg-orange-tint' : 'border-border bg-inset'}`}
            data-testid="fleet-statement"
          >
            <span className={`flex items-center gap-1.5 text-sm font-semibold ${late ? 'text-orange-ink' : 'text-heading'}`}>
              {late ? <Icon name="AlertTriangle" size={14} className="flex-shrink-0" /> : null}
              {fill(t('Unpaid invoices: {count}'), { count: statement.invoices.length })}
              {late ? ` · ${fill(t('Days overdue: {count}'), { count: statement.overdueDays })}` : ''}
            </span>
            <span className="text-base font-bold text-heading"><Money halalas={statement.totalHalalas} /></span>
            {late && statement.overdueHalalas !== statement.totalHalalas ? (
              <span className="text-[13px] text-body">
                {t('Overdue')}: <Money halalas={statement.overdueHalalas} />
              </span>
            ) : null}
          </div>
          <details>
            <summary className={DISCLOSURE}>{t('Invoice details')}</summary>
            <ul className="m-0 flex list-none flex-col p-0">
              {statement.invoices.map((invoice) => (
                <li key={invoice.invoiceId} className="flex items-center justify-between gap-3 border-0 border-t border-solid border-border py-2 text-sm">
                  <span className="flex min-w-0 flex-col">
                    <span dir="ltr" className="self-start font-mono font-semibold text-heading">{invoice.code}</span>
                    <span className="text-[13px] text-muted">
                      {invoice.customerName} · {t('Due')} {dates.date(dayOf(invoice.dueDate))}
                    </span>
                  </span>
                  <Money halalas={invoice.balanceHalalas} className="flex-shrink-0" />
                </li>
              ))}
            </ul>
          </details>
          <Unavailable
            label="Pay"
            reason="The workshop takes one payment for one invoice, so a statement cannot be paid from here. Contact the workshop to pay it."
          />
        </>
      )}
      {next ? (
        <section className="flex flex-col border-0 border-t border-solid border-border pt-3" aria-label={t('Next group maintenance')}>
          <span className="text-[13px] text-body">
            {t('Next group maintenance')} · {dates.date(dayOf(next.date), 'long')} · {fill(t('Vehicles: {count}'), { count: next.bookings.length })}
          </span>
          <details>
            <summary className={DISCLOSURE}>{t('Booking details')}</summary>
            {groupVisits.map((visit) => (
              <div key={visit.date} className="flex flex-col pb-2">
                <h3 className="m-0 text-[13px] font-bold text-heading">{dates.date(dayOf(visit.date), 'long')}</h3>
                <ul className="m-0 flex list-none flex-col p-0">
                  {visit.bookings.map((booking) => (
                    <li key={booking.appointmentId} className="flex flex-col border-0 border-b border-solid border-border py-2 text-[13px] last:border-b-0">
                      <span className="font-semibold text-heading">
                        {booking.vehicleLabel}
                        {booking.plate ? <> · <Plate plate={booking.plate} /></> : null}
                      </span>
                      <span className="text-muted">
                        {dates.time(timeOf(visit.date, booking.startMinute))} · <bdi>{booking.serviceLabel}</bdi>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        </section>
      ) : null}
    </Card>
  )
}

/** A `YYYY-MM-DD` as a local date, so no reader west of Riyadh sees the day
 *  before. */
const dayOf = (day: string) => new Date(`${day}T00:00:00`)
/** A booking's time is the workshop's wall clock: minutes past midnight. */
const timeOf = (day: string, minute: number) => {
  const at = dayOf(day)
  at.setMinutes(minute)
  return at
}

function BudgetCard({ budget }: { budget: FleetPortalBudget }) {
  const { t } = usePreferences()
  if (budget.monthlyBudgetHalalas === null || budget.remainingHalalas === null) {
    return (
      <Card className="flex flex-col gap-2 p-5">
        <h2 className="m-0 text-base font-bold text-heading">{t('Monthly budget')}</h2>
        <p className="m-0 text-sm text-muted">{t('The workshop has not set a monthly budget for this fleet.')}</p>
        <p className="m-0 text-[13px] text-muted">
          {t('Committed this month')}: <Money halalas={budget.committedHalalas} />
        </p>
      </Card>
    )
  }
  const share = budget.monthlyBudgetHalalas > 0 ? Math.min(100, Math.round((budget.committedHalalas / budget.monthlyBudgetHalalas) * 100)) : 100
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="m-0 flex flex-wrap items-baseline justify-between gap-2 text-base font-bold text-heading">
        {t('Monthly budget')}
        <span className="text-xs font-normal text-muted">
          <Money halalas={budget.monthlyBudgetHalalas} />
        </span>
      </h2>
      <div
        role="progressbar"
        aria-label={t('Budget committed')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={share}
        className="h-2.5 w-full overflow-hidden rounded-full bg-chip"
      >
        <span className={`block h-full rounded-full ${budget.overBudget ? 'bg-salis-orange' : 'bg-salis-blue'}`} style={{ width: `${share}%` }} />
      </div>
      <dl className="m-0 flex flex-wrap justify-between gap-3 text-sm text-heading">
        <div>
          <dt className="text-xs text-muted">{t('Spent')}</dt>
          <dd className="m-0"><Money halalas={budget.spentHalalas} /></dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('Approved, awaiting the workshop')}</dt>
          <dd className="m-0"><Money halalas={budget.pendingHalalas} /></dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('Remaining')}</dt>
          <dd className="m-0"><Money halalas={budget.remainingHalalas} /></dd>
        </div>
      </dl>
      {budget.overBudget ? (
        <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />}>
          {t('Over this month’s budget')}
        </StatusChip>
      ) : null}
    </Card>
  )
}

export function FleetPortal() {
  const { t, rtl } = usePreferences()
  const { userName } = useSession()
  const dates = useDateFormat()
  const isMobile = useIsMobile()
  /* Estimates decided on this visit: the server stops sending them, and the
   * card stays to say what was sent. */
  const [decided, setDecided] = useState<FleetPortalAwaitingEstimate[]>([])
  const split = isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex flex-wrap items-start gap-6'
  const main = isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-[999_1_520px] flex-col gap-6'
  const aside = isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-[1_1_320px] flex-col gap-6'
  const overview = useQuery({
    queryKey: ['fleet-portal', 'overview'],
    queryFn: () => fleetPortalApi!.fleetOverview(),
    enabled: fleetPortalApi !== null,
  })

  /* The shared board frame. On a phone the shell's header is the top of the
   * viewport and the frame draws the title block under it; `ownsChrome` is
   * off, so the frame draws no action bar either. The board draws no
   * breadcrumb trail above the portal, so the trail is the page itself.
   *
   * The board's heading greets the manager by name. With no fleet to show (the
   * demo build, a refusal, the first load) the page is called what it is. */
  const frame = (content: ReactNode, greeting?: string, line?: string) =>
    isMobile ? (
      <PhoneAppPage icon="Truck" title={greeting ?? 'Fleet portal'} subtitle={line}>
        {content}
      </PhoneAppPage>
    ) : (
      <BoardPage
        crumbs={[]}
        title={greeting ?? 'Fleet portal'}
        recordTitle={greeting !== undefined}
        crumbTitle="Fleet portal"
        subtitle={line}
        backTo="/fleet-portal"
        ownsChrome={false}
      >
        {content}
      </BoardPage>
    )

  /* FleetPortal.dc.html's regions — the estimate awaiting approval, the
   * vehicles in the workshop, the month's budget, the invoices — all come from
   * the workshop's server. Without it each keeps its heading and says so; no
   * vehicle, estimate or figure of the board's is drawn as this fleet's. */
  if (fleetPortalApi === null) {
    const reason = 'The fleet portal reads the workshop’s server, which this build is not connected to.'
    return frame(
      <div className={split}>
        <div className={main}>
          <NotAvailable title="Awaiting your approval" reason={reason} />
          <NotAvailable title="In the workshop now" reason={reason} />
        </div>
        <div className={aside}>
          <NotAvailable title="Monthly budget" reason={reason} />
          <NotAvailable title="Invoices" reason={reason} />
        </div>
      </div>,
    )
  }
  if (overview.isLoading) return frame(<Card className="p-6"><Loading label={t('Loading...')} /></Card>)
  if (overview.isError) {
    return frame(
      <Card className="p-6">
        <ErrorState description={refusalText(overview.error, t, rtl)} onRetry={() => void overview.refetch()} />
      </Card>,
    )
  }
  const data = overview.data
  if (!data) return frame(<Card className="p-6"><EmptyState icon="Inbox" title={t('Nothing to show')} /></Card>)

  const estimates = [
    ...decided.filter((one) => !data.awaiting.some((e) => e.estimateId === one.estimateId)),
    ...data.awaiting,
  ]
  const awaiting = (
    <section key="awaiting" aria-labelledby="fleet-awaiting" className="flex min-w-0 flex-col gap-3">
      <h2 id="fleet-awaiting" className="m-0 text-base font-bold text-heading">{t('Awaiting your approval')}</h2>
      {estimates.length === 0 ? (
        <Card className="p-6">
          <EmptyState icon="CheckCircle" title={t('No estimates are waiting on you')} description={t('Estimates above your auto-approval limit appear here.')} />
        </Card>
      ) : (
        estimates.map((estimate) => (
          <EstimateCard
            key={estimate.estimateId}
            estimate={estimate}
            limitHalalas={data.fleet.autoApprovalLimitHalalas}
            onDecided={() => setDecided((list) => [...list, estimate])}
          />
        ))
      )}
    </section>
  )
  /* A decision kept on the page already shows the answers it was sent with. */
  const read = new Set(estimates.flatMap((e) => e.questions.filter((q) => q.answer !== null).map((q) => q.id)))
  const late = data.answers.filter((a) => !read.has(a.id))
  const answers = late.length ? (
    <Card key="answers" className="flex min-w-0 flex-col gap-3 p-5">
      <h2 id="fleet-answers" className="m-0 text-base font-bold text-heading">{t('The workshop answered')}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-labelledby="fleet-answers">
        {late.map((a) => (
          <QuestionItem
            key={a.id}
            question={a}
            about={
              <>
                {a.vehicleLabel}
                {a.plate ? <> · <Plate plate={a.plate} /></> : null} · <span dir="ltr" className="font-mono">{a.code}</span>
              </>
            }
          />
        ))}
      </ul>
    </Card>
  ) : null
  const workshop = (
    <Card key="workshop" className="min-w-0 px-5 pb-3 pt-4">
      <h2 id="fleet-workshop" className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
        {t('In the workshop now')}
        <span dir="ltr" className="font-mono text-xs font-normal text-muted" data-testid="fleet-workshop-count">
          {data.inWorkshop.length}
        </span>
      </h2>
      {data.inWorkshop.length === 0 ? (
        <EmptyState icon="Car" title={t('No fleet vehicles are in the workshop')} />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0" aria-labelledby="fleet-workshop">
          {data.inWorkshop.map((vehicle) => <WorkshopRow key={vehicle.jobCardId} vehicle={vehicle} />)}
        </ul>
      )}
    </Card>
  )
  const budget = <BudgetCard key="budget" budget={data.budget} />
  const invoices = <InvoicesCard key="invoices" statement={data.statement} groupVisits={data.groupVisits} />

  // By first name, as the board greets.
  const firstName = userName.trim().split(/\s+/)[0]
  const greeting = firstName ? `${t(greetingBeforeName(new Date()))} ${firstName}` : undefined
  return frame(
    isMobile ? (
      <div className={split}>{[awaiting, answers, budget, workshop, invoices]}</div>
    ) : (
      <div className={split}>
        <div className={main}>
          {awaiting}
          {answers}
          {workshop}
        </div>
        <div className={aside}>
          {budget}
          {invoices}
        </div>
      </div>
    ),
    greeting,
    `${isMobile ? t('Fleet portal') : dates.date(new Date(), 'long')} · ${data.fleet.name}`,
  )
}
