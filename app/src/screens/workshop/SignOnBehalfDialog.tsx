import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError } from '@/data/repository'
import {
  ON_BEHALF_NOTE_MAX,
  ON_BEHALF_NOTE_MIN,
  signingApi,
  type OnBehalfMethod,
  type SignatureResult,
} from '@/lib/customerSigning'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** How the customer told the shop they accept. English source strings, each
 *  translated where it is drawn. */
const METHODS: readonly { value: OnBehalfMethod; label: string }[] = [
  { value: 'in_person', label: 'In person' },
  { value: 'phone', label: 'By phone' },
  { value: 'written', label: 'In writing' },
  { value: 'other', label: 'Another way' },
]

/** The slice of an estimate the action needs to decide whether to show. */
export interface SignableEstimate {
  _id?: string
  id: string
  status: string
  validUntil?: string | null
  customerSignedAt?: string | null
  approvedBy?: string | null
}

/** Rejected, expired and already-signed estimates take no signature from
 *  anyone, and neither does a draft; the server refuses them and the action is hidden
 *  rather than offered and refused. */
export function canSignOnBehalf(estimate: SignableEstimate, now = Date.now()): boolean {
  if (estimate.customerSignedAt) return false
  if (estimate.status === 'draft') return false
  if (estimate.status === 'rejected' || estimate.status === 'expired') return false
  return !(estimate.validUntil && Date.parse(estimate.validUntil) < now)
}

/** The staff action: «Sign on the customer's behalf». Shown only to a caller
 *  who holds `signonbehalf:c` (owner, manager, service advisor) on an estimate
 *  that can still take a signature. The server re-checks both. */
export function SignOnBehalfAction({
  estimate,
  onSigned,
}: {
  estimate: SignableEstimate
  onSigned: (result: SignatureResult) => void
}) {
  const { t } = usePreferences()
  const { can, user } = useSession()
  const [open, setOpen] = useState(false)
  /* Two different people, in either order: the one who approved the spend
   * cannot also sign for the customer, and the server answers 403. */
  const approver = Boolean(user?.id) && estimate.approvedBy === user?.id
  if (!can('signonbehalf', 'c') || signingApi === null || approver || !canSignOnBehalf(estimate)) return null
  return (
    <>
      <Button variant="outline" className="self-start" onClick={() => setOpen(true)}>
        <Icon name="FileSignature" size={16} />
        {t("Sign on the customer's behalf")}
      </Button>
      <SignOnBehalfDialog
        open={open}
        estimateId={estimate._id ?? estimate.id}
        reference={estimate.id}
        onClose={() => setOpen(false)}
        onSigned={(result) => {
          setOpen(false)
          onSigned(result)
        }}
      />
    </>
  )
}

export function SignOnBehalfDialog({
  open,
  estimateId,
  reference,
  onClose,
  onSigned,
}: {
  open: boolean
  estimateId: string
  reference: string
  onClose: () => void
  onSigned: (result: SignatureResult) => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const noteId = useId()
  const methodId = useId()
  const [note, setNote] = useState('')
  const [method, setMethod] = useState<OnBehalfMethod | ''>('')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  /* The server trims before it counts, so the form counts the same way. */
  const length = note.trim().length
  const tooShort = length < ON_BEHALF_NOTE_MIN
  const valid = !tooShort && length <= ON_BEHALF_NOTE_MAX

  async function submit() {
    if (!valid || busy || signingApi === null) return
    setBusy(true)
    setRefusal(null)
    try {
      const result = await signingApi.signOnBehalf(estimateId, {
        note: note.trim(),
        ...(method ? { method } : {}),
      })
      toast.show({
        title: t("Signed on the customer's behalf"),
        description: t('The note and your name are in the audit trail.'),
      })
      setNote('')
      setMethod('')
      onSigned(result)
    } catch (cause) {
      setRefusal(
        cause instanceof RepositoryError && cause.status !== undefined && cause.status >= 400 && cause.status < 500
          ? cause.message
          : t('Something went wrong. Nothing was saved.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="crud"
      icon="FileSignature"
      title="Sign on the customer's behalf"
      subject={reference}
      dismissible={!busy}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy} loading={busy}>
            {t("Record the customer's signature")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div role="note" className="flex items-start gap-2.5 rounded-lg border border-blue-tint-border bg-blue-tint p-3">
          <Icon name="ShieldCheck" size={16} className="mt-0.5 flex-shrink-0 text-blue-ink" />
          <p className="m-0 text-sm text-blue-ink">
            {t(
              "This records that the customer accepted the estimate. It is audited with your name and the note below, and it is not the shop's approval: the estimate still has to be approved separately.",
            )}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={noteId} className="text-sm font-semibold text-heading">
            {t('Why you are signing for the customer')}
          </label>
          <Textarea
            id={noteId}
            value={note}
            rows={4}
            invalid={length > 0 && !valid}
            aria-describedby={`${noteId}-hint`}
            onChange={(event) => setNote(event.target.value)}
          />
          <p id={`${noteId}-hint`} className="m-0 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className={length > 0 && tooShort ? 'text-orange-ink' : undefined}>
              {t('Write at least 10 characters: who agreed, and how you know.')}
            </span>
            <span dir="ltr" className="font-mono" aria-live="polite">
              {length} / {ON_BEHALF_NOTE_MAX}
            </span>
          </p>
          {length > ON_BEHALF_NOTE_MAX ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {t('The note is longer than 500 characters.')}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={methodId} className="text-sm font-semibold text-heading">
            {t('How the customer agreed (optional)')}
          </label>
          <Select id={methodId} value={method} onChange={(event) => setMethod(event.target.value as OnBehalfMethod | '')}>
            <option value="">{t('Not stated')}</option>
            {METHODS.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {t(entry.label)}
              </option>
            ))}
          </Select>
        </div>

        {refusal ? (
          <p role="alert" className="m-0 text-sm text-orange-ink">
            {refusal}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
