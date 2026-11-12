import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { InsurerClaimDetail, InsurerEstimateLine, InsurerLineVerdict, InsurerTimelineEntry } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { insurerApi } from '@/data/repository/apis-partner-insurer'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Fact, LoadGate, NoteDialog, ProtectedImage, ReviewStatusChip, sarToHalalas, useAct, useInsurerGrants, useInsurerLoad } from './shared'

/** One claim, `/partner/insurer/claim?id=…` (INSClaim, module `partnerinsurer`).
 *
 *  The workshop's estimate line by line, its photographs, the survey if one
 *  was sent, the timeline, and the decision. Every figure that is money
 *  comes from the server: this screen adds up the verdicts only to show the
 *  reviewer what they have entered so far, and VAT, the deductible and the
 *  payable amount are the server's (`VAT_RATE_BPS`) after the decision is
 *  saved.
 *
 *  The Najm accident-report reference is shown as the workshop typed it and
 *  labelled so. This platform cannot read Najm; the integration notice says
 *  so with the port's own wording. */

const VERDICTS: readonly InsurerLineVerdict[] = ['accept', 'alternative', 'reduce', 'reject']

interface LineDraft {
  verdict: InsurerLineVerdict
  amount: string
  reason: string
}

export function InsurerClaim() {
  const { t } = usePreferences()
  const id = useSearchParams()[0].get('id') ?? ''
  if (!id) {
    return (
      <PartnerEmpty
        icon="ClipboardList"
        title={t('Choose a claim')}
        description={t('Open a claim from the claims board to see it here.')}
        action={{ label: t('Go to claims'), to: '/partner/insurer/claims' }}
      />
    )
  }
  return <ClaimLoader id={id} />
}

function ClaimLoader({ id }: { id: string }) {
  const loader = useInsurerLoad((api) => api.claim(id), id)
  const integrations = useInsurerLoad((api) => api.integrations())

  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/partner/insurer/claims" label="Claims" />
      <LoadGate loader={loader}>
        {(claim) => (
          <ClaimBody
            claim={claim}
            reload={loader.reload}
            najmReason={
              integrations.state.status === 'ready'
                ? (integrations.state.data.find((i) => i.key === 'najm' && !i.available)?.reason ?? null)
                : null
            }
          />
        )}
      </LoadGate>
    </div>
  )
}

