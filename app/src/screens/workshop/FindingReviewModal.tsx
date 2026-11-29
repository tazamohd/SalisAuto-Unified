import { useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { can } from '@/data/rbac'
import { MAX_PAGE_SIZE, queryKeys, useCollection } from '@/data/useCollection'
import { RepositoryError, type InspectionFindingReviewStatus, type InspectionFindingRow } from '@/data/repository'
import { toHalalas } from '@/screens/finance/money'
import { DATE_TIME, formatDate } from '@/lib/format'
import { decideFinding, releaseFinding, requestFindingCheck, uploadInspectionMedia } from './inspection-api'

/** The findings review flow (GL-06): photo finding → supervisor → service
 *  advisor → customer. One modal, whose body is the one action the finding's
 *  current stage allows — the server refuses any other (422), so the screen
 *  never offers a step that would skip a gate. The customer's answer is not
 *  taken here: it arrives through the estimate's own approval paths. */

export const REVIEW_STAGE_LABEL: Record<InspectionFindingReviewStatus, string> = {
  recorded: 'Recorded',
  check_requested: 'Awaiting supervisor',
  supervisor_approved: 'Awaiting advisor',
  supervisor_declined: 'Not told to customer',
  advisor_released: 'With customer',
  customer_approved: 'Customer approved',
  customer_declined: 'Customer declined',
}

/* Blue and orange only (`check-tokens.mjs`): orange marks a finding waiting on
 * someone in the shop, or a customer decline; blue everything settled. */
export const REVIEW_STAGE_TONE: Record<InspectionFindingReviewStatus, { bg: string; fg: string }> = {
  recorded: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  check_requested: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  supervisor_approved: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  supervisor_declined: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  advisor_released: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  customer_approved: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  customer_declined: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
}

export function ReviewStageBadge({ stage }: { stage: InspectionFindingReviewStatus }) {
  const { t } = usePreferences()
  const tone = REVIEW_STAGE_TONE[stage]
  return (
    <Badge background={tone.bg} color={tone.fg}>
      {t(REVIEW_STAGE_LABEL[stage])}
    </Badge>
  )
}

function failureText(cause: unknown, fallback: string): string {
  return cause instanceof RepositoryError && cause.message ? cause.message : fallback
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {label}
      </label>
      {children}
    </div>
  )
}

export function FindingReviewModal({ finding, onClose }: { finding: InspectionFindingRow; onClose: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const ref = finding._id ?? ''
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<unknown>, success: string, failure: string) {
    setBusy(true)
    try {
      await action()
      void client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') })
      void client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      toast.show({ title: t(success), description: finding.item })
      onClose()
    } catch (cause) {
      toast.show({ title: t(failure), description: failureText(cause, t('Something went wrong. Nothing was saved.')), error: true })
    } finally {
      setBusy(false)
    }
  }

  const stage = finding.reviewStatus
  let body: ReactNode
  if (stage === 'recorded' && can('jobcards', 'e', role)) {
    body = <RequestCheckForm findingId={ref} busy={busy} run={run} />
  } else if (stage === 'check_requested' && can('jobcards', 'a', role)) {
    body = <SupervisorForm findingId={ref} busy={busy} run={run} />
  } else if (stage === 'supervisor_approved' && can('estimates', 'e', role)) {
    body = <AdvisorReleaseForm finding={finding} busy={busy} run={run} />
  } else {
    body = <p className="text-[13px] text-muted">{t('Nothing for you to do at this stage.')}</p>
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="ClipboardCheck"
      title={t(finding.item)}
      meta={<ReviewStageBadge stage={stage} />}
      dismissible={!busy}
    >
      <div className="flex flex-col gap-4">
        <ReviewTrail finding={finding} />
        {body}
      </div>
    </Modal>
  )
}

type Run = (action: () => Promise<unknown>, success: string, failure: string) => Promise<void>

/** Who moved the finding, and when — one line per stage already passed. */
function ReviewTrail({ finding }: { finding: InspectionFindingRow }) {
  const { t, language } = usePreferences()
  const show = (iso: string) => formatDate(iso, language, DATE_TIME)
  const steps: { label: string; at: string | null; note?: string | null }[] = [
    { label: 'Check requested', at: finding.checkRequestedAt, note: finding.checkRequestNote },
    { label: 'Supervisor decided', at: finding.supervisorDecidedAt, note: finding.supervisorNote },
    { label: 'Released by advisor', at: finding.advisorReleasedAt },
    { label: 'Customer answered', at: finding.customerDecidedAt },
  ]
  const passed = steps.filter((s) => s.at)
  if (passed.length === 0) return null
  return (
    <ol className="flex flex-col gap-2 border-b border-border pb-3">
      {passed.map((s) => (
        <li key={s.label} className="flex flex-col text-[13px]">
          <span className="flex justify-between gap-3">
            <span className="text-muted">{t(s.label)}</span>
            <span dir="ltr" className="text-heading">{show(s.at as string)}</span>
          </span>
          {s.note ? <span className="text-[12px] text-muted">{s.note}</span> : null}
        </li>
      ))}
      {finding.customerPriceHalalas !== null ? (
        <li className="flex justify-between gap-3 text-[13px]">
          <span className="text-muted">{t('Price')}</span>
          <Money sar={finding.customerPriceHalalas / 100} />
        </li>
      ) : null}
    </ol>
  )
}

