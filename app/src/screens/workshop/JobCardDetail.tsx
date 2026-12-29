import { useId, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { rules, type JobPartRequestRow } from '@contract'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Card } from '@/components/ui/Card'
import { Panel } from '@/components/ui/FieldGrid'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { PriorityBadge, ServiceBadge } from '@/components/ui/Badge'
import { useBiLabel } from '@/components/ui/BiLabel'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { PlateTag } from '@/components/ui/PlateTag'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useEntity, useRecord } from '@/data/useCollection'
import { useBayBoard } from '@/screens/workshop-ops/useWorkshopOps'
import { isLive } from '@/data/repository'
import { CloseJobCardButton } from './CloseJobCard'
import { isJobStage, railIndexFor, railLabelFor, jobStatusFor, nextStageOf, stageScreenFor, type JobRow, type JobStatusSummary } from './stages'
import { useJobStage } from './useJobStage'
import { AdvanceButton, JobCardMenu } from './JobCardHeaderActions'
import { JobCardForm } from './JobCardForm'
import { EDIT_PARAM, UnlinkedNotice } from './UnlinkedVehicle'
import { ChosenJob } from './ChosenJob'
import { StageNotice } from './StageNotice'
import { jobCancellable } from './job-delete'
import { CancelledNotice } from './JobCancellation'
import { ComplaintPanel } from './ComplaintPanel'
import { StageGap } from './StageGap'
import { isAccessRefusal } from './job-card-access'
import { PartWarrantyPanel } from './PartWarrantyPanel'
import { PromisedTimeControl } from './PromisedTime'
import { fetchWorkLines, type JobWorkLine, type JobWorkLines } from './api'
import { useIssuedParts } from './issued-parts'
import {
  ActivityCard,
  Cell,
  CustomerPanel,
  EvidencePanel,
  ExpectedDone,
  Figure,
  NOT_RECORDED,
  SuggestionCallout,
  WorkItemsPanel,
  odometerOf,
  openSuggestions,
  type CustomerRow,
  type EstimateRow,
  type FindingRow,
  type InvoiceRow,
  type LineRow,
  type PanelRead,
  type TechnicianRow,
  type VehicleRow,
} from './job-card-detail-parts'
import { CostSummary, PartsPanel } from './job-card-money'
/* ── CC-03: who the job was offered to, and what they answered ── */
import { AssignmentOfferPanel } from './AssignmentOffer'
import { AssignTechnicianControl } from './AssignTechnician'
import { JobCardGuides } from './JobCardGuides'
import { JobCardNotes } from './JobCardNotes'
/* ── end CC-03 ── */

/** The invoice states that bill nothing, as the contract's
 *  `JOB_TOTAL_DEAD_INVOICE_STATUSES` lists them. */
const DEAD_INVOICES: readonly string[] = ['cancelled', 'rejected']

/** A query's answer as a panel shows it: refused, failed with a way to ask
 *  again, or still loading. */
function readOf(
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown },
  granted: boolean,
): PanelRead {
  const refused = isAccessRefusal(query.error)
  return {
    loading: query.isLoading,
    denied: !granted || refused,
    failure:
      query.isError && !refused
        ? { message: (query.error as Error | null)?.message, retry: () => void query.refetch() }
        : null,
  }
}

/** The job card as one record: who, what vehicle, which stage, what it costs.
 *
 *  `JobCardDetail.dc.html` and `JobCardDetail.Mobile.dc.html` are two different
 *  layouts, not one layout at two widths — the phone drops the sidebar for a
 *  56px bar, turns the six-step rail into a horizontally scrolling strip of
 *  16px dots, and stacks every panel into a single column. Both are here.
 *
 *  **Every figure is the API's.** The bay is read off the bay board, the
 *  parts/labour split is the server's (`GET /job-totals/:id`), and the finish
 *  time is CC-08's `etaAt`. A panel with nothing to show says so, and one whose
 *  read was refused or failed says that instead: an empty list is a fact about
 *  this job card. What the boards draw and this does not — hours per item, a
 *  third item state — is in
 *  `project-control/design-port/WAVE-0.md` with the reason.
 */
