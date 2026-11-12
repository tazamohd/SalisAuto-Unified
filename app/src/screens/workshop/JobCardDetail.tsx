import { Link, useSearchParams } from 'react-router'
import { DATE_TIME, formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { Card } from '@/components/ui/Card'
import { Panel } from '@/components/ui/FieldGrid'
import { Money, SummaryRow } from '@/components/ui/Money'
import { Avatar } from '@/components/ui/Avatar'
import { PriorityBadge, ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { BiLabel, useBiLabel } from '@/components/ui/BiLabel'
import { WORKSHOP_STAGES, WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useEntity, useRecord, type RowOf } from '@/data/useCollection'
import { isJobStage, railLabelFor, jobStatusFor, nextStageOf, type JobRow, type JobStatusSummary } from './stages'
import { useJobStage } from './useJobStage'
import { JobCardHeaderActions } from './JobCardHeaderActions'
import { PartWarrantyPanel } from './PartWarrantyPanel'
/* ── CC-03: who the job was offered to, and what they answered ── */
import { AssignmentOfferPanel } from './AssignmentOffer'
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
  const { t, rtl } = usePreferences()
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

  const hideContact = fieldHidden('Customer contact details')
  /* The board status — the coarse word the board shows — and the stage, the
   * gate the card is at. They are two facts about one card, and the shared
   * rule keeps them in step: a card at `repair` reads `in_progress` on the
   * board (SAL-08). The rail shows the stage the row records, and says
   * nothing about it when the row records none. */
  const stageLabel = railLabelFor(job.stage)
  const status = jobStatusFor(job)
  const next = nextStageOf(job.stage)
  const actions = (
    <JobCardHeaderActions
      job={job}
      next={next}
      canAdvance={can('jobcards', 'e')}
      mayAdvance={stageController.mayAdvance}
      mayDelete={can('jobcards', 'd')}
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

  if (isMobile) return <MobileLayout {...shared} stageLabel={stageLabel} />

  return (
    <div className="flex max-w-[1200px] animate-fade-up motion-reduce:animate-none flex-col gap-6">
      <div>
        <Link
          to="/job-cards"
          className="inline-flex items-center gap-1.5 font-action text-[13px] text-muted no-underline hover:no-underline"
        >
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={14} />
          {t('Back to Job Cards')}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div
              className="absolute inset-0 rounded-xl bg-salis-blue opacity-30 blur-lg"
              aria-hidden
            />
            <div className="relative flex rounded-xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
              <Icon name="ClipboardList" size={28} />
            </div>
          </div>
          <div>
            <h1 className="font-display text-[26px] font-black text-heading" dir="ltr">
              {job.id}
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              {t('Created')}: <CreatedAt value={job._createdAt} />
            </p>
          </div>
        </div>
        <span className="flex-1" />
        <StatusBadge value={status.key} label={t(status.label)} />
        <PriorityBadge value={job.pr} label={`${t(job.pr)} ${t('Priority')}`} />
        {actions}
      </div>

      <WorkflowStepper current={stageLabel} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CustomerPanel
          job={job}
          customer={customer}
          vehicle={vehicle}
          hideContact={hideContact}
        />
        <AssignmentPanel job={job} technician={technician} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ServicesPanel job={job} />
        <PartsPanel lines={shared.lines} loading={shared.linesLoading} invoice={invoice} />
      </div>

      <PartWarrantyPanel jobCardId={job._id} lines={shared.lines} />

      <div className="flex justify-end">
        <CostSummary invoice={invoice} className="w-full sm:w-[320px]" />
      </div>
    </div>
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
}: SharedProps & { stageLabel: string }) {
  const { t, rtl } = usePreferences()

  return (
    <div className="-mx-4 -my-4 flex flex-col">
      <div className="flex items-center gap-2.5 border-b border-border bg-sidebar px-4 py-3.5">
        <Link to="/job-cards" aria-label={t('Back to Job Cards')} className="flex text-muted">
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={20} />
        </Link>
        <h1
          className="min-w-0 flex-1 truncate font-display text-[17px] font-extrabold text-heading"
          dir="ltr"
        >
          {job.id}
        </h1>
        <StatusBadge value={status.key} label={t(status.label)} />
        <PriorityBadge value={job.pr} label={t(job.pr)} />
      </div>

      <MobileStageStrip current={stageLabel} />

      <div className="flex animate-fade-up motion-reduce:animate-none flex-col gap-3 p-4">
        <Card className="flex items-center gap-2.5 rounded-xl p-3.5">
          <Avatar name={job.cust} size={38} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-heading">{job.cust}</p>
            <p className="mt-px truncate text-[11px] text-muted">
              {job.veh}
              {vehicle ? ` · ${vehicle.plate}` : ''}
              {/* The board's phone layout drops the odometer; the reading is
                  real check-in data, so it rides the vehicle line rather than
                  being lost with the cell the board never drew. */}
              {job.odometerKm !== null && job.odometerKm !== undefined
                ? ` · ${formatKm(job.odometerKm)}`
                : ''}
            </p>
          </div>
        </Card>

        {/* The board's two quick stats, now both real: the creation stamp and
            CC-08's live finish estimate. */}
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t('Check-In')} value={<CreatedAt value={job._createdAt} short />} />
          <Stat label={t('Est. Completion')} value={<Eta job={job} short />} />
        </div>

        <Card className="flex items-center gap-2.5 rounded-[10px] p-3">
          {technician ? (
            <>
              <Avatar name={technician.name} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-heading">{technician.name}</p>
                <p className="mt-px text-[10px] text-muted">{t('Assigned Technician')}</p>
              </div>
              {technician.rating ? (
                <span className="text-[11px] font-semibold text-salis-blue" dir="ltr">
                  ★ {technician.rating}
                </span>
              ) : null}
            </>
          ) : (
            <p className="text-xs text-muted">{t('No technician assigned yet')}</p>
          )}
        </Card>

        {/* CC-03: the same offer the desktop panel shows, under the name. */}
        <AssignmentOfferPanel jobRef={job._id ?? job.id} />

        <ServicesPanel job={job} />
        <PartsPanel lines={lines} loading={linesLoading} invoice={invoice} />
        <PartWarrantyPanel jobCardId={job._id} lines={lines} />
        <CostSummary invoice={invoice} />

        {hideContact || !customer ? null : (
          <Card className="flex flex-col gap-1 rounded-xl p-3.5">
            <span className="font-action text-[11px] font-medium text-muted">{t('Phone')}</span>
            <a
              href={`tel:${customer.phone.replace(/\s/g, '')}`}
              dir="ltr"
              className="font-mono text-[13px]"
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

/** The phone's stage rail: 16px dots, 9px labels, scrolls sideways rather than
 *  compressing six steps into 390px. */
function MobileStageStrip({ current }: { current: string }) {
  const { t } = usePreferences()
  const currentIndex = WORKSHOP_STAGES.indexOf(current as (typeof WORKSHOP_STAGES)[number])

  return (
    <ol
      aria-label={t('Progress')}
      tabIndex={0}
      className="flex list-none items-center overflow-x-auto border-b border-border bg-card px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-salis-blue"
    >
      {WORKSHOP_STAGES.map((stage, index) => {
        const isCurrent = index === currentIndex
        const isDone = index < currentIndex
        return (
          <li key={stage} className="flex flex-shrink-0 items-center">
            <span
              className="flex items-center gap-[3px]"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span
                className={cn(
                  'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[8px] font-bold',
                  isCurrent
                    ? 'bg-salis-gradient text-white'
                    : isDone
                      ? 'bg-salis-blue text-white'
                      : 'border border-border bg-inset text-muted'
                )}
              >
                {isDone ? <Icon name="Check" size={9} strokeWidth={3} aria-label={t('Completed')} /> : index + 1}
              </span>
              <span
                className={cn(
                  isCurrent ? 'text-salis-blue' : isDone ? 'text-heading' : 'text-muted'
                )}
              >
                <BiLabel
                  label={stage}
                  inline
                  size="sm"
                  className="whitespace-nowrap font-action"
                />
              </span>
            </span>
            {index < WORKSHOP_STAGES.length - 1 ? (
              <span
                className={cn(
                  'mx-0.5 h-0.5 w-2.5 flex-shrink-0 rounded-sm',
                  isDone ? 'bg-salis-blue' : 'bg-border'
                )}
              />
            ) : null}
          </li>
        )
      })}
    </ol>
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
      <div className="flex items-center gap-3 rounded-[10px] border border-border bg-inset p-3">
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
        <Cell label={t('Plate')} value={vehicle?.plate ?? NOT_RECORDED} code />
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
  const title = useBiLabel('Assignment & Schedule')

  return (
    <Panel icon="Users" title={title.both}>
      {technician ? (
        <div className="flex items-center gap-2.5 rounded-[10px] border border-border bg-inset p-3">
          <Avatar name={technician.name} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-heading">{technician.name}</p>
            <p className="mt-px text-[11px] text-muted">
              {technician.specialty || t('Lead Technician')}
            </p>
          </div>
          {technician.rating ? (
            <span className="text-[11px] font-semibold text-salis-blue" dir="ltr">
              ★ {technician.rating}
            </span>
          ) : null}
        </div>
      ) : (
        <div className="rounded-[10px] border border-border bg-inset p-3">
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
    </Panel>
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
        <span className="flex flex-shrink-0 rounded-lg bg-salis-blue/[.08] p-1.5 text-salis-blue">
          <Icon name="Wrench" size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-body">
            {t(job.svc.replace(/_/g, ' '))}
          </p>
          {stage ? (
            <p className="mt-px text-[11px] text-muted">{t(railLabelFor(stage))}</p>
          ) : null}
        </div>
        <StatusBadge value={status.key} label={t(status.label)} />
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
                  <p className="mt-px font-mono text-[11px] text-muted" dir="ltr">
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
function CostSummary({ invoice, className }: { invoice?: InvoiceRow; className?: string }) {
  const { t } = usePreferences()

  if (!invoice) {
    return (
      <Card className={cn('p-5', className)}>
        <EmptyState
          icon="Receipt"
          title={t('Not invoiced yet')}
          description={t('Totals appear once this job card is invoiced.')}
        />
      </Card>
    )
  }

  return (
    <Card className={cn('flex flex-col gap-2 p-5', className)}>
      <SummaryRow label={t('Subtotal')} halalas={invoice.subtotalHalalas} />
      <SummaryRow label={t('VAT (15%)')} halalas={invoice.taxHalalas} />
      <div className="h-px bg-border" />
      <div className="flex items-center justify-between gap-3 text-xl font-extrabold text-heading">
        <span>{t('Grand Total')}</span>
        <Money sar={halalas(invoice.totalHalalas)} className="font-extrabold" />
      </div>
      <p className="text-[11px] text-muted">
        {t('Invoice')} <span dir="ltr" className="font-mono">{invoice.id}</span> ·{' '}
        {t(invoice.status)}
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
      <span className="font-action text-[11px] text-muted">{label}</span>
      <p
        dir={code ? 'ltr' : undefined}
        className={cn(
          'mt-0.5 truncate font-semibold text-heading',
          code ? 'font-mono text-[13px]' : 'text-[13px]'
        )}
      >
        {value}
      </p>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="rounded-[10px] p-2.5">
      <span className="text-[10px] text-muted">{label}</span>
      <p className="mt-0.5 truncate text-xs font-semibold text-heading">{value}</p>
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
