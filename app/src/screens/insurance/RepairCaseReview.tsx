import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Money, formatSar } from '@/components/ui/Money'
import { typedHalalas } from '@/screens/finance/money'
import { Textarea } from '@/components/ui/Textarea'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { can, canApprove } from '@/data/rbac'
import type { RepairCaseWorkspace } from '@/data/repository'
import { ActionCard, PhotoThumb, STAGE_EN, api, useAction } from './repair-case-shared'

/** The insurer-decision stage of the repair-authorization workspace: the
 *  damage photos the insurer reviews, the decision on the submitted revision,
 *  and the figure it leaves the insurer to pay once the customer's deductible
 *  is taken off.
 *
 *  The decision is one verdict on the whole estimate revision — the server
 *  (`POST /repair-cases/:id/decision`) takes approve with an amount, amend or
 *  reject, and records no per-line verdict — so the lines are read in the
 *  estimate table above and decided here together. Split from
 *  `RepairCaseStages.tsx` for the 1000-line ratchet. */
export function ReviewCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const row = ws.case
  const subtotalSar = ws.estimateSubtotalHalalas / 100
  const showSar = (sar: number) => (Number.isFinite(sar) ? formatSar(sar) : '—')
  const damage = ws.photos.filter((p) => p.phase === 'damage')
  /* Deciding at all needs the authority grant; the ceiling bounds only the
   *  approval amount, so amendment and rejection stay available above it. */
  const mayDecide = can('insurance', 'a', role)
  const [amount, setAmount] = useState(Number.isFinite(subtotalSar) ? formatSar(subtotalSar, { bare: true }) : '')
  /* The ceiling bounds the amount actually entered, not the whole subtotal:
   * a decider whose ceiling sits below the estimate may still approve less. */
  const approvedHalalas = typedHalalas(amount)
  const aboveCeiling = approvedHalalas !== null && !canApprove(role, approvedHalalas / 100, 'insurance')
  const [note, setNote] = useState('')
  const insurerShareSar =
    approvedHalalas === null ? Number.NaN : Math.max(0, approvedHalalas - row.deductibleHalalas) / 100

  const photos = damage.length ? (
    <div>
      <h4 className="m-0 text-xs font-semibold uppercase tracking-[.04em] text-muted">
        {t('Damage photos')} ({damage.length})
      </h4>
      <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {damage.map((p) => (
          <PhotoThumb key={p._id} photo={p} mayRemove={false} />
        ))}
      </div>
    </div>
  ) : null

  if (!mayDecide) {
    return (
      <ActionCard title={STAGE_EN.review}>
        {photos}
        <p className="m-0 text-[12.5px] text-body">
          {t('Awaiting the insurer decision on revision')} {row.estimateRev} ·{' '}
          <Money sar={subtotalSar} bare className="font-semibold" /> {t('excl. VAT')}
        </p>
        <p className="m-0 text-[12px] text-muted">
          {t('Recording the decision needs the insurance approval authority, and the estimate submitter may not decide it (segregation of duties).')}
        </p>
      </ActionCard>
    )
  }

  return (
    <ActionCard title={STAGE_EN.review}>
      <p className="m-0 text-[12.5px] text-body">
        {t('Estimate revision')} {row.estimateRev} · <Money sar={subtotalSar} bare className="font-semibold" />{' '}
        {t('excl. VAT')} · {ws.lines.length} {t('lines')} · {damage.length} {t('photos')}
      </p>
      {photos}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">
            {t('Approved amount (SAR, excl. VAT)')}
          </span>
          <Input
            value={amount}
            invalid={approvedHalalas === null}
            onChange={(e) => setAmount(e.target.value)}
            dir="ltr"
            inputMode="decimal"
            aria-label={t('Approved amount (SAR, excl. VAT)')}
            aria-describedby={approvedHalalas === null ? 'review-amount-error' : undefined}
          />
          {approvedHalalas === null ? (
            <span id="review-amount-error" role="alert" className="text-xs text-orange-ink">
              {t('Enter an amount such as 6500.00.')}
            </span>
          ) : null}
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-[.04em] text-muted">{t('Reason / note')}</span>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('Required for rejection or amendment')}
            aria-label={t('Reason / note')}
          />
        </label>
      </div>

      {/* the decision bar: what the insurer pays after the deductible, then the one primary action */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-chip p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] text-muted">
            {t('Insurer share after the deductible')} ·{' '}
            <Money sar={row.deductibleHalalas / 100} bare className="font-semibold" /> {t('on the customer')}
          </span>
          <span className="font-mono text-2xl font-bold text-heading" dir="ltr">
            {showSar(insurerShareSar)}
          </span>
          <span className="text-xs text-muted">
            {t('Amendment and rejection need a reason of at least 10 characters. The approval must exceed the deductible and cannot exceed the submitted estimate.')}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {aboveCeiling ? (
            <span className="basis-full text-xs font-semibold text-orange-ink" role="note">
              {t('This amount is above your approval ceiling.')}
            </span>
          ) : null}
          <Button
            variant="outline"
            disabled={busy || note.trim().length < 10}
            onClick={() => void run(() => api().decide(row._id!, { decision: 'reject', note: note.trim() }), 'Claim rejected')}
          >
            {t('Reject')}
          </Button>
          <Button
            variant="outline"
            disabled={busy || note.trim().length < 10}
            onClick={() => void run(() => api().decide(row._id!, { decision: 'amend', note: note.trim() }), 'Sent back for amendment')}
          >
            {t('Request amendment')}
          </Button>
          <Button
            disabled={busy || approvedHalalas === null || aboveCeiling}
            title={aboveCeiling ? t('This amount is above your approval ceiling.') : undefined}
            onClick={() =>
              approvedHalalas !== null &&
              void run(
                () =>
                  api().decide(row._id!, {
                    decision: 'approve',
                    approvedHalalas,
                    note: note.trim() || undefined,
                  }),
                'Repair authorized',
              )
            }
          >
            {t('Approve')}
          </Button>
        </div>
      </div>
    </ActionCard>
  )
}
