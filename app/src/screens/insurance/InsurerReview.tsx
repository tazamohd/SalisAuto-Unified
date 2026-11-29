import { useState, type FocusEvent } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  rules,
  type InsurerDecision,
  type InsurerDecisionResult,
  type InsurerQueueFilter,
  type InsurerQueueItem,
  type InsurerReviewView,
} from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import {
  LineDecisionTable,
  lineApprovedHalalas,
  type DecisionLine,
  type LineDecisionPatch,
} from '@/components/ui/LineDecisionTable'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Textarea } from '@/components/ui/Textarea'
import { insuranceFlowApi, RepositoryError } from '@/data/repository'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ReadError, useErrorText } from '@/screens/parts/partsFlowBits'
import {
  ClaimPhotos,
  FactRow,
  InsuranceFlowUnavailable,
  InvoiceSplit,
  retryUnlessAnswered,
  ReviewStateChip,
  SlaChip,
  Stamp,
  ValidationChip,
  useInsuranceMessage,
} from './insuranceFlowBits'

/** I2 · Insurer assessor review (`/insurer-portal/review?claim=`) — HANDOFF §6,
 *  `screens/insurance/Insurer-Review.html`, in the insurer portal's shell.
 *
 *  The queue lists the claims waiting on this insurer (all, new, or
 *  supplementary estimates); a claim opens beside it for review. The assessor —
 *  and only the assessor — decides every line: approve, adjust (an approved
 *  amount below the requested one, with a reason) or reject (with a reason).
 *  Every line is decided before the decision can be sent. Approving issues the
 *  authorization (AUTH-YYYY-NNNN); rejecting the claim, or asking for a
 *  surveyor, needs a reason.
 *
 *  Honesty rules: the Najm check is `unverified` until the Najm port is
 *  configured and is drawn as unverified, never as matched. The assessor sees
 *  sale prices only. Totals are the contract's rule applied to the decisions on
 *  screen (`insurerTotalsOf`, the function the server runs), never typed; once
 *  a decision is in, the server's own totals are shown. */

export function InsurerReview() {
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<InsurerQueueFilter>('all')
  if (!insuranceFlowApi) return <InsuranceFlowUnavailable />
  const claimId = params.get('claim')
  const select = (id: string) => setParams({ claim: id }, { replace: true })
  return (
    <div className="flex flex-col gap-4" data-testid="insurer-review">
      <PageHeader title="Approvals" titleEn="Approvals" subtitle="Claims waiting for your decision, with the 24-hour answer time." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Queue filter={filter} onFilter={setFilter} selected={claimId} onSelect={select} />
        {claimId ? (
          <Review claimId={claimId} key={claimId} />
        ) : (
          <Card padded>
            <EmptyState icon="ShieldCheck" title="Choose a claim" description="Open a claim from the queue to review its lines." />
          </Card>
        )}
      </div>
    </div>
  )
}

/** The decision table is wider than its card at desktop width and scrolls
 *  inside it. A control that takes focus is scrolled into the card with room
 *  for its 3 px ring and 2 px offset on both sides, in either writing
 *  direction, so the ring is never clipped by the scroll container. */
const RING_ROOM_PX = 8
function keepFocusRingVisible(event: FocusEvent<HTMLElement>) {
  const target = event.target as HTMLElement
  const box = target.closest<HTMLElement>('.overflow-x-auto')
  if (!box) return
  const inner = target.getBoundingClientRect()
  const outer = box.getBoundingClientRect()
  if (inner.left - RING_ROOM_PX < outer.left) box.scrollLeft += inner.left - RING_ROOM_PX - outer.left
  else if (inner.right + RING_ROOM_PX > outer.right) box.scrollLeft += inner.right + RING_ROOM_PX - outer.right
}

/* ────────────────────────────────────────────────────────────── queue */

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'supplementary', label: 'Supplementary' },
] as const

