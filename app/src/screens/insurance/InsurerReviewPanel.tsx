import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  InsurerLineVerdict,
  InsurerReviewStatus,
  InsurerSettlementState,
  InsurerSurveyStatus,
  InsurerTimelineEntry,
} from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { OfflineBanner, useOnline } from '@/components/ui/OfflineBanner'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { can } from '@/data/rbac'
import {
  insurerWorkshopApi,
  RepositoryError,
  type InsurerReviewDetailForWorkshop,
  type RepairCaseWorkspace,
} from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { claimActionFailureMessage } from './api'

/** The workshop's half of the insurer claim flow, on the repair case itself
 *  (server: `partner/insurer/workshop-routes.ts`, module `insurance`).
 *
 *  Two things in one card. While the case is at its insurer-review stage, a
 *  "Send to insurer" block: choose a linked insurer, see each precondition the
 *  server enforces (stage, the policyholder's recorded consent to share the
 *  file, an active link) and why a missing one blocks the send. Underneath, one
 *  block per insurer the case went to: the review status, the insurer's verdict
 *  on each estimate line, the surveyor's visit, the settlement, the timeline.
 *
 *  Everything here is the insurer's own recording read back; the screen adds
 *  nothing to it. The accident-report reference stays what the workshop typed
 *  on the case — Najm is not asked (it stops at the `GovAccessNotConfigured`
 *  port on the server). The server re-checks every gate; the buttons below only
 *  say early what it would say. */

export const REVIEW_STATUS_EN: Record<InsurerReviewStatus, string> = {
  new: 'Waiting for the insurer',
  needs_info: 'The insurer asked for more information',
  survey: 'Survey visit',
  approved: 'Approved by the insurer',
  rejected: 'Rejected by the insurer',
}

export const REVIEW_TONE: Record<InsurerReviewStatus, StatusTone> = {
  new: 'neutral',
  needs_info: 'attention',
  survey: 'progress',
  approved: 'done',
  rejected: 'attention',
}

const VERDICT_EN: Record<InsurerLineVerdict, string> = {
  accept: 'Accepted',
  alternative: 'Alternative part',
  reduce: 'Reduced',
  reject: 'Rejected',
}

const VERDICT_TONE: Record<InsurerLineVerdict, StatusTone> = {
  accept: 'done',
  alternative: 'progress',
  reduce: 'attention',
  reject: 'attention',
}

const SURVEY_EN: Record<InsurerSurveyStatus, string> = {
  requested: 'Survey requested',
  scheduled: 'Survey scheduled',
  submitted: 'Survey report received',
  cancelled: 'Survey cancelled',
}

const SETTLEMENT_EN: Record<InsurerSettlementState, string> = {
  ready: 'The invoice matches the approval',
  mismatch: 'The invoice differs from the approval',
  no_invoice: 'No insurer invoice is linked yet',
  batched: 'In a payment batch',
  paid: 'Paid by the insurer',
}

/** `flagged` is the insurer's internal referral; the server never sends it to a workshop. */
type WorkshopTimelineType = Exclude<InsurerTimelineEntry['type'], 'flagged'>
const TIMELINE_EN: Record<WorkshopTimelineType, string> = {
  submitted: 'Sent to the insurer',
  assigned: 'Assigned to a reviewer',
  info_requested: 'Asked for more information',
  survey_requested: 'Survey requested',
  survey_scheduled: 'Survey scheduled',
  survey_submitted: 'Survey report received',
  approved: 'Approved',
  rejected: 'Rejected',
  payment_correction_requested: 'Asked for a corrected invoice',
  batched: 'Added to a payment batch',
  paid: 'Payment recorded',
}

/** The insurer's name in the session's language, falling back to the English name. */
export function useInsurerName(): (r: { insurerName: string; insurerNameAr: string | null }) => string {
  const { language } = usePreferences()
  return (r) => (language === 'ar' ? (r.insurerNameAr ?? r.insurerName) : r.insurerName)
}

