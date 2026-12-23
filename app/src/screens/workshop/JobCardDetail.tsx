import { useId, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { DATE_TIME, formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Card } from '@/components/ui/Card'
import { Panel } from '@/components/ui/FieldGrid'
import { Money, SummaryRow } from '@/components/ui/Money'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { PriorityBadge, ServiceBadge } from '@/components/ui/Badge'
import { useBiLabel } from '@/components/ui/BiLabel'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { PlateTag } from '@/components/ui/PlateTag'
import { MonoId } from '@/components/ui/MonoId'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useEntity, useRecord, type RowOf } from '@/data/useCollection'
import { CloseJobCardButton } from './CloseJobCard'
import { isJobStage, railIndexFor, railLabelFor, jobStatusFor, nextStageOf, stageScreenFor, type JobRow, type JobStatusSummary } from './stages'
import { useJobStage } from './useJobStage'
import { JobCardHeaderActions } from './JobCardHeaderActions'
import { jobDeletable } from './job-delete'
import { PanelNoAccess, isAccessRefusal } from './job-card-access'
import { PartWarrantyPanel } from './PartWarrantyPanel'
import { PromisedTimeControl } from './PromisedTime'
import { fetchWorkLines, type JobWorkLines } from './api'
import {
  ActivityCard,
  ExpectedDone,
  Figure,
  TechnicianNotesPanel,
  WorkItemsPanel,
  type EstimateRow,
} from './job-card-detail-parts'
/* ── CC-03: who the job was offered to, and what they answered ── */
import { AssignmentOfferPanel } from './AssignmentOffer'
import { AssignTechnicianControl } from './AssignTechnician'
/* ── end CC-03 ── */

/** The job card as one record: who, what vehicle, which stage, what it costs.
 *
 *  `JobCardDetail.dc.html` and `JobCardDetail.Mobile.dc.html` are two different
 *  layouts, not one layout at two widths — the phone drops the sidebar for a
 *  56px bar, turns the six-step rail into a horizontally scrolling strip of
 *  16px dots, and stacks every panel into a single column. Both are here.
 *
 *  **Where this screen deviates from the design, and why.** The prototype fills
 *  its panels with figures that no column in `job_cards` holds — a service
 *  advisor, a bay, a fuel level, four invented part lines and a parts/labour
 *  split of the total. (Its estimated completion time is now real: CC-08's
 *  server-owned `etaAt`, withdrawn while `etaPaused` is true.) Rendering the
 *  rest from constants is the fake-completion this codebase gates against, and
 *  computing the money split in the browser is what Part 5b forbids outright
 *  ("the server computes, the client displays"). So each panel renders what the
 *  API actually returns and says plainly when there is nothing: an empty parts
 *  list is a fact about this job card, not a hole in the screen. The gaps are
 *  filed as requests rather than papered over.
 */