export function JobCardDetail() {
  return (
    <ChosenJob screen="repair">
      <JobCardForJob />
    </ChosenJob>
  )
}

function JobCardForJob() {
  const { t, language } = usePreferences()
  const { can, fieldHidden, role } = useSession()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [params, setParams] = useSearchParams()
  const stageController = useJobStage()
  /* Editing the card's own fields — the grant the retired job screen offered
   * (`jobcards:e`). The form is the same one the board opens for a new card,
   * so a card is written the same way wherever it is written from. */
  const [editing, setEditing] = useState(params.has(EDIT_PARAM))
  const closeForm = () => {
    setEditing(false)
    if (params.has(EDIT_PARAM)) setParams((now) => (now.delete(EDIT_PARAM), now), { replace: true })
  }

  /* Fetched by the id the link carries — the server resolves the job's code
   * (`JOB…`) or its ULID. Never found in `useCollection('jobs')`, which is
   * page 1 of 25: a job card past it was "not found" after a reload
   * (DEF-002). With no id `ChosenJob` offers the cards; only the demo build
   * shows its first card (API-043). */
  const requested = params.get('id')
  const jobs = useRecord('jobs', requested, { orFirst: !isLive })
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
    { enabled: mayReadInvoices && Boolean(job?._id) }
  )
  /* The invoice that bills the card. A cancelled or rejected one does not. */
  const invoice = ((invoices.data ?? []) as readonly InvoiceRow[]).find((row) => !DEAD_INVOICES.includes(row.status))
  const lines = useCollection(
    'invoiceLines',
    { filter: { invoiceId: invoice?._id ?? '' } },
    { enabled: mayReadInvoices && Boolean(invoice?._id) }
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
    enabled: isLive && Boolean(jobRef) && mayReadWorkLines,
    retry: false,
  })
  const workRows = workLines.data?.rows ?? []
  /* The card's approved estimate: the newest, as a changed quote is a new
   * estimate rather than an edit of the approved one. */
  const estimates = useCollection(
    'estimates',
    { filter: { jobCardId: job?._id ?? '' }, sort: 'createdAt:desc' },
    { enabled: Boolean(job?._id) && mayReadEstimates }
  )
  const approvedEstimate = ((estimates.data ?? []) as readonly EstimateRow[]).find((row) => row.status === 'approved')
  /* What was quoted and nobody has approved yet: shown apart from the total. */
  const openQuotes = ((estimates.data ?? []) as readonly EstimateRow[]).filter(
    (row) => row.status === 'draft' || row.status === 'sent',
  )

  /* What the inspection found and nobody has offered yet. Past delivery there
   * is no estimate left to add it to. */
  const findings = useCollection(
    'inspectionFindings',
    { filter: { jobCardId: job?._id ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(job?._id) }
  )

  /* Which bay holds the card, from the bay board — the one read that derives
   * it, so this card and the board cannot disagree. */
  const bays = useBayBoard()

  /* What each panel shows in place of its content: the client's grant, the
   * server's refusal if it sent one, or a failed read with a retry. A card
   * with no approved estimate has no work lines, and the server says so with a
   * 404: an answer, not a failure. */
  const noWorkLines = (workLines.error as { code?: string } | null)?.code === 'not_found'
  const workRead: PanelRead = noWorkLines ? { loading: false } : readOf(workLines, mayReadWorkLines)
  const invoiceRead = readOf(invoices, mayReadInvoices)
  /* The parts this card consumed: the requests the storekeeper issued to the
   * workshop for it (4.2.2). `jobcards:v` is the server's whole gate, so a
   * technician who may not read the invoice still sees what was handed over.
   * A build with no API has nothing to ask, and says it has none. */
  const issuedParts = useIssuedParts(job?._id)
  const issuedRows = issuedParts.data?.rows ?? []
  const partsRead: PanelRead = isLive ? readOf(issuedParts, true) : { loading: issuedParts.isLoading }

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
  const cancelled = job.st === 'cancelled'
  const next = cancelled ? undefined : nextStageOf(job.stage)
  /* Nothing on a cancelled card can be saved, so its panels read as they do
   * when no card was chosen. */
  const chosen = stageController.chosen && !cancelled
  /* Both halves of the same question, asked of the move this card is actually
   * due: whether to draw the action at all, and whether it is live.
   * `jobcards:e` alone hid it from the front desk even for `checkin →
   * inspection`, the one move the matrix and the server do give them (P1-5). */
  const advance = (secondary: boolean) => (
    <AdvanceButton
      next={next}
      canAdvance={stageController.mayAdvanceTo(next)}
      mayAdvance={stageController.mayAdvance}
      busy={stageController.status === 'saving'}
      secondary={secondary}
      onAdvance={() => {
        if (next) void stageController.advance(next)
      }}
    />
  )
  /* The one Edit action both layouts draw; a role without `jobcards:e` is
   * offered no button the server would refuse. */
  const mayEdit = !cancelled && can('jobcards', 'e')
  const editAction = mayEdit ? (
    <Button variant="secondary" size="md" icon="Pencil" onClick={() => setEditing(true)}>
      {t('Edit')}
    </Button>
  ) : null
  /* What the next stage still needs, from the two gates that count records.
   * Nothing is claimed about the inspection until its findings have loaded. */
  const missing =
    !chosen || !isLive
      ? []
      : job.stage === 'checkin'
        ? rules.missingCheckInItems(job)
        : job.stage === 'inspection' && findings.data && !findings.isError
          ? rules.missingInspectionPoints(findings.data as readonly FindingRow[])
          : []
  const gap = next ? <StageGap stage={stageController} to={next} missing={missing} /> : null
  const cardForm = <JobCardForm open={editing && mayEdit} onClose={closeForm} job={job} />

  const shared: SharedProps = {
    job,
    customer,
    vehicle,
    technician,
    invoice,
    invoiceRead,
    estimate: approvedEstimate,
    quotes: openQuotes,
    lines: (lines.data ?? []) as readonly LineRow[],
    issuedParts: issuedRows,
    partsRead,
    workRows,
    workRead,
    suggestions: (
      job.stage === 'invoiced' || job.stage === 'closed' || !findings.data || findings.isError ? null : (
        <SuggestionCallout findings={openSuggestions(findings.data as readonly FindingRow[])} job={job} />
      )
    ),
    bay: bayOf(job, bays, language, t),
    hideContact,
    status,
    chosen,
    /* A refused or failed move stays on the page, and a card nobody chose says
     * so; the rest of what `StageNotice` can say this screen already shows. */
    notice: cancelled ? (
      <CancelledNotice job={job} />
    ) : (
      <UnlinkedNotice job={job} onLink={() => setEditing(true)}>
        {stageController.error || !chosen ? <StageNotice stage={stageController} /> : null}
      </UnlinkedNotice>
    ),
    gap,
    /* The secondary actions the board draws beside the primary one. Each opens
     * the screen that does the work, for the roles the server lets do it. */
    messageCustomer:
      isLive && chosen && job.customerId && can('callcenter', 'v') && can('crm', 'v') && can('crm', 'c')
        ? {
            label: t('Update customer'),
            icon: 'MessageSquare',
            onClick: () => void navigate(`/inbox/${encodeURIComponent(`portal:${job.customerId}`)}`),
          }
        : undefined,
    /* Asking for a part is the technician's act (GL-05): the server takes the
     * request from the technician the card is assigned to. */
    requestParts:
      isLive && chosen && role === 'technician' && job._id && PARTS_OPEN.includes(status.key) ? (
        <Button
          variant="secondary"
          icon="Package"
          onClick={() => navigate(`/technician-portal-parts?job=${encodeURIComponent(job._id ?? '')}`)}
        >
          {t('Request parts')}
        </Button>
      ) : null,
    advance,
    editAction,
    cardForm,
    /* Never on a card at quality check or later: the shared rule's stages, so
     * the menu does not offer what would be refused. */
    menu: (
      <JobCardMenu
        job={job}
        mayCancel={
          chosen && can(rules.JOB_CANCEL_GRANT.module, rules.JOB_CANCEL_GRANT.action) && jobCancellable(job)
        }
      />
    ),
    /* While the move itself is on offer it is the primary, and the link to the
     * stage's screen steps back. */
    stepSecondary: stageController.mayAdvance,
  }

  if (isMobile) return <MobileLayout {...shared} stageLabel={stageLabel} />

  const plate = job.plate ?? vehicle?.plate
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Breadcrumbs
          separator="slash"
          items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Job Cards', to: '/job-cards' }, { label: job.id, code: true }]}
        />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h1
              className="m-0 self-start font-mono text-2xl font-semibold leading-8 text-heading desktop:text-[34px] desktop:leading-[40px]"
              dir="ltr"
            >
              {job.id}
            </h1>
            <p className="m-0 flex flex-wrap items-center gap-2 text-[15px] leading-6 text-muted">
              <span className="font-semibold text-heading">{job.cust}</span>
              <span aria-hidden="true">·</span>
              <span>{job.veh}</span>
              {plate ? <PlateTag plate={plate} /> : null}
              <span aria-hidden="true">·</span>
              <span>
                {t('Created')}: <CreatedAt value={job._createdAt} />
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <JobStatusChip status={status} />
            <PriorityBadge value={job.pr} label={`${t(job.pr)} ${t('Priority')}`} />
            <ServiceBadge value={job.svc} label={t(job.svc.replace(/_/g, ' '))} />
            {shared.messageCustomer ? (
              <Button variant="secondary" icon={shared.messageCustomer.icon} onClick={shared.messageCustomer.onClick}>
                {shared.messageCustomer.label}
              </Button>
            ) : null}
            {shared.requestParts}
            {shared.editAction}
            {advance(false)}
            {shared.menu}
          </div>
        </div>
      </div>

      {shared.notice}
      {shared.gap}

      {/* The board's hero figures. Its fourth cell is «Tech · Bay»: the bay
        * sits under the technician when the card holds one. The technician is
        * assigned from here, beside the cell that names them. */}
      <Card className="flex flex-col gap-5 p-6">
        <dl className="m-0 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Figure label={t('Plate')} value={plate} code />
          <Figure label={t('VIN')} value={vehicle?.vin} code className="lg:col-span-2" />
          <Figure label={t('Odometer')} value={odometerOf(job, vehicle)} code />
          <Figure
            label={t('Technician')}
            value={technicianName}
            hint={shared.bay?.held ? `${t('Service bay')}: ${shared.bay.label}` : technician?.specialty}
          />
          <ExpectedDone job={job} />
        </dl>
        <AssignmentPanel job={job} technician={technician} bay={shared.bay} chosen={chosen} />
      </Card>

      <WorkflowStepper current={stageLabel} />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <NextStep job={job} invoice={invoice} chosen={chosen} secondary={shared.stepSecondary} />
          <ComplaintPanel complaint={job.complaint} reportedIssues={job.reportedIssues} />
          <WorkItemsPanel rows={workRows} read={workRead} />
          {chosen ? <JobCardGuides jobRef={job._id ?? job.id} /> : null}
          {shared.suggestions}
          <JobCardNotes job={job} rows={workRows} read={workRead} readOnly={!chosen} />
          <PartsPanel parts={issuedRows} read={partsRead} />
          {/* The replaced parts' warranties belong to the Parts section above:
            * a sub-heading, so the page keeps the board's six sections. */}
          {chosen ? <PartWarrantyPanel jobCardId={job._id} lines={shared.lines} closed={job.stage === 'closed'} headingLevel={3} /> : null}
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6" aria-label={t('Summary')}>
          <CustomerPanel job={job} customer={customer} vehicle={vehicle} estimate={approvedEstimate} hideContact={hideContact} />
          <CostSummary invoice={invoice} invoiceRead={invoiceRead} quotes={openQuotes} job={job} heading />
          <ActivityCard job={job} rows={workRows} estimate={approvedEstimate} />
          <EvidencePanel jobCardId={job._id ?? job.id} />
        </aside>
      </div>
      {shared.cardForm}
    </div>
  )
}

