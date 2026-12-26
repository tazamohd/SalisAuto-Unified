import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { useBiLabel } from '@/components/ui/BiLabel'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { Panel } from '@/components/ui/FieldGrid'
import { WORKSHOP_STAGES, WorkflowStepper, type WorkshopStage } from '@/components/ui/WorkflowStepper'
import { EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { estimateValidity } from '@/lib/estimate-validity'
import { refusalText } from '@/lib/refusal-text'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { StageTrail } from './StageFrame'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { ApplyCannedJobPanel } from './ApplyCannedJobPanel'
import { CreateEstimatePanel } from './CreateEstimatePanel'
import { DraftLinesEditor } from './DraftLinesEditor'
import { EstimateCustomerPanel } from './EstimateCustomerPanel'
import { EstimateLineTables } from './EstimateLineTables'
import { ValidityEditor, ValidityLine } from './EstimateValidity'
import { ChosenJob } from './ChosenJob'
import { StageNotice } from './StageNotice'
import { useJobCustomer, useJobVehicle } from './jobLinks'
import { useJobStage } from './useJobStage'
import { estimateMayApprove, estimateMayEdit } from './estimate-eligibility'
import { approveEstimate, fetchEstimateLines, RepositoryError, type EstimateLineRow } from './api'

/** The live estimate row carries the VAT split the server computed from the
 *  lines (F-029); the fixture row carries only the pre-formatted `amount`, so
 *  every added field is optional. */
type Estimate = RowOf<'estimates'> & {
  _id?: string
  totalHalalas?: number
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  /** When the customer signed it (link or SMS code); null until they do. */
  customerSignedAt?: string | null
  /** The last instant the quoted price holds (FIX-010); null when none was set. */
  validUntil?: string | null
}

/** Stage 3 — price the work found during inspection.
 *
 *  Parts and labour are the estimate's real line items (`GET
 *  /estimates/:id/lines`), matched to this job card through `estimates`'
 *  `jobCardId` filter — the same seam `EstimateDetail` reads. The summary
 *  shows the subtotal/VAT/total the server computed rather than re-summing
 *  money in the browser (§5b); a per-row total in the tables is still a
 *  display-only `qty × unit`, same as every other line-item table in the app.
 *
 *  Approval is bounded by the signed-in role's SAR limit: an advisor (5,000)
 *  can approve this estimate, a technician (0) never can, and anything above a
 *  role's ceiling routes to the Approval Inbox instead (README §4). */
/** How an open finding's rung reads — the inspection screen's own words. */
const SEVERITY_LABEL: Record<string, string> = {
  monitor: 'Monitor',
  attention: 'Attention',
  urgent: 'Urgent',
  unsafe: 'Unsafe',
}

export function WorkshopEstimate() {
  return (
    <ChosenJob screen="estimate">
      <EstimateForJob />
    </ChosenJob>
  )
}

function EstimateForJob() {
  const { t, rtl } = usePreferences()
  const { can, canApprove, fieldHidden, roleMeta } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const stage = useJobStage()
  const client = useQueryClient()
  const [approving, setApproving] = useState(false)
  const [draftDirty, setDraftDirty] = useState(false)
  const [raisingNew, setRaisingNew] = useState(false)

  const jobId = stage.job?._id
  const estimates = useCollection('estimates', { filter: { jobCardId: jobId ?? '' } }, { enabled: Boolean(jobId) })
  /* While "Create the estimate" is in flight, useCreate puts the request body
   * into every estimates list as an `_optimistic` row: no code, no status, no
   * totals — and not filtered to this card. The screen shows only an estimate
   * the server returned, so the create panel stays up until it has one. */
  const estimateRows = ((estimates.data ?? []) as readonly Estimate[]).filter(
    (row) => !(row as { _optimistic?: boolean })._optimistic,
  )
  /* A card can hold several: a rejected quote and the one raised after it, or
   * extra work quoted once the first was signed. The list is oldest first, and
   * the one being worked on is the newest that was not rejected. */
  const estimate = estimateRows.filter((row) => row.status !== 'rejected').at(-1) ?? estimateRows.at(-1)
  const otherEstimates = estimateRows.filter((row) => row !== estimate)
  const ref = estimate?._id ?? estimate?.id
  /* The shell's phone app bar names the page and the quote; this screen draws
   * no header of its own above the page's `h1`. */
  /* The card's own stage, or this screen's while there is none to read. The
   * caption is a claim about the card, so it names a step only for a card. */
  const railStage = (stage.job?.stage ? stage.stageLabel : 'Estimate') as WorkshopStage
  const step = stage.job ? WORKSHOP_STAGES.indexOf(railStage) + 1 : 0
  /* The code is isolated: without it an Arabic reader sees its digits swapped
   * with the step's. */
  const caption = [estimate?.id ? `\u2066${estimate.id}\u2069` : null, step > 0 ? `${step} ${t('of')} ${WORKSHOP_STAGES.length}` : null].filter(Boolean).join(' · ')
  useMobileAppBar({ title: t('Cost Estimate'), caption: caption || undefined })
  const { vehicle } = useJobVehicle(stage.job)

  /* Line items are a sub-resource, not a collection — fetched directly, same
   * as `EstimateDetail`. In the fixture build the call throws `unsupported`;
   * the tables render that as an honest empty state rather than a fabricated
   * row. */
  const lines = useQuery<{ rows: EstimateLineRow[] }, RepositoryError>({
    queryKey: ['estimate-lines', ref],
    queryFn: () => fetchEstimateLines(ref as string),
    enabled: Boolean(ref),
    retry: false,
  })

  const lineRows = lines.data?.rows ?? []

  /* Which of these lines came out of the inspection.
   *
   * The canvas's estimate board draws a third group — "Recommended from
   * inspection · Customer optional" — beside Parts and Labour. The link is
   * real and already used elsewhere (`EstimateDetail` reads it to find
   * declined work): an inspection finding carries the `estimateLineId` of the
   * line raised for it. So the group is not a fourth table here; it is a mark
   * on the lines that have a finding behind them, in whichever table they
   * belong to. */
  const jobFindings = useCollection(
    'inspectionFindings',
    { filter: { jobCardId: stage.job?._id ?? stage.job?.id ?? '' } },
    { enabled: Boolean(stage.job) },
  )
  const recommendedLineIds = useMemo(() => {
    const ids = new Set<string>()
    for (const finding of (jobFindings.data ?? []) as readonly RowOf<'inspectionFindings'>[]) {
      if (finding.estimateLineId) ids.add(finding.estimateLineId)
    }
    return ids
  }, [jobFindings.data])
  /* The board's third group. A finding the inspection marked for attention
   * that no estimate line answers yet is work the customer may still be
   * offered; once a line is raised for it, it is priced in Parts or Labour
   * and wears the Recommended mark there instead. Read straight off the
   * findings — nothing here is priced, because nothing has been. */
  const openFindings = ((jobFindings.data ?? []) as readonly RowOf<'inspectionFindings'>[]).filter(
    (finding) => finding.severity !== 'ok' && finding.severity !== 'na' &&
      finding.reviewStatus !== 'supervisor_declined' &&
      !finding.estimateLineId,
  )

  /* The lines are edited while the estimate is a draft, and not at all once it
   * is settled or signed. The server holds the same rule. */
  const mayEdit = Boolean(estimate) && estimateMayEdit(estimate as Estimate) && can('estimates', 'e') && isLive
  const editingLines = mayEdit && estimate?.status === 'draft'
  /* After a rejection the changed quote is a new estimate, so the form is
   * there. After a signature or an approval it is one button away, for work
   * found since. */
  const rejected = estimate?.status === 'rejected'
  const settled = Boolean(estimate) && !estimateMayEdit(estimate as Estimate)
  const mayCreate = Boolean(stage.job) && stage.chosen && isLive && can('estimates', 'c') && estimates.isSuccess
  const pricesHidden = fieldHidden('Estimate prices')
  const { customer } = useJobCustomer(stage.job)

  const parts = lineRows.filter((row) => row.kind !== 'labour')
  const labour = lineRows.filter((row) => row.kind === 'labour')

  /* The board's summary opens with the parts and labour subtotals before the
   * pre-tax figure. These are display-only sums of the same `qty × unit` the
   * tables already print row by row, which is the one place §5b allows the
   * browser to do arithmetic on money; the subtotal, VAT and total below are
   * still the server's own numbers, never re-derived here. Absent until the
   * lines have loaded, so the summary never shows a 0.00 that means
   * "not loaded". */
  const partsSar = parts.reduce((sum, row) => sum + (row.qty * row.unitPriceHalalas) / 100, 0)
  const labourSar = labour.reduce((sum, row) => sum + (row.qty * row.unitPriceHalalas) / 100, 0)

  const subtotal = estimate?.subtotalHalalas != null ? estimate.subtotalHalalas / 100 : 0
  const vat = estimate?.taxHalalas != null ? estimate.taxHalalas / 100 : 0
  const discount = estimate?.discountHalalas != null ? estimate.discountHalalas / 100 : 0
  const grandTotal = estimate?.totalHalalas != null ? estimate.totalHalalas / 100 : 0

  const mayApprove = canApprove(grandTotal)
  /* FIX-010: the quote's own deadline. A lapsed quote is refused by the
   * server's approval (`checkEstimateFresh`), so the button does not offer it
   * and the summary says why. */
  const validity = estimate ? estimateValidity(estimate) : null
  const lapsed = validity?.kind === 'lapsed'
  const limit = roleMeta.limit
  /* The estimates and findings are asked for by job card, so until the card is
   * read nothing about them is known: not "none", and not zero. */
  const cardUnread = !stage.job
  const linesLoading = stage.loading || estimates.isLoading || (Boolean(ref) && lines.isLoading)
  /* What an empty group says. A read that failed is an error with a retry,
   * never "no lines". */
  const emptyGroup = (none: string) =>
    lines.isError && lines.error?.code !== 'unsupported' ? (
      <ErrorState
        title={t("Line items load from the workshop's server. They could not be read just now.")}
        description={refusalText(lines.error, t, rtl)}
        onRetry={() => void lines.refetch()}
      />
    ) : (
      <EmptyState
        icon="ReceiptText"
        title={t('No line items to show')}
        description={
          cardUnread || estimates.isError
            ? t('The estimate could not be loaded.')
            : !ref
              ? t('No estimate is linked to this job card yet.')
              : lines.isError
                ? t("Line items are read from the workshop's server, which this build is not connected to.")
                : none
        }
      />
    )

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
     * server moves the card when the second of the two lands. A hand move to
     * repair is refused by the stage gate, so none is attempted here. */
    setApproving(true)
    try {
      const after = (await approveEstimate(estimate._id ?? estimate.id)) as {
        customerSignedAt?: string | null
      }
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      if (after.customerSignedAt && stage.job) {
        toast.show({
          title: t('Estimate approved'),
          description: t('Approved and signed. The job card moves to repair.'),
        })
        navigate(`/job-card-detail?id=${encodeURIComponent(stage.job.id)}`)
      } else {
        toast.show({
          title: t('Estimate approved'),
          description: t('Repair starts once the customer signs.'),
        })
      }
    } catch (cause) {
      toast.show({
        title: t("Couldn't approve"),
        description: refusalText(cause, t, rtl),
        error: true,
      })
    } finally {
      setApproving(false)
    }
  }

  const pageName = useBiLabel('Cost Estimate')
  const pageRecommended = useBiLabel('Recommended from inspection').both
  const pageSummary = useBiLabel('Summary').both

  /* A total that has not been read is not a zero. */
  const totalsUnread = cardUnread || estimates.isLoading || estimates.isError
  const money = (sar: number, className?: string) =>
    pricesHidden || totalsUnread ? '—' : <Money sar={sar} className={className} />
  const previewPdf = estimate
    ? () => window.open(`/estimate-print?id=${encodeURIComponent(estimate.id)}`, '_blank')
    : undefined

  return (
    <div className="flex max-w-[1200px] flex-col gap-6">
      <StageTrail stage="Estimate" title="Cost Estimate" job={stage.job} />

      <div className="flex items-center gap-3">
        {!isMobile && (
          <div className="relative">
            <div className="absolute inset-0 rounded-xl bg-salis-blue opacity-30 blur-lg" aria-hidden />
            <div className="relative flex rounded-xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
              <Icon name="Calculator" size={28} />
            </div>
          </div>
        )}
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={`font-display font-black text-heading ${isMobile ? 'text-xl' : 'text-[26px]'}`}>
              {pageName.both}
            </h1>
            {/* The board titles the screen with the estimate's own reference and
              * where it stands, not only the job card's. Both come from the
              * estimate row; nothing is drawn until one is linked. */}
            {estimate ? (
              <>
                <span dir="ltr" className="font-mono text-base font-semibold text-muted">
                  {estimate.id}
                </span>
                <StatusBadge value={estimate.status} label={t(estimate.status)} />
              </>
            ) : null}
          </div>
          <p className="mt-0.5 text-sm text-muted">
            <span dir="ltr">
            {stage.job ? [stage.job.id, stage.job.veh, vehicle?.plate].filter(Boolean).join(' · ') : '—'}
            </span>
          </p>
          {validity ? <ValidityLine validity={validity} /> : null}
        </div>
      </div>

      {/* On a phone the stage bar above stands in for the rail. */}
      {isMobile ? null : <WorkflowStepper current={railStage} />}

      <StageNotice stage={stage} />

      {/* A failed read is said as one. It is not "no estimate", and offering
        * the create form then would raise a second one. */}
      {estimates.isError ? (
        <Card>
          <ErrorState
            title={t('The estimate could not be loaded.')}
            description={refusalText(estimates.error, t, rtl)}
            onRetry={() => void estimates.refetch()}
          />
        </Card>
      ) : null}

      {rejected ? (
        <p className="m-0 flex items-start gap-1.5 text-sm text-body">
          <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-link" />
          {t('This estimate was rejected and cannot be changed. A changed quote is a new estimate.')}
        </p>
      ) : null}

      {/* No estimate yet: the first line is typed at the counter or taken
        * from a canned job, and the server opens the estimate from the card. */}
      {mayCreate && stage.job && (!estimate || rejected || (settled && raisingNew)) ? (
        <CreateEstimatePanel job={stage.job} onCreated={() => setRaisingNew(false)} />
      ) : mayCreate && settled ? (
        <Button variant="outline" onClick={() => setRaisingNew(true)} className="self-start">
          <Icon name="FilePlus" size={16} />
          {t('New estimate for extra work')}
        </Button>
      ) : null}

      {otherEstimates.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-body">
          <span className="font-semibold text-heading">{t('Other estimates on this job card')}</span>
          {otherEstimates.map((row) => (
            <span key={row._id ?? row.id} className="inline-flex items-center gap-2">
              <MonoId id={row.id} to={`/estimate-detail?id=${encodeURIComponent(row.id)}`} />
              <StatusBadge value={row.status} label={t(row.status)} />
            </span>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">
      <EstimateLineTables
        parts={parts}
        labour={labour}
        recommendedLineIds={recommendedLineIds}
        pricesHidden={pricesHidden}
        loading={linesLoading}
        emptyParts={emptyGroup(t('No parts on this estimate.'))}
        emptyLabour={emptyGroup(t('No labour on this estimate.'))}
      />

      {/* P1-1 (C2): while the estimate is a DRAFT the line editor stays live —
        *  add, edit and remove labour and parts lines, parts picked from
        *  inventory, failed inspection items raised as lines. The moment it is
        *  sent or approved the tables above are the read-only record, and the
        *  server holds the same line. Only once the stored lines are here: a
        *  save replaces the whole set, so an editor opened on a failed read
        *  would wipe them. */}
      {editingLines && lines.isSuccess ? (
        <Panel icon="ListChecks" title={t('Edit draft lines')}>
          <DraftLinesEditor
            key={ref}
            estimateRef={ref as string}
            serverRows={lineRows}
            openFindings={openFindings.flatMap((finding) =>
              finding._id
                ? [{ id: finding._id, item: finding.item, itemAr: finding.itemAr, severity: SEVERITY_LABEL[finding.severity] ?? finding.severity }]
                : [],
            )}
            onDirtyChange={setDraftDirty}
          />
        </Panel>
      ) : null}

      <Panel
        icon="SearchCheck"
        title={pageRecommended}
        action={
          <span className="inline-flex h-7 items-center whitespace-nowrap rounded-full bg-orange-tint px-3 font-action text-xs font-semibold text-salis-orange-ink">
            {t('Customer optional')}
          </span>
        }
      >
        {stage.loading || jobFindings.isLoading ? (
          <Loading inline label="Loading saved findings..." />
        ) : jobFindings.isError ? (
          <ErrorState
            title={t('The findings could not be loaded.')}
            description={refusalText(jobFindings.error, t, rtl)}
            onRetry={() => void jobFindings.refetch()}
          />
        ) : cardUnread ? (
          <EmptyState icon="SearchCheck" title="The findings could not be loaded." />
        ) : openFindings.length === 0 ? (
          <EmptyState
            icon="SearchCheck"
            title="No findings"
            description={t('The inspection left nothing more to offer the customer.')}
          />
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {openFindings.map((finding) => (
              <li
                key={finding._id ?? `${finding.category}-${finding.item}`}
                className="flex min-h-11 flex-wrap items-center gap-3 border-0 border-t border-solid border-border py-2 first:border-t-0"
              >
                <span className="min-w-0 flex-1 break-words text-[13px] text-body">{(rtl && finding.itemAr) || t(finding.item)}</span>
                <span className="inline-flex h-6 items-center whitespace-nowrap rounded bg-orange-tint px-2 font-action text-xs font-semibold text-salis-orange-ink">
                  {t(SEVERITY_LABEL[finding.severity] ?? finding.severity)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {editingLines && lines.isSuccess ? (
        <ApplyCannedJobPanel estimateRef={ref as string} lines={lineRows} unsavedEdits={draftDirty} />
      ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <Card className="flex flex-col gap-2.5 p-6">
          <h2 className="m-0 text-sm font-bold text-heading">{pageSummary}</h2>
          {lineRows.length > 0 ? (
            <>
              <SumLine label={t('Parts')}>{money(partsSar, 'font-semibold')}</SumLine>
              <SumLine label={t('Labor')}>{money(labourSar, 'font-semibold')}</SumLine>
            </>
          ) : null}
          <SumLine label={t('Subtotal')}>{money(subtotal, 'font-semibold')}</SumLine>
          {discount > 0 ? <SumLine label={t('Discount')}>{money(-discount, 'font-semibold')}</SumLine> : null}
          <SumLine label={t('VAT (15%)')}>{money(vat, 'font-semibold')}</SumLine>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-border pt-2.5 text-xl font-extrabold text-heading">
            <span>{t('Grand Total')}</span>
            {money(grandTotal, 'font-extrabold')}
          </div>
          {estimate && mayEdit && (estimate.status === 'draft' || lapsed) ? <ValidityEditor key={ref} estimate={estimate} /> : null}
        </Card>

        {/* The customer's half of the approval: the approval link, and the
          * signature state the server reports back. */}
        {estimate ? (
          <EstimateCustomerPanel
            key={ref}
            estimate={estimate}
            customerPhone={customer?.phone}
            onPreviewPdf={previewPdf}
            sendBlocked={
              draftDirty
                ? t('Save the lines first.')
                : lapsed
                  ? t('Set a new validity date before sending it.')
                  : null
            }
          />
        ) : null}
      </div>
      </div>

      <div className={`flex gap-3 ${isMobile ? 'flex-col' : 'flex-wrap justify-end'}`}>
        {/* Named "Preview", not "Send": the send is the customer-approval
         *  panel above, which issues a real, single-use link. The preview is
         *  the SAME page the link opens, carrying this estimate's id — the
         *  button used to navigate bare, and the page answered "no estimate
         *  attached" for a link that had one (P1-2). */}
        <Button
          variant="outline"
          size="lg"
          onClick={() => navigate(`/customer-approval${ref ? `?estimate=${encodeURIComponent(ref)}` : ''}`)}
          disabled={!estimate}
          className={isMobile ? 'w-full' : ''}
        >
          <Icon name="ExternalLink" size={16} />
          {t('Preview Customer Approval')}
        </Button>
        <Button
          size="lg"
          /* Sending is the screen's one orange action until the customer has
           * signed; then approving is. */
          variant={estimate && !estimate.customerSignedAt ? 'outline' : 'primary'}
          onClick={() => void approve()}
          disabled={
            !estimate ||
            /* SAL-D2: a draft or a sent estimate may be approved; the server
             *  refuses any other state (422), so the button does too. */
            !estimateMayApprove(estimate.status) ||
            lapsed ||
            draftDirty ||
            approving ||
            !stage.chosen
          }
          className={isMobile ? 'w-full' : ''}
        >
          <Icon name="CheckCircle" size={18} />
          {estimate?.status === 'approved'
            ? t('Approved')
            : approving
              ? t('Saving...')
              : t('Approve Estimate')}
        </Button>
      </div>

      {/* Why the button above is not clickable, in the state it is in. */}
      {estimate && lapsed && estimate.status !== 'approved' && estimate.status !== 'rejected' ? (
        <p className="flex items-center justify-end gap-1.5 text-[13px] text-muted">
          <Icon name="Info" size={14} className="text-salis-blue" />
          {t('This quote has lapsed, so it cannot be approved. The customer needs a quote with a current date.')}
        </p>
      ) : null}

      {/* Say up front where the button will actually take them. Discovering
          your ceiling only after pressing Approve is the kind of thing that
          gets worked around. */}
      {!mayApprove ? (
        <p className="flex items-center justify-end gap-1.5 text-[13px] text-muted">
          <Icon name="Info" size={14} className="text-salis-blue" />
          {limit === 0
            ? t('Your role cannot approve estimates — this will be sent for sign-off.')
            : `${t('Above your approval limit')} (${t('Limit')}: SAR ${limit?.toLocaleString('en-US')})`}
        </p>
      ) : null}
    </div>
  )
}

function SumLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between text-[13px] text-body">
      <span>{label}</span>
      {children}
    </div>
  )
}