export function JobCardDetail() {
  const { t } = usePreferences()
  const { can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()
  const stageController = useJobStage()

  /* Fetched by the id the link carries — the server resolves the job's code
   * (`JOB…`) or its ULID. Never found in `useCollection('jobs')`, which is
   * page 1 of 25: a job card past it was "not found" after a reload
   * (DEF-002). No id shows the first job, as the design does. */
  const requested = params.get('id')
  const jobs = useRecord('jobs', requested)
  const job = jobs.data as JobRow | undefined

  /* The links the API models: an invoice names its job card, a line names its
   * invoice. Both are server-side filters rather than a list fetched and sieved
   * in the browser. An empty id matches nothing, which is the right answer
   * while there is no job to ask about. */
  /* ── 4.2.1 — the reads behind the panels this role may not make ──
   *
   *  A job card is assembled from several collections, and a role that may
   *  open the card does not hold every grant behind it: the technician opens
   *  the card to work on it and holds no `invoices` grant at all. A panel
   *  whose read was refused used to show one of two lies — a spinner that
   *  never resolved, or an empty list that read as "this job has no parts".
   *
   *  These checks shape what the screen shows. The server remains the
   *  boundary, and a refusal it sends is honoured the same way
   *  (`isAccessRefusal`). */
  const mayReadInvoices = can('invoices', 'v')
  const mayReadEstimates = can('estimates', 'v')
  const mayReadCustomers = can('customers', 'v')
  const mayReadVehicles = can('vehicles', 'v')
  const mayReadRoster = can('technicians', 'v')
  const mayReadWorkLines = can('jobcards', 'v')

  const invoices = useCollection(
    'invoices',
    { filter: { jobCardId: job?._id ?? '' } },
    { enabled: mayReadInvoices }
  )
  const invoice = invoices.data?.[0] as InvoiceRow | undefined
  const lines = useCollection(
    'invoiceLines',
    { filter: { invoiceId: invoice?._id ?? '' } },
    { enabled: mayReadInvoices }
  )

  /* The customer and vehicle are named on the job, not linked by id, so they
   * are searched on the server by the customer's name (customers search
   * `name`, vehicles `ownerName`) at the page-size ceiling and matched exactly
   * below. The technician is linked by id and fetched by it. */
  const byCustomer = { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  /* A card opened against a customer and vehicle record carries their ids
   * (`customerId`, `vehicleId`); those are fetched by id. The name search
   * below is only the fallback for a card opened with a name alone. */
  const linkedCustomer = useEntity('customers', mayReadCustomers ? (job?.customerId ?? undefined) : undefined)
  const linkedVehicle = useEntity('vehicles', mayReadVehicles ? (job?.vehicleId ?? undefined) : undefined)
  const customers = useCollection('customers', byCustomer, {
    enabled: Boolean(job?.cust) && !job?.customerId && mayReadCustomers,
  })
  const vehicles = useCollection('vehicles', byCustomer, {
    enabled: Boolean(job?.cust) && !job?.vehicleId && mayReadVehicles,
  })
  const technicians = useEntity('technicians', mayReadRoster ? (job?.assignedTechId ?? undefined) : undefined)
  const jobRef = job?._id ?? job?.id ?? ''

  /* The board's work items: `GET /jobs/:id/work-lines`, the live state of the
   * card's approved estimate lines — the endpoint the technician's repair
   * panel reads. `retry: false`: a card with no approved estimate answers 404,
   * which is an answer. Without the API the panel says it has nothing. */
  const workLines = useQuery<JobWorkLines>({
    queryKey: ['job-work-lines', jobRef],
    queryFn: () => fetchWorkLines(jobRef),
    enabled: Boolean(jobRef) && !isMobile && mayReadWorkLines,
    retry: false,
  })
  const workRows = workLines.data?.rows ?? []
  /* The approval the activity trail falls back to: only an `approved`
   * estimate on this card is one. */
  const estimates = useCollection(
    'estimates',
    { filter: { jobCardId: job?._id ?? '' } },
    { enabled: Boolean(job?._id) && mayReadEstimates }
  )
  const approvedEstimate = ((estimates.data ?? []) as readonly EstimateRow[]).find((row) => row.status === 'approved')

  /* The panels' own verdicts: the client's grant, or the server's refusal if
   * it sent one. Either is enough to stop a panel claiming what it never
   * read. */
  const workLinesDenied = !mayReadWorkLines || isAccessRefusal(workLines.error)
  const invoicesDenied = !mayReadInvoices || isAccessRefusal(invoices.error) || isAccessRefusal(lines.error)

  /* The navy app bar names the card and its place on the rail, «2 من 6». */
  useMobileAppBar({
    title: job?.id,
    caption: job ? `${railIndexFor(job.stage) + 1} ${t('of')} 6` : undefined,
  })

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

  /* By id when the card is linked. Otherwise a name match is used only when it
   * is unambiguous: two customers with the same name would otherwise put one
   * person's phone number or VIN on the other's job card. */
  const onlyMatch = <T,>(rows: readonly T[] | undefined, test: (row: T) => boolean): T | undefined => {
    const matches = (rows ?? []).filter(test)
    return matches.length === 1 ? matches[0] : undefined
  }
  const customer = job.customerId
    ? (linkedCustomer.data as CustomerRow | undefined)
    : onlyMatch(customers.data as readonly CustomerRow[] | undefined, (row) => row.name === job.cust)
  const vehicle = job.vehicleId
    ? (linkedVehicle.data as VehicleRow | undefined)
    : onlyMatch(
        vehicles.data as readonly VehicleRow[] | undefined,
        (row) => row.make === job.veh && row.owner === job.cust
      )
  /* The technician is linked by id and fetched from the roster — but the
   * roster is a module of its own, and a role that may read a job card need
   * not hold it (the accountant bills the card and holds no roster grant).
   * The name therefore comes off the card itself, and the roster read stays
   * for the rest of the row — the rating and the specialty. */
  const technician = job.assignedTechId
    ? (technicians.data as TechnicianRow | undefined)
    : undefined
  const technicianName = job.assignedTechName ?? technician?.name

  const hideContact = fieldHidden('Customer contact details')
  /* The board status — the coarse word the board shows — and the stage, the
   * gate the card is at. They are two facts about one card, and the shared
   * rule keeps them in step: a card at `repair` reads `in_progress` on the
   * board (SAL-08). The rail shows the stage the row records, and says
   * nothing about it when the row records none. */
  const stageLabel = railLabelFor(job.stage)
  const status = jobStatusFor(job)
  /* The parts panel's heading, for the case where the role may not read what
   * backs it (4.2.1): the section keeps its title and says no access. */
  const partsTitle = useBiLabel('Parts')
  const next = nextStageOf(job.stage)
  const actions = (
    <JobCardHeaderActions
      job={job}
      next={next}
      /* Both halves of the same question, asked of the move this card is
       * actually due: whether to draw the action at all, and whether it is
       * live. `jobcards:e` alone hid it from the front desk even for
       * `checkin → inspection`, the one move the matrix and the server do
       * give them (P1-5). */
      canAdvance={stageController.mayAdvanceTo(next)}
      mayAdvance={stageController.mayAdvance}
      /* Never on a card past QC: the shared rule the server's delete guard
       * applies, so the menu does not offer what would be refused. */
      mayDelete={can('jobcards', 'd') && jobDeletable(job)}
      busy={stageController.status === 'saving'}
      onAdvance={() => {
        if (next) void stageController.advance(next)
      }}
    />
  )

  const shared = {
    job,
    customer,
    vehicle,
    technician,
    invoice,
    lines: (lines.data ?? []) as readonly LineRow[],
    linesLoading: lines.isLoading,
    hideContact,
    status,
    actions,
  }

  if (isMobile) {
    return <MobileLayout {...shared} stageLabel={stageLabel} denied={{ invoices: invoicesDenied }} />
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Breadcrumbs
          separator="slash"
          items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Job Cards', to: '/job-cards' }, { label: job.id }]}
        />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h1
              className="m-0 font-mono text-2xl font-semibold leading-8 text-heading desktop:text-[34px] desktop:leading-[40px]"
              dir="ltr"
            >
              {job.id}
            </h1>
            <p className="m-0 flex flex-wrap items-center gap-2 text-[15px] leading-6 text-muted">
              <span className="font-semibold text-heading">{job.cust}</span>
              <span aria-hidden="true">·</span>
              <span>{job.veh}</span>
              {vehicle?.plate ? <PlateTag plate={vehicle.plate} /> : null}
              <span aria-hidden="true">·</span>
              <span>
                {t('Created')}: <CreatedAt value={job._createdAt} />
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <JobStatusChip status={status.key} />
            <PriorityBadge value={job.pr} label={`${t(job.pr)} ${t('Priority')}`} />
            <ServiceBadge value={job.svc} label={t(job.svc.replace(/_/g, ' '))} />
            {actions}
            <Button variant="secondary" onClick={() => window.print()}>
              <Icon name="Printer" size={18} />
              {t('Print')}
            </Button>
          </div>
        </div>
      </div>

      {/* The board's hero figures: five cells, not the board's six — its
        * sixth is a bay, and `job_cards` has no bay column. The technician
        * is assigned from here, beside the cell that names them. */}
      <Card className="flex flex-col gap-5 p-6">
        <dl className="m-0 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Figure label={t('Plate')} value={vehicle?.plate} code />
          <Figure label="VIN" value={vehicle?.vin} code className="lg:col-span-2" />
          <Figure
            label={t('Odometer')}
            value={job.odometerKm !== null && job.odometerKm !== undefined ? formatKm(job.odometerKm) : vehicle?.mileage}
            code
          />
          <Figure label={t('Technician')} value={technicianName} hint={technician?.specialty} />
          <ExpectedDone job={job} />
        </dl>
        <AssignmentPanel job={job} technician={technician} />
      </Card>

      <Card padded>
        <WorkflowStepper current={stageLabel} />
      </Card>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <NextStep job={job} invoice={invoice} />
          <WorkItemsPanel rows={workRows} loading={workLines.isLoading} denied={workLinesDenied} />
          <TechnicianNotesPanel rows={workRows} loading={workLines.isLoading} denied={workLinesDenied} />
          {/* The parts panel is drawn by the caller when the role may not read
            * what backs it: the section keeps its title and says no access.
            * The gate sits here because the caller is what knows which
            * collection backs the panel — a panel that later reads another
            * collection moves its gate, not its shape. */}
          {invoicesDenied ? (
            <Panel icon="Package" title={partsTitle.both}>
              <PanelNoAccess />
            </Panel>
          ) : (
            <PartsPanel lines={shared.lines} loading={shared.linesLoading} invoice={invoice} />
          )}
          {/* The replaced parts' warranties belong to the Parts section above:
            * a sub-heading, so the page keeps the board's six sections. */}
          <PartWarrantyPanel jobCardId={job._id} lines={shared.lines} headingLevel={3} />
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6" aria-label={t('Customer')}>
          <CustomerPanel job={job} customer={customer} vehicle={vehicle} hideContact={hideContact} />
          <CostSummary invoice={invoice} job={job} heading denied={invoicesDenied} />
          <ActivityCard job={job} rows={workRows} estimate={approvedEstimate} />
        </aside>
      </div>
    </div>
  )
}

/** A job's status as the design's chip: tone by meaning, text translated. */
function JobStatusChip({ status }: { status: string }) {
  const { t } = usePreferences()
  return <StatusChip tone={toneOf(status)}>{t(status.replace(/_/g, ' '))}</StatusChip>
}

/* --------------------------------------------------------------- next step */

/** Where the card goes from here: the stage screen that holds this stage's
 *  work, opened on this card. The move itself happens there, through the
 *  server, so nothing on this screen changes the stage. Past delivery there is
 *  no stage screen: an invoiced card opens its invoice, and a closed one says
 *  it is closed. */
function NextStep({ job, invoice }: { job: JobRow; invoice?: InvoiceRow }) {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const step = stageScreenFor(job)

  let body: ReactNode
  if (step) {
    const go = (
      <Button size={isMobile ? 'lg' : 'md'} className={isMobile ? 'flex-1' : undefined} onClick={() => navigate(step.href)}>
        {t(step.action)}
        <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} />
      </Button>
    )
    // On a phone the screen's one primary sits in the bottom action bar
    // (master §10); the card keeps naming the step it leads to.
    body = isMobile ? <BottomActionBar>{go}</BottomActionBar> : go
  } else if (job.stage === 'invoiced') {
    body = (
      <div className="flex flex-wrap items-center gap-2">
        {invoice ? (
          <Button variant="secondary" size="md" onClick={() => navigate(`/invoice-detail?id=${encodeURIComponent(invoice.id)}`)}>
            <Icon name="Receipt" size={14} />
            {t('Open the invoice')}
          </Button>
        ) : (
          <p className="m-0 text-[13px] text-muted">{t('This job card has been invoiced.')}</p>
        )}
        <CloseJobCardButton job={job} />
      </div>
    )
  } else {
    body = (
      <p className="m-0 text-[13px] text-muted">
        {t(job.stage === 'closed' ? 'This job card is closed.' : 'This job card has been invoiced.')}
      </p>
    )
  }

  return (
    <Card tint="orange" className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="m-0 text-xs font-semibold text-orange-ink">{t('Next step')}</p>
        <p className="m-0 text-sm font-bold text-heading">{t(railLabelFor(job.stage))}</p>
      </div>
      {body}
    </Card>
  )
}

/* ------------------------------------------------------------------ mobile */

/** `JobCardDetail.Mobile.dc.html`: a 56px bar with the code and both pills, a
 *  scrolling stage strip under it, then one column of cards at 16px padding. */
function MobileLayout({
  job,
  customer,
  vehicle,
  technician,
  invoice,
  lines,
  linesLoading,
  hideContact,
  stageLabel,
  status,
  actions,
  denied,
}: SharedProps & { stageLabel: string; denied: { invoices: boolean } }) {
  const { t, rtl } = usePreferences()
  const partsTitle = useBiLabel('Parts')
  /* The technician's name comes off the card itself, so a role that may read
   * the card but not the technician roster still sees who is working on it. */
  const technicianName = job.assignedTechName ?? technician?.name

  return (
    <div className="-mx-4 -my-4 flex flex-col">
      <StageProgressBar current={railIndexFor(job.stage) + 1} className="border-b border-border bg-card" />
      <div className="flex items-center gap-2.5 border-b border-border bg-card px-4 py-3">
        <Link to="/job-cards" aria-label={t('Back to Job Cards')} className="flex text-muted">
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={20} />
        </Link>
        <h1
          className="m-0 min-w-0 flex-1 truncate text-start font-mono text-lg font-semibold text-heading"
          dir="ltr"
        >
          {job.id}
        </h1>
        <JobStatusChip status={status.key} />
        <PriorityBadge value={job.pr} label={t(job.pr)} />
      </div>
      <p className="m-0 px-4 pt-3 text-xs font-semibold text-muted">{t(stageLabel)}</p>

      <div className="flex flex-col gap-3 p-4">
        <NextStep job={job} invoice={invoice} />
        <Card dense className="flex items-center gap-3">
          <Avatar name={job.cust} size={40} />
          <div className="min-w-0">
            <p className="m-0 truncate text-sm font-bold text-heading">{job.cust}</p>
            <p className="m-0 mt-0.5 flex min-w-0 items-center gap-2 text-xs text-muted">
              <span className="truncate">{job.veh}</span>
              {vehicle?.plate ? <PlateTag plate={vehicle.plate} /> : null}
              {/* The board's phone layout drops the odometer; the reading is
                  real check-in data, so it rides the vehicle line rather than
                  being lost with the cell the board never drew. */}
              {job.odometerKm !== null && job.odometerKm !== undefined ? (
                <span dir="ltr" className="font-mono">{formatKm(job.odometerKm)}</span>
              ) : null}
            </p>
          </div>
        </Card>

        {/* The board's two quick stats, now both real: the creation stamp and
            CC-08's live finish estimate. */}
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t('Check-In')} value={<CreatedAt value={job._createdAt} short />} />
          <Stat label={t('Est. Completion')} value={<Eta job={job} short />} />
        </div>

        <Card dense className="flex items-center gap-3">
          {technicianName ? (
            <>
              <Avatar name={technicianName} size={32} />
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-sm font-semibold text-heading">{technicianName}</p>
                <p className="m-0 mt-0.5 text-xs text-muted">{t('Assigned Technician')}</p>
              </div>
              {technician?.rating ? (
                <span className="font-mono text-xs font-semibold text-blue-ink" dir="ltr">
                  ★ {technician.rating}
                </span>
              ) : null}
            </>
          ) : (
            <p className="m-0 text-xs text-muted">{t('No technician assigned yet')}</p>
          )}
        </Card>

        {/* CC-03: the same offer the desktop panel shows, under the name. */}
        <AssignmentOfferPanel jobRef={job._id ?? job.id} />
        <AssignTechnicianControl job={job} currentName={technicianName} />

        <ServicesPanel job={job} />
        {denied.invoices ? (
          <Panel icon="Package" title={partsTitle.both}>
            <PanelNoAccess />
          </Panel>
        ) : (
          <PartsPanel lines={lines} loading={linesLoading} invoice={invoice} />
        )}
        <PartWarrantyPanel jobCardId={job._id} lines={lines} />
        <CostSummary invoice={invoice} job={job} denied={denied.invoices} />

        {hideContact || !customer ? null : (
          <Card dense className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">{t('Phone')}</span>
            <a
              href={`tel:${customer.phone.replace(/\s/g, '')}`}
              dir="ltr"
              className="inline-flex min-h-11 items-center font-mono text-sm font-semibold text-link"
            >
              {customer.phone}
            </a>
          </Card>
        )}
        <div className="sticky bottom-0 z-sticky -mx-4 -mb-4 mt-2 flex items-center justify-end gap-2 border-t border-border bg-card/95 px-4 py-2 pb-[calc(.5rem+env(safe-area-inset-bottom))] backdrop-blur">
          {actions}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ panels */

function CustomerPanel({
  job,
  customer,
  vehicle,
  hideContact,
}: {
  job: JobRow
  customer?: CustomerRow
  vehicle?: VehicleRow
  hideContact: boolean
}) {
  const { t } = usePreferences()
  const title = useBiLabel('Customer & Vehicle')
  const contact = [customer?.phone, customer?.email].filter(Boolean).join(' · ')

  return (
    <Panel icon="User" title={title.both}>
      <div className="flex items-center gap-3 rounded-lg border border-border bg-inset p-3">
        <Avatar name={job.cust} size={40} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-heading">{job.cust}</p>
          {hideContact ? (
            <p className="mt-0.5 text-xs text-muted" title={t('Hidden for your role')}>
              —
            </p>
          ) : (
            <p className="mt-0.5 truncate text-xs text-muted" dir="ltr">
              {contact || '—'}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Cell label={t('Vehicle')} value={job.veh} />
        <Cell label={t('Plate')} value={vehicle?.plate ? <PlateTag plate={vehicle.plate} /> : NOT_RECORDED} />
        {/* The card's own check-in reading first; the vehicle record's latest
            known mileage only for a card opened before the reading was taken. */}
        <Cell
          label={t('Odometer Reading')}
          value={
            job.odometerKm !== null && job.odometerKm !== undefined
              ? formatKm(job.odometerKm)
              : (vehicle?.mileage ?? NOT_RECORDED)
          }
          code
        />
        {/* The design's fourth cell is Fuel Level. Check-In captures it, no
            column stores it, and inventing "3/4" here would be exactly the
            fabricated data this rebuild exists to remove — so the cell carries
            the VIN, which the vehicle record really holds. */}
        <Cell label="VIN" value={vehicle?.vin ?? NOT_RECORDED} code />
      </div>
    </Panel>
  )
}

function AssignmentPanel({ job, technician }: { job: JobRow; technician?: TechnicianRow }) {
  const { t } = usePreferences()
  /* The technician's name comes off the card itself, so a role that may read
   * the card but not the technician roster still sees who is working on it. */
  const technicianName = job.assignedTechName ?? technician?.name
  const title = useBiLabel('Assignment & Schedule')
  const titleId = useId()

  return (
    /* Inside the hero, under the figure that names the technician: the board
     * draws no assignment section of its own, so this is a labelled region
     * rather than a seventh headed card. */
    <section aria-labelledby={titleId} className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-4">
      <p id={titleId} className="m-0 text-xs font-semibold text-muted">{title.both}</p>
      {technicianName ? (
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-inset p-3">
          <Avatar name={technicianName} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-heading">{technicianName}</p>
            <p className="m-0 mt-0.5 text-xs text-muted">
              {technician?.specialty || t('Lead Technician')}
            </p>
          </div>
          {technician?.rating ? (
            <span className="font-mono text-xs font-semibold text-blue-ink" dir="ltr">
              ★ {technician.rating}
            </span>
          ) : null}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-inset p-3">
          <EmptyState
            icon="Users"
            title={t('No technician assigned yet')}
            description={t('Assign one from the technician schedule.')}
          />
        </div>
      )}

      {/* CC-03: the offer behind the name above — accepted, rejected, or
          waiting on an answer the office owes the technician. */}
      <AssignmentOfferPanel jobRef={job._id ?? job.id} />

      <AssignTechnicianControl job={job} currentName={technicianName} />

      <div className="grid grid-cols-2 gap-2.5">
        {/* Check-In Time is the record's own creation stamp. Est. Completion is
            CC-08's live `etaAt`, server-owned and withdrawn while `etaPaused`
            is true. The design's other two cells — Service Advisor and Bay —
            still have no column in `job_cards`; service and priority are what
            the record does carry. */}
        <Cell label={t('Check-In Time')} value={<CreatedAt value={job._createdAt} />} />
        <Cell label={t('Est. Completion')} value={<Eta job={job} />} />
        <Cell
          label={t('Service')}
          value={<ServiceBadge value={job.svc} label={t(job.svc.replace(/_/g, ' '))} />}
        />
        <Cell
          label={t('Priority')}
          value={<PriorityBadge value={job.pr} label={t(job.pr)} />}
        />
      </div>

      <PromisedTimeControl job={job} />
    </section>
  )
}

/** The job's service line, with its position on the rail read as its state.
 *
 *  A job card carries exactly one service in this schema, so this is one row —
 *  the prototype's three were three different jobs' worth of work drawn onto
 *  one card. */
function ServicesPanel({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const title = useBiLabel('Services')
  /* The status is the shared one — the board status the dashboard and the job
   * queue count — and the stage is the gate the card is on. This panel used
   * to derive a status of its own from the rail position, which made one
   * card read "In Progress" on its pill and "Pending" here, two centimetres
   * apart (SAL-08).
   *
   * The stage is shown only when the row records one: a row that records no
   * stage has recorded none, and saying "Check-In" beside a card the board
   * calls "In Progress" would be a claim the record does not make. */
  const stage = isJobStage(job.stage) ? job.stage : null
  const status = jobStatusFor(job)

  return (
    <Panel icon="Wrench" title={title.both}>
      <div className="flex items-center gap-2.5 py-2.5">
        <span className="flex flex-shrink-0 rounded-lg bg-blue-tint p-1.5 text-blue-ink">
          <Icon name="Wrench" size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-body">
            {t(job.svc.replace(/_/g, ' '))}
          </p>
          {stage ? (
            <p className="m-0 mt-0.5 text-xs text-muted">{t(railLabelFor(stage))}</p>
          ) : null}
        </div>
        <JobStatusChip status={status.key} />
      </div>
    </Panel>
  )
}

/** Parts consumed, read from the job's invoice lines — the only place the API
 *  records what a job actually used. */
function PartsPanel({
  lines,
  loading,
  invoice,
}: {
  lines: readonly LineRow[]
  loading: boolean
  invoice?: InvoiceRow
}) {
  const { t } = usePreferences()
  const title = useBiLabel('Parts')
  const parts = lines.filter((line) => line.kind === 'part')

  return (
    <Panel icon="Package" title={title.both}>
      {loading ? (
        <Loading inline label="Loading parts..." />
      ) : parts.length === 0 ? (
        <EmptyState
          icon="Package"
          title={t('No parts recorded')}
          description={
            invoice
              ? t('This job card has an invoice, but no part lines on it yet.')
              : t('Parts appear here once they are billed to this job card.')
          }
        />
      ) : (
        <ul className="flex list-none flex-col p-0">
          {parts.map((line, index) => (
            <li
              key={line._id ?? `${line.part}-${index}`}
              className="flex items-center gap-2.5 border-b border-border py-2 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-body">{line.desc}</p>
                {line.part ? (
                  <p className="m-0 mt-0.5 font-mono text-xs text-muted" dir="ltr">
                    {line.part}
                  </p>
                ) : null}
              </div>
              <span className="flex-shrink-0 font-mono text-xs text-muted" dir="ltr">
                ×{line.qty}
              </span>
              <Money sar={line.unit} className="flex-shrink-0 text-[13px] font-semibold text-heading" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** The money, exactly as the server computed it.
 *
 *  The design splits the total into parts and labour. Deriving that split in
 *  the browser would be a frontend financial calculation, which Part 5b forbids
 *  — `invoices` exposes subtotal, tax and total, so those are the three rows. */
function CostSummary({
  invoice,
  job,
  className,
  heading,
  denied = false,
}: {
  invoice?: InvoiceRow
  /** The card the totals belong to, so an uninvoiced one can offer the draft
   *  that raises its invoice (P0-3). */
  job?: JobRow
  className?: string
  /** The desktop board titles this card «الملخص المالي · Totals»; the
   *  heading stays when there is no invoice, so the region says what it is
   *  and that it is empty rather than vanishing. */
  heading?: boolean
  /** The role may not read the invoice these totals come from. */
  denied?: boolean
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const title = heading ? (
    <h2 className="m-0 font-display text-title-md text-heading">{t('Totals')}</h2>
  ) : null

  /* The role may not read the invoice these totals come from. Saying "not
   * invoiced yet" would be a claim about the card that was never made. */
  if (denied) {
    return (
      <Card className={cn('flex flex-col gap-2 p-5', className)}>
        {title}
        <PanelNoAccess />
      </Card>
    )
  }

  if (!invoice) {
    return (
      <Card className={cn('flex flex-col gap-2 p-5', className)}>
        {title}
        <EmptyState
          icon="Receipt"
          title={t('Not invoiced yet')}
          description={t('Totals appear once this job card is invoiced.')}
          /* P0-3: the offer «/job-detail» already carries, on the screen the
           *  app actually opens. Every job-card link in the product lands
           *  here — the Repair tab, the floor board, the QC queue, the
           *  invoice's own back-link — so without it there is no way to
           *  raise an invoice from a job card at all. Offered only to a role
           *  the server will accept; the draft itself refuses with the
           *  DF-002 message until the card reaches delivery. */
          action={
            can('invoices', 'c') && job ? (
              <Button
                size="sm"
                onClick={() =>
                  navigate(`/invoice-create?job=${encodeURIComponent(job.id ?? job._id ?? '')}`)
                }
              >
                {t('Create invoice')}
              </Button>
            ) : undefined
          }
        />
      </Card>
    )
  }

  return (
    <Card className={cn('flex flex-col gap-2 p-5', className)}>
      {title}
      <SummaryRow label={t('Subtotal')} halalas={invoice.subtotalHalalas} />
      <SummaryRow label={t('VAT (15%)')} halalas={invoice.taxHalalas} />
      <div className="h-px bg-border" />
      <div className="flex items-center justify-between gap-3 text-xl font-bold text-heading">
        <span>{t('Grand Total')}</span>
        <Money sar={halalas(invoice.totalHalalas)} className="font-semibold" />
      </div>
      <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-muted">
        {t('Invoice')} <MonoId id={invoice.id} to={`/invoice-detail?id=${encodeURIComponent(invoice.id)}`} />
        <StatusChip tone={toneOf(invoice.status)}>{t(invoice.status)}</StatusChip>
      </p>
    </Card>
  )
}

/* ------------------------------------------------------------------ pieces */

/** Halalas on the wire, SAR at the boundary — never the other way round. */
function halalas(value: number | undefined): number {
  return (value ?? 0) / 100
}

const NOT_RECORDED = '—'

/** `42180` → `42,180 km` — the same shape the vehicle record's `mileage` string
 *  already has, so the two readings sit in the same cell without a seam. */
function formatKm(value: number): string {
  return `${value.toLocaleString('en-US')} km`
}

function Cell({
  label,
  value,
  code,
}: {
  label: string
  value: React.ReactNode
  code?: boolean
}) {
  return (
    <div className="min-w-0">
      <span className="text-xs text-muted">{label}</span>
      <p
        dir={code ? 'ltr' : undefined}
        className={cn(
          'm-0 mt-0.5 truncate font-semibold text-heading',
          code ? 'font-mono text-sm' : 'text-sm'
        )}
      >
        {value}
      </p>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card dense>
      <span className="text-xs text-muted">{label}</span>
      <p className="m-0 mt-0.5 truncate text-sm font-semibold text-heading">{value}</p>
    </Card>
  )
}


/** An ISO stamp from the API, or an em dash when the row has none — which is
 *  every fixture row, because the design bundle has no timestamps. */
function CreatedAt({ value, short }: { value?: string; short?: boolean }) {
  const { language } = usePreferences()
  if (!value) return <>{NOT_RECORDED}</>
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return <>{NOT_RECORDED}</>
  return <span>{formatDate(date, language, short ? SHORT_STAMP : DATE_TIME)}</span>
}

/* In the reader's language. The server's own `dateUS` strings reach Arabic
 * through `t()`, which re-renders them the same way, so one record still reads
 * one way whichever endpoint served it. */
const SHORT_STAMP: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }

/** CC-08's live finish estimate — the board's one blue figure. While
 *  `etaPaused` is true the timer is stopped and the server withdraws the
 *  estimate, so the cell says the work is paused rather than showing a time
 *  that stopped being true; no `etaAt` yet is an em dash, not a guess. */
function Eta({ job, short }: { job: JobRow; short?: boolean }) {
  const { t } = usePreferences()
  if (job.etaPaused) return <>{t('Paused')}</>
  if (!job.etaAt) return <>{NOT_RECORDED}</>
  return (
    <span className="font-semibold text-salis-blue">
      <CreatedAt value={job.etaAt} short={short} />
    </span>
  )
}

/* ------------------------------------------------------------------- types */

interface SharedProps {
  job: JobRow
  customer?: CustomerRow
  vehicle?: VehicleRow
  technician?: TechnicianRow
  invoice?: InvoiceRow
  lines: readonly LineRow[]
  linesLoading: boolean
  hideContact: boolean
  /** The canonical board status, read once by the shared rule (SAL-08) and
   *  shown by both layouts — so the phone and the desktop cannot disagree. */
  status: JobStatusSummary
  actions: React.ReactNode
}

/** `customers`/`vehicles`/`technicians`/`invoices` now carry the columns the
 *  design fixtures never had directly on `Repository` (F-020); `invoiceId` on
 *  a line is the one survivor here, since `invoiceLines` has no per-entity
 *  extras declared there yet. */
type CustomerRow = RowOf<'customers'>
type VehicleRow = RowOf<'vehicles'>
type TechnicianRow = RowOf<'technicians'>
type InvoiceRow = RowOf<'invoices'>
type LineRow = RowOf<'invoiceLines'> & { invoiceId?: string }
