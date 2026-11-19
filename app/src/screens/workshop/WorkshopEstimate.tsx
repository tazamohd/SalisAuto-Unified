import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { formatSar } from '@/components/ui/Money'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { StatusBadge } from '@/components/ui/Badge'
import { Panel } from '@/components/ui/FieldGrid'
import { WorkflowStepper, WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MAX_PAGE_SIZE, queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { fetchCannedJobLines } from './canned-job-api'
import { CreateEstimatePanel } from './CreateEstimatePanel'
import { EstimateCustomerPanel } from './EstimateCustomerPanel'
import { FindingReviewModal } from './FindingReviewModal'
import { StageNotice } from './StageNotice'
import { StageSegments } from './stage-chrome'
import { railIndexFor } from './stages'
import { useJobStage } from './useJobStage'
import {
  approveEstimate,
  fetchEstimateLines,
  replaceEstimateLines,
  RepositoryError,
  type EstimateLineRow,
} from './api'
import {
  PricedGroup,
  RecommendedGroup,
  SendPanel,
  SummaryPanel,
  type Finding,
} from './estimate-parts'

/** The live estimate row carries the VAT split the server computed from the
 *  lines (F-029); the fixture row carries only the pre-formatted `amount`, so
 *  every added field is optional. */
type Estimate = RowOf<'estimates'> & {
  _id?: string
  totalHalalas?: number
  subtotalHalalas?: number
  taxHalalas?: number
  /** When the customer signed it (link or SMS code); null until they do. */
  customerSignedAt?: string | null
}

type CustomerRow = RowOf<'customers'>
type VehicleRow = RowOf<'vehicles'>

/** Stage 3 — price the work the inspection found, against
 *  `Estimate{,.Dark}.dc.html` and `Estimate.Mobile{,.Dark}.dc.html`.
 *
 *  Parts and labour are the estimate's real line items
 *  (`GET /estimates/:id/lines`), matched to this job card through `estimates`'
 *  `jobCardId` filter — the same seam `EstimateDetail` reads. The summary shows
 *  the subtotal, VAT and total the server computed rather than re-summing money
 *  in the browser (§5b); a per-row amount in the tables is a display-only
 *  `qty × unit`, same as every other line-item table in the app.
 *
 *  Approval is bounded by the signed-in role's SAR limit: an advisor (5,000)
 *  can approve this estimate, a technician (0) never can, and anything above a
 *  role's ceiling routes to the Approval Inbox instead (README §4). */
export function WorkshopEstimate() {
  const { t } = usePreferences()
  const { can, canApprove, roleMeta, fieldHidden } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const stage = useJobStage()
  const client = useQueryClient()
  const [selectedCannedJobId, setSelectedCannedJobId] = useState('')
  const [applying, setApplying] = useState(false)
  const [approving, setApproving] = useState(false)
  const [reviewing, setReviewing] = useState<Finding | null>(null)

  const job = stage.job
  const estimates = useCollection('estimates', { filter: { jobCardId: job?._id ?? '' } })
  const estimateRows = (estimates.data ?? []) as readonly Estimate[]
  const estimate = estimateRows[0]
  const ref = estimate?._id ?? estimate?.id

  /* Line items are a sub-resource, not a collection — fetched directly, same
   * as `EstimateDetail`. In the fixture build the call throws `unsupported`;
   * the groups render that as an honest empty state rather than a fabricated
   * row. */
  const lines = useQuery<{ rows: EstimateLineRow[] }, RepositoryError>({
    queryKey: ['estimate-lines', ref],
    queryFn: () => fetchEstimateLines(ref as string),
    enabled: Boolean(ref),
    retry: false,
  })
  const lineRows = lines.data?.rows ?? []

  /* The boards' third group. A finding with no `estimateLineId` is on nobody's
   * estimate — proposed, not priced, which is what the board's "customer
   * optional" tag claims. */
  const findingsQuery = useCollection(
    'inspectionFindings',
    { filter: { jobCardId: job?._id ?? '' } },
    { enabled: Boolean(job?._id) }
  )
  const recommended = useMemo(
    () =>
      ((findingsQuery.data ?? []) as readonly Finding[]).filter(
        (finding) => !finding.estimateLineId && finding.severity !== 'ok'
      ),
    [findingsQuery.data]
  )

  /* The boards name the plate in the header and the customer's number beside
   * the send controls. Neither is on the job row: both are read off their own
   * record, searched by the customer's name and matched exactly the way
   * `JobCardDetail` does it, and absent when the lookup does not answer. */
  const byCustomer = { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  const customers = useCollection('customers', byCustomer, { enabled: Boolean(job?.cust) })
  const vehicles = useCollection('vehicles', byCustomer, { enabled: Boolean(job?.cust) })
  const customer = (customers.data as readonly CustomerRow[] | undefined)?.find(
    (row) => row.name === job?.cust
  )
  const vehicle = (vehicles.data as readonly VehicleRow[] | undefined)?.find(
    (row) => row.make === job?.veh && row.owner === job?.cust
  )

  const cannedJobs = useCollection('cannedJobs')
  const activeCannedJobs = ((cannedJobs.data ?? []) as readonly RowOf<'cannedJobs'>[]).filter(
    (candidate) => candidate.active
  )
  const mayEditEstimate = can('estimates', 'e') && Boolean(estimate)

  /** Applies a canned job's lines onto this estimate, through the same
   *  full-replace `PATCH /estimates/:id` the estimate's own edit flow uses
   *  (`server/src/routes/estimates.ts`) — the existing lines travel with it,
   *  since the route replaces the whole set rather than appending. */
  async function applyCannedJob() {
    if (!selectedCannedJobId || !estimate || !ref) return
    setApplying(true)
    try {
      const { rows: cannedLines } = await fetchCannedJobLines(selectedCannedJobId)
      const merged = [...lineRows, ...cannedLines].map((row) => ({
        description: row.description,
        descriptionAr: row.descriptionAr ?? undefined,
        kind: row.kind === 'labour' ? ('labour' as const) : ('part' as const),
        qty: row.qty,
        unitPriceHalalas: row.unitPriceHalalas,
        partSku: row.partSku ?? undefined,
      }))
      await replaceEstimateLines(ref, merged)
      await client.invalidateQueries({ queryKey: ['estimate-lines', ref] })
      setSelectedCannedJobId('')
      toast.show({ title: t('Package applied'), description: t('Estimate updated') })
    } catch (cause) {
      toast.show({
        title: t('Could not apply package'),
        description:
          cause instanceof RepositoryError
            ? cause.message
            : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setApplying(false)
    }
  }

  const parts = lineRows.filter((row) => row.kind !== 'labour')
  const labour = lineRows.filter((row) => row.kind === 'labour')
  /* The boards' summary opens with the group subtotals before the line. These
   * are display aids over this draft's own lines — the authoritative subtotal,
   * VAT and total below are the server's (F-029). */
  const partsSar = parts.reduce((sum, row) => sum + (row.qty * row.unitPriceHalalas) / 100, 0)
  const labourSar = labour.reduce((sum, row) => sum + (row.qty * row.unitPriceHalalas) / 100, 0)

  const subtotal = (estimate?.subtotalHalalas ?? 0) / 100
  const vat = (estimate?.taxHalalas ?? 0) / 100
  const grandTotal = (estimate?.totalHalalas ?? 0) / 100

  const mayApprove = canApprove(grandTotal)
  const limit = roleMeta.limit
  const linesLoading = estimates.isLoading || (Boolean(ref) && lines.isLoading)
  const linesError = lines.isError
    ? t('Line items load from the API. Connect a live server to see them.')
    : undefined
  const emptyDescription = !ref
    ? t('No estimate is linked to this job card yet.')
    : t('This estimate has no line items yet.')

  async function approve() {
    if (!estimate) {
      toast.show({
        title: t("Couldn't approve"),
        description: t('No estimate is linked to this job card yet.'),
        error: true,
      })
      return
    }
    if (!mayApprove) {
      toast.show({
        title: t('Above your approval limit'),
        description: t('Sent to the approval inbox for sign-off.'),
      })
      navigate('/approval-inbox')
      return
    }
    /* The shop's approval of the spend (ceiling, segregation of duties,
     * freshness — all the server's). It does not move the card itself: repair
     * waits for this *and* the customer's signature (gate D-215), and the
     * server moves the card when the second of the two lands. */
    setApproving(true)
    try {
      const after = (await approveEstimate(estimate._id ?? estimate.id)) as {
        customerSignedAt?: string | null
      }
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      if (after.customerSignedAt && job) {
        toast.show({
          title: t('Estimate approved'),
          description: t('Approved and signed. The job card moves to repair.'),
        })
        navigate(`/job-card-detail?id=${encodeURIComponent(job.id)}`)
      } else {
        toast.show({
          title: t('Estimate approved'),
          description: t('Repair starts once the customer signs.'),
        })
      }
    } catch (cause) {
      toast.show({
        title: t("Couldn't approve"),
        description:
          cause instanceof RepositoryError
            ? cause.message
            : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setApproving(false)
    }
  }

  const groups = (
    <>
      <PricedGroup
        titleKey="Parts"
        tone="required"
        rows={parts}
        loading={linesLoading}
        error={linesError}
        onRetry={() => void lines.refetch()}
        emptyDescription={emptyDescription}
        quantityKey="Quantity"
        captionKey="Parts line items"
        compact={isMobile}
      />
      <PricedGroup
        titleKey="Labour"
        tone="required"
        rows={labour}
        loading={linesLoading}
        error={linesError}
        onRetry={() => void lines.refetch()}
        emptyDescription={emptyDescription}
        quantityKey="Hours"
        captionKey="Labour line items"
        compact={isMobile}
      />
      <RecommendedGroup
        findings={recommended}
        /* Pricing a finding onto the estimate is the advisor's release, and
           the server does it in one transaction. The control is hidden rather
           than disabled from a role without the grant. */
        mayRelease={can('estimates', 'e') && isLive}
        onReview={setReviewing}
        compact={isMobile}
      />
    </>
  )

  const approveButton = (
    <Button
      size="lg"
      onClick={() => void approve()}
      disabled={
        !estimate ||
        estimate.status === 'approved' ||
        estimate.status === 'rejected' ||
        approving ||
        !stage.chosen
      }
    >
      <Icon name="CheckCircle" size={18} />
      {estimate?.status === 'approved'
        ? t('Approved')
        : approving
          ? t('Saving...')
          : t('Approve Estimate')}
    </Button>
  )

  /* Say up front where the button will actually take them. Discovering your
     ceiling only after pressing Approve is the kind of thing that gets worked
     around. */
  const ceilingNotice = !mayApprove ? (
    <p className="m-0 flex items-center gap-1.5 text-label text-muted">
      <Icon name="Info" size={14} className="text-salis-blue" />
      {limit === 0
        ? t('Your role cannot approve estimates — this will be sent for sign-off.')
        : `${t('Above your approval limit')} (${t('Limit')}: ${limit == null ? '—' : formatSar(limit, { decimals: 0 })})`}
    </p>
  ) : null

  const cannedJobPanel = mayEditEstimate ? (
    /* Not on either board, and kept for the Priority precedent: it is the one
       working path that adds priced lines to an estimate, and dropping it to
       match an artboard would lose a real feature to gain nothing. */
    <Panel icon="PackagePlus" title={t('Apply a Canned Job')}>
      {cannedJobs.isLoading ? (
        <p className="text-label text-muted">{t('Loading packages...')}</p>
      ) : activeCannedJobs.length === 0 ? (
        <p className="text-label text-muted">
          {t('No canned jobs yet. Add one from the Canned Jobs catalog.')}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedCannedJobId}
            onChange={(event) => setSelectedCannedJobId(event.target.value)}
            aria-label={t('Canned job')}
            className="min-w-[220px] flex-1"
          >
            <option value="">{t('Choose a package...')}</option>
            {activeCannedJobs.map((candidate) => (
              <option key={candidate._id} value={candidate._id}>
                {candidate.name} · {formatSar(candidate.priceHalalas / 100)}
              </option>
            ))}
          </Select>
          <Button
            type="button"
            variant="outline"
            onClick={() => void applyCannedJob()}
            disabled={!selectedCannedJobId || applying}
          >
            <Icon name="Plus" size={14} />
            {applying ? t('Applying...') : t('Apply to Estimate')}
          </Button>
        </div>
      )}
    </Panel>
  ) : null

  const aside = (
    <>
      <SummaryPanel
        subtotal={subtotal}
        vat={vat}
        total={grandTotal}
        partsSar={partsSar}
        labourSar={labourSar}
      />
      {estimate ? <EstimateCustomerPanel estimate={estimate} /> : null}
      <SendPanel
        phone={customer?.phone}
        hideContact={fieldHidden('Customer contact details')}
        /* The boards' "Preview PDF". `/estimate-print` is a real route; with no
           estimate there is nothing to print, so no control is offered. */
        printTo={ref ? `/estimate-print?id=${encodeURIComponent(ref)}` : null}
      />
    </>
  )

  const createPanel =
    !estimate && !estimates.isLoading && job && stage.chosen && isLive && can('estimates', 'c') ? (
      <CreateEstimatePanel job={job} />
    ) : null

  const review = reviewing ? (
    <FindingReviewModal finding={reviewing} onClose={() => setReviewing(null)} />
  ) : null

  if (isMobile) {
    return (
      <MobileLayout
        stage={stage}
        estimate={estimate}
        groups={groups}
        aside={aside}
        createPanel={createPanel}
        cannedJobPanel={cannedJobPanel}
        approveButton={approveButton}
        ceilingNotice={ceilingNotice}
        review={review}
        printTo={ref ? `/estimate-print?id=${encodeURIComponent(ref)}` : null}
      />
    )
  }
  return (
    <DesktopLayout
      stage={stage}
      estimate={estimate}
      groups={groups}
      aside={aside}
      createPanel={createPanel}
      cannedJobPanel={cannedJobPanel}
      approveButton={approveButton}
      ceilingNotice={ceilingNotice}
      review={review}
      plate={vehicle?.plate}
    />
  )
}

interface LayoutProps {
  stage: ReturnType<typeof useJobStage>
  estimate?: { id: string; status: string }
  groups: ReactNode
  aside: ReactNode
  createPanel: ReactNode
  cannedJobPanel: ReactNode
  approveButton: ReactNode
  ceilingNotice: ReactNode
  review: ReactNode
}

/* ----------------------------------------------------------------- desktop */

/** `Estimate.dc.html`: the breadcrumb strip, the title with the estimate's own
 *  code and status, the rail, then the three groups on the left and the
 *  summary and send controls beside them.
 *
 *  The board's "valid until" subtitle is absent. `validUntil` is accepted on
 *  `estimateCreate` but is not a field on `estimateRow`, so the screen cannot
 *  read one back — and a validity date is exactly the sort of figure that must
 *  not be guessed on a priced document. Recorded as owed. */
function DesktopLayout({
  stage,
  estimate,
  groups,
  aside,
  createPanel,
  cannedJobPanel,
  approveButton,
  ceilingNotice,
  review,
  plate,
}: LayoutProps & { plate?: string }) {
  const { t } = usePreferences()
  const { job } = stage

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
          <Link to="/job-cards" className="text-muted no-underline hover:text-salis-blue">
            {t('Job cards')}
          </Link>
          <span aria-hidden>/</span>
          {job ? (
            <>
              <Link
                to={`/job-card-detail?id=${encodeURIComponent(job.id)}`}
                dir="ltr"
                className="font-mono text-muted no-underline hover:text-salis-blue"
              >
                {job.id}
              </Link>
              <span aria-hidden>/</span>
            </>
          ) : null}
          <span aria-current="page" className="font-semibold text-heading">
            {t('Estimate')}
          </span>
        </nav>
        <span className="flex-1" />
        {job ? (
          <span className="text-label text-muted">
            {job.veh}
            {plate ? (
              <>
                {' · '}
                <span dir="ltr" className="font-mono font-semibold text-heading">
                  {plate}
                </span>
              </>
            ) : null}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 font-display text-title-xl text-heading">{t('Estimate')}</h1>
        {estimate ? (
          <>
            <span dir="ltr" className="font-mono text-copy font-semibold text-muted">
              {estimate.id}
            </span>
            <StatusBadge value={estimate.status} />
          </>
        ) : null}
      </div>

      <WorkflowStepper current={stage.stageLabel} />

      <StageNotice stage={stage} />

      {createPanel}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          {groups}
          {cannedJobPanel}
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          {aside}
          {approveButton}
          {ceilingNotice}
        </aside>
      </div>

      {review}
    </div>
  )
}

/* ------------------------------------------------------------------ mobile */

/** `Estimate.Mobile.dc.html`: navy sub-header carrying the estimate's code and
 *  the stage position, the stage bar in a strip of its own, one scrolling
 *  column, the actions pinned under it.
 *
 *  `/workshop-estimate` is in `OWNS_MOBILE_CHROME`, so `AppShell` renders no
 *  `MobileHeader` and stops scrolling `main`.
 *
 *  THE BOARD'S PHONE ACTION BAR DRAWS "Send" AS ITS PRIMARY. The send lives in
 *  the customer-approval panel in the scroller instead, because it carries the
 *  channel choice and the provider's own refusals in words, and a second send
 *  button here would be two mechanisms for one act. The primary is the shop's
 *  approval — a real control with a role ceiling, which neither board draws —
 *  and the board's own PDF control is the secondary beside it. */
function MobileLayout({
  stage,
  estimate,
  groups,
  aside,
  createPanel,
  cannedJobPanel,
  approveButton,
  ceilingNotice,
  review,
  printTo,
}: LayoutProps & { printTo: string | null }) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  const { job } = stage
  const index = railIndexFor(job?.stage)

  return (
    <>
      <MobileSubHeader
        backTo="/workshop-inspection"
        title={t('Estimate')}
        subtitle={
          <>
            {estimate ? (
              <span dir="ltr" className="font-mono">
                {estimate.id}
              </span>
            ) : null}
            {estimate ? ' · ' : ''}
            {t('Progress')} <span dir="ltr">{index + 1}</span>/
            <span dir="ltr">{WORKSHOP_STAGES.length}</span>
          </>
        }
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              /* The phone board draws no overflow control and no other way to
                 reach navigation, while the tablet gate requires a visible menu
                 button on every app-shell route at a mobile width, ratcheted at
                 zero across 441 routes. So the control is added rather than the
                 gate changed — the same call the check-in and inspection boards
                 needed. */
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />

      {/* The board's own strip for the bar: white, with a bottom hairline. */}
      <div className="flex-shrink-0 border-b border-border bg-card px-4 py-2.5 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageSegments index={index} />
      </div>

      {/* The only scrolling region. `min-h-0` so it shrinks inside the column
          rather than pushing the action bar off the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageNotice stage={stage} />
        {createPanel}
        {groups}
        {aside}
        {cannedJobPanel}
        {ceilingNotice}
      </div>

      <MobileActionBar
        secondary={
          printTo ? (
            <Link
              to={printTo}
              aria-label={t('Preview PDF')}
              className="flex h-13 w-13 flex-shrink-0 items-center justify-center rounded-lg border border-border bg-card text-body no-underline hover:no-underline"
            >
              <Icon name="Printer" size={18} />
            </Link>
          ) : undefined
        }
        primary={approveButton}
      />

      {review}
    </>
  )
}
