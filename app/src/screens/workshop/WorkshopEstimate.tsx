import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Money, SummaryRow, parseSar } from '@/components/ui/Money'
import { Panel } from '@/components/ui/FieldGrid'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive, type RepositoryError } from '@/data/repository'
import { canApprove } from '@/data/rbac'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import {
  approveEstimate,
  createEstimateFromFindings,
  fetchFindings,
  transitionFailureMessage,
  type FindingRow,
} from './api'
import { StageFrame } from './StageFrame'
import { stageBusy } from './StageNotice'
import { useJobStage } from './useJobStage'

/** The live estimate row carries the VAT split the server computed; the
 *  fixture row carries only the pre-formatted `amount`. Both shapes reach this
 *  screen, so the split fields are optional. */
type EstimateRow = RowOf<'estimates'> & {
  _id?: string
  status?: string
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  totalHalalas?: number
  jobCardId?: string | null
  submittedBy?: string | null
  approvedBy?: string | null
}

/** What the advisor prices one failed finding at. Kept as strings because that
 *  is what an input holds; converted to halalas only on submit. */
interface PricedLine {
  qty: string
  unit: string
}

const EMPTY_PRICING: Record<string, PricedLine> = {}

/** `SAR 45` / `45` / `45.50` → `4500` halalas. NaN and negatives return null so
 *  the caller can name the line that is not priced yet. */
function parseHalalas(raw: string): number | null {
  const sar = Number(raw.trim())
  if (!Number.isFinite(sar) || sar < 0) return null
  return Math.round(sar * 100)
}

/** Stage 3 — price the work found during inspection.
 *
 *  The lines come from the job card's recorded findings, priced by the advisor
 *  — the prototype's fixed parts/labour tables were the same four lines for
 *  every job card in the database, which is the fabrication this rebuild
 *  removes. `POST /jobs/:id/estimate` derives each line's description from the
 *  finding it prices, takes the customer and vehicle from the job card, and
 *  sums the totals server-side — nothing on this screen computes a figure the
 *  server will be asked to trust.
 *
 *  Approval is the real one, `POST /estimates/:id/approve`: the freshness
 *  check, the role's SAR ceiling and segregation of duties, in that order. A
 *  role above its ceiling — or a technician, whose ceiling is zero — is routed
 *  to the Approval Inbox rather than shown a button that cannot succeed. Work
 *  itself is locked until the approval exists: the server refuses
 *  estimate → repair without an approved estimate, so "Start Repair" appears
 *  only once one has. */