export function ReviewStatusChip({ status }: { status: InsurerReviewStatus }) {
  const { t } = usePreferences()
  return <StatusChip tone={REVIEW_TONE[status]}>{t(REVIEW_STATUS_EN[status])}</StatusChip>
}

/** True when the failure is the role being refused rather than something to retry. */
export function isForbidden(cause: unknown): boolean {
  return cause instanceof RepositoryError && cause.code === 'forbidden'
}

export const insurerKeys = {
  caseReviews: (caseId: string) => ['insurerReviews', 'case', caseId] as const,
  list: ['insurerReviews', 'list'] as const,
  insurers: ['insurerReviews', 'insurers'] as const,
}

// ── the card on the repair case ──────────────────────────────────────────────

export function InsurerReviewPanel({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const online = useOnline()
  const row = ws.case
  const caseId = row._id ?? ''
  const mayView = can('insurance', 'v', role)
  const reviews = useQuery({
    queryKey: insurerKeys.caseReviews(caseId),
    queryFn: () => insurerWorkshopApi!.reviews(caseId),
    enabled: Boolean(insurerWorkshopApi) && Boolean(caseId) && mayView,
    retry: false,
  })
  const list = reviews.data?.reviews ?? []
  const atReview = row.stage === 'review'

  if (!insurerWorkshopApi || !mayView) return null
  /* Nothing to send and nothing sent: the card would be an empty frame. */
  if (!atReview && !reviews.isLoading && !reviews.isError && list.length === 0) return null

  return (
    <Card className="flex flex-col gap-3 p-3.5">
      <h3 className="m-0 text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Insurer review')}</h3>
      <OfflineBanner />
      {reviews.isLoading ? <Loading label="Loading the insurer's review..." rows={2} /> : null}
      {reviews.isError ? (
        isForbidden(reviews.error) ? (
          <p className="m-0 text-[12.5px] text-muted">{t('Your role cannot view insurer reviews.')}</p>
        ) : (
          <ErrorState
            description={claimActionFailureMessage(reviews.error, t('The insurer review could not be loaded.'))}
            onRetry={() => void reviews.refetch()}
          />
        )
      ) : null}
      {atReview && !reviews.isLoading && !reviews.isError ? (
        <SendToInsurer ws={ws} sent={list} online={online} onSent={onChanged} />
      ) : null}
      {list.map((review) => (
        <ReviewBlock key={review.id} review={review} />
      ))}
    </Card>
  )
}

// ── send ─────────────────────────────────────────────────────────────────────

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-[12.5px] text-body">
      <Icon name={ok ? 'Check' : 'AlertTriangle'} size={14} className={ok ? 'mt-0.5 text-salis-blue' : 'mt-0.5 text-salis-orange-ink'} />
      <span>{children}</span>
    </li>
  )
}

