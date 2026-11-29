// Design: project/workshop-flow/FleetPortal.dc.html
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { Unavailable } from '@/components/ui/Unavailable'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { BoardPage } from '@/components/shell/BoardPage'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { NotAvailable } from '@/components/shell/NotAvailable'
import {
  fleetPortalApi,
  type FleetPortalAwaitingEstimate,
  type FleetPortalBudget,
  type FleetPortalDecision,
  type FleetPortalWorkshopVehicle,
  type RepositoryError,
} from '@/data/repository'
import { useDateFormat } from '@/lib/formatDate'
import { refusalText } from '@/lib/refusal-text'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** «بوابة الأسطول · Fleet portal» (`FleetPortal{,.Mobile}.dc.html`) — what a
 *  fleet manager sees: the estimates waiting on them, the fleet's vehicles in
 *  the workshop now, and this month's budget.
 *
 *  Every figure is the server's (`GET /portal/fleet/overview`), integer halalas
 *  end to end; the browser adds, subtracts and multiplies nothing. An estimate
 *  line shows its quantity and unit price because the overview sends no line
 *  total. The remainder is signed: an over-budget fleet shows a negative
 *  number and says so.
 *
 *  A decision is the fleet's side of an estimate (`POST
 *  /portal/fleet/estimates/:id/decision`). It does not authorise the spend —
 *  the workshop still does — and the confirmation says exactly that.
 *
 *  Regions the portal route does not expose keep their place as
 *  `NotAvailable`, never an invented stand-in: the board's invoice list (an
 *  overdue statement), its «Pay» (no payment provider is configured), the
 *  upcoming group maintenance, and the photo/video attachments on an
 *  estimate. A vehicle in the workshop shows its label and driver, and its
 *  plate slot as unavailable: the overview sends no plate and no job-card
 *  number for it (`server/src/routes/fleet-portal.ts`).
 *
 *  Below 860px the regions stack in one column under the phone header — the
 *  estimates first, since they are the only thing to act on — and Send spans
 *  its card. */
type Pick = FleetPortalDecision | ''

const CHOICES: ReadonlyArray<{ value: FleetPortalDecision; label: string }> = [
  { value: 'approve', label: 'Approve' },
  { value: 'ask', label: 'Ask the workshop a question' },
  { value: 'decline', label: 'Decline' },
]

const SENT_LINE: Record<FleetPortalDecision, string> = {
  approve: 'Approved. The workshop will confirm and start the work.',
  ask: 'Your question is with the workshop.',
  decline: 'Declined. The workshop will not proceed.',
}

function EstimateCard({ estimate }: { estimate: FleetPortalAwaitingEstimate }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const [pick, setPick] = useState<Pick>('')
  const [note, setNote] = useState('')
  const [sent, setSent] = useState<FleetPortalDecision | null>(null)

  const send = useMutation({
    mutationFn: (decision: FleetPortalDecision) =>
      fleetPortalApi!.fleetDecide(estimate.estimateId, { decision, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: (result, decision) => {
      setSent(decision)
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
  const titleId = `fleet-estimate-${estimate.estimateId}`

  return (
    <Card className={isMobile ? 'flex min-w-0 flex-col gap-4 p-4' : 'flex flex-col gap-4 p-5'}>
      <header className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-orange-ink">{t('Needs your approval')}</span>
        <h3 id={titleId} className="m-0 text-base font-bold text-heading">
          {estimate.vehicleLabel}
        </h3>
        <span className="text-[13px] text-muted">
          {estimate.customerName} · <span dir="ltr" className="font-mono">{estimate.code}</span>
        </span>
        <span className="text-[13px] text-muted">
          {t('Above the auto-approval limit by')} <Money halalas={estimate.overLimitHalalas} />
        </span>
      </header>

      <ul className="m-0 flex list-none flex-col p-0">
        {estimate.lines.map((line, index) => (
          <li key={`${line.description}-${index}`} className="flex items-baseline justify-between gap-3 border-t border-border py-2 text-sm text-heading">
            <span className="min-w-0">{rtl && line.descriptionAr ? line.descriptionAr : line.description}</span>
            {/* Per unit: the overview sends no line total, and this screen
                multiplies no money. */}
            <span className="flex flex-shrink-0 items-baseline gap-1.5">
              <span dir="ltr" className="font-mono text-[13px] text-muted">
                {line.qty} ×
              </span>
              <Money halalas={line.unitPriceHalalas} />
            </span>
          </li>
        ))}
        <li className="flex items-baseline justify-between gap-3 border-t border-border pt-3 text-sm font-bold text-heading">
          <span>{t('Total including VAT')}</span>
          <Money halalas={estimate.totalHalalas} />
        </li>
      </ul>

      <NotAvailable
        title="Attachments"
        reason="The fleet portal does not share the estimate's photos or videos yet."
      />

      {estimate.openQuestions > 0 ? (
        <p className="m-0 text-[13px] text-muted">{`${t('Questions already sent')}: ${estimate.openQuestions}`}</p>
      ) : null}

      {sent ? (
        <p role="status" className="m-0 rounded-lg bg-blue-tint p-3 text-sm font-semibold text-blue-ink">
          {t(SENT_LINE[sent])}
        </p>
      ) : (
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
                  'flex min-h-14 flex-1 cursor-pointer flex-col items-start justify-center rounded-lg border px-3 py-2 text-start text-sm font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ' +
                  (pick === choice.value
                    ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink'
                    : 'border-border bg-card text-heading')
                }
              >
                {/* Two lines, as the board draws them: Arabic over English. */}
                <Bilingual en={choice.label} />
              </button>
            ))}
          </div>
          {pick === 'ask' ? (
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-heading">
              {t('Your question')}
              <Textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} aria-label={t('Your question')} />
            </label>
          ) : null}
          <Button
            className={isMobile ? 'min-h-11 w-full' : 'self-start'}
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

function WorkshopRow({ vehicle }: { vehicle: FleetPortalWorkshopVehicle }) {
  const { t } = usePreferences()
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-3 text-sm first:border-t-0">
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold text-heading">{vehicle.vehicleLabel}</span>
        <span className="text-[13px] text-muted">{vehicle.customerName}</span>
      </span>
      <Unavailable label="Plate" reason="The workshop overview does not send the plate." />
      <StatusChip tone={vehicle.status === 'in_progress' ? 'progress' : 'neutral'}>{t(vehicle.status === 'in_progress' ? 'In repair' : 'Waiting')}</StatusChip>
    </li>
  )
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

type DayPart = 'morning' | 'afternoon' | 'evening'
const GREETING: Record<DayPart, string> = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',
}
const GREETING_BEFORE_NAME: Record<DayPart, string> = {
  morning: 'Good morning,',
  afternoon: 'Good afternoon,',
  evening: 'Good evening,',
}

/** The board's line under the title — «Good morning · date · branch» — from
 *  what is real: the greeting by the reader's clock, the signed-in manager's
 *  name (absent without a server-side user), today's date in the session
 *  language, and the fleet's name, which is the portal's own scope (the
 *  overview names no branch). */
function greetingLine(t: (source: string) => string, name: string | null, today: string, fleetName: string): string {
  const hour = new Date().getHours()
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
  const opener = name ? `${t(GREETING_BEFORE_NAME[part])} ${name}` : t(GREETING[part])
  return [opener, today, fleetName].join(' · ')
}

/** The phone frame: the shell's app bar is told the page's name, and the page
 *  draws the compact phone header as its one `h1`. */
function PhoneFrame({ subtitle, children }: { subtitle?: ReactNode; children: ReactNode }) {
  const { t } = usePreferences()
  useMobileAppBar({ title: t('Fleet portal') })
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* The greeting is a full sentence; it wraps rather than truncating. */}
      <MobilePageHeader
        icon="Truck"
        title="Fleet portal"
        subtitle={subtitle ? <span className="block whitespace-normal">{subtitle}</span> : undefined}
      />
      {children}
    </div>
  )
}

export function FleetPortal() {
  const { t, rtl } = usePreferences()
  const { user, userName } = useSession()
  const dates = useDateFormat()
  const isMobile = useIsMobile()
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
   * breadcrumb trail above the portal, so the trail is the page itself. */
  // A node, so the frame passes the composed line through untranslated.
  const frame = (content: ReactNode, subtitle?: ReactNode) =>
    isMobile ? (
      <PhoneFrame subtitle={subtitle}>{content}</PhoneFrame>
    ) : (
      <BoardPage crumbs={[]} title="Fleet portal" subtitle={subtitle} backTo="/fleet-portal" ownsChrome={false}>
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
          <NotAvailable title="Invoices" reason="The fleet portal does not show the fleet's invoices or statement yet." />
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

  return frame(
    <div className={split}>
      <div className={main}>
        <section aria-labelledby="fleet-awaiting" className="flex flex-col gap-3">
          <h2 id="fleet-awaiting" className="m-0 text-base font-bold text-heading">{t('Awaiting your approval')}</h2>
          {data.awaiting.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon="CheckCircle" title={t('No estimates are waiting on you')} description={t('Estimates above your auto-approval limit appear here.')} />
            </Card>
          ) : (
            data.awaiting.map((estimate) => <EstimateCard key={estimate.estimateId} estimate={estimate} />)
          )}
        </section>
        <section aria-labelledby="fleet-workshop" className="flex flex-col gap-3">
          <h2 id="fleet-workshop" className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
            {t('In the workshop now')}
            <span dir="ltr" className="font-mono text-xs font-normal text-muted" data-testid="fleet-workshop-count">
              {data.inWorkshop.length}
            </span>
          </h2>
          <Card className="p-5">
            {data.inWorkshop.length === 0 ? (
              <EmptyState icon="Car" title={t('No fleet vehicles are in the workshop')} />
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {data.inWorkshop.map((vehicle) => <WorkshopRow key={vehicle.jobCardId} vehicle={vehicle} />)}
              </ul>
            )}
          </Card>
        </section>
      </div>
      <div className={aside}>
        <BudgetCard budget={data.budget} />
        <NotAvailable
          title="Invoices"
          reason="The fleet portal does not show the fleet's invoices or statement yet."
        />
        <NotAvailable
          title="Pay"
          reason="Paying from the portal needs a payment provider, and none is configured."
        />
        <NotAvailable
          title="Upcoming group maintenance"
          reason="The fleet portal does not show scheduled group maintenance yet."
        />
      </div>
    </div>,
    <span>{greetingLine(t, user ? userName : null, dates.date(new Date(), 'long'), data.fleet.name)}</span>,
  )
}