function RequestCheckForm({ findingId, busy, run }: { findingId: string; busy: boolean; run: Run }) {
  const { t } = usePreferences()
  const [file, setFile] = useState<File | null>(null)
  const [note, setNote] = useState('')

  async function submit() {
    if (file) await uploadInspectionMedia(findingId, file, 'before')
    await requestFindingCheck(findingId, note.trim() || undefined)
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-muted">
        {t('Attach at least one photo, then ask a supervisor whether the customer should hear about this.')}
      </p>
      <Field id="finding-photo" label={t('Photo')}>
        <Input
          id="finding-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </Field>
      <Field id="finding-check-note" label={t('Note to supervisor')}>
        <Textarea id="finding-check-note" rows={2} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button size="sm" disabled={busy} onClick={() => void run(submit, 'Check requested', 'Could not request a check')}>
          {t(busy ? 'Saving...' : 'Ask supervisor')}
        </Button>
      </div>
    </div>
  )
}

function SupervisorForm({ findingId, busy, run }: { findingId: string; busy: boolean; run: Run }) {
  const { t } = usePreferences()
  const [note, setNote] = useState('')
  const trimmed = note.trim()

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-muted">
        {t('Decide whether the customer should be told. Saying no needs a note explaining why.')}
      </p>
      <Field id="finding-supervisor-note" label={t('Supervisor note')}>
        <Textarea id="finding-supervisor-note" rows={2} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={busy || !trimmed}
          onClick={() =>
            void run(() => decideFinding(findingId, 'decline', trimmed), 'Kept from the customer', 'Could not record the decision')
          }
        >
          {t('Not worth telling')}
        </Button>
        <Button
          size="sm"
          disabled={busy}
          onClick={() =>
            void run(() => decideFinding(findingId, 'approve', trimmed || undefined), 'Sent to the advisor', 'Could not record the decision')
          }
        >
          {t('Worth telling')}
        </Button>
      </div>
    </div>
  )
}

function AdvisorReleaseForm({ finding, busy, run }: { finding: InspectionFindingRow; busy: boolean; run: Run }) {
  const { t } = usePreferences()
  const client = useQueryClient()
  /* The server narrows to this job's estimates, so the picker is complete
   * however many estimates the workshop holds; a job has a handful at most,
   * well inside one page. */
  const { data: estimates = [] } = useCollection('estimates', {
    filter: { jobCardId: finding.jobCardId },
    pageSize: MAX_PAGE_SIZE,
    sort: 'createdAt:desc',
  })
  /* Only the ones that can still take a line. */
  const open = useMemo(
    () => estimates.filter((e) => (e.status === 'draft' || e.status === 'sent') && e._id),
    [estimates],
  )
  const [estimateId, setEstimateId] = useState('')
  const [wording, setWording] = useState(finding.customerNote ?? '')
  const [line, setLine] = useState(finding.item)
  const [lineAr, setLineAr] = useState(finding.itemAr ?? '')
  const [price, setPrice] = useState('')
  const priceHalalas = toHalalas(price)
  const chosen = estimateId || open[0]?._id || ''
  const ready = chosen !== '' && wording.trim() !== '' && line.trim() !== '' && priceHalalas !== null && priceHalalas >= 0

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-muted">
        {t('Rewrite the wording for the customer and set the price. It goes on the estimate as one line, and the customer answers it there.')}
      </p>
      <Field id="finding-estimate" label={t('Estimate')}>
        <Select id="finding-estimate" value={chosen} disabled={busy || open.length === 0} onChange={(e) => setEstimateId(e.target.value)}>
          {open.length === 0 ? <option value="">{t('No open estimate on this job')}</option> : null}
          {open.map((e) => (
            <option key={e._id} value={e._id}>
              {e.id}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="finding-wording" label={t('Customer wording')}>
        <Textarea id="finding-wording" rows={3} value={wording} disabled={busy} onChange={(e) => setWording(e.target.value)} />
      </Field>
      <Field id="finding-line" label={t('Estimate line')}>
        <Input id="finding-line" value={line} disabled={busy} onChange={(e) => setLine(e.target.value)} />
      </Field>
      <Field id="finding-line-ar" label={t('Estimate line (Arabic)')}>
        <Input id="finding-line-ar" dir="rtl" value={lineAr} disabled={busy} onChange={(e) => setLineAr(e.target.value)} />
      </Field>
      <Field id="finding-price" label={t('Price (SAR)')}>
        <Input id="finding-price" inputMode="decimal" dir="ltr" value={price} disabled={busy} onChange={(e) => setPrice(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={busy || !ready}
          onClick={() =>
            void run(
              async () => {
                const released = await releaseFinding(finding._id ?? '', {
                  estimateId: chosen,
                  customerNote: wording.trim(),
                  lineDescription: line.trim(),
                  ...(lineAr.trim() ? { lineDescriptionAr: lineAr.trim() } : {}),
                  priceHalalas: priceHalalas ?? 0,
                })
                /* The release appended a line server-side, so the estimate's
                 * cached line set is now stale — and the line editor saves by
                 * full replace, so an editor still seeded from that cache
                 * would drop the released line on its next save (Codex
                 * finding 5). The key matches how the estimate screens
                 * compose it: ['estimate-lines', estimate._id] — `chosen` is
                 * that `_id`, the same value the release was addressed to. */
                await client.invalidateQueries({ queryKey: ['estimate-lines', chosen] })
                return released
              },
              'Released to the customer',
              'Could not release the finding',
            )
          }
        >
          {t('Release to customer')}
        </Button>
      </div>
    </div>
  )
}