/** The board statuses a part can still be asked for on (`part-requests`). */
const PARTS_OPEN: readonly string[] = ['pending', 'in_progress']

/** The bay the card holds, in words; null in a build with no bay board. A
 *  board that failed to load is said, never shown as "no bay". */
interface BayFact {
  held: boolean
  label: string
}

function bayOf(
  job: JobRow,
  board: ReturnType<typeof useBayBoard>,
  language: string,
  t: (key: string) => string,
): BayFact | null {
  if (!isLive || board.isLoading || isAccessRefusal(board.error)) return null
  if (!board.data) return { held: false, label: t('The bays could not be loaded.') }
  const bay = board.data.bays.find((entry) => entry.job && (entry.job.id === job._id || entry.job.code === job.id))
  if (!bay) return { held: false, label: t('No bay') }
  return { held: true, label: `${bay.code} · ${language === 'ar' && bay.nameAr ? bay.nameAr : bay.name}` }
}

/** A job's status as the design's chip: tone by meaning, text translated. */
function JobStatusChip({ status }: { status: JobStatusSummary }) {
  const { t } = usePreferences()
  return <StatusChip tone={toneOf(status.key)}>{t(status.label)}</StatusChip>
}

/* --------------------------------------------------------------- next step */

/** Where the card goes from here: the stage screen that holds this stage's
 *  work, opened on this card. The move itself happens there, through the
 *  server, so nothing on this screen changes the stage. Past delivery there is
 *  no stage screen: an invoiced card opens its invoice, and a closed one says
 *  it is closed. */
