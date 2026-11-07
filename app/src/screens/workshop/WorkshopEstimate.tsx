import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MonoId } from '@/components/ui/MonoId'
import { Select } from '@/components/ui/Select'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Money, SummaryRow } from '@/components/ui/Money'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { approvalLinks, isLive } from '@/data/repository'
import { fetchCannedJobLines } from './canned-job-api'
import { CreateEstimatePanel } from './CreateEstimatePanel'
import { EstimateCustomerPanel } from './EstimateCustomerPanel'
import { StageNotice } from './StageNotice'
import { StageActions, StageHeader, StagePanel } from './StageFrame'
import { useJobStage } from './useJobStage'
import { approveEstimate, fetchEstimateLines, replaceEstimateLines, RepositoryError, type EstimateLineRow } from './api'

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
export function WorkshopEstimate() {
  const { t } = usePreferences()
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
  const estimate = estimateRows[0]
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

  const subtotal = estimate?.subtotalHalalas != null ? estimate.subtotalHalalas / 100 : 0
  const vat = estimate?.taxHalalas != null ? estimate.taxHalalas / 100 : 0
  const grandTotal = estimate?.totalHalalas != null ? estimate.totalHalalas / 100 : 0
  const discount = estimate?.discountHalalas ? estimate.discountHalalas / 100 : 0
  const closed = estimate?.status === 'approved' || estimate?.status === 'rejected'
  /* One orange action per view (MASTER §1.3). While the customer still has to
   * be asked, «إرسال للعميل» on the approval panel is it and the shop's own
   * approval steps down to secondary; with no link to send, approval is the
   * primary again. */
  const sendIsPrimary = Boolean(estimate) && !closed && can('estimates', 'e') && approvalLinks !== null

  const mayApprove = canApprove(grandTotal)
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
            ? t('Line items load from the API. Connect a live server to see them.')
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
     * freshness — all the server's). It no longer moves the card itself: repair
     * waits for this *and* the customer's signature (gate D-215), and the server
     * moves the card to repair when the second of the two lands. */
    setApproving(true)
    try {
      const after = (await approveEstimate(estimate._id ?? estimate.id)) as { customerSignedAt?: string | null }
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      await client.invalidateQueries({ queryKey: queryKeys.all('jobs') })
      if (after.customerSignedAt && stage.job) {
        toast.show({ title: t('Estimate approved'), description: t('Approved and signed. The job card moves to repair.') })
        navigate(`/job-card-detail?id=${encodeURIComponent(stage.job.id)}`)
      } else {
        toast.show({ title: t('Estimate approved'), description: t('Repair starts once the customer signs.') })
      }
    } catch (cause) {
      toast.show({
        title: t("Couldn't approve"),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setApproving(false)
    }
  }

  const partsColumns: Column<EstimateLineRow>[] = [
    { header: 'Description', cell: (row) => row.description },
    { header: 'Quantity', cell: (row) => String(row.qty) },
    { header: 'Unit Price', cell: (row) => <Money sar={row.unitPriceHalalas / 100} /> },
    { header: 'Total', cell: (row) => <Money sar={(row.qty * row.unitPriceHalalas) / 100} className="font-semibold" /> },
  ]

  const labourColumns: Column<EstimateLineRow>[] = [
    { header: 'Description', cell: (row) => row.description },
    { header: 'Hours', cell: (row) => row.qty.toFixed(1) },
    { header: 'Rate', cell: (row) => <span dir="ltr" className="font-mono">{`SAR ${(row.unitPriceHalalas / 100).toFixed(2)}/hr`}</span> },
    { header: 'Total', cell: (row) => <Money sar={(row.qty * row.unitPriceHalalas) / 100} className="font-semibold" /> },
  ]

  const approveButton = (
    <Button
      size="lg"
      variant={sendIsPrimary ? 'secondary' : 'primary'}
      onClick={() => void approve()}
      loading={approving}
      disabled={!estimate || closed || !stage.chosen}
      className={isMobile ? (sendIsPrimary ? 'w-full' : 'flex-1') : 'min-w-[220px]'}
    >
      <Icon name="CheckCircle" size={18} />
      {estimate?.status === 'approved' ? t('Approved') : <Bilingual en="Approve Estimate" ar="اعتماد عرض السعر" inline />}
    </Button>
  )

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage="Estimate"
        title="Cost Estimate"
        titleEn="Cost Estimate"
        job={stage.job}
        meta={
          estimate ? (
            <span className="flex flex-wrap items-center gap-2">
              <MonoId id={estimate.id} to={`/estimate-detail?id=${encodeURIComponent(estimate.id)}`} />
              <StatusChip tone={toneOf(estimate.status)}>{t(estimate.status)}</StatusChip>
            </span>
          ) : null
        }
      />

      <StageNotice stage={stage} />

      {!estimate && !estimates.isLoading && stage.job && stage.chosen && isLive && can('estimates', 'c') ? (
        <CreateEstimatePanel job={stage.job} />
      ) : null}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <StagePanel icon="Package" title="Parts">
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
                    leading={<span className="text-sm text-body">{row.description}</span>}
                    trailing={<Money sar={(row.qty * row.unitPriceHalalas) / 100} className="text-sm font-semibold text-heading" />}
                  />
                  <MobileCardRow label={t('Quantity')} value={String(row.qty)} />
                  <MobileCardRow label={t('Unit Price')}><Money sar={row.unitPriceHalalas / 100} /></MobileCardRow>
                </>
              )}
            />
          </StagePanel>

          <StagePanel icon="Wrench" title="Labor">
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
                    leading={<span className="text-sm text-body">{row.description}</span>}
                    trailing={<Money sar={(row.qty * row.unitPriceHalalas) / 100} className="text-sm font-semibold text-heading" />}
                  />
                  <MobileCardRow label={t('Hours')} value={row.qty.toFixed(1)} />
                  <MobileCardRow label={t('Rate')}><span dir="ltr" className="font-mono">{`SAR ${(row.unitPriceHalalas / 100).toFixed(2)}/hr`}</span></MobileCardRow>
                </>
              )}
            />
          </StagePanel>

          {mayEditEstimate ? (
            <StagePanel icon="PackagePlus" title="Apply a Canned Job">
              {cannedJobs.isLoading ? (
                <p className="m-0 text-sm text-muted">{t('Loading packages...')}</p>
              ) : activeCannedJobs.length === 0 ? (
                <p className="m-0 text-sm text-muted">
                  {t('No canned jobs yet. Add one from the Canned Jobs catalog.')}
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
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
                    variant="secondary"
                    onClick={() => void applyCannedJob()}
                    loading={applying}
                    disabled={!selectedCannedJobId}
                  >
                    <Icon name="Plus" size={14} />
                    {t('Apply to Estimate')}
                  </Button>
                </div>
              )}
            </StagePanel>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          {/* The server's own figures (§5b): subtotal, discount and VAT 15 % on
            * their own lines, then the total — displayed, never re-summed. */}
          <Card className="flex flex-col gap-3 p-6" data-testid="estimate-totals">
            <h2 className="m-0 font-display text-base text-heading">
              <Bilingual en="Estimate total" ar="إجمالي عرض السعر" />
            </h2>
            {/* Parts and labour are display-only `qty × unit` sums of the lines
              * above, as the tables' own row totals are; the subtotal, VAT and
              * total under them are the server's. */}
            <SummaryRow label={t('Parts')} sar={parts.reduce((sum, row) => sum + row.qty * row.unitPriceHalalas, 0) / 100} muted />
            <SummaryRow label={t('Labor')} sar={labour.reduce((sum, row) => sum + row.qty * row.unitPriceHalalas, 0) / 100} muted />
            <SummaryRow label={t('Subtotal')} sar={subtotal} />
            {discount ? <SummaryRow label={t('Discount')} sar={-discount} /> : null}
            <SummaryRow label={t('VAT (15%)')} sar={vat} />
            <div className="flex items-baseline justify-between gap-3 border-0 border-t border-solid border-border pt-3 text-heading">
              <span className="text-base font-bold">{t('Grand Total')}</span>
              <Money sar={grandTotal} className="text-2xl font-bold" />
            </div>
          </Card>

          {estimate ? <EstimateCustomerPanel estimate={estimate} /> : null}
        </div>
      </div>

      {/* Say up front where the button will actually take them. Discovering
          your ceiling only after pressing Approve is the kind of thing that
          gets worked around. */}
      <StageActions
        note={
          !mayApprove ? (
            <p className="m-0 flex items-center justify-end gap-1.5">
              <Icon name="Info" size={14} className="flex-shrink-0 text-link" />
              {limit === 0
                ? t('Your role cannot approve estimates — this will be sent for sign-off.')
                : `${t('Above your approval limit')} (${t('Limit')}: SAR ${limit?.toLocaleString('en-US')})`}
            </p>
          ) : null
        }
        /* Sending the link and the counter signature live on the customer
           approval panel; this is the shop's own approval. */
        secondary={sendIsPrimary ? approveButton : undefined}
        primary={sendIsPrimary ? null : approveButton}
      />
    </div>
  )
}

