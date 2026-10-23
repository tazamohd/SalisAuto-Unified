import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { can, canApprove } from '@/data/rbac'
import type {
  InvoiceRow,
  RepairCaseInvoiceSummary,
  RepairCaseLineInput,
  RepairCasePhotoRow,
  RepairCaseWorkspace,
} from '@/data/repository'
import {
  ActionCard,
  BLOCKER_EN,
  LINE_KINDS,
  RoleNote,
  STAGE_EN,
  ZATCA_EN,
  api,
  useAction,
} from './repair-case-shared'

/** The per-stage action cards of the repair-authorization workspace. Each card
 *  mirrors the server's gates (which re-checks every one); split from
 *  `RepairAuthorization.tsx` for the 1000-line ratchet. */

type LineDraft = { description: string; kind: (typeof LINE_KINDS)[number]; qty: string; unitSar: string }

// ── the per-stage action card ────────────────────────────────────────────────

export function StageCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const row = ws.case
  switch (row.stage) {
    case 'intake':
      return <IntakeCard ws={ws} onChanged={onChanged} />
    case 'verify':
      return <VerifyCard ws={ws} onChanged={onChanged} />
    case 'evidence':
      return <EvidenceCard ws={ws} onChanged={onChanged} />
    case 'review':
      return <ReviewCard ws={ws} onChanged={onChanged} />
    case 'repair':
      return <RepairStageCard ws={ws} onChanged={onChanged} />
    case 'completion':
      return <CompletionCard ws={ws} onChanged={onChanged} />
    case 'settlement':
      return <SettlementCard ws={ws} onChanged={onChanged} />
    case 'closed':
      return <ClosedCard ws={ws} />
  }
}

// intake --------------------------------------------------------------------

function IntakeCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const row = ws.case
  const [policyNo, setPolicyNo] = useState(row.policyNo)
  const [claimRef, setClaimRef] = useState(row.claimRef)
  const [najmRef, setNajmRef] = useState(row.najmRef ?? '')
  const [lossDate, setLossDate] = useState(row.lossDate)
  const may = can('insurance', 'e', role)
  return (
    <ActionCard title={STAGE_EN.intake}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">{t('Policy no.')}</span>
          <Input value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} dir="ltr" aria-label={t('Policy no.')} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">{t('Claim ref.')}</span>
          <Input value={claimRef} onChange={(e) => setClaimRef(e.target.value)} dir="ltr" aria-label={t('Claim ref.')} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('Accident report no.')}
          </span>
          <Input value={najmRef} onChange={(e) => setNajmRef(e.target.value)} dir="ltr" aria-label={t('Accident report no.')} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">{t('Loss date')}</span>
          <Input type="date" value={lossDate} onChange={(e) => setLossDate(e.target.value)} aria-label={t('Loss date')} />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          disabled={busy || !may}
          onClick={() =>
            void run(
              () =>
                api().confirmReferences(row._id!, {
                  policyNo: policyNo.trim().toUpperCase(),
                  claimRef: claimRef.trim().toUpperCase(),
                  najmRef: najmRef.trim().toUpperCase() || undefined,
                  lossDate,
                }),
              'References confirmed',
            )
          }
        >
          {t('Confirm references')}
        </Button>
        <RoleNote allowed={may} />
      </div>
      <VoidCaseControl ws={ws} onChanged={onChanged} />
    </ActionCard>
  )
}

/** The way out of a mistyped file: at intake and verify nothing attested yet
 *  depends on the identity snapshot, so the file can close as `void` and free
 *  its claim reference for a corrected intake. */
function VoidCaseControl({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const [note, setNote] = useState('')
  const may = can('insurance', 'e', role)
  return (
    <div className="mt-2 flex flex-col gap-2 border-0 border-t border-solid border-border pt-3">
      <p className="m-0 text-[12px] text-muted">
        {t('Typed the wrong VIN, plate, ID or phone? Void the file and open a corrected one; the claim reference is freed.')}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('Why this file is void (at least ten characters)')}
          aria-label={t('Why this file is void (at least ten characters)')}
          className="min-w-56 flex-1"
        />
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !may || note.trim().length < 10}
          onClick={() => void run(() => api().voidCase(ws.case._id!, note.trim()), 'Repair case voided')}
        >
          {t('Void case')}
        </Button>
      </div>
    </div>
  )
}

// verify ----------------------------------------------------------------------

function VerifyCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const toast = useToast()
  const row = ws.case
  const may = can('insurance', 'e', role)
  const vinOk = row.vehicleVin === row.policyVin
  const plateOk = row.vehiclePlate === row.policyPlate
  const [idLast4, setIdLast4] = useState('')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [otpDestination, setOtpDestination] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const ready =
    vinOk && plateOk && Boolean(row.holderVerifiedAt && row.otpVerifiedAt && row.consentShareAt && row.consentUseAt)

  async function requestOtp() {
    await run(async () => {
      const result = await api().requestConsentOtp(row._id!)
      setChallengeId(result.challengeId)
      setOtpDestination(result.destination)
    }, 'OTP sent to the policyholder')
  }

  async function verifyOtp() {
    if (!challengeId) return
    await run(async () => {
      const verdict = await api().verifyConsentOtp(row._id!, { challengeId, code: code.trim() })
      if (!verdict.verified) {
        /* A dead challenge (expired, exhausted, last attempt spent) can never
         * succeed, so the Send OTP action comes back instead of a stuck code
         * field. */
        if (verdict.reason !== 'wrong_code' || verdict.attemptsLeft === 0) {
          setChallengeId(null)
          setCode('')
        }
        toast.show({ title: t('Incorrect or expired code'), error: true })
        throw new Error(verdict.reason)
      }
    }, 'OTP verified')
  }

  const check = (ok: boolean, okLabel: string, badLabel: string) => (
    <span
      className={
        'rounded-full px-2 py-0.5 text-[11px] font-semibold ' +
        (ok ? 'bg-tint-blue text-salis-blue' : 'bg-tint-orange text-salis-orange-ink')
      }
    >
      {ok ? t(okLabel) : t(badLabel)}
    </span>
  )

  const consentRow = (kind: 'share' | 'use', label: string, at: string | null) => (
    <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
      <span className="text-[12.5px] text-body">{t(label)}</span>
      {at ? (
        <span className="flex items-center gap-2">
          {check(true, 'Recorded', 'Recorded')}
          <Button size="sm" variant="outline" disabled={busy || !may} onClick={() => void run(() => api().withdrawConsent(row._id!, kind), 'Consent withdrawn')}>
            {t('Withdraw')}
          </Button>
        </span>
      ) : (
        <Button size="sm" disabled={busy || !may || !row.otpVerifiedAt} onClick={() => void run(() => api().recordConsent(row._id!, kind), 'Consent recorded')}>
          {t('Record consent')}
        </Button>
      )}
    </li>
  )

  return (
    <ActionCard title={STAGE_EN.verify}>
      <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
        <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span className="text-[12.5px] text-body">
            {t('VIN on vehicle')}{' '}
            <span className="font-mono" dir="ltr">
              {row.vehicleVin}
            </span>{' '}
            · {t('VIN on policy')}{' '}
            <span className="font-mono" dir="ltr">
              {row.policyVin}
            </span>
          </span>
          {check(vinOk, 'Match', 'Mismatch')}
        </li>
        <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span className="text-[12.5px] text-body">
            {t('Plate')}{' '}
            <span className="font-mono" dir="ltr">
              {row.vehiclePlate}
            </span>{' '}
            · {t('Plate on policy')}{' '}
            <span className="font-mono" dir="ltr">
              {row.policyPlate}
            </span>
          </span>
          {check(plateOk, 'Match', 'Mismatch')}
        </li>
        <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span className="text-[12.5px] text-body">
            {t('Policyholder')} {row.holderName} · {t('ID / Iqama')}{' '}
            <span className="font-mono" dir="ltr">
              •••• {row.holderIdLast4}
            </span>
          </span>
          {row.holderVerifiedAt ? (
            check(true, 'Verified', 'Verified')
          ) : (
            <span className="flex items-center gap-2">
              <Input
                value={idLast4}
                onChange={(e) => setIdLast4(e.target.value)}
                className="w-20"
                dir="ltr"
                inputMode="numeric"
                maxLength={4}
                aria-label={t('Last 4 digits of ID / Iqama')}
              />
              <Button size="sm" disabled={busy || !may || idLast4.trim().length !== 4} onClick={() => void run(() => api().verifyHolder(row._id!, idLast4.trim()), 'Policyholder verified')}>
                {t('Check')}
              </Button>
            </span>
          )}
        </li>
        <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span className="text-[12.5px] text-body">
            {t('OTP to the policyholder')}
            {otpDestination ? (
              <span className="font-mono text-muted" dir="ltr">
                {' '}
                · {otpDestination}
              </span>
            ) : null}
          </span>
          {row.otpVerifiedAt ? (
            check(true, 'Verified', 'Verified')
          ) : challengeId ? (
            <span className="flex items-center gap-2">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-24"
                dir="ltr"
                inputMode="numeric"
                aria-label={t('One-time code')}
              />
              <Button size="sm" disabled={busy || !may || code.trim().length < 4} onClick={() => void verifyOtp()}>
                {t('Verify OTP')}
              </Button>
            </span>
          ) : (
            <Button size="sm" disabled={busy || !may} onClick={() => void requestOtp()}>
              {t('Send OTP')}
            </Button>
          )}
        </li>
      </ul>
      <div>
        <h4 className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-muted">{t('Consent')}</h4>
        <ul className="m-0 mt-1 flex list-none flex-col divide-y divide-border p-0">
          {consentRow('share', 'Share claim data, photos and the estimate with the insurer for this claim', row.consentShareAt)}
          {consentRow('use', 'Use vehicle and contact data to process this repair only (PDPL)', row.consentUseAt)}
        </ul>
        {!row.otpVerifiedAt ? (
          <p className="m-0 mt-1 text-[12px] text-muted">
            {t('Consent can be recorded only after the policyholder confirms the OTP.')}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" disabled={busy || !may || !ready} onClick={() => void run(() => api().verificationComplete(row._id!), 'Verification complete')}>
          {t('Verification complete')}
        </Button>
        <RoleNote allowed={may} />
      </div>
      <VoidCaseControl ws={ws} onChanged={onChanged} />
    </ActionCard>
  )
}

// evidence --------------------------------------------------------------------

function PhotoThumb({ photo, onRemove, mayRemove }: { photo: RepairCasePhotoRow; onRemove: () => void; mayRemove: boolean }) {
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
      {mayRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('Remove photo')}
          className="absolute end-1 top-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md border-0 bg-salis-navy text-white"
        >
          <Icon name="X" size={12} />
        </button>
      ) : null}
    </figure>
  )
}

