import { useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import type { RepairCasePhotoRow, RepairCaseRow, RepairCaseStage } from '@/data/repository'
import { repairCasesApi } from '@/data/repository/apis-repair-cases'
import { bilingualReason } from '@/lib/refusal-text'
import { claimActionFailureMessage } from './api'

/** Shared vocabulary and helpers of the repair-authorization workspace tab —
 *  the stage list and its English names (Arabic lives in `ar-supplement.ts`
 *  keyed by these exact strings), the close-blocker and ZATCA status labels,
 *  and the toast-wrapped action runner every stage card uses. Split from
 *  `RepairAuthorization.tsx` for the 1000-line ratchet. */

export const STAGES: readonly RepairCaseStage[] = [
  'intake',
  'verify',
  'evidence',
  'review',
  'repair',
  'completion',
  'settlement',
  'closed',
]

/** English stage names, keyed by the value the server stores. Literal strings
 *  so `ar-supplement.ts` can carry their Arabic (ar-coverage.test.ts). */
export const STAGE_EN: Record<RepairCaseStage, string> = {
  intake: 'Claim references',
  verify: 'Verification & consent',
  evidence: 'Damage evidence & estimate',
  review: 'Insurer decision',
  repair: 'Authorized repair',
  completion: 'Completion evidence',
  settlement: 'Settlement & invoicing',
  closed: 'Closed',
}

/** The close blockers, translated from the stable codes the server returns. */
export const BLOCKER_EN: Record<string, string> = {
  insurer_invoice_not_cleared: 'The insurer tax invoice is not cleared by ZATCA',
  customer_invoice_not_reported: 'The customer invoice for the deductible is not reported to ZATCA',
  insurer_payment_missing: 'The insurer payment is not recorded',
  deductible_payment_missing: 'The deductible payment is not recorded',
  damage_photos_missing: 'The damage photos no longer meet the minimum',
  after_photos_missing: 'The after-repair photos no longer meet the minimum',
}

export const LINE_KINDS = ['part', 'labour', 'paint'] as const

/** ZATCA statuses as the invoice module stores them, in English for `t()`. */
export const ZATCA_EN: Record<string, string> = {
  cleared: 'Cleared by ZATCA',
  reported: 'Reported to ZATCA',
  rejected: 'Rejected by ZATCA',
  pending: 'Awaiting ZATCA',
  queued: 'Awaiting ZATCA',
}


export function api() {
  if (!repairCasesApi) throw new Error('The fixture build cannot move a repair case.')
  return repairCasesApi
}

/** One toast-wrapped action runner the stage cards share. */
export function useAction(onChanged: () => void) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function run(work: () => Promise<unknown>, doneTitle: string) {
    setBusy(true)
    try {
      await work()
      toast.show({ title: t(doneTitle) })
      onChanged()
    } catch (cause) {
      toast.show({
        title: t('The action was refused'),
        description: bilingualReason(cause, rtl) ?? claimActionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

export function ActionCard({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="border-salis-blue p-3.5">
      <h3 className="m-0 text-xs font-semibold uppercase tracking-[.04em] text-muted">
        {t('Next step')} · {t(title)}
      </h3>
      <div className="mt-2.5 flex flex-col gap-3">{children}</div>
    </Card>
  )
}

export function RoleNote({ allowed }: { allowed: boolean }) {
  const { t } = usePreferences()
  if (allowed) return null
  return <p className="m-0 text-[12px] text-muted">{t('Your role cannot perform this step.')}</p>
}

export function StagePill({ row }: { row: RepairCaseRow }) {
  const { t } = usePreferences()
  const rejected = row.outcome === 'rejected'
  const voided = row.outcome === 'void'
  const closed = row.stage === 'closed'
  const cls = rejected || voided
    ? 'bg-tint-orange text-salis-orange-ink'
    : closed
      ? 'bg-tint-blue text-salis-blue'
      : 'bg-tint-neutral text-muted'
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {rejected ? t('Rejected by insurer') : voided ? t('Voided') : t(STAGE_EN[row.stage])}
    </span>
  )
}

/** The seven-dot progress meter under each list row. Decorative — the stage
 *  pill beside it carries the same fact as text. */
export function StageMeter({ stage }: { stage: RepairCaseStage }) {
  const idx = STAGES.indexOf(stage)
  return (
    <div className="mt-1.5 flex gap-1" aria-hidden="true">
      {STAGES.slice(0, 7).map((s, i) => (
        <i
          key={s}
          className={
            'h-1 flex-1 rounded-sm ' + (i < idx ? 'bg-salis-blue' : i === idx ? 'bg-salis-orange' : 'bg-border')
          }
        />
      ))}
    </div>
  )
}

/** One evidence photo, fetched with the session's credentials. Shared by the
 *  evidence and completion grids and the insurer review strip. */
export function PhotoThumb({
  photo,
  onRemove,
  mayRemove,
}: {
  photo: RepairCasePhotoRow
  onRemove?: () => void
  mayRemove: boolean
}) {
  const { t } = usePreferences()
  const media = useAuthenticatedMediaUrl(photo._id ? api().photoFileUrl(photo._id) : undefined)
  return (
    <figure className="relative m-0 overflow-hidden rounded-lg border border-solid border-border bg-tint-neutral">
      {media.src ? (
        <img src={media.src} alt={photo.caption ?? t('Evidence photo')} className="aspect-[4/3] w-full object-cover" />
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center text-muted">
          <Icon name="Camera" size={18} />
        </div>
      )}
      <figcaption className="truncate px-1.5 py-0.5 text-[10.5px] text-muted">{photo.caption ?? ''}</figcaption>
      {mayRemove && onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('Remove photo')}
          className="absolute end-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-salis-navy text-white">
            <Icon name="X" size={12} />
          </span>
        </button>
      ) : null}
    </figure>
  )
}