function ClaimBody({
  claim,
  reload,
  najmReason,
}: {
  claim: InsurerClaimDetail
  reload: () => Promise<void>
  najmReason: { en: string; ar: string } | null
}) {
  const { t, rtl, language } = usePreferences()
  const act = useAct()
  const grants = useInsurerGrants()
  const { summary } = claim
  const open = summary.status === 'new' || summary.status === 'needs_info' || summary.status === 'survey'
  const mayDecide = grants.has('a') && open
  const mayWork = grants.has('e') && open
  const mine = summary.assignedToMemberId !== null && summary.assignedToMemberId === grants.memberId

  const [dialog, setDialog] = useState<'info' | 'flag' | 'survey' | 'reject' | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  const [confirmFull, setConfirmFull] = useState(false)

  async function run(work: () => Promise<unknown>, done: string): Promise<boolean> {
    const ok = await act(work, done)
    if (ok) await reload()
    return ok
  }

  const api = insurerApi
  if (!api) return null

  return (
    <>
      <PageHeader
        title={summary.claimRef}
        titleEn={`${summary.workshopName} · ${summary.caseNumber}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <ReviewStatusChip status={summary.status} />
            {summary.flagged ? <StatusChip tone="attention">{t('Referred')}</StatusChip> : null}
            {summary.repeatClaim ? <StatusChip tone="attention">{t('Repeat claim')}</StatusChip> : null}
            {summary.aboveMyLimit ? <StatusChip tone="neutral">{t('Above your limit')}</StatusChip> : null}
          </span>
        }
        secondaryActions={
          mayWork ? (
            <>
              <Button
                variant="outline"
                onClick={() =>
                  void run(
                    () => api.assign(summary.id, { memberId: mine ? null : grants.memberId }),
                    mine ? t('Claim released') : t('Claim assigned to you'),
                  )
                }
              >
                {mine ? t('Release') : t('Assign to me')}
              </Button>
              <Button variant="outline" onClick={() => setDialog('flag')}>
                {t('Refer for investigation')}
              </Button>
            </>
          ) : null
        }
      />

      {summary.aboveMyLimit && open ? (
        <Alert variant="warning" title={t('Above your approval limit')}>
          {t('This estimate is more than you may approve. A claims manager has to decide it.')}
        </Alert>
      ) : null}
      {claim.infoRequest && summary.status === 'needs_info' ? (
        <Alert variant="info" title={t('Waiting for the workshop')}>
          {claim.infoRequest}
        </Alert>
      ) : null}
      {claim.flagNote ? (
        <Alert variant="warning" title={t('Referred for investigation')}>
          {claim.flagNote}
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card padded className="flex flex-col gap-4">
            <CardHeader icon="Car" title={t('Vehicle and policy')} />
            <dl className="m-0 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Fact label={t('Workshop')}>{summary.workshopName}</Fact>
              <Fact label={t('Vehicle')}>
                <span dir="ltr">{summary.vehicleLabel}</span>
              </Fact>
              <Fact label={t('Policyholder')}>{summary.holderName}</Fact>
              <Fact label={t('Policy number')}>
                <span dir="ltr" className="font-mono">
                  {claim.policyNo || '-'}
                </span>
              </Fact>
              <Fact label={t('Loss date')}>{claim.lossDate ? formatDate(claim.lossDate, language) : '-'}</Fact>
              <Fact label={t('Deductible')}>
                <Money halalas={claim.deductibleHalalas} />
              </Fact>
              <Fact label={t('Najm report number')}>
                <span dir="ltr" className="font-mono">
                  {claim.najm.reference ?? '-'}
                </span>
                <span className="mt-1 block text-xs text-muted">{t('Typed by the workshop. Not checked with Najm.')}</span>
              </Fact>
              <Fact label={t('Sent')}>{formatDate(summary.submittedAt, language, DATE_TIME)}</Fact>
              <Fact label={t('Decision due')}>{summary.dueAt ? formatDate(summary.dueAt, language, DATE_TIME) : '-'}</Fact>
            </dl>
            {najmReason ? (
              <Alert variant="info" title={t('Najm is not connected')}>
                {rtl ? najmReason.ar : najmReason.en}
              </Alert>
            ) : null}
          </Card>

          <Card padded className="flex flex-col gap-4">
            <CardHeader icon="ListChecks" title={t('Estimate')} />
            <Estimate claim={claim} editable={adjusting && mayDecide} onCancel={() => setAdjusting(false)} onSave={(body) => run(() => api.decide(summary.id, body), t('Decision saved'))} />
          </Card>

          <Card padded className="flex flex-col gap-4">
            <CardHeader icon="Camera" title={t('Photographs')} />
            {claim.photos.length === 0 ? (
              <PartnerEmpty icon="Image" title={t('The workshop sent no photographs')} />
            ) : (
              <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 desktop:grid-cols-4">
                {claim.photos.map((photo) => (
                  <li key={photo.id} className="flex flex-col gap-1">
                    <ProtectedImage
                      path={api.claimPhotoPath(summary.id, photo.id)}
                      alt={photo.caption ?? (photo.phase === 'damage' ? t('Damage photograph') : t('After repair photograph'))}
                      className="aspect-[4/3] w-full rounded-md"
                    />
                    <span className="text-xs text-muted">
                      {photo.caption ?? (photo.phase === 'damage' ? t('Damage') : t('After repair'))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card padded className="flex flex-col gap-4">
            <CardHeader icon="Scale" title={t('Decision')} />
            <Totals claim={claim} />
            {claim.decisionNote ? <p className="m-0 text-sm text-body">{claim.decisionNote}</p> : null}
            {claim.decidedByName && claim.decidedAt ? (
              <p className="m-0 text-xs text-muted">
                {claim.decidedByName} · {formatDate(claim.decidedAt, language, DATE_TIME)}
              </p>
            ) : null}
            {mayWork || mayDecide ? (
              <div className="flex flex-col gap-2">
                {mayDecide ? (
                  <>
                    <Button variant="primary" onClick={() => setConfirmFull(true)} disabled={summary.aboveMyLimit}>
                      {t('Approve the full estimate')}
                    </Button>
                    <Button variant="outline" onClick={() => setAdjusting(true)} disabled={summary.aboveMyLimit || adjusting}>
                      {t('Approve line by line')}
                    </Button>
                  </>
                ) : null}
                {mayWork ? (
                  <>
                    <Button variant="outline" onClick={() => setDialog('info')}>
                      {t('Ask the workshop for more')}
                    </Button>
                    <Button variant="outline" onClick={() => setDialog('survey')} disabled={summary.status === 'survey'}>
                      {t('Request a field survey')}
                    </Button>
                  </>
                ) : null}
                {mayDecide ? (
                  <Button variant="destructive" onClick={() => setDialog('reject')}>
                    {t('Reject the claim')}
                  </Button>
                ) : null}
              </div>
            ) : open ? (
              <p className="m-0 text-xs text-muted">{t('Your role can read this claim but not decide it.')}</p>
            ) : null}
          </Card>

          {claim.survey ? (
            <Card padded className="flex flex-col gap-3">
              <CardHeader icon="ClipboardCheck" title={t('Field survey')} />
              <dl className="m-0 grid grid-cols-2 gap-3">
                <Fact label={t('Status')}>{t(SURVEY_LABEL[claim.survey.status])}</Fact>
                <Fact label={t('Surveyor')}>{claim.survey.surveyorName ?? t('Nobody yet')}</Fact>
                <Fact label={t('Visit')}>
                  {claim.survey.scheduledFor ? formatDate(claim.survey.scheduledFor, language, DATE_TIME) : '-'}
                </Fact>
                <Fact label={t('Photographs')}>{claim.survey.shots.length}</Fact>
              </dl>
              {claim.survey.note ? <p className="m-0 text-sm text-body">{claim.survey.note}</p> : null}
            </Card>
          ) : null}

          <Card padded className="flex flex-col gap-3">
            <CardHeader icon="History" title={t('Timeline')} />
            <TimelineList entries={claim.timeline} />
          </Card>
        </div>
      </div>

      <Modal
        open={confirmFull}
        onClose={() => setConfirmFull(false)}
        title="Approve the full estimate"
        variant="lifecycle"
        description={t('Every line is approved at the workshop’s price. VAT and the deductible are applied by the server.')}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmFull(false)}>
              {t('Cancel')}
            </Button>
            <Button
              variant="primary"
              onClick={() =>
                void run(() => api.decide(summary.id, { decision: 'approve_full' }), t('Decision saved')).then(() => setConfirmFull(false))
              }
            >
              {t('Approve')}
            </Button>
          </>
        }
      />

      <NoteDialog
        open={dialog === 'info'}
        onClose={() => setDialog(null)}
        title="Ask the workshop for more"
        label="What is missing?"
        submitLabel="Send request"
        onSubmit={(note) => run(() => api.requestInfo(summary.id, { note }), t('Request sent to the workshop'))}
      />
      <NoteDialog
        open={dialog === 'flag'}
        onClose={() => setDialog(null)}
        title="Refer for investigation"
        label="Why does this claim need a closer look?"
        submitLabel="Refer"
        onSubmit={(note) => run(() => api.flag(summary.id, { note }), t('Claim referred'))}
      />
      <NoteDialog
        open={dialog === 'survey'}
        onClose={() => setDialog(null)}
        title="Request a field survey"
        label="Note for the surveyor"
        hint="Optional. Where to meet, what to check."
        required={false}
        submitLabel="Request survey"
        onSubmit={(note) => run(() => api.requestSurvey(summary.id, note ? { note } : {}), t('Survey requested'))}
      />
      <NoteDialog
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        title="Reject the claim"
        label="Reason for rejecting"
        hint="The workshop reads this."
        submitLabel="Reject"
        onSubmit={(note) => run(() => api.decide(summary.id, { decision: 'reject', note }), t('Claim rejected'))}
      />
    </>
  )
}

const SURVEY_LABEL = {
  requested: 'Requested',
  scheduled: 'Scheduled',
  submitted: 'Report sent',
  cancelled: 'Cancelled',
} as const

const VERDICT_LABEL: Record<InsurerLineVerdict, string> = {
  accept: 'Accept',
  alternative: 'Alternative part',
  reduce: 'Reduce',
  reject: 'Reject',
}

/** The estimate table. Read-only until the reviewer chooses to approve line by
 *  line, then each row carries a verdict and, for the two that change the
 *  amount, the amount the insurer will pay for that line (ex-VAT). */
function Estimate({
  claim,
  editable,
  onCancel,
  onSave,
}: {
  claim: InsurerClaimDetail
  editable: boolean
  onCancel: () => void
  onSave: (body: { decision: 'approve_adjusted'; lines: { lineId: string; verdict: InsurerLineVerdict; approvedHalalas?: number; reason?: string }[]; note?: string }) => Promise<boolean>
}) {
  const { t } = usePreferences()
  const [drafts, setDrafts] = useState<Record<string, LineDraft>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const draftOf = (line: InsurerEstimateLine): LineDraft =>
    drafts[line.id] ?? { verdict: 'accept', amount: '', reason: '' }
  const patch = (id: string, change: Partial<LineDraft>, line: InsurerEstimateLine) =>
    setDrafts((current) => ({ ...current, [id]: { ...draftOf(line), ...change } }))

  const paidFor = (line: InsurerEstimateLine): number | null => {
    const d = draftOf(line)
    if (d.verdict === 'accept') return line.amountHalalas
    if (d.verdict === 'reject') return 0
    return sarToHalalas(d.amount)
  }
  const entered = claim.lines.map(paidFor)
  const total = entered.every((v) => v !== null) ? entered.reduce<number>((a, v) => a + (v ?? 0), 0) : null

  async function save() {
    const lines: { lineId: string; verdict: InsurerLineVerdict; approvedHalalas?: number; reason?: string }[] = []
    for (const line of claim.lines) {
      const d = draftOf(line)
      const paid = paidFor(line)
      if (paid === null) {
        setError(t('Enter the amount to pay for every line marked alternative or reduced.'))
        return
      }
      if ((d.verdict === 'alternative' || d.verdict === 'reduce') && paid > line.amountHalalas) {
        setError(t('A line cannot be approved for more than the workshop asked.'))
        return
      }
      lines.push({
        lineId: line.id,
        verdict: d.verdict,
        ...(d.verdict === 'alternative' || d.verdict === 'reduce' ? { approvedHalalas: paid } : {}),
        ...(d.reason.trim() ? { reason: d.reason.trim() } : {}),
      })
    }
    setError(null)
    setBusy(true)
    const ok = await onSave({ decision: 'approve_adjusted', lines })
    setBusy(false)
    if (ok) onCancel()
  }

  const columns: Column<InsurerEstimateLine>[] = [
    { header: 'Item', cell: (l) => l.description },
    { header: 'Type', cell: (l) => t(l.kind === 'part' ? 'Part' : l.kind === 'labour' ? 'Labour' : 'Paint') },
    { header: 'Qty', cell: (l) => l.qty, align: 'end' },
    { header: 'Workshop price', cell: (l) => BigInt(l.amountHalalas), kind: 'money' },
    editable
      ? {
          header: 'Your verdict',
          cell: (l) => {
            const d = draftOf(l)
            return (
              <span className="flex flex-col gap-2">
                <Select
                  size="sm"
                  aria-label={`${t('Verdict for')} ${l.description}`}
                  value={d.verdict}
                  onChange={(e) => patch(l.id, { verdict: e.target.value as InsurerLineVerdict }, l)}
                >
                  {VERDICTS.map((v) => (
                    <option key={v} value={v}>
                      {t(VERDICT_LABEL[v])}
                    </option>
                  ))}
                </Select>
                {d.verdict === 'alternative' || d.verdict === 'reduce' ? (
                  <Input
                    size="sm"
                    dir="ltr"
                    inputMode="decimal"
                    aria-label={`${t('Amount to pay for')} ${l.description}`}
                    value={d.amount}
                    onChange={(e) => patch(l.id, { amount: e.target.value }, l)}
                  />
                ) : null}
                <Input
                  size="sm"
                  maxLength={300}
                  aria-label={`${t('Reason for')} ${l.description}`}
                  value={d.reason}
                  onChange={(e) => patch(l.id, { reason: e.target.value }, l)}
                />
              </span>
            )
          },
        }
      : {
          header: 'Approved',
          cell: (l) => {
            const decision = l.surveyDecision ?? l.decision
            return decision ? (
              <span className="flex flex-col gap-0.5">
                <Money halalas={decision.approvedHalalas} />
                <span className="text-xs text-muted">{t(VERDICT_LABEL[decision.verdict])}</span>
              </span>
            ) : (
              <span className="text-muted">-</span>
            )
          },
        },
  ]

  return (
    <div className="flex flex-col gap-3">
      <DataTable
        caption="Estimate lines"
        columns={columns}
        rows={claim.lines}
        rowKey={(l) => l.id}
        mobileCard={(l) => (
          <div className="flex flex-col gap-1">
            <span className="font-semibold text-heading">{l.description}</span>
            <span className="text-xs text-muted">
              {t(l.kind === 'part' ? 'Part' : l.kind === 'labour' ? 'Labour' : 'Paint')} · {l.qty}
            </span>
            <Money halalas={l.amountHalalas} />
          </div>
        )}
        emptyState={{ title: 'The estimate has no lines' }}
      />
      {editable ? (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <p className="m-0 text-sm text-body">
            {t('Approved so far, before VAT')}: {total === null ? '-' : <Money halalas={total} />}
          </p>
          {error ? (
            <p role="alert" className="m-0 text-[13px] font-medium text-orange-ink">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" loading={busy} onClick={() => void save()}>
              {t('Save the decision')}
            </Button>
            <Button variant="outline" onClick={onCancel}>
              {t('Cancel')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** The money lines, each from the server; nothing is computed here. */
function Totals({ claim }: { claim: InsurerClaimDetail }) {
  const { t } = usePreferences()
  const row = (label: string, halalas: number | null, strong = false) => (
    <div className={strong ? 'flex items-baseline justify-between gap-3 border-t border-border pt-2 font-semibold text-heading' : 'flex items-baseline justify-between gap-3 text-sm text-body'}>
      <dt>{label}</dt>
      <dd className="m-0">{halalas === null ? <span className="text-muted">-</span> : <Money halalas={halalas} />}</dd>
    </div>
  )
  return (
    <dl className="m-0 flex flex-col gap-2">
      {row(t('Workshop estimate'), claim.subtotalHalalas)}
      {row(t('Approved, before VAT'), claim.approvedHalalas)}
      {row(t('VAT 15%'), claim.vatHalalas)}
      {row(t('Deductible'), claim.deductibleHalalas)}
      {row(t('Payable to the workshop'), claim.payableHalalas, true)}
    </dl>
  )
}

const EVENT_LABEL: Record<InsurerTimelineEntry['type'], string> = {
  submitted: 'Sent by the workshop',
  assigned: 'Assigned',
  info_requested: 'More information requested',
  survey_requested: 'Survey requested',
  survey_scheduled: 'Survey scheduled',
  survey_submitted: 'Survey report sent',
  approved: 'Approved',
  rejected: 'Rejected',
  flagged: 'Referred for investigation',
  payment_correction_requested: 'Invoice correction requested',
  batched: 'Added to a payment batch',
  paid: 'Paid',
}

function TimelineList({ entries }: { entries: readonly InsurerTimelineEntry[] }) {
  const { t, language } = usePreferences()
  if (entries.length === 0) return <PartnerEmpty icon="History" title={t('Nothing has happened yet')} />
  return (
    <ol aria-label={t('Timeline')} className="m-0 flex list-none flex-col gap-3 p-0">
      {entries.map((e) => (
        <li key={e.id} className="flex flex-col gap-0.5 border-s-2 border-salis-blue ps-3">
          <span className="text-sm font-semibold text-heading">{t(EVENT_LABEL[e.type])}</span>
          <span className="text-xs text-muted">
            {e.actorName ? `${e.actorName} · ` : ''}
            {formatDate(e.at, language, DATE_TIME)}
          </span>
          {e.note ? <span className="text-sm text-body">{e.note}</span> : null}
          {e.amountHalalas !== null ? <Money halalas={e.amountHalalas} className="text-xs" /> : null}
        </li>
      ))}
    </ol>
  )
}