function PhotoGrid({
  ws,
  phase,
  minimum,
  onChanged,
  mayEdit,
  busy,
  run,
}: {
  ws: RepairCaseWorkspace
  phase: 'damage' | 'after'
  minimum: number
  onChanged: () => void
  mayEdit: boolean
  busy: boolean
  run: (work: () => Promise<unknown>, doneTitle: string) => Promise<void>
}) {
  const { t } = usePreferences()
  const photos = ws.photos.filter((p) => p.phase === phase)
  const row = ws.case
  return (
    <div>
      <h4 className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {phase === 'damage' ? t('Damage photos') : t('After-repair photos')} ({photos.length}/{minimum})
      </h4>
      <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((p) => (
          <PhotoThumb
            key={p._id}
            photo={p}
            mayRemove={mayEdit && !busy}
            onRemove={() => void run(() => api().removePhoto(row._id!, p._id!), 'Photo removed')}
          />
        ))}
        {mayEdit ? (
          <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-[11px] text-muted">
            <Icon name="Upload" size={16} />
            {t('Add photo')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              disabled={busy}
              aria-label={t('Add photo')}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                void run(
                  () => api().uploadPhoto(row._id!, phase, file, file.name.replace(/\.[^.]+$/, '').slice(0, 60)),
                  'Photo added',
                ).then(onChanged)
              }}
            />
          </label>
        ) : null}
      </div>
    </div>
  )
}

function EvidenceCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const row = ws.case
  const may = can('insurance', 'e', role)
  const [lines, setLines] = useState<LineDraft[]>(() =>
    ws.lines.map((l) => ({
      description: l.description,
      kind: l.kind,
      qty: String(l.quantity),
      unitSar: formatSar(l.unitHalalas / 100, { bare: true }),
    })),
  )
  useEffect(() => {
    setLines(
      ws.lines.map((l) => ({
        description: l.description,
        kind: l.kind,
        qty: String(l.quantity),
        unitSar: formatSar(l.unitHalalas / 100, { bare: true }),
      })),
    )
  }, [ws.lines])

  const damage = ws.photos.filter((p) => p.phase === 'damage')
  const canSubmit = damage.length >= 4 && ws.lines.length > 0 && ws.estimateSubtotalHalalas > 0 && Boolean(row.consentShareAt)

  function toInputs(): RepairCaseLineInput[] {
    return lines
      .filter((l) => l.description.trim())
      .map((l) => ({
        description: l.description.trim(),
        kind: l.kind,
        quantity: Number(l.qty) || 0,
        unitHalalas: Math.round(parseSar(l.unitSar) * 100),
      }))
      .filter((l) => l.quantity > 0)
  }

  const setLine = (i: number, patch: Partial<LineDraft>) =>
    setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  return (
    <ActionCard title={STAGE_EN.evidence}>
      {row.amendmentNote ? (
        <div className="rounded-lg bg-tint-orange p-2.5 text-[12.5px] text-heading">
          <span className="font-semibold">{t('The insurer asked for an amendment')}</span> · {row.amendmentNote}
        </div>
      ) : null}
      {!row.consentShareAt ? (
        <div className="rounded-lg bg-tint-orange p-2.5 text-[12.5px] text-heading">
          <span className="font-semibold">{t('Consent withdrawn')}</span> ·{' '}
          {t('Evidence cannot be shared with the insurer until the customer consents again.')}
        </div>
      ) : null}
      <PhotoGrid ws={ws} phase="damage" minimum={4} onChanged={onChanged} mayEdit={may} busy={busy} run={run} />

      <div>
        <div className="flex items-center justify-between">
          <h4 className="m-0 text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('Estimate')} · {t('rev')} {row.estimateRev}
          </h4>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !may}
            onClick={() => setLines((all) => [...all, { description: '', kind: 'part', qty: '1', unitSar: '' }])}
          >
            <Icon name="Plus" size={13} />
            {t('Add line')}
          </Button>
        </div>
        <div className="mt-1.5 flex flex-col gap-1.5">
          {lines.map((line, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_92px_64px_96px_28px] items-center gap-1.5">
              <Input
                value={line.description}
                onChange={(e) => setLine(i, { description: e.target.value })}
                placeholder={t('Description')}
                aria-label={t('Description')}
                disabled={!may}
              />
              <Select value={line.kind} onChange={(e) => setLine(i, { kind: e.target.value as LineDraft['kind'] })} aria-label={t('Line type')} disabled={!may}>
                {LINE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </Select>
              <Input value={line.qty} onChange={(e) => setLine(i, { qty: e.target.value })} dir="ltr" inputMode="decimal" aria-label={t('Quantity')} disabled={!may} />
              <Input value={line.unitSar} onChange={(e) => setLine(i, { unitSar: e.target.value })} dir="ltr" inputMode="decimal" aria-label={t('Unit price (SAR)')} disabled={!may} />
              <button
                type="button"
                onClick={() => setLines((all) => all.filter((_, j) => j !== i))}
                aria-label={t('Remove line')}
                disabled={!may}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-solid border-border bg-transparent text-muted"
              >
                <Icon name="X" size={13} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="m-0 text-[12px] text-muted">
            {t('Saved subtotal')} <Money sar={ws.estimateSubtotalHalalas / 100} bare className="font-semibold" /> ·{' '}
            {t('VAT 15%')} <Money sar={ws.estimateVatHalalas / 100} bare className="font-semibold" />
          </p>
          <Button size="sm" variant="outline" disabled={busy || !may || toInputs().length === 0} onClick={() => void run(() => api().replaceLines(row._id!, toInputs()), 'Estimate saved')}>
            {t('Save estimate lines')}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button size="sm" disabled={busy || !may || !canSubmit} onClick={() => void run(() => api().submit(row._id!), 'Estimate marked ready for the insurer')}>
          {t('Submit to insurer')}
        </Button>
        {damage.length < 4 ? <p className="m-0 text-[12px] text-muted">{t('Needs at least 4 damage photos.')}</p> : null}
        <RoleNote allowed={may} />
      </div>
    </ActionCard>
  )
}

// review ----------------------------------------------------------------------

function ReviewCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const row = ws.case
  const subtotalSar = ws.estimateSubtotalHalalas / 100
  /* Deciding at all needs the authority grant; the ceiling bounds only the
   *  approval amount, so amendment and rejection stay available above it. */
  const mayDecide = can('insurance', 'a', role)
  const [amount, setAmount] = useState(formatSar(subtotalSar, { bare: true }))
  /* The ceiling bounds the amount actually entered, not the whole subtotal:
   * a decider whose ceiling sits below the estimate may still approve less. */
  const mayApprove = canApprove(role, parseSar(amount), 'insurance')
  const [note, setNote] = useState('')

  if (!mayDecide) {
    return (
      <ActionCard title={STAGE_EN.review}>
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
        {t('excl. VAT')} · {ws.lines.length} {t('lines')} · {ws.photos.filter((p) => p.phase === 'damage').length}{' '}
        {t('photos')}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('Approved amount (SAR, excl. VAT)')}
          </span>
          <Input value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" inputMode="decimal" aria-label={t('Approved amount (SAR, excl. VAT)')} />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">{t('Reason / note')}</span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Required for rejection or amendment')} aria-label={t('Reason / note')} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={busy || !mayApprove}
          title={mayApprove ? undefined : t('This amount is above your approval ceiling.')}
          onClick={() => void run(() => api().decide(row._id!, { decision: 'approve', approvedHalalas: Math.round(parseSar(amount) * 100), note: note.trim() || undefined }), 'Repair authorized')}
        >
          {t('Approve')}
        </Button>
        <Button size="sm" variant="outline" disabled={busy || note.trim().length < 10} onClick={() => void run(() => api().decide(row._id!, { decision: 'amend', note: note.trim() }), 'Sent back for amendment')}>
          {t('Request amendment')}
        </Button>
        <Button size="sm" variant="outline" disabled={busy || note.trim().length < 10} onClick={() => void run(() => api().decide(row._id!, { decision: 'reject', note: note.trim() }), 'Claim rejected')}>
          {t('Reject')}
        </Button>
      </div>
      <p className="m-0 text-[12px] text-muted">
        {t('Amendment and rejection need a reason of at least 10 characters. The approval must exceed the deductible and cannot exceed the submitted estimate.')}
      </p>
    </ActionCard>
  )
}