function SendToInsurer({
  ws,
  sent,
  online,
  onSent,
}: {
  ws: RepairCaseWorkspace
  sent: InsurerReviewDetailForWorkshop[]
  online: boolean
  onSent: () => void
}) {
  const { t, language } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const insurerName = useInsurerName()
  const row = ws.case
  const caseId = row._id ?? ''
  const may = can('insurance', 'e', role)
  const [choice, setChoice] = useState('')
  const [busy, setBusy] = useState(false)
  const options = useQuery({
    queryKey: insurerKeys.insurers,
    queryFn: () => insurerWorkshopApi!.insurers(),
    retry: false,
  })

  /* An insurer that already holds this file blocks a second send, unless it
   * asked for more or the estimate was revised after approval — the same two
   * cases the server lets through. */
  const resendable = (review: InsurerReviewDetailForWorkshop) =>
    review.status === 'needs_info' || (review.status === 'approved' && ws.case.estimateRev > review.estimateRev)
  const holding = new Map(sent.map((r) => [r.insurerPartnerId, r]))
  const choices = (options.data?.insurers ?? []).filter((i) => {
    const existing = holding.get(i.partnerOrgId)
    return !existing || resendable(existing)
  })
  const consentOk = row.consentShareAt !== null
  const hasLines = ws.lines.length > 0 && ws.estimateSubtotalHalalas > 0
  const noLinked = !options.isLoading && !options.isError && (options.data?.insurers.length ?? 0) === 0

  const blocked = !may
    ? t('Your role cannot send a case to an insurer.')
    : !online
      ? t('Reconnect to send this case.')
      : !consentOk
        ? t('The policyholder’s consent to share this file with the insurer is not recorded.')
        : !hasLines
          ? t('The estimate has no priced lines to send.')
          : !choice
            ? t('Choose the insurer to send it to.')
            : null

  async function send() {
    setBusy(true)
    try {
      await insurerWorkshopApi!.send(caseId, choice)
      void client.invalidateQueries({ queryKey: insurerKeys.caseReviews(caseId) })
      void client.invalidateQueries({ queryKey: insurerKeys.list })
      toast.show({ title: t('Sent to the insurer') })
      setChoice('')
      onSent()
    } catch (cause) {
      toast.show({
        title: t('The case was not sent'),
        description: claimActionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="m-0 text-[12.5px] text-body">
        {t('Send this estimate to a linked insurer for its decision. The insurer sees the estimate, the photographs and the references on this file.')}
      </p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        <Check ok={consentOk}>
          {consentOk
            ? `${t('The policyholder agreed to share this file')} · ${formatDate(row.consentShareAt as string, language, DATE_TIME)}`
            : t('The policyholder’s consent to share this file with the insurer is not recorded.')}
        </Check>
        <Check ok={hasLines}>{hasLines ? `${ws.lines.length} ${t('priced lines')}` : t('The estimate has no priced lines to send.')}</Check>
        <Check ok={!noLinked && !options.isError}>
          {noLinked ? t('No insurer is linked to this workshop yet.') : t('An insurer with an active link')}
        </Check>
      </ul>
      {!consentOk ? (
        <Alert variant="warning">
          {t('Record the policyholder’s consent at the verification step. Until then the file cannot leave the workshop.')}
        </Alert>
      ) : null}
      {options.isError ? (
        <p className="m-0 text-[12px] text-muted">
          {isForbidden(options.error)
            ? t('Your role cannot view the linked insurers.')
            : t('The linked insurers could not be loaded.')}
        </p>
      ) : null}
      {noLinked ? (
        <p className="m-0 text-[12px] text-muted">
          {t('Link an insurer from the partner links, or wait for an invitation to be accepted.')}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          disabled={busy || choices.length === 0}
          aria-label={t('Insurer')}
          className="max-w-[260px]"
        >
          <option value="">{t('Choose an insurer')}</option>
          {choices.map((i) => (
            <option key={i.partnerOrgId} value={i.partnerOrgId}>
              {insurerName({ insurerName: i.name, insurerNameAr: i.nameAr })}
              {holding.has(i.partnerOrgId) ? ` · ${t('send again')}` : ''}
            </option>
          ))}
        </Select>
        <Button size="sm" loading={busy} disabled={busy || Boolean(blocked)} onClick={() => void send()}>
          <Icon name="Send" size={14} />
          {t('Send to insurer')}
        </Button>
      </div>
      {blocked ? <p className="m-0 text-[12px] text-muted">{blocked}</p> : null}
    </div>
  )
}

// ── one insurer's review ─────────────────────────────────────────────────────

export function ReviewBlock({ review }: { review: InsurerReviewDetailForWorkshop }) {
  const { t, language } = usePreferences()
  const insurerName = useInsurerName()
  const decided = review.status === 'approved' || review.status === 'rejected'
  return (
    <section className="flex flex-col gap-2.5 border-0 border-t border-solid border-border pt-3" aria-label={insurerName(review)}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold text-heading">{insurerName(review)}</span>
        <ReviewStatusChip status={review.status} />
        <span className="text-[12px] text-muted">
          {t('Sent')} {formatDate(review.submittedAt, language, DATE_TIME)} · {t('rev')} {review.estimateRev}
        </span>
      </div>

      {review.status === 'needs_info' && review.infoRequest ? (
        <Alert variant="warning" title={t('The insurer asked for more information')}>
          {review.infoRequest}
        </Alert>
      ) : null}

      {decided && review.decidedAt ? (
        <p className="m-0 text-[12.5px] text-body">
          {review.status === 'approved' ? t('Approved') : t('Rejected')}
          {review.decidedByName ? ` · ${review.decidedByName}` : ''} · {formatDate(review.decidedAt, language, DATE_TIME)}
        </p>
      ) : null}
      {review.decisionNote ? (
        <p className="m-0 text-[12.5px] text-body">
          <span className="font-semibold">{t('Insurer note')}: </span>
          {review.decisionNote}
        </p>
      ) : null}

      <LineVerdicts review={review} />
      <SurveyBlock review={review} />
      <SettlementBlock review={review} />
      <Timeline review={review} />
    </section>
  )
}

function LineVerdicts({ review }: { review: InsurerReviewDetailForWorkshop }) {
  const { t } = usePreferences()
  const ruled = review.lines.some((l) => l.verdict !== null)
  if (review.lines.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Line by line')}</span>
      {!ruled ? (
        <p className="m-0 text-[12px] text-muted">
          {review.status === 'rejected'
            ? t('The insurer rejected the claim without ruling on individual lines.')
            : review.status === 'approved'
              ? t('The insurer approved the estimate in full.')
              : t('The insurer has not ruled on any line yet.')}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-[12.5px]">
          <caption className="sr-only">{t('Insurer verdict on each estimate line')}</caption>
          <thead>
            <tr className="text-start text-[11px] uppercase tracking-[.04em] text-muted">
              <th scope="col" className="py-1 pe-3 text-start font-semibold">{t('Line')}</th>
              <th scope="col" className="py-1 pe-3 text-start font-semibold">{t('Estimate')}</th>
              <th scope="col" className="py-1 pe-3 text-start font-semibold">{t('Verdict')}</th>
              <th scope="col" className="py-1 pe-3 text-start font-semibold">{t('Approved')}</th>
              <th scope="col" className="py-1 text-start font-semibold">{t('Reason')}</th>
            </tr>
          </thead>
          <tbody>
            {review.lines.map((line) => (
              <tr key={line.lineId} className="border-0 border-t border-solid border-border align-top">
                <td className="py-1.5 pe-3 text-heading">{line.description}</td>
                <td className="py-1.5 pe-3"><Money halalas={line.amountHalalas} bare /></td>
                <td className="py-1.5 pe-3">
                  {line.verdict ? (
                    <StatusChip tone={VERDICT_TONE[line.verdict]}>{t(VERDICT_EN[line.verdict])}</StatusChip>
                  ) : (
                    <span className="text-muted">{t('Not ruled yet')}</span>
                  )}
                  {line.source === 'survey' ? <span className="ms-1 text-[11px] text-muted">{t('by the surveyor')}</span> : null}
                </td>
                <td className="py-1.5 pe-3">
                  {line.approvedHalalas !== null ? <Money halalas={line.approvedHalalas} bare /> : <span className="text-muted">—</span>}
                </td>
                <td className="py-1.5 text-muted">{line.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-4">
        <Total label={t('Estimate, excl. VAT')} halalas={review.estimateHalalas} />
        <Total label={t('Approved, excl. VAT')} halalas={review.approvedHalalas} />
        <Total label={t('Deductible')} halalas={review.approvedHalalas === null ? null : review.deductibleHalalas} />
        <Total label={t('Insurer pays, incl. VAT')} halalas={review.payableHalalas} strong />
      </dl>
    </div>
  )
}

function Total({ label, halalas, strong }: { label: string; halalas: number | null; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-[.06em] text-muted">{label}</dt>
      <dd className={'m-0 ' + (strong ? 'font-semibold text-heading' : 'text-body')}>
        {halalas === null ? <span className="text-muted">—</span> : <Money halalas={halalas} />}
      </dd>
    </div>
  )
}

function SurveyBlock({ review }: { review: InsurerReviewDetailForWorkshop }) {
  const { t, language } = usePreferences()
  const survey = review.survey
  if (!survey) return null
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Surveyor visit')}</span>
      <p className="m-0 flex flex-wrap items-center gap-2 text-[12.5px] text-body">
        <StatusChip tone={survey.status === 'submitted' ? 'done' : survey.status === 'cancelled' ? 'neutral' : 'progress'}>
          {t(SURVEY_EN[survey.status])}
        </StatusChip>
        {survey.surveyorName ? <span>{survey.surveyorName}</span> : null}
        {survey.scheduledFor ? <span>{formatDate(survey.scheduledFor, language, DATE_TIME)}</span> : null}
      </p>
      {survey.status === 'requested' ? (
        <p className="m-0 text-[12px] text-muted">{t('Keep the vehicle available; the insurer has not set a time yet.')}</p>
      ) : null}
      {survey.status === 'scheduled' ? (
        <p className="m-0 text-[12px] text-muted">{t('Keep the vehicle and the damaged parts available for the visit.')}</p>
      ) : null}
      {survey.status === 'submitted' ? (
        <p className="m-0 text-[12px] text-muted">
          {survey.shotsDone}/{survey.shotsRequired} {t('survey photographs')}
          {survey.note ? ` · ${survey.note}` : ''}
        </p>
      ) : null}
    </div>
  )
}

function SettlementBlock({ review }: { review: InsurerReviewDetailForWorkshop }) {
  const { t, language } = usePreferences()
  const s = review.settlement
  if (!s) return null
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Settlement')}</span>
      <p className="m-0 flex flex-wrap items-center gap-2 text-[12.5px] text-body">
        <StatusChip tone={s.state === 'paid' ? 'done' : s.state === 'mismatch' || s.state === 'no_invoice' ? 'attention' : 'progress'}>
          {t(SETTLEMENT_EN[s.state])}
        </StatusChip>
        <span>
          {t('Insurer pays')} <Money halalas={s.payableHalalas} />
        </span>
        {s.invoiceTotalHalalas !== null ? (
          <span>
            {t('Your invoice')} <Money halalas={s.invoiceTotalHalalas} />
          </span>
        ) : null}
        {s.paidAt ? <span>{formatDate(s.paidAt, language, DATE_TIME)}</span> : null}
      </p>
      {s.state === 'mismatch' && s.differenceHalalas !== null ? (
        <p className="m-0 text-[12px] text-muted">
          {t('The invoice differs from the approved amount by')} <Money halalas={Math.abs(s.differenceHalalas)} />
          {'. '}
          {t('Correct the insurer invoice so it matches; the insurer will not batch it until it does.')}
        </p>
      ) : null}
    </div>
  )
}

function Timeline({ review }: { review: InsurerReviewDetailForWorkshop }) {
  const { t, language } = usePreferences()
  const entries = review.timeline.filter(
    (e): e is InsurerTimelineEntry & { type: WorkshopTimelineType } => e.type !== 'flagged',
  )
  if (entries.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Timeline')}</span>
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {entries.map((e) => (
          <li key={e.id} className="border-s-2 border-border ps-2.5 text-[12.5px] text-body">
            <span className="font-semibold text-heading">{t(TIMELINE_EN[e.type])}</span>
            {e.actorName ? <span className="text-muted"> · {e.actorName}</span> : null}
            <span className="text-muted"> · {formatDate(e.at, language, DATE_TIME)}</span>
            {e.amountHalalas !== null ? (
              <>
                {' · '}
                <Money halalas={e.amountHalalas} />
              </>
            ) : null}
            {e.note ? <p className="m-0 mt-0.5 text-[12px] text-muted">{e.note}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  )
}
