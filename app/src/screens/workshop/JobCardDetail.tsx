import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useEntity, useRecord } from '@/data/useCollection'
import { fetchWorkLines, type JobWorkLines } from './api'
import { railLabelFor, type JobRow } from './stages'
import { PartWarrantyPanel } from './PartWarrantyPanel'
/* ── CC-03: who the job was offered to, and what they answered ── */
import { AssignmentOfferPanel } from './AssignmentOffer'
import { AssignTechnicianControl } from './AssignTechnician'
/* ── end CC-03 ── */
import {
  ActivityCard,
  CustomerCard,
  ExpectedDone,
  Figure,
  HeroCard,
  MobileStageBar,
  PartsPanel,
  StageAction,
  SuggestionCallout,
  TechnicianNotesPanel,
  TotalsCard,
  WorkItemsPanel,
  formatKm,
  type CustomerRow,
  type EstimateRow,
  type FindingRow,
  type InvoiceRow,
  type LineRow,
  type SharedProps,
  type TechnicianRow,
  type VehicleRow,
} from './job-card-detail-parts'

/** The job card as one record: who, what vehicle, which stage, what it costs.
 *
 *  `JobCardDetail.dc.html` and `JobCardDetail.Mobile.dc.html` are two different
 *  layouts, not one layout at two widths — the phone drops the sidebar and the
 *  six-step rail for a navy sub-header, a six-segment progress bar and one
 *  column of cards over a fixed action bar. Both are here.
 *
 *  **What the boards draw that the data cannot fill**, recorded in
 *  `project-control/design-port/WAVE-0.md` rather than invented here:
 *
 *   - **Bay** ("Tech · Bay"). No column on `job_cards`.
 *   - **A promised delivery time.** There is no `promisedAt`. The cell renders
 *     CC-08's `etaAt` instead and is labelled "Expected done", which is what
 *     that field is — a finish estimate the server derives from
 *     `expectedMinutes`, not a commitment made to the customer. `etaPaused`
 *     renders as paused rather than as a stale time.
 *   - **Hours per work item** ("1.0 h"). `jobWorkLine` carries no duration;
 *     `expectedMinutes` is one figure for the whole card, not per line.
 *   - **A third work-item state.** The board chips Done / In progress / Not
 *     started; `done` is a boolean, so there are two states and they are the
 *     two that exist.
 *   - **The parts/labour split** in the totals. `invoices` exposes subtotal,
 *     tax and total; splitting them in the browser is a frontend financial
 *     calculation, which Part 5b forbids outright. Work lines do carry `kind`,
 *     but they carry no prices, so even grouping them yields no money.
 *   - **"via WhatsApp 11:42 AM"** under the approval. Inbound messaging does
 *     not exist (WAVE-0, G-18), so the channel and time of a customer's reply
 *     are not recorded anywhere.
 *   - **"Request parts"** and **"Update customer"**. `PartsRequest` is one of
 *     the 72 unported screens and has no route; no app-side messaging client
 *     exists. Both would be controls that do nothing.
 *   - The mobile header's **"More"** overflow menu is the navigation opener
 *     here, not a record menu — see `MobileChrome` below.
 *
 *  **What it keeps that the boards do not draw**, because dropping working
 *  features to match an artboard loses data to gain nothing: the service chip,
 *  `AssignmentOfferPanel` (CC-03), `PartWarrantyPanel`, the billed parts list
 *  and `CloseJobCardButton`.
 */