export function WorkshopEstimate() {
  const { t } = usePreferences()
  const { can, role, roleMeta } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const client = useQueryClient()
  const stage = useJobStage()

  const job = stage.job
  const jobRef = job?._id ?? job?.id
  const atEstimateStage = !job?.stage || job.stage === 'estimate'

  /* The findings this job recorded — live only; the fixtures hold no findings,
   *  and pricing an estimate on invented verdicts is exactly the fake
   *  completion this build refuses. */
  const findings = useQuery<{ rows: FindingRow[] }, RepositoryError>({
    queryKey: ['job-findings', jobRef],
    queryFn: () => fetchFindings(jobRef as string),
    enabled: Boolean(jobRef) && isLive,
    retry: false,
  })

  /* The job's estimate, if one has been raised. Server-side filter: an empty
   *  id matches nothing, which is the right answer while there is no job. */
  const estimates = useCollection('estimates', { filter: { jobCardId: job?._id ?? '' } })
  const estimate = (estimates.data ?? [])[0] as EstimateRow | undefined
  const estimateRef = estimate?._id ?? estimate?.id
  const estimateLive = estimate && estimate.status !== 'rejected'

  const [pricing, setPricing] = useState<Record<string, PricedLine>>(EMPTY_PRICING)
  const [busy, setBusy] = useState<'create' | 'approve' | null>(null)

  const failed = useMemo(
    () => (findings.data?.rows ?? []).filter((row) => row.verdict === 'fail'),
    [findings.data],
  )

  const amount = useMemo(() => {
    if (!estimate) return 0
    return estimate.totalHalalas != null ? estimate.totalHalalas / 100 : parseSar(estimate.amount)
  }, [estimate])

  /** The client's half of the approval gate: authority on estimates plus the
   *  role's ceiling. The server re-checks both, and the different-approver
   *  rule besides — the submitter's own approval is refused there with its own
   *  sentence, which the toast shows verbatim. */
  const mayApprove =
    Boolean(estimate) &&
    can('estimates', 'a') &&
    canApprove(role, amount, 'estimates') &&
    estimate?.status !== 'approved' &&
    estimate?.status !== 'rejected'

  const priced = (finding: FindingRow): PricedLine =>
    pricing[finding.id] ?? { qty: '1', unit: '' }
  const setPriced = (findingId: string, patch: Partial<PricedLine>) =>
    setPricing((prev) => ({
      ...prev,
      [findingId]: { ...(prev[findingId] ?? { qty: '1', unit: '' }), ...patch },
    }))

  async function create() {
    if (!jobRef || failed.length === 0) return
    const lines = failed.map((finding) => {
      const line = priced(finding)
      return {
        findingId: finding.id,
        qty: Number(line.qty.trim()) || 0,
        unitPriceHalalas: parseHalalas(line.unit) ?? -1,
      }
    })
    if (lines.some((line) => line.qty <= 0) || lines.some((line) => line.unitPriceHalalas < 0)) {
      toast.show({
        title: t('Unpriced work'),
        description: t('Every failed finding needs a quantity and a unit price.'),
        error: true,
      })
      return
    }
    setBusy('create')
    try {
      await createEstimateFromFindings(jobRef, { lines })
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      toast.show({ title: t('Estimate created'), description: job?.id })
    } catch (cause) {
      toast.show({
        title: t("Couldn't create the estimate"),
        description: transitionFailureMessage(cause, t('The estimate could not be created.')),
        error: true,
      })
    } finally {
      setBusy(null)
    }
  }

  async function approve() {
    if (!estimate || !estimateRef) return
    if (!mayApprove) {
      toast.show({
        title: t('Above your approval limit'),
        description: t('Sent to the approval inbox for sign-off.'),
      })
      navigate('/approval-inbox')
      return
    }
    setBusy('approve')
    try {
      await approveEstimate(estimateRef)
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      toast.show({ title: t('Estimate approved'), description: estimate.id })
    } catch (cause) {
      toast.show({
        title: t('Approval failed'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(null)
    }
  }

  /* ------------------------------------------------------------------ view */

  const notice =
    job?.stage && job.stage !== 'estimate' ? (
      <p className="text-[13px] text-muted">
        {t('This job card is not at the estimate stage.')}{' '}
        <span dir="ltr" className="font-mono">
          {job.stage}
        </span>
      </p>
    ) : null

  const actions = (
    <>
      {estimateLive ? (
        <>
          <Button variant="outline" size="lg" icon="Send" onClick={() => navigate('/customer-approval')}>
            {t('Send to Customer')}
          </Button>
          {estimate?.status === 'approved' ? (
            <Button
              size="lg"
              icon="Wrench"
              loading={stage.status === 'saving'}
              loadingLabel="Saving..."
              disabled={stageBusy(stage) || !atEstimateStage}
              onClick={() => void stage.advance('repair', { then: '/workshop-qc' })}
            >
              {t('Start Repair')}
            </Button>
          ) : (
            <Button
              size="lg"
              icon="CheckCircle"
              loading={busy === 'approve'}
              loadingLabel="Saving..."
              disabled={busy === 'create'}
              onClick={() => void approve()}
            >
              {t('Approve Estimate')}
            </Button>
          )}
        </>
      ) : (
        <Button
          size="lg"
          icon="Calculator"
          loading={busy === 'create'}
          loadingLabel="Saving..."
          disabled={
            busy === 'approve' ||
            failed.length === 0 ||
            !atEstimateStage ||
            !isLive ||
            findings.isLoading
          }
          onClick={() => void create()}
        >
          {t('Create Estimate')}
        </Button>
      )}
    </>
  )

  return (
    <StageFrame
      icon="Calculator"
      title="Cost Estimate"
      stage={stage}
      subtitle={<span dir="ltr">{job ? `${job.id} · ${job.veh}` : '—'}</span>}
      notice={notice}
      actions={actions}
    >
      {estimateLive ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
          <Panel icon="FileText" title={t('Estimate')}>
            <div className="flex items-center gap-3 py-1">
              <span className="flex flex-shrink-0 rounded-lg bg-salis-blue/[.08] p-1.5 text-salis-blue">
                <Icon name="Calculator" size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[13px] font-medium text-body" dir="ltr">
                  {estimate?.id}
                </p>
                <p className="mt-px text-[11px] text-muted">
                  {estimate?.status === 'approved'
                    ? t('The estimate is approved — repair can start.')
                    : t('This estimate is waiting for approval.')}
                </p>
              </div>
              {estimate?.status ? (
                <StatusBadge value={estimate.status} label={t(estimate.status)} />
              ) : null}
            </div>
            <p className="mt-2 text-[12px] text-muted">
              <Link
                to={`/estimate-detail?id=${encodeURIComponent(estimate?.id ?? '')}`}
                className="font-action font-medium text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
              >
                {t('Open estimate')}
              </Link>
              {' · '}
              {t('The lines and who raised it are on the estimate record.')}
            </p>
          </Panel>

          <Card className="flex w-full flex-col gap-2.5 p-6 sm:self-end lg:w-full">
            {estimate?.subtotalHalalas != null ? (
              <>
                <SummaryRow label={t('Subtotal')} halalas={estimate.subtotalHalalas} />
                <SummaryRow label={t('VAT (15%)')} halalas={estimate.taxHalalas} />
              </>
            ) : null}
            <div className="flex justify-between border-t border-border pt-2.5 text-lg font-extrabold text-heading">
              <span>{t('Grand Total')}</span>
              <Money sar={amount} className="font-extrabold" />
            </div>
          </Card>
        </div>
      ) : findings.isLoading ? (
        <Loading inline label="Loading findings..." />
      ) : findings.isError ? (
        <EmptyState
          icon="CloudOff"
          title={t("Couldn't load the findings")}
          description={findings.error?.message}
        />
      ) : failed.length === 0 ? (
        <EmptyState
          icon="SearchCheck"
          title={findings.data?.rows.length ? t('Nothing failed inspection') : t('No findings recorded for this job card yet.')}
          description={
            findings.data?.rows.length
              ? t('There is no work to price from the findings. Raise any remaining work from Estimates.')
              : t('Complete the inspection first — the estimate is priced from what it found.')
          }
          action={
            <Link to="/estimates" className="font-action text-[13px] font-medium">
              {t('Back to Estimates')}
            </Link>
          }
        />
      ) : (
        <Panel
          icon="Package"
          title={t('Price the failed findings')}
          action={
            <span className="font-mono text-[11px] font-semibold text-muted" dir="ltr">
              {failed.length}
            </span>
          }
        >
          <div className="flex flex-col">
            {failed.map((finding) => {
              const line = priced(finding)
              return (
                <div
                  key={finding.id}
                  className="flex min-h-[44px] flex-col gap-2 border-b border-border py-2.5 last:border-b-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-body">
                      {t(finding.item)}
                    </p>
                    <p className="mt-px text-[11px] text-muted">{t(finding.system)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5">
                      <span className="font-action text-[11px] font-medium text-muted">
                        {t('Quantity')}
                      </span>
                      <Input
                        inputMode="decimal"
                        dir="ltr"
                        value={line.qty}
                        onChange={(e) => setPriced(finding.id, { qty: e.target.value })}
                        className="w-16 text-center font-mono"
                        aria-label={`${t('Quantity')} — ${t(finding.item)}`}
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="font-action text-[11px] font-medium text-muted">
                        {t('Unit Price')}
                      </span>
                      <Input
                        inputMode="decimal"
                        dir="ltr"
                        placeholder="SAR"
                        value={line.unit}
                        onChange={(e) => setPriced(finding.id, { unit: e.target.value })}
                        className="w-24 font-mono"
                        aria-label={`${t('Unit Price')} — ${t(finding.item)}`}
                      />
                    </label>
                  </div>
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-[11px] text-muted">
            {t('Each line is priced from the finding the inspection recorded; the totals are computed when the estimate is saved.')}
          </p>
        </Panel>
      )}

      {/* Say up front where the button will actually take them. Discovering
          your ceiling only after pressing Approve is the kind of thing that
          gets worked around. */}
      {estimateLive && estimate?.status !== 'approved' && !mayApprove ? (
        <p className="flex items-center gap-1.5 text-[13px] text-muted sm:justify-end">
          <Icon name="Info" size={14} className="text-salis-blue" />
          {roleMeta.limit === 0
            ? t('Your role cannot approve estimates — this will be sent for sign-off.')
            : `${t('Above your approval limit')} (${t('Limit')}: SAR ${roleMeta.limit?.toLocaleString('en-US')})`}
        </p>
      ) : null}
    </StageFrame>
  )
}
