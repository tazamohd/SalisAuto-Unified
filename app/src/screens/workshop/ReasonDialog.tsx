import { useEffect, useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { DESTRUCTIVE_BUTTON, Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The contract's limit on a job card's cancellation and exception reasons. */
const REASON_MAX = 500

/** Asks for the written reason an action must carry. The confirm button waits
 *  for one, and a refusal stays in the dialog beside what was typed. */
export function ReasonDialog({
  open,
  onClose,
  onConfirm,
  title,
  subject,
  description,
  confirmLabel,
  destructive,
  busy,
  refusal,
}: {
  open: boolean
  onClose: () => void
  onConfirm: (reason: string) => void
  /** English sources, translated here. */
  title: string
  subject?: string
  description: string
  confirmLabel: string
  destructive?: boolean
  busy: boolean
  /** Already in the reader's language. */
  refusal?: string | null
}) {
  const { t } = usePreferences()
  const id = useId()
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) setReason('')
  }, [open])
  const written = reason.trim()

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="crud"
      icon="AlertTriangle"
      title={title}
      subject={subject}
      destructive={destructive}
      dismissible={!busy}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Go back')}
          </Button>
          <Button
            size="lg"
            className={destructive ? DESTRUCTIVE_BUTTON : undefined}
            onClick={() => onConfirm(written)}
            disabled={!written || busy}
            loading={busy}
          >
            {t(confirmLabel)}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm text-body">{t(description)}</p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-semibold text-heading">
            {t('Reason')}
          </label>
          <Textarea
            id={id}
            rows={3}
            maxLength={REASON_MAX}
            value={reason}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setReason(event.target.value)}
          />
          <p id={`${id}-hint`} className="m-0 text-xs text-muted">
            {t('Required. It is kept in the job card history with your name.')}
          </p>
        </div>
        {refusal ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {refusal}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