// repair ----------------------------------------------------------------------

function RepairStageCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const row = ws.case
  const may = can('insurance', 'e', role)
  const [supplementNote, setSupplementNote] = useState('')
  return (
    <ActionCard title={STAGE_EN.repair}>
      <p className="m-0 text-[12.5px] text-body">
        {t('Approved')} <Money sar={(row.approvedHalalas ?? 0) / 100} bare className="font-semibold" /> {t('excl. VAT')} ·{' '}
        {t('Deductible')} <Money sar={row.deductibleHalalas / 100} bare className="font-semibold" /> ·{' '}
        {t('Authorization no.')}{' '}
        <span className="font-mono" dir="ltr">
          {row.authorizationNo}
        </span>
      </p>
      <p className="m-0 text-[12px] text-muted">
        {t('Work is limited to the approved lines. Hidden damage found during repair goes back to the insurer as a supplement before any extra work.')}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {row.repairStartedAt ? (
          <Button size="sm" disabled={busy || !may} onClick={() => void run(() => api().finishRepair(row._id!), 'Repair finished')}>
            {t('Mark repair finished')}
          </Button>
        ) : (
          <Button size="sm" disabled={busy || !may} onClick={() => void run(() => api().startRepair(row._id!), 'Repair started')}>
            {t('Start repair')}
          </Button>
        )}
        <RoleNote allowed={may} />
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('Supplement note (hidden damage)')}
          </span>
          <Input value={supplementNote} onChange={(e) => setSupplementNote(e.target.value)} aria-label={t('Supplement note (hidden damage)')} />
        </label>
        <Button size="sm" variant="outline" disabled={busy || !may || supplementNote.trim().length < 10} onClick={() => void run(() => api().requestSupplement(row._id!, supplementNote.trim()), 'Work paused for the supplement')}>
          {t('Request supplement')}
        </Button>
      </div>
    </ActionCard>
  )
}

// completion ------------------------------------------------------------------

function CompletionCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const row = ws.case
  const may = can('insurance', 'e', role)
  const toast = useToast()
  const [partsRef, setPartsRef] = useState(row.partsInvoiceRef ?? '')
  const [signoffChallengeId, setSignoffChallengeId] = useState<string | null>(null)
  const [signoffCode, setSignoffCode] = useState('')
  const after = ws.photos.filter((p) => p.phase === 'after')
  const hasPartLines = ws.lines.some((l) => l.kind === 'part')
  const ready = after.length >= 2 && (!hasPartLines || Boolean(row.partsInvoiceRef)) && Boolean(row.signoffAt)

  async function verifySignoff() {
    if (!signoffChallengeId) return
    await run(async () => {
      const verdict = await api().signoff(row._id!, { challengeId: signoffChallengeId, code: signoffCode.trim() })
      if (!verdict.verified) {
        if (verdict.reason !== 'wrong_code' || verdict.attemptsLeft === 0) {
          setSignoffChallengeId(null)
          setSignoffCode('')
        }
        toast.show({ title: t('Incorrect or expired code'), error: true })
        throw new Error(verdict.reason)
      }
    }, 'Sign-off captured')
  }

  return (
    <ActionCard title={STAGE_EN.completion}>
      <PhotoGrid ws={ws} phase="after" minimum={2} onChanged={onChanged} mayEdit={may} busy={busy} run={run} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('Parts invoice reference')}
          </span>
          <Input value={partsRef} onChange={(e) => setPartsRef(e.target.value)} dir="ltr" aria-label={t('Parts invoice reference')} />
        </label>
        <Button size="sm" variant="outline" disabled={busy || !may || !partsRef.trim()} onClick={() => void run(() => api().attachPartsInvoice(row._id!, partsRef.trim()), 'Parts invoice attached')}>
          {t('Attach')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {row.signoffAt ? (
          <p className="m-0 text-[12.5px] text-body">
            {t('Customer sign-off')} · {row.signoffBy}
          </p>
        ) : signoffChallengeId ? (
          <span className="flex items-center gap-2">
            <Input
              value={signoffCode}
              onChange={(e) => setSignoffCode(e.target.value)}
              className="w-24"
              dir="ltr"
              inputMode="numeric"
              aria-label={t('One-time code')}
            />
            <Button size="sm" disabled={busy || !may || signoffCode.trim().length < 4} onClick={() => void verifySignoff()}>
              {t('Confirm sign-off')}
            </Button>
          </span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !may}
            onClick={() =>
              void run(async () => {
                const result = await api().requestSignoffOtp(row._id!)
                setSignoffChallengeId(result.challengeId)
              }, 'OTP sent to the policyholder')
            }
          >
            {t('Send sign-off OTP')}
          </Button>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" disabled={busy || !may || !ready} onClick={() => void run(() => api().complete(row._id!), 'Completion submitted')}>
          {t('Submit completion')}
        </Button>
        <RoleNote allowed={may} />
      </div>
    </ActionCard>
  )
}

// settlement ------------------------------------------------------------------

function InvoiceStatusLine({ label, summary }: { label: string; summary: RepairCaseInvoiceSummary | null }) {
  const { t } = usePreferences()
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
      <span className="text-[12.5px] text-body">{t(label)}</span>
      {summary ? (
        <span className="flex items-center gap-2 text-[12px]">
          <span className="font-mono" dir="ltr">
            {summary.code}
          </span>
          <span
            className={
              'rounded-full px-2 py-0.5 text-[11px] font-semibold ' +
              (summary.zatcaStatus === 'cleared' || summary.zatcaStatus === 'reported'
                ? 'bg-tint-blue text-salis-blue'
                : 'bg-tint-orange text-salis-orange-ink')
            }
          >
            {summary.zatcaStatus ? t(ZATCA_EN[summary.zatcaStatus] ?? summary.zatcaStatus) : t('Not submitted to ZATCA')}
          </span>
          <Money sar={summary.totalHalalas / 100} bare className="font-semibold" />
        </span>
      ) : (
        <span className="text-[12px] text-muted">{t('Not linked yet')}</span>
      )}
    </li>
  )
}

