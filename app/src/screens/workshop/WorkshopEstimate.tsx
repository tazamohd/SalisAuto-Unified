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
import { ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { useModal } from '@/components/ui/Modal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { queryKeys, useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { fetchCannedJobLines } from './canned-job-api'
import { StageTrail } from './StageFrame'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { CreateEstimatePanel } from './CreateEstimatePanel'
import { DraftLinesEditor } from './DraftLinesEditor'
import { EstimateCustomerPanel } from './EstimateCustomerPanel'
import { EstimateLinesEditor } from './EstimateLinesEditor'
import { FindingReviewModal } from './FindingReviewModal'
import { StageNotice } from './StageNotice'
import { useJobStage } from './useJobStage'
import { useEstimateRefusalText } from './estimate-refusals'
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
  const { confirm } = useModal()
  const refusalText = useEstimateRefusalText()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const stage = useJobStage()
  const client = useQueryClient()
  const putForward = useUpdate('estimates')
  const [selectedCannedJobId, setSelectedCannedJobId] = useState('')
  const [applying, setApplying] = useState(false)
  const [approving, setApproving] = useState(false)
  /** The inspection finding whose review modal is open — the existing GL-06
   *  flow (`FindingReviewModal`) is how a finding becomes a recommended line:
   *  `POST /inspection-findings/:id/advisor-release` appends the line and
   *  links the finding in one transaction. */
  const [reviewing, setReviewing] = useState<RowOf<'inspectionFindings'> | null>(null)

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
  /* C2 (22–23 Nov audit): while the estimate is still undecided its line
   * editor stays live. Draft and sent are the two states the server's
   * full-replace PATCH accepts lines for — approved is a 409 and rejected is
   * final — so the editor shows for exactly those. Live only: the fixture
   * repository cannot PATCH an estimate. */
  const linesEditable =
    mayEditEstimate && isLive && (estimate?.status === 'draft' || estimate?.status === 'sent')

  /** Applies a canned job's lines onto this estimate, through the same
   *  full-replace `PATCH /estimates/:id` the estimate's own edit flow uses
   *  (`server/src/routes/estimates.ts`) — the existing lines travel with it,
   *  since the route replaces the whole set rather than appending. */
  async function applyCannedJob() {
    /* Same full-replace seed rule as the line editor (Codex finding 4): the
     * merge must start from the set the server holds, so until the lines
     * fetch has succeeded there is nothing safe to apply onto — the button
     * below is disabled on the same condition. */
    if (!selectedCannedJobId || !estimate || !ref || !lines.data) return
    setApplying(true)
    try {
      const { rows: cannedLines } = await fetchCannedJobLines(selectedCannedJobId)
      const merged = [
        ...lines.data.rows.map((row) => ({
          /* The existing lines keep their ids across the full-replace, so a
           * released finding's `estimateLineId` link survives the apply. */
          _id: row.id,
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
        description: refusalText(cause, t('Something went wrong. Nothing was saved.')),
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

  /* The approve action needs the `estimates:a` grant *and* the SAR ceiling.
   * The ceiling alone used to decide here, so a role with a limit but no
   * approve grant (the service advisor the audit caught) was offered a button
   * the server answers with 403 — now that role routes to the approval inbox
   * like any over-ceiling estimate. */
  const mayApprove = can('estimates', 'a') && canApprove(grandTotal)
  /* C3's draft path has a gate of its own: `approve()` first puts the draft
   * forward (the PATCH, which needs `estimates:e` and a live API — the fixture
   * repository cannot PATCH an estimate), then approves or hands off to the
   * inbox. The button offers the flow exactly when that first step can run —
   * `estimateMayApprove('draft')` is false by design (SAL-11), so gating the
   * button on it alone left "Send & approve" permanently disabled
   * (Vercel review, PR 316). Same rule as `EstimateDetail`'s
   * `maySendAndApprove`. */
  const draftSendAndDecide = isLive && estimate?.status === 'draft' && can('estimates', 'e')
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
      /* The approval inbox lists *sent* estimates (SAL-11), so a draft is put
       * forward first — otherwise "sent for sign-off" would be untrue and the
       * approver would find nothing waiting. Needs `estimates:e`, which is the
       * same grant the customer panel's send uses. */
      if (estimate.status === 'draft' && can('estimates', 'e')) {
        try {
          await putForward.mutateAsync({
            id: estimate._id ?? estimate.id,
            patch: { status: 'sent' } as Partial<RowOf<'estimates'>>,
          })
        } catch (cause) {
          toast.show({
            title: t("Couldn't send the estimate"),
            description: refusalText(cause, t('Something went wrong. Nothing was saved.')),
            error: true,
          })
          return
        }
      }
      toast.show({
        title: t('Above your approval limit'),
        description: t('Sent to the approval inbox for sign-off.'),
      })
      navigate('/approval-inbox')
      return
    }
    /* C3 (22–23 Nov audit): the lifecycle only allows sent → approved — a
     * draft is not a quote yet (SAL-11) — and approving a draft used to fire
     * the POST anyway and swallow the 422. The in-shop path is now explicit:
     * on a draft, the advisor confirms "send, then approve", the estimate is
     * put forward through the same PATCH the approval-link send uses
     * (draft → sent is on the edit whitelist), and only then is the approve
     * action called. The lifecycle, the ceiling and segregation of duties all
     * stay the server's. */
    const wasDraft = estimate.status === 'draft'
    if (wasDraft) {
      const ok = await confirm({
        title: 'Send and approve?',
        description:
          'This estimate is still a draft. It will be marked as sent — put forward to the customer — and then approved in one step. The customer still signs separately (approval link, or the SMS code at the counter).',
        icon: 'Send',
        confirmLabel: 'Send & approve',
        variant: 'lifecycle',
      })
      if (!ok) return
    }
    /* The shop's approval of the spend (ceiling, segregation of duties,
     * freshness — all the server's). It does not move the card itself: repair
     * waits for this *and* the customer's signature (gate D-215), and the
     * server moves the card when the second of the two lands. A hand move to
     * repair is refused by the stage gate, so none is attempted here. */
    setApproving(true)
    try {
      if (wasDraft) {
        await putForward.mutateAsync({
          id: estimate._id ?? estimate.id,
          patch: { status: 'sent' } as Partial<RowOf<'estimates'>>,
        })
      }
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
      /* The server's own refusal, shown rather than swallowed (the audit's
       * silent 422): the lifecycle, ceiling and segregation-of-duties
       * sentences all name which rule said no, and the known ones carry an
       * Arabic reading (`estimate-refusals.ts`). */
      toast.show({
        title: t("Couldn't approve"),
        description: refusalText(cause, t('Something went wrong. Nothing was saved.')),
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
      {/* Mounted only on a successful lines fetch (finding 4): seeded from a
        *  failed or pending read, a save from this editor would silently drop
        *  the server's own lines. The gated editor above already shows the
        *  loading and error states for this section. */}
      {estimate && estimate.status === 'draft' && isLive && can('estimates', 'e') && lines.isSuccess ? (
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
                {/* C2: a finding becomes a recommended line through the GL-06
                    review flow — the modal shows the one step the finding's
                    stage allows this role (ask the supervisor, decide, or
                    price it onto the estimate), and the advisor-release route
                    appends the line and links the finding in one transaction.
                    Only on a still-editable estimate: the release route
                    refuses a decided one. */}
                {linesEditable && finding._id ? (
                  <Button variant="outline" size="sm" onClick={() => setReviewing(finding)}>
                    <Icon name="Plus" size={13} />
                    {t('Add to estimate')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* C2: the live line editor — add, edit, delete, through the same
        * full-replace PATCH the canned-job apply below uses. The editor
        * saves the whole set it was seeded with, so it only mounts once the
        * lines fetch has actually succeeded: seeded from a loading or failed
        * fetch it would silently drop the existing lines on save (Codex
        * finding 4). Sent estimates only: a draft already has the richer
        * «Edit draft lines» editor above, and two full-replace editors of the
        * same lines on one screen let a save from one silently delete a line
        * just added through the other (Vercel review, PR 316). */}
      {linesEditable && ref && estimate?.status === 'sent' ? (
        <Panel icon="ListChecks" title={t('Edit line items')}>
          {lines.isLoading ? (
            <Loading inline label="Loading line items..." />
          ) : lines.isError || !lines.data ? (
            <ErrorState
              description={t("Line items load from the workshop's server. They could not be read just now.")}
              onRetry={() => void lines.refetch()}
            />
          ) : (
            <EstimateLinesEditor
              estimateRef={ref}
              lines={lines.data.rows}
              onSaved={async () => {
                await client.invalidateQueries({ queryKey: ['estimate-lines', ref] })
                await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
              }}
            />
          )}
        </Panel>
      ) : null}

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
                disabled={!selectedCannedJobId || applying || !lines.data}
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
             *  a bare approve (422), so the button does not offer one. What a
             *  draft *can* run is C3's send-then-decide flow in `approve()`,
             *  which puts the draft forward first — enabled exactly when that
             *  first step can (`draftSendAndDecide`). */
            !(estimateMayApprove(estimate.status) || draftSendAndDecide) ||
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
              : estimate?.status === 'draft' && mayApprove
                ? t('Send & approve')
                : t('Approve Estimate')}
        </Button>
      </div>

      {reviewing ? <FindingReviewModal finding={reviewing} onClose={() => setReviewing(null)} /> : null}
      {/* Why the button above is not clickable, in the state it is in —
        * absent when the draft flow above IS clickable (`draftSendAndDecide`),
        * where "send it first" would contradict the working button. */}
      {estimate && !estimateMayApprove(estimate.status) && !draftSendAndDecide && estimate.status !== 'approved' && estimate.status !== 'rejected' ? (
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
          {limit === 0 || !can('estimates', 'a')
            ? t('Your role cannot approve estimates — this will be sent for sign-off.')
            : `${t('Above your approval limit')} (${t('Limit')}: SAR ${limit?.toLocaleString('en-US')})`}
        </p>
      ) : null}
    </div>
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