function NextStep({
  job,
  invoice,
  chosen,
  secondary,
  message,
  children,
}: {
  job: JobRow
  invoice?: InvoiceRow
  chosen: boolean
  /** Drawn beside the move itself, which is then the page's primary. */
  secondary?: boolean
  /** The bottom bar's message button, on a phone. */
  message?: MessageAction
  children?: ReactNode
}) {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { canScreen } = useSession()
  const step = stageScreenFor(job, canScreen)

  let body: ReactNode
  if (job.st === 'cancelled') {
    body = <p className="m-0 text-[13px] text-muted">{t('This job card was cancelled.')}</p>
  } else if (step) {
    const go = (
      <Button variant={secondary && !isMobile ? 'secondary' : 'primary'} size={isMobile ? 'lg' : 'md'} className={isMobile ? 'flex-1' : undefined} onClick={() => navigate(step.href)}>
        {t(step.action)}
        <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} />
      </Button>
    )
    // On a phone the screen's one primary sits in the bottom action bar
    // (master §10); the card keeps naming the step it leads to.
    body = isMobile ? <BottomActionBar secondary={message}>{go}</BottomActionBar> : go
  } else if (stageScreenFor(job)) {
    body = <p className="m-0 text-[13px] text-muted">{t('This step is done by another role.')}</p>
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
        {chosen ? <CloseJobCardButton job={job} /> : null}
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
      {children}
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
  invoiceRead,
  estimate,
  quotes,
  lines,
  issuedParts,
  partsRead,
  workRows,
  workRead,
  suggestions,
  bay,
  hideContact,
  stageLabel,
  status,
  chosen,
  notice,
  gap,
  messageCustomer,
  requestParts,
  advance,
  editAction,
  cardForm,
  menu,
}: SharedProps & { stageLabel: string }) {
  const { t, rtl } = usePreferences()
  const { canScreen } = useSession()
  const plate = job.plate ?? vehicle?.plate
  const odometer = odometerOf(job, vehicle)
  /* The technician's name comes off the card itself, so a role that may read
   * the card but not the technician roster still sees who is working on it. */
  const technicianName = job.assignedTechName ?? technician?.name

  return (
    <div className="-mx-4 -my-4 flex flex-col">
      <StageProgressBar current={railIndexFor(job.stage) + 1} className="border-b border-border bg-card" />
      <div className="flex items-center gap-2.5 border-b border-border bg-card px-4 py-3">
        <Link to="/job-cards" aria-label={t('Back to Job Cards')} className="-ms-3 flex min-h-11 min-w-11 items-center justify-center text-muted">
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={20} />
        </Link>
        <h1
          className="m-0 me-auto min-w-0 truncate font-mono text-lg font-semibold text-heading"
          dir="ltr"
        >
          {job.id}
        </h1>
        <JobStatusChip status={status} />
        {menu}
      </div>
      <p className="m-0 flex items-center justify-between gap-2 px-4 pt-3 text-xs font-semibold text-muted">
        {t(stageLabel)}
        <PriorityBadge value={job.pr} label={`${t(job.pr)} ${t('Priority')}`} />
      </p>

      <div className="flex flex-col gap-3 p-4">
        {notice}
        {gap}
        {editAction}
        <NextStep job={job} invoice={invoice} chosen={chosen} message={messageCustomer}>
          {advance(true)}
        </NextStep>
        <ComplaintPanel complaint={job.complaint} reportedIssues={job.reportedIssues} />
        <Card dense className="flex items-center gap-3">
          <Avatar name={job.cust} size={40} />
          <div className="min-w-0">
            <p className="m-0 truncate text-sm font-bold text-heading">{job.cust}</p>
            <p className="m-0 mt-0.5 flex min-w-0 items-center gap-2 text-xs text-muted">
              <span className="truncate">{job.veh}</span>
              {plate ? <PlateTag plate={plate} /> : null}
              {odometer ? <span dir="ltr" className="font-mono">{odometer}</span> : null}
            </p>
            {vehicle?.vin ? (
              <p className="m-0 mt-0.5 text-xs text-muted">
                {t('VIN')} <span dir="ltr" className="font-mono">{vehicle.vin}</span>
              </p>
            ) : null}
          </div>
        </Card>

        {/* The board's two quick stats, now both real: the creation stamp and
            CC-08's live finish estimate. */}
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t('Check-In')} value={<CreatedAt value={job._createdAt} short />} />
          {job.promisedAt ? (
            <Stat
              label={t('Promised time')}
              value={<span className="text-salis-orange-ink"><CreatedAt value={job.promisedAt} short /></span>}
            />
          ) : (
            <Stat label={t('Est. Completion')} value={<Eta job={job} short />} />
          )}
        </div>

        <Card dense className="flex items-center gap-3">
          {technicianName ? (
            <>
              <Avatar name={technicianName} size={32} />
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-sm font-semibold text-heading">{technicianName}</p>
                <p className="m-0 mt-0.5 text-xs text-muted">
                  {bay?.held ? `${t('Service bay')}: ${bay.label}` : t('Assigned Technician')}
                </p>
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

        {/* The board's second section, ahead of the controls. */}
        <WorkItemsPanel rows={workRows} read={workRead} />
        {chosen ? <JobCardGuides jobRef={job._id ?? job.id} /> : null}
        {suggestions}
        <JobCardNotes job={job} rows={workRows} read={workRead} readOnly={!chosen} />

        {chosen ? (
          <>
            {/* CC-03: the same offer the desktop panel shows, under the name. */}
            <AssignmentOfferPanel jobRef={job._id ?? job.id} />
            <AssignTechnicianControl job={job} currentName={technicianName} headingLevel={2} />
          </>
        ) : null}
        <PromisedTimeControl job={job} readOnly={!chosen} />

        <ServicesPanel job={job} />
        <PartsPanel parts={issuedParts} read={partsRead} />
        {chosen ? <PartWarrantyPanel jobCardId={job._id} lines={lines} closed={job.stage === 'closed'} /> : null}
        <CostSummary invoice={invoice} invoiceRead={invoiceRead} quotes={quotes} job={job} heading />
        <EvidencePanel jobCardId={job._id ?? job.id} />
        <CustomerPanel job={job} customer={customer} vehicle={vehicle} estimate={estimate} hideContact={hideContact} />
        {requestParts}
        {/* Past delivery there is no bottom bar to hold the message button. */}
        {messageCustomer && (job.st === 'cancelled' || !stageScreenFor(job, canScreen)) ? (
          <Button variant="secondary" icon={messageCustomer.icon} onClick={messageCustomer.onClick}>
            {messageCustomer.label}
          </Button>
        ) : null}
        {cardForm}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ panels */

function AssignmentPanel({
  job,
  technician,
  bay,
  chosen,
}: {
  job: JobRow
  technician?: TechnicianRow
  bay: BayFact | null
  chosen: boolean
}) {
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

      {chosen ? (
        <>
          {/* CC-03: the offer behind the name above — accepted, rejected, or
              waiting on an answer the office owes the technician. */}
          <AssignmentOfferPanel jobRef={job._id ?? job.id} />

          <AssignTechnicianControl job={job} currentName={technicianName} headingLevel={2} />
        </>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        {/* Check-In Time is the record's own creation stamp. Est. Completion is
            CC-08's live `etaAt`, server-owned and withdrawn while `etaPaused`
            is true. */}
        <Cell label={t('Check-In Time')} value={<CreatedAt value={job._createdAt} />} />
        <Cell label={t('Est. Completion')} value={<Eta job={job} />} />
        {bay ? <Cell label={t('Service bay')} value={bay.label} /> : null}
      </div>

      <PromisedTimeControl job={job} readOnly={!chosen} />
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
        <JobStatusChip status={status} />
      </div>
    </Panel>
  )
}

/* ------------------------------------------------------------------ pieces */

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
    <span className="font-semibold text-blue-ink">
      <CreatedAt value={job.etaAt} short={short} />
    </span>
  )
}

/* ------------------------------------------------------------------- types */

interface MessageAction {
  label: string
  icon: string
  onClick: () => void
}

interface SharedProps {
  job: JobRow
  customer?: CustomerRow
  vehicle?: VehicleRow
  technician?: TechnicianRow
  invoice?: InvoiceRow
  invoiceRead: PanelRead
  estimate?: EstimateRow
  /** Draft and sent estimates, quoted and not yet approved. */
  quotes: readonly EstimateRow[]
  lines: readonly LineRow[]
  /** The parts issued to the workshop for this card. */
  issuedParts: readonly JobPartRequestRow[]
  partsRead: PanelRead
  workRows: readonly JobWorkLine[]
  workRead: PanelRead
  suggestions: ReactNode
  bay: BayFact | null
  hideContact: boolean
  /** The canonical board status, read once by the shared rule (SAL-08) and
   *  shown by both layouts — so the phone and the desktop cannot disagree. */
  status: JobStatusSummary
  /** False when the screen was opened with no id: nothing may be saved. */
  chosen: boolean
  notice: ReactNode
  /** What the next stage still needs, or null. */
  gap: ReactNode
  messageCustomer?: MessageAction
  requestParts: ReactNode
  advance: (secondary: boolean) => ReactNode
  /** The Edit action when the role holds `jobcards:e`, else null. */
  editAction: ReactNode
  /** The edit form, mounted closed and opened by Edit. */
  cardForm: ReactNode
  menu: ReactNode
  stepSecondary: boolean
}