function SettlementCard({ ws, onChanged }: { ws: RepairCaseWorkspace; onChanged: () => void }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const { busy, run } = useAction(onChanged)
  const row = ws.case
  const mayEdit = can('insurance', 'e', role)
  const mayClose = can('insurance', 'a', role)
  const invoicesCol = useCollection('invoices')
  const invoiceRows = (invoicesCol.data ?? []) as readonly InvoiceRow[]
  const [insurerInvoiceId, setInsurerInvoiceId] = useState('')
  const [customerInvoiceId, setCustomerInvoiceId] = useState('')

  const invoiceOption = (inv: InvoiceRow) => (
    <option key={inv._id ?? inv.id} value={inv._id ?? ''}>
      {inv.id} · {inv.cust}
    </option>
  )

  return (
    <ActionCard title={STAGE_EN.settlement}>
      <p className="m-0 text-[12px] text-muted">
        {t('The invoices themselves are raised in the invoicing module, which owns ZATCA clearance and reporting. Link the two live documents here; closing reads their state.')}
      </p>
      <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
        <InvoiceStatusLine label="Insurer tax invoice" summary={ws.insurerInvoice} />
        <InvoiceStatusLine label="Customer invoice for the deductible" summary={ws.customerInvoice} />
      </ul>
      {mayEdit ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
              {t('Link insurer tax invoice')}
            </span>
            <Select value={insurerInvoiceId} onChange={(e) => setInsurerInvoiceId(e.target.value)} aria-label={t('Link insurer tax invoice')}>
              <option value="">{t('Choose an invoice')}</option>
              {invoiceRows.map(invoiceOption)}
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
              {t('Link deductible invoice')}
            </span>
            <Select value={customerInvoiceId} onChange={(e) => setCustomerInvoiceId(e.target.value)} aria-label={t('Link deductible invoice')}>
              <option value="">{t('Choose an invoice')}</option>
              {invoiceRows.map(invoiceOption)}
            </Select>
          </label>
          <div className="sm:col-span-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy || (!insurerInvoiceId && !customerInvoiceId)}
              onClick={() =>
                void run(
                  () =>
                    api().linkInvoices(row._id!, {
                      insurerInvoiceId: insurerInvoiceId || undefined,
                      customerInvoiceId: customerInvoiceId || undefined,
                    }),
                  'Invoices linked',
                )
              }
            >
              {t('Link invoices')}
            </Button>
          </div>
        </div>
      ) : null}
      <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
        <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span className="text-[12.5px] text-body">{t('Insurer payment')}</span>
          {row.insurerPaidAt ? (
            <span className="rounded-full bg-tint-blue px-2 py-0.5 text-[11px] font-semibold text-salis-blue">
              {t('Recorded')}
            </span>
          ) : (
            <Button size="sm" variant="outline" disabled={busy || !mayEdit} onClick={() => void run(() => api().recordPayment(row._id!, 'insurer'), 'Insurer payment recorded')}>
              {t('Record')}
            </Button>
          )}
        </li>
        <li className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <span className="text-[12.5px] text-body">{t('Deductible payment')}</span>
          {row.deductiblePaidAt ? (
            <span className="rounded-full bg-tint-blue px-2 py-0.5 text-[11px] font-semibold text-salis-blue">
              {t('Recorded')}
            </span>
          ) : (
            <Button size="sm" variant="outline" disabled={busy || !mayEdit} onClick={() => void run(() => api().recordPayment(row._id!, 'deductible'), 'Deductible payment recorded')}>
              {t('Record')}
            </Button>
          )}
        </li>
      </ul>
      {ws.blockers.length ? (
        <div className="rounded-lg bg-tint-orange p-2.5">
          <p className="m-0 text-[12.5px] font-semibold text-heading">{t('Closing is blocked')}</p>
          <ul className="m-0 mt-1 flex list-none flex-col gap-0.5 p-0">
            {ws.blockers.map((code) => (
              <li key={code} className="text-[12px] text-heading">
                · {t(BLOCKER_EN[code] ?? code)}
              </li>
            ))}
          </ul>
          <p className="m-0 mt-1 text-[11.5px] text-muted">{t('A blocked close attempt is recorded in the audit log.')}</p>
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <Button size="sm" disabled={busy || !mayClose} onClick={() => void run(() => api().close(row._id!), 'Repair case closed')}>
          {t('Close repair case')}
        </Button>
        <RoleNote allowed={mayClose} />
      </div>
    </ActionCard>
  )
}

function ClosedCard({ ws }: { ws: RepairCaseWorkspace }) {
  const { t } = usePreferences()
  const rejected = ws.case.outcome === 'rejected'
  const voided = ws.case.outcome === 'void'
  return (
    <Card className="p-3.5">
      <p className="m-0 text-[13px] font-semibold text-heading">
        {rejected ? t('Rejected by insurer') : voided ? t('Voided') : t('Repair case closed')}
      </p>
      <p className="m-0 mt-1 text-[12.5px] text-muted">
        {rejected
          ? t('The customer can continue as a self-pay job; no insurer invoice will be issued from this file.')
          : voided
            ? t('Voided before verification; the claim reference is free for a corrected intake.')
            : t('Closed with the e-invoices cleared or reported and both payments recorded.')}
      </p>
    </Card>
  )
}