export function JobCardDetail() {
  const { t } = usePreferences()
  const { fieldHidden, can } = useSession()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()

  /* Fetched by the id the link carries — the server resolves the job's code
   * (`JOB…`) or its ULID. Never found in `useCollection('jobs')`, which is
   * page 1 of 25: a job card past it was "not found" after a reload
   * (DEF-002). No id shows the first job, as the design does. */
  const requested = params.get('id')
  const jobs = useRecord('jobs', requested)
  const job = jobs.data as JobRow | undefined
  const jobRef = job?._id ?? job?.id ?? ''

  /* The links the API models: an invoice names its job card, a line names its
   * invoice. Both are server-side filters rather than a list fetched and sieved
   * in the browser. An empty id matches nothing, which is the right answer
   * while there is no job to ask about. */
  const invoices = useCollection('invoices', { filter: { jobCardId: job?._id ?? '' } })
  const invoice = invoices.data?.[0] as InvoiceRow | undefined
  const lines = useCollection('invoiceLines', { filter: { invoiceId: invoice?._id ?? '' } })

  /* The customer and vehicle are named on the job, not linked by id, so they
   * are searched on the server by the customer's name (customers search
   * `name`, vehicles `ownerName`) at the page-size ceiling and matched exactly
   * below. The technician is linked by id and fetched by it. */
  const byCustomer = { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  const customers = useCollection('customers', byCustomer, { enabled: Boolean(job?.cust) })
  const vehicles = useCollection('vehicles', byCustomer, { enabled: Boolean(job?.cust) })
  const technicians = useEntity('technicians', job?.assignedTechId ?? undefined)

  /* The board's work-items section. `GET /jobs/:id/work-lines` is the live
   * state of the card's approved estimate lines — the same endpoint the
   * technician's repair panel reads, so the two cannot disagree about what was
   * approved. `retry: false` because a card with no approved estimate answers
   * 404 and that is an answer, not a failure worth retrying. */
  const workLines = useQuery<JobWorkLines>({
    queryKey: ['job-work-lines', jobRef],
    queryFn: () => fetchWorkLines(jobRef),
    enabled: Boolean(jobRef) && can('jobcards', 'v'),
    retry: false,
  })

  /* The board's "Suggestion only" callout, and the estimate behind its
   * approval chip. Both are real rows filtered server-side on this card. */
  const findings = useCollection(
    'inspectionFindings',
    { filter: { jobCardId: job?._id ?? '' } },
    { enabled: Boolean(job?._id) }
  )
  const estimates = useCollection(
    'estimates',
    { filter: { jobCardId: job?._id ?? '' } },
    { enabled: Boolean(job?._id) }
  )

  if (jobs.isLoading) return <Loading label="Loading job card..." />

  if (jobs.isError) {
    return (
      <ErrorState
        title={t("Couldn't load this")}
        description={jobs.error?.message}
        onRetry={() => void jobs.refetch()}
      />
    )
  }

  if (!job) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="FileQuestion"
          title={t('Job card not found')}
          description={t('It may have been deleted, or the link is out of date.')}
          action={
            <Link to="/job-cards" className="font-action text-[13px] font-medium">
              {t('Back to Job Cards')}
            </Link>
          }
        />
      </Card>
    )
  }

  const customer = (customers.data as readonly CustomerRow[] | undefined)?.find(
    (row) => row.name === job.cust
  )
  const vehicle = (vehicles.data as readonly VehicleRow[] | undefined)?.find(
    (row) => row.make === job.veh && row.owner === job.cust
  )
  const technician = job.assignedTechId
    ? (technicians.data as TechnicianRow | undefined)
    : undefined

  /* The one estimate this card's approval chip speaks for. `approved` is the
   * status the customer-approval flow writes; anything else is not an
   * approval and gets no chip. */
  const estimate = (estimates.data as readonly EstimateRow[] | undefined)?.find(
    (row) => row.status === 'approved'
  )

  /* A finding with no `estimateLineId` has not been offered to the customer
   * yet, which is exactly what the board's callout says: a suggestion, not
   * approved work. `ok` findings are not suggestions — nothing is being
   * proposed — so they are left out. */
  const suggestions = (
    (findings.data as readonly FindingRow[] | undefined) ?? []
  ).filter((row) => row.estimateLineId === null && row.severity !== 'ok')

  const shared: SharedProps = {
    job,
    customer,
    vehicle,
    technician,
    invoice,
    estimate,
    suggestions,
    lines: (lines.data ?? []) as readonly LineRow[],
    linesLoading: lines.isLoading,
    workLines: workLines.data?.rows ?? [],
    workLinesLoading: workLines.isLoading,
    hideContact: fieldHidden('Customer contact details'),
  }

  if (isMobile) return <MobileLayout {...shared} />
  return <DesktopLayout {...shared} />
}

/* ----------------------------------------------------------------- desktop */

/** `JobCardDetail.dc.html`: a 1240px column of the header strip, the hero card
 *  with its six-cell `dl`, the stage rail, then a two-column body — the work
 *  on the left and the record's context on the right. */
function DesktopLayout({
  job,
  customer,
  vehicle,
  technician,
  invoice,
  estimate,
  suggestions,
  lines,
  linesLoading,
  workLines,
  workLinesLoading,
  hideContact,
}: SharedProps) {
  const { t } = usePreferences()
  const stageLabel = railLabelFor(job.stage)

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      {/* The board's header strip. The breadcrumb is the screen's; the
          notifications button beside it on the board is Topbar's, which
          AppShell already renders. Print stays here because the shell has no
          print control and this record has a print layout. */}
      <div className="flex flex-wrap items-center gap-4">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
          <Link to="/dashboard" className="text-muted no-underline hover:text-salis-blue">
            {t('Dashboard')}
          </Link>
          <span aria-hidden>/</span>
          <Link to="/job-cards" className="text-muted no-underline hover:text-salis-blue">
            {t('Job cards')}
          </Link>
          <span aria-hidden>/</span>
          <span aria-current="page" dir="ltr" className="font-mono font-semibold text-heading">
            {job.id}
          </span>
        </nav>
        <span className="flex-1" />
        <Button variant="subtle" size="md" onClick={() => window.print()}>
          <Icon name="Printer" size={16} />
          {t('Print')}
        </Button>
      </div>

      <HeroCard
        job={job}
        vehicle={vehicle}
        technician={technician}
        action={<StageAction job={job} invoice={invoice} />}
      />

      <WorkflowStepper current={stageLabel} />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <WorkItemsPanel rows={workLines} loading={workLinesLoading} />
          {suggestions.map((finding) => (
            <SuggestionCallout key={finding._id ?? finding.item} finding={finding} job={job} />
          ))}
          <TechnicianNotesPanel rows={workLines} loading={workLinesLoading} />
          <PartsPanel lines={lines} loading={linesLoading} invoice={invoice} />
          <PartWarrantyPanel jobCardId={job._id} lines={lines} />
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <CustomerCard
            job={job}
            customer={customer}
            estimate={estimate}
            hideContact={hideContact}
          />
          <TotalsCard invoice={invoice} />
          <ActivityCard job={job} rows={workLines} estimate={estimate} />
          {/* CC-03: the offer behind the technician named in the hero —
              accepted, rejected, or waiting on an answer the office owes. */}
          <AssignmentOfferPanel jobRef={job._id ?? job.id} />
          <AssignTechnicianControl job={job} currentName={technician?.name} />
        </aside>
      </div>
    </div>
  )
}

