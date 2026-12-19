import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { useBiLabel } from '@/components/ui/BiLabel'
import { Select } from '@/components/ui/Select'
import { Money, SummaryRow } from '@/components/ui/Money'
import { Panel } from '@/components/ui/FieldGrid'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDualDate } from '@/lib/format'
import { estimateValidity, type EstimateValidity } from '@/lib/estimate-validity'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { fetchCannedJobLines } from './canned-job-api'
import { StageTrail } from './StageFrame'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { CreateEstimatePanel } from './CreateEstimatePanel'
import { DraftLinesEditor } from './DraftLinesEditor'
import { EstimateCustomerPanel } from './EstimateCustomerPanel'
import { StageNotice } from './StageNotice'
import { useJobStage } from './useJobStage'
import { estimateMayApprove } from './estimate-eligibility'
import {
  approveEstimate,
  fetchEstimateLines,
  replaceEstimateLines,
  RepositoryError,
  type EstimateLineRow,
} from './api'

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
  const { t } = usePreferences()
  /* The shell's phone app bar names the page; this screen draws no header of
   * its own above the page's `h1`. */
  useMobileAppBar({ title: t('Cost Estimate') })
  const { can, canApprove, roleMeta } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const stage = useJobStage()
  const client = useQueryClient()
  const [selectedCannedJobId, setSelectedCannedJobId] = useState('')
  const [applying, setApplying] = useState(false)
  const [approving, setApproving] = useState(false)

  const estimates = useCollection('estimates', { filter: { jobCardId: stage.job?._id ?? '' } })
  const estimateRows = (estimates.data ?? []) as readonly Estimate[]
  /* While "Create the estimate" is in flight, useCreate puts the request body
   * into every estimates list as an `_optimistic` row: no code, no status, no
   * totals — and not filtered to this card. The screen shows only an estimate
   * the server returned, so the create panel stays up until it has one. */
  const estimate = estimateRows.find((row) => !(row as { _optimistic?: boolean })._optimistic)
  const ref = estimate?._id ?? estimate?.id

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
  const jobFindings = useCollection('inspectionFindings', {
    filter: { jobCardId: stage.job?._id ?? stage.job?.id ?? '' },
  })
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
    (finding) => finding.severity !== 'ok' && !finding.estimateLineId,
  )

  const cannedJobs = useCollection('cannedJobs')
  const activeCannedJobs = ((cannedJobs.data ?? []) as readonly RowOf<'cannedJobs'>[]).filter((j) => j.active)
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
      const merged = [
        ...lineRows.map((row) => ({
          description: row.description,
          descriptionAr: row.descriptionAr ?? undefined,
          kind: row.kind === 'labour' ? ('labour' as const) : ('part' as const),
          qty: row.qty,
          unitPriceHalalas: row.unitPriceHalalas,
          partSku: row.partSku ?? undefined,
        })),
        ...cannedLines.map((row) => ({
          description: row.description,
          descriptionAr: row.descriptionAr ?? undefined,
          kind: row.kind === 'labour' ? ('labour' as const) : ('part' as const),
          qty: row.qty,
          unitPriceHalalas: row.unitPriceHalalas,
          partSku: row.partSku ?? undefined,
        })),
      ]
      await replaceEstimateLines(ref, merged)
      await client.invalidateQueries({ queryKey: ['estimate-lines', ref] })
      setSelectedCannedJobId('')
      toast.show({ title: t('Package applied'), description: t('Estimate updated') })
    } catch (cause) {
      toast.show({
        title: t('Could not apply package'),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setApplying(false)
    }
  }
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
  const grandTotal = estimate?.totalHalalas != null ? estimate.totalHalalas / 100 : 0

  const mayApprove = canApprove(grandTotal)
  /* FIX-010: the quote's own deadline. A lapsed quote is refused by the
   * server's approval (`checkEstimateFresh`), so the button does not offer it
   * and the summary says why. */
  const validity = estimate ? estimateValidity(estimate) : null
  const lapsed = validity?.kind === 'lapsed'
  const limit = roleMeta.limit
  const linesLoading = estimates.isLoading || (Boolean(ref) && lines.isLoading)
  const lineItemsEmpty = (
    <EmptyState
      icon="ReceiptText"
      title={t('No line items to show')}
      description={
        !ref
          ? t('No estimate is linked to this job card yet.')
          : lines.isError
            ? lines.error?.code === 'unsupported'
              ? t("Line items are read from the workshop's server, which this build is not connected to.")
              : t("Line items load from the workshop's server. They could not be read just now.")
            : t('This estimate has no line items yet.')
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
        description:
          cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setApproving(false)
    }
  }

  const pageName = useBiLabel('Cost Estimate')
  const pageParts = useBiLabel('Parts').both
  const pageLabour = useBiLabel('Labor').both
  const pageRecommended = useBiLabel('Recommended from inspection').both
  const pageSummary = useBiLabel('Summary').both

  const partsColumns: Column<EstimateLineRow>[] = [
    {
      header: 'Description',
      cell: (row) => (
        <LineDescription
          description={row.description}
          recommended={recommendedLineIds.has(row.id)}
        />
      ),
    },
    { header: 'Quantity', cell: (row) => String(row.qty) },
    { header: 'Unit Price', cell: (row) => <Money sar={row.unitPriceHalalas / 100} /> },
    { header: 'Total', cell: (row) => <Money sar={(row.qty * row.unitPriceHalalas) / 100} className="font-semibold" /> },
  ]

  const labourColumns: Column<EstimateLineRow>[] = [
    {
      header: 'Description',
      cell: (row) => (
        <LineDescription
          description={row.description}
          recommended={recommendedLineIds.has(row.id)}
        />
      ),
    },
    { header: 'Hours', cell: (row) => row.qty.toFixed(1) },
    { header: 'Rate', cell: (row) => <span dir="ltr" className="font-mono">{`SAR ${(row.unitPriceHalalas / 100).toFixed(2)}/hr`}</span> },
    { header: 'Total', cell: (row) => <Money sar={(row.qty * row.unitPriceHalalas) / 100} className="font-semibold" /> },
  ]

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
          <p className="mt-0.5 text-sm text-muted" dir="ltr">
            {stage.job ? `${stage.job.id} · ${stage.job.veh}` : '—'}
          </p>
        </div>
      </div>

      {/* On a phone the stage bar above stands in for the rail. */}
      {isMobile ? null : <WorkflowStepper current={stage.stageLabel} />}

      <StageNotice stage={stage} />

      {/* No estimate yet: the first line is typed at the counter or taken
        * from a canned job, and the server opens the estimate from the card. */}
      {!estimate && !estimates.isLoading && stage.job && stage.chosen && isLive && can('estimates', 'c') ? (
        <CreateEstimatePanel job={stage.job} />
      ) : null}

      <Panel icon="Package" title={pageParts}>
        <DataTable
          caption="Parts line items"
          columns={partsColumns}
          rows={parts}
          rowKey={(row) => row.id}
          loading={linesLoading}
          empty={lineItemsEmpty}
          mobileCard={(row) => (
            <>
              <MobileCardHeader
                leading={<span className="text-[13px] text-body">{row.description}</span>}
                trailing={<span className="text-[13px] font-semibold text-heading"><Money sar={(row.qty * row.unitPriceHalalas) / 100} /></span>}
              />
              <MobileCardRow label={t('Quantity')} value={String(row.qty)} />
              <MobileCardRow label={t('Unit Price')}><Money sar={row.unitPriceHalalas / 100} /></MobileCardRow>
            </>
          )}
        />
      </Panel>

      <Panel icon="Wrench" title={pageLabour}>
        <DataTable
          caption="Labour line items"
          columns={labourColumns}
          rows={labour}
          rowKey={(row) => row.id}
          loading={linesLoading}
          empty={lineItemsEmpty}
          mobileCard={(row) => (
            <>
              <MobileCardHeader
                leading={<span className="text-[13px] text-body">{row.description}</span>}
                trailing={<span className="text-[13px] font-semibold text-heading"><Money sar={(row.qty * row.unitPriceHalalas) / 100} /></span>}
              />
              <MobileCardRow label={t('Hours')} value={row.qty.toFixed(1)} />
              <MobileCardRow label={t('Rate')}><span dir="ltr">{`SAR ${(row.unitPriceHalalas / 100).toFixed(2)}/hr`}</span></MobileCardRow>
            </>
          )}
        />
      </Panel>

      {/* P1-1 (C2): while the estimate is a DRAFT the line editor stays live —
        *  add, edit and remove labour and parts lines, parts picked from
        *  inventory, failed inspection items raised as lines. The moment it is
        *  sent or approved the tables above are the read-only record, and the
        *  server holds the same line. */}
      {estimate && estimate.status === 'draft' && isLive && can('estimates', 'e') ? (
        <Panel icon="ListChecks" title={t('Edit draft lines')}>
          <DraftLinesEditor
            estimateRef={ref as string}
            serverRows={lineRows}
            openFindings={openFindings.map((finding) => ({
              id: finding._id ?? finding.item,
              item: finding.item,
              severity: SEVERITY_LABEL[finding.severity] ?? finding.severity,
            }))}
            onSaved={() => undefined}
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
        {jobFindings.isLoading ? (
          <Loading inline label="Loading saved findings..." />
        ) : openFindings.length === 0 ? (
          <EmptyState icon="SearchCheck" title="No findings" />
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {openFindings.map((finding) => (
              <li
                key={finding._id ?? `${finding.category}-${finding.item}`}
                className="flex min-h-11 flex-wrap items-center gap-3 border-0 border-t border-solid border-border py-2 first:border-t-0"
              >
                <span className="min-w-0 flex-1 truncate text-[13px] text-body">{t(finding.item)}</span>
                <span className="inline-flex h-6 items-center whitespace-nowrap rounded bg-orange-tint px-2 font-action text-xs font-semibold text-salis-orange-ink">
                  {t(SEVERITY_LABEL[finding.severity] ?? finding.severity)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {mayEditEstimate ? (
        <Panel icon="PackagePlus" title={t('Apply a Canned Job')}>
          {cannedJobs.isLoading ? (
            <p className="text-[13px] text-muted">{t('Loading packages...')}</p>
          ) : activeCannedJobs.length === 0 ? (
            <p className="text-[13px] text-muted">
              {t('No canned jobs yet. Add one from the Canned Jobs catalog.')}
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                value={selectedCannedJobId}
                onChange={(e) => setSelectedCannedJobId(e.target.value)}
                aria-label={t('Canned job')}
                className="min-w-[220px] flex-1"
              >
                <option value="">{t('Choose a package...')}</option>
                {activeCannedJobs.map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.name} · SAR {(job.priceHalalas / 100).toFixed(2)}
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
      ) : null}

      <Card className={`flex flex-col gap-2.5 p-6 ${isMobile ? 'w-full' : 'self-end sm:min-w-[360px]'}`}>
        <h2 className="m-0 text-sm font-bold text-heading">{pageSummary}</h2>
        {lineRows.length > 0 ? (
          <>
            <SummaryRow label={t('Parts')} sar={partsSar} />
            <SummaryRow label={t('Labor')} sar={labourSar} />
          </>
        ) : null}
        <SummaryRow label={t('Subtotal')} sar={subtotal} />
        <SummaryRow label={t('VAT (15%)')} sar={vat} />
        <div className="flex justify-between border-t border-border pt-2.5 text-lg font-extrabold text-heading">
          <span>{t('Grand Total')}</span>
          <Money sar={grandTotal} className="font-extrabold" />
        </div>
        {validity ? <ValidityLine validity={validity} /> : null}
      </Card>

      {/* The customer's half of the approval: the approval link, and the
        * signature state the server reports back. */}
      {estimate ? <EstimateCustomerPanel estimate={estimate} /> : null}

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
          onClick={() => void approve()}
          disabled={
            !estimate ||
            /* SAL-11 (P1-3): a DRAFT is not a quote yet — the server refuses
             *  the move (422), so the button must not offer it. Issuing the
             *  approval link in the customer panel above marks the estimate
             *  sent, and that is the state a decision is made on. */
            !estimateMayApprove(estimate.status) ||
            lapsed ||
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
      ) : estimate && !estimateMayApprove(estimate.status) && estimate.status !== 'approved' && estimate.status !== 'rejected' ? (
        <p className="flex items-center justify-end gap-1.5 text-[13px] text-muted">
          <Icon name="Info" size={14} className="text-salis-blue" />
          {t('A draft is not a quote yet. Send it to the customer — issuing the approval link marks it sent — before approving.')}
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

/** The quote's validity under the summary (FIX-010).
 *
 *  The board draws "Valid until 31 Oct 2026" with its Hijri reading; both come
 *  from `formatDualDate`, read in Riyadh time. A lapsed quote says so in orange
 *  with an icon and words, never colour alone. An estimate with no date says
 *  that rather than assuming a period, and a row that does not carry the field
 *  at all (the fixture build) shows nothing — it is not known to have none. */
function ValidityLine({ validity }: { validity: EstimateValidity }) {
  const { t } = usePreferences()
  if (validity.kind === 'unknown') return null
  if (validity.kind === 'none') {
    return (
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
        <Icon name="Info" size={14} className="text-salis-blue" />
        {t('No validity date was set on this estimate.')}
      </p>
    )
  }
  const pair = validity.until ? formatDualDate(validity.until) : null
  const dates = pair ? (
    <>
      <span dir="ltr" lang="en">{pair.gregorian}</span>
      <span aria-hidden="true"> · </span>
      <span lang="ar" dir="rtl">{pair.hijri}</span>
    </>
  ) : null
  if (validity.kind === 'lapsed') {
    return (
      <div className="mt-1 flex items-start gap-1.5 text-xs">
        <Icon name="Clock" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
        <p className="m-0">
          <span className="font-bold text-salis-orange-ink">{t('This estimate has expired')}</span>
          {dates ? (
            <span className="block text-body">
              {t('It was valid until')} {dates}
            </span>
          ) : null}
        </p>
      </div>
    )
  }
  return (
    <p className="mt-1 flex items-start gap-1.5 text-xs text-body">
      <Icon name="CalendarClock" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span>
        {t('Valid until')} {dates}
      </span>
    </p>
  )
}

/** A line's description, marked when the inspection is why it is here.
 *
 *  The canvas groups these separately and tags the group "Customer optional",
 *  which is accurate: a recommended line is one the customer opts into, and
 *  that choice is already made — with real persistence — on the customer
 *  approval screen, which sends the accepted line ids with the approval
 *  (`estimateApproveBody.acceptedLineIds`, `EstimateApproval.tsx`). So this
 *  marks which lines that choice will be about rather than offering a second
 *  copy of the control here, where unticking a line would change nothing. */
function LineDescription({
  description,
  recommended,
}: {
  description: string
  recommended: boolean
}) {
  // `BiLabel` is not used for the chip itself: its sub-label is `text-muted`,
  // a slate picked for a white card, and on the orange chip it reads as a
  // different, dimmer word rather than the same word in the other language.
  // These two spans carry the chip's own ink.
  const { primary, secondary, otherLang } = useBiLabel('Recommended')
  if (!recommended) return <>{description}</>
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {description}
      <span className="inline-flex items-baseline gap-1 rounded-full bg-chip-orange px-2 py-0.5 font-action text-chip-orange-ink">
        <span className="text-[10px] font-semibold">{primary}</span>
        <span aria-hidden="true" lang={otherLang} className="text-[10px] opacity-80">
          · {secondary}
        </span>
      </span>
    </span>
  )
}