function Queue({
  filter,
  onFilter,
  selected,
  onSelect,
}: {
  filter: InsurerQueueFilter
  onFilter: (next: InsurerQueueFilter) => void
  selected: string | null
  onSelect: (claimId: string) => void
}) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['insurer-queue', filter], queryFn: () => insuranceFlowApi!.insurerQueue(filter), retry: retryUnlessAnswered })
  return (
    <Card padded className="flex min-w-0 flex-col gap-3 self-start" data-testid="insurer-queue">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0"><BiLabel label="Approval queue" size="md" /></h2>
        {query.data ? (
          <StatusChip variant="attention">
            <span dir="ltr" className="font-mono">{query.data.length}</span> {t('claims')}
          </StatusChip>
        ) : null}
      </div>
      <ChipGroup label={t('Queue filter')} className="flex-nowrap overflow-x-auto pb-1">
        {FILTERS.map((entry) => (
          <Chip
            key={entry.id}
            label={t(entry.label)}
            selected={entry.id === filter}
            onToggle={() => onFilter(entry.id)}
            className="h-11 min-w-11 flex-shrink-0 whitespace-nowrap"
          />
        ))}
      </ChipGroup>
      {query.isLoading ? (
        <Loading label="Loading the approval queue" />
      ) : query.isError ? (
        <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the approval queue" />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState icon="Inbox" title="Nothing waiting" description="Claims from workshops appear here as they are submitted." />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Approval queue')}>
          {(query.data ?? []).map((item) => (
            <li key={item.claimId}>
              <QueueRow item={item} current={item.claimId === selected} onSelect={() => onSelect(item.claimId)} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function QueueRow({ item, current, onSelect }: { item: InsurerQueueItem; current: boolean; onSelect: () => void }) {
  const { t } = usePreferences()
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={current ? 'true' : undefined}
      className={cn(
        'flex min-h-11 w-full cursor-pointer flex-col gap-1.5 rounded-md border bg-card px-3 py-3 text-start',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        current ? 'border-2 border-salis-blue bg-blue-tint' : 'border-border hover:bg-row-hover',
      )}
    >
      <span className="flex flex-wrap items-center justify-between gap-2">
        <MonoId id={item.code} />
        <SlaChip sla={item.sla} />
      </span>
      <span className="text-sm text-body">{item.garageName} · {item.vehicleLabel}</span>
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-1.5">
          <ReviewStateChip state={item.state} />
          {item.supplementary ? <StatusChip variant="positive">{t('Supplementary')}</StatusChip> : null}
        </span>
        <Money halalas={item.amountHalalas} className="text-sm text-body" />
      </span>
    </button>
  )
}

/* ───────────────────────────────────────────────────────────── review */

function toDecisionLine(line: InsurerReviewView['lines'][number]): DecisionLine {
  return {
    id: line.lineId,
    type: line.type,
    description: line.description,
    descriptionAr: line.descriptionAr,
    qty: line.qty,
    unitHalalas: line.unitHalalas,
    totalHalalas: line.totalHalalas,
    decision: line.decision,
    approvedHalalas: line.approvedHalalas,
    reason: line.reason,
    photoCount: line.photoCount,
  }
}

function Review({ claimId }: { claimId: string }) {
  const key = ['insurer-review', claimId] as const
  const query = useQuery({ queryKey: key, queryFn: () => insuranceFlowApi!.insurerReview(claimId), retry: retryUnlessAnswered })
  if (query.isLoading) return <Loading label="Loading the estimate" />
  if (query.isError || !query.data) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the estimate" />
  }
  return <ReviewBody view={query.data} queryKey={key} key={`${query.data.item.versionId}-${query.data.item.state}`} />
}

function ReviewBody({ view, queryKey }: { view: InsurerReviewView; queryKey: readonly string[] }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const message = useInsuranceMessage()
  const client = useQueryClient()
  const [edits, setEdits] = useState<Readonly<Record<string, LineDecisionPatch>>>({})
  const [conditions, setConditions] = useState('')
  const [reason, setReason] = useState('')
  const [showProblems, setShowProblems] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [result, setResult] = useState<InsurerDecisionResult | null>(null)

  const editable = view.item.state === 'awaiting_review' && result === null
  const lines: DecisionLine[] = view.lines.map(toDecisionLine).map((line) => ({ ...line, ...(editable ? edits[line.id] : undefined) }))
  const pending = lines.filter((line) => line.decision === 'pending')
  const overAdjusted = lines.filter(
    (line) => line.decision === 'adjusted' && (line.approvedHalalas === null || line.approvedHalalas >= line.totalHalalas),
  )
  const noReason = lines.filter((line) => (line.decision === 'adjusted' || line.decision === 'rejected') && !(line.reason ?? '').trim())
  const partial = lines.some((line) => line.decision === 'adjusted' || line.decision === 'rejected')
  const approvedAmounts = lines.map((line) => (line.decision === 'pending' ? 0 : lineApprovedHalalas(line)))
  const requestedTotal = view.totals.requestedTotalHalalas
  const totals = editable
    ? rules.insurerTotalsOf({
        requestedTotalHalalas: requestedTotal,
        approvedLines: approvedAmounts.map((unitPriceHalalas) => ({ qty: 1, unitPriceHalalas })),
        deductibleHalalas: view.claim.deductibleHalalas,
      })
    : (result?.totals ?? view.totals)

  const decide = useMutation({
    mutationFn: (body: InsurerDecision) => insuranceFlowApi!.insurerDecide(view.claim.claimId, body),
    onSuccess: (next) => {
      setError(null)
      setResult(next)
      void client.invalidateQueries({ queryKey: ['insurer-queue'] })
      void client.invalidateQueries({ queryKey })
    },
    onError: (cause) => {
      setError(cause)
      /* Decided elsewhere, or no longer waiting: read the truth. */
      if (cause instanceof RepositoryError && (cause.status === 409 || cause.status === 404)) {
        void client.invalidateQueries({ queryKey })
        void client.invalidateQueries({ queryKey: ['insurer-queue'] })
      }
    },
  })

  const approve = () => {
    if (pending.length > 0 || overAdjusted.length > 0 || noReason.length > 0) {
      setShowProblems(true)
      return
    }
    setShowProblems(false)
    decide.mutate({
      action: 'approve',
      decisions: lines.map((line) => ({
        lineId: line.id,
        decision: line.decision as 'approved' | 'adjusted' | 'rejected',
        ...(line.decision === 'adjusted' ? { approvedHalalas: line.approvedHalalas ?? 0 } : {}),
        ...(line.decision !== 'approved' && line.reason ? { reason: line.reason.trim() } : {}),
      })),
      ...(conditions.trim() ? { conditions: conditions.trim() } : {}),
    })
  }
  const withReason = (action: 'reject' | 'request_surveyor') => {
    if (reason.trim() === '') {
      setShowProblems(true)
      return
    }
    setShowProblems(false)
    decide.mutate({ action, decisions: [], reason: reason.trim() })
  }

  const validation = view.validation
  const noPhoto = validation.linesWithoutPhoto.length
  const reasonMissing = showProblems && reason.trim() === ''

  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="insurer-review-body">
      <Card padded className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="m-0"><BiLabel label="Estimate review" size="lg" /></h2>
            <span className="flex flex-wrap items-center gap-2 text-sm text-body">
              <MonoId id={view.claim.code} />
              <span>{view.item.garageName} · {view.item.vehicleLabel} · <span dir="ltr" className="font-mono">{view.plate}</span></span>
            </span>
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {t('Sent')}: <Stamp at={view.sentAt} />
            </span>
          </div>
          <span className="flex flex-wrap items-center gap-2">
            <ReviewStateChip state={result?.state ?? view.item.state} />
            <SlaChip sla={view.item.sla} />
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-testid="validation-chips">
          <ValidationChip state={validation.policyActive} ok="Policy active" warn="Policy not active" unverified="Policy not verified" />
          <ValidationChip state={validation.najmMatched} ok="Najm report matched" warn="Najm report does not match" unverified="Najm report not verified" />
          <StatusChip variant="positive" icon={<Icon name="Camera" size={12} />}>
            <span dir="ltr" className="font-mono">{validation.photoCount}</span> {t('photos')}
          </StatusChip>
          <StatusChip variant="neutral">
            {t('Liability')} <span dir="ltr" className="font-mono">{validation.liabilityPct}%</span>
          </StatusChip>
          {noPhoto > 0 ? (
            <StatusChip variant="attention" icon={<Icon name="AlertTriangle" size={12} />}>
              <span dir="ltr" className="font-mono">{noPhoto}</span> {t('lines without a photo')}
            </StatusChip>
          ) : null}
        </div>
        {validation.najmMatched === 'unverified' ? (
          <p className="m-0 flex items-start gap-2 text-xs text-muted" data-testid="najm-unverified">
            <Icon name="HelpCircle" size={14} className="mt-0.5 flex-shrink-0" />
            {message('najmNotConfigured')}
          </p>
        ) : null}
        {view.item.supplementary ? (
          <Alert variant="info" title={t('Supplementary estimate')}>
            {t('This is extra work on an approved claim. It needs your decision before the garage goes ahead.')}
          </Alert>
        ) : null}
      </Card>

      {result ? (
        <div data-testid="decision-recorded">
          <Alert variant="info" icon="CircleCheck" title={t('Your decision was sent to the garage')}>
            {result.authorizationCode ? (
              <span className="flex flex-wrap items-center gap-2">
                {t('Authorization')}: <MonoId id={result.authorizationCode} />
              </span>
            ) : null}
          </Alert>
        </div>
      ) : null}
      {error ? (
        <div data-testid="decision-error">
          <Alert variant="error" title={t("Couldn't send your decision")}>
            {errorText(error)}
          </Alert>
        </div>
      ) : null}

      <Card padded className="flex flex-col gap-3">
        <h2 className="m-0"><BiLabel label="Line-by-line decision" size="lg" /></h2>
        <div onFocusCapture={keepFocusRingVisible}>
          <LineDecisionTable
            lines={lines}
            readOnly={!editable}
            onLineChange={(id, patch) => setEdits((current) => ({ ...current, [id]: { ...current[id], ...patch } }))}
          />
        </div>
        {showProblems && editable && (pending.length > 0 || overAdjusted.length > 0 || noReason.length > 0) ? (
          <div role="alert" data-testid="decision-problems" className="flex flex-col gap-1 text-sm text-orange-ink">
            {pending.length > 0 ? <ProblemLine text={message('decideEveryLine')} /> : null}
            {overAdjusted.length > 0 ? <ProblemLine text={message('approvedAboveRequested')} /> : null}
            {noReason.length > 0 ? <ProblemLine text={message('reasonRequired')} /> : null}
          </div>
        ) : null}
      </Card>

      <ClaimPhotos mediaIds={view.lines.flatMap((line) => line.photoMediaIds)} insurerClaimId={view.claim.claimId} />

      <Card padded className="flex flex-col gap-4" data-testid="insurer-totals">
        <h2 className="m-0"><BiLabel label="Totals" size="lg" /></h2>
        <dl className="m-0 flex flex-col">
          <FactRow label="Requested (incl. VAT)">
            <Money halalas={totals.requestedTotalHalalas} className="text-muted line-through" />
          </FactRow>
          <FactRow label="Approved subtotal"><Money halalas={totals.approvedSubtotalHalalas} /></FactRow>
          <FactRow label="VAT 15%"><Money halalas={totals.approvedVatHalalas} /></FactRow>
          <FactRow label="Deductible (paid by the policyholder)">
            <Money halalas={-totals.deductibleHalalas} className="text-orange-ink" />
          </FactRow>
          <FactRow label="Insurer pays"><Money halalas={totals.insurerPaysHalalas} className="text-base font-bold text-heading" /></FactRow>
        </dl>
        <InvoiceSplit approvedAmounts={approvedAmounts} deductibleHalalas={view.claim.deductibleHalalas} decided={editable ? undefined : totals} />
      </Card>

      {editable ? (
        <Card padded className="flex flex-col gap-4">
          <label className="flex flex-col gap-1">
            <BiLabel label="Conditions for the garage" size="sm" />
            <Textarea rows={3} maxLength={2000} value={conditions} onChange={(e) => setConditions(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <BiLabel label="Reason (to reject the claim or ask for a surveyor)" size="sm" />
            <Textarea
              rows={2}
              maxLength={1000}
              value={reason}
              invalid={reasonMissing}
              aria-describedby={reasonMissing ? 'insurer-reason-error' : undefined}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          {reasonMissing ? (
            <p id="insurer-reason-error" role="alert" className="m-0 flex items-center gap-2 text-sm text-orange-ink">
              <Icon name="AlertTriangle" size={16} />
              {message('reasonRequired')}
            </p>
          ) : null}
          <p className="m-0 text-xs text-muted">{t('The authorization number (AUTH-YYYY-NNNN) is issued when you approve.')}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal py-2 sm:w-auto" loading={decide.isPending} onClick={() => withReason('request_surveyor')}>
              <BiLabel label="Request a surveyor" size="sm" inline />
            </Button>
            <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal border-salis-orange py-2 text-orange-ink sm:w-auto" loading={decide.isPending} onClick={() => withReason('reject')}>
              <BiLabel label="Reject the claim" size="sm" inline />
            </Button>
            <Button icon="ShieldCheck" className="h-auto min-h-11 w-full whitespace-normal py-2 sm:w-auto" loading={decide.isPending} onClick={approve}>
              <BiLabel
                label={partial ? 'Approve partially and issue the authorization' : 'Approve and issue the authorization'}
                size="sm"
                inline
                className="[&>span]:text-inherit"
              />
            </Button>
          </div>
        </Card>
      ) : view.claim.authorizationCode ? (
        <Card padded tint="blue" className="flex flex-col gap-2" data-testid="review-authorization">
          <BiLabel label="Authorization" size="md" />
          <MonoId id={view.claim.authorizationCode} />
          {view.claim.conditions ? (
            <p className="m-0 text-sm text-body"><span className="text-muted">{t('Conditions')}: </span>{view.claim.conditions}</p>
          ) : null}
        </Card>
      ) : null}
    </div>
  )
}

function ProblemLine({ text }: { text: string }) {
  return (
    <p className="m-0 flex items-center gap-2">
      <Icon name="AlertTriangle" size={16} className="flex-shrink-0" />
      {text}
    </p>
  )
}