/** The board's hero: the code as the page's h1, the state chips beside it, the
 *  customer and vehicle under it, the stage action opposite, and the record's
 *  six identifying figures across the foot. */

/* ------------------------------------------------------------------ mobile */

/** `JobCardDetail.Mobile.dc.html`: the navy sub-header, a stage card with the
 *  six-segment bar, one scrolling column, and the action bar pinned under it.
 *
 *  `/job-detail` is in `OWNS_MOBILE_CHROME`, so `AppShell` renders no
 *  `MobileHeader` and stops scrolling `main` — before this, the shell's header
 *  and this screen's own bar were both on screen at once. */
function MobileLayout({
  job,
  customer,
  vehicle,
  technician,
  invoice,
  estimate,
  suggestions,
  lines,
  linesLoading,
  workLines,
  workLinesLoading,
  hideContact,
}: SharedProps) {
  const { t } = usePreferences()
  const openNav = useMobileNav()

  return (
    <>
      <MobileSubHeader
        backTo="/job-cards"
        title={job.id}
        code
        subtitle={`${job.cust} · ${job.veh}`}
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              /* The board draws a "More" overflow here. There is no record
                 menu behind it, and a mobile route under `data-shell="app"`
                 does need a way to reach navigation — `e2e/tablet.spec.ts`
                 requires a visible button named "Open menu" on every one of
                 441 routes, ratcheted at zero. So the control the board draws
                 is the navigation opener, named for what it opens. Same
                 reasoning as `MobileTabBar`'s "More" on the root screens. */
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              {/* `MoreHorizontal` is the registry's own name for lucide's
                  `Ellipsis` (`MoreHorizontal: Ellipsis` in the generated map);
                  the board draws the vertical one, which the registry does
                  not carry. Passing the lucide name renders nothing at
                  runtime, and `icon-registry.test.ts` is the guard that says
                  so — it caught exactly that here. */}
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />

      {/* The only scrolling region. `min-h-0` so it shrinks inside the column
          rather than pushing the action bar off the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <Card className="flex flex-col gap-2.5 p-4">
          <MobileStageBar job={job} />
          <dl className="m-0 grid grid-cols-2 gap-2.5 pt-1.5">
            <Figure label={t('Plate')} value={vehicle?.plate} code />
            <Figure
              label={t('Odometer')}
              value={
                job.odometerKm !== null && job.odometerKm !== undefined
                  ? formatKm(job.odometerKm)
                  : vehicle?.mileage
              }
              code
            />
            <Figure label="VIN" value={vehicle?.vin} code className="col-span-2" />
            <Figure label={t('Technician')} value={technician?.name} />
            <ExpectedDone job={job} />
          </dl>
        </Card>

        <WorkItemsPanel rows={workLines} loading={workLinesLoading} />
        {suggestions.map((finding) => (
          <SuggestionCallout key={finding._id ?? finding.item} finding={finding} job={job} />
        ))}
        <TotalsCard invoice={invoice} />
        <TechnicianNotesPanel rows={workLines} loading={workLinesLoading} />
        <PartsPanel lines={lines} loading={linesLoading} invoice={invoice} />
        <PartWarrantyPanel jobCardId={job._id} lines={lines} />

        {/* CC-03: the same offer the desktop aside shows. */}
        <AssignmentOfferPanel jobRef={job._id ?? job.id} />
        <AssignTechnicianControl job={job} currentName={technician?.name} />

        <CustomerCard
          job={job}
          customer={customer}
          estimate={estimate}
          hideContact={hideContact}
        />
        <ActivityCard job={job} rows={workLines} estimate={estimate} />
      </div>

      {/* The board's bottom bar. Its 52px "Message customer" button is absent:
          no app-side messaging client exists, so it would do nothing. */}
      <MobileActionBar primary={<StageAction job={job} invoice={invoice} mobile />} />
    </>
  )
}
