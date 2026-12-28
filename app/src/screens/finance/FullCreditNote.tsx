import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { queryKeys } from '@/data/useCollection'
import { type CreditNoteReasonCode } from '@/data/repository'
import {
  CREDIT_NOTE_REASONS,
  actionFailureMessage,
  isRefusal,
  refunds,
} from '@/screens/accounting/refunds-api'
import type { PayableInvoice } from './eligibility'

/** Issue a full credit note against an issued invoice.
 *
 *  An issued invoice is immutable: the server refuses to cancel one and it is
 *  undone by a credit note (ZATCA type 381). This dialog is the one-step way
 *  to start that note from the invoice in hand: it drafts the note with no
 *  lines — which the contract reads as everything still creditable on the
 *  invoice — and issues it, which reverses the revenue.
 *
 *  The reason is asked for rather than assumed: ZATCA KSA-10 wants the code
 *  and the reason in words. Both come from the same list the credit-notes
 *  screen uses, so the two screens cannot offer different words for one code.
 *
 *  A draft moves nothing. If the draft is created and the issue is refused
 *  (the approval ceiling, a competing credit already issued, a missing buyer
 *  address), the dialog keeps the draft in hand: retrying issues THAT draft
 *  instead of drafting a second one, and the draft can be cancelled here so
 *  no stray draft is left behind. The server also re-checks everything under
 *  lock, so two credits can never both be issued against the same lines. */
export function FullCreditNoteDialog({
  invoice,
  creditableHalalas,
  onClose,
  onIssued,
}: {
  invoice: PayableInvoice
  /** What is still creditable on the invoice, from the server's own figures;
   *  null when the row is a sample with no server figures behind it. */
  creditableHalalas: number | null
  onClose: () => void
  /** Runs once the note is issued, so the screen behind can refresh. */
  onIssued?: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [reasonCode, setReasonCode] = useState<CreditNoteReasonCode>('cancellation')
  const [reason, setReason] = useState('')
  const [draft, setDraft] = useState<{ id: string; code: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const nothingLeft = creditableHalalas === 0
  const valid = reason.trim().length > 0

  function refresh() {
    void client.invalidateQueries({ queryKey: queryKeys.all('invoices') })
    void client.invalidateQueries({ queryKey: ['credit-notes'] })
  }

  async function submit() {
    if (busy || nothingLeft) return
    if (!draft && !valid) return
    setBusy(true)
    setRefusal(null)
    let note = draft
    try {
      if (!note) {
        const created = (await refunds.create(invoice._id ?? invoice.id, {
          reasonCode,
          reason: reason.trim(),
        })) as { _id?: string; code?: string }
        const id = created._id ?? created.code
        if (!id) throw new Error(t('The credit note came back without an id.'))
        note = { id, code: String(created.code ?? id) }
        /* Kept before the issue is attempted: a refused issue leaves this
         * draft on the server, and the dialog must not draft another. */
        setDraft(note)
        refresh()
      }
      await refunds.issue(note.id)
      refresh()
      toast.show({ title: t('Credit note issued'), description: note.code })
      onIssued?.()
      onClose()
    } catch (cause) {
      setRefusal(actionFailureMessage(cause, t('Could not issue the credit note')))
      /* A draft that exists after a failed issue is on the server; the list
       * behind must show it. */
      if (note) refresh()
    } finally {
      setBusy(false)
    }
  }

  async function cancelDraft() {
    if (!draft || busy) return
    setBusy(true)
    setRefusal(null)
    try {
      await refunds.cancel(draft.id)
      refresh()
      toast.show({ title: t('Credit note cancelled'), description: draft.code })
      onClose()
    } catch (cause) {
      const message = actionFailureMessage(cause, t('Could not cancel the credit note'))
      setRefusal(message)
      if (!isRefusal(cause)) toast.show({ title: t('Could not cancel the credit note'), description: message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const amountText =
    creditableHalalas === null ? '—' : `${(creditableHalalas / 100).toFixed(2)} SAR`

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="FilePlus"
      title="Issue a full credit note"
      description={t(
        'This invoice is already issued, so it cannot be cancelled. A full credit note reverses it: it credits everything still creditable on the invoice, and any part already paid becomes a refund.',
      )}
      dismissible={!busy}
      footer={
        draft ? (
          <>
            <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
              {t('Close')}
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={() => void cancelDraft()} disabled={busy}>
              {t('Cancel draft')}
            </Button>
            <Button type="button" size="lg" onClick={() => void submit()} disabled={busy}>
              {t(busy ? 'Saving...' : 'Issue credit note')}
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
              {t('Keep it')}
            </Button>
            <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy || nothingLeft}>
              {t(busy ? 'Saving...' : 'Issue full credit note')}
            </Button>
          </>
        )
      }
    >
      {refusal ? (
        <Alert variant="warning" title={t('The server refused this action')}>
          {refusal}
        </Alert>
      ) : null}

      {draft ? (
        <p className="m-0 text-[13px] text-body" role="status">
          {t('Credit note drafted')}:{' '}
          <span dir="ltr" className="font-mono font-semibold">
            {draft.code}
          </span>
        </p>
      ) : null}

      <p className="m-0 text-sm text-body">
        <span className="font-mono font-semibold" dir="ltr">
          {invoice.id}
        </span>{' '}
        — {invoice.cust}
      </p>

      {draft ? null : (
        <>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="full-credit-note-reason-code"
              className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
            >
              {t('Reason')}
            </label>
            <Select
              id="full-credit-note-reason-code"
              value={reasonCode}
              disabled={busy}
              onChange={(e) => setReasonCode(e.target.value as CreditNoteReasonCode)}
              className="h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
            >
              {CREDIT_NOTE_REASONS.map(([code, label]) => (
                <option key={code} value={code}>
                  {t(label)}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="full-credit-note-reason"
              className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
            >
              {t('Reason in words')}
            </label>
            <Textarea
              id="full-credit-note-reason"
              rows={2}
              value={reason}
              disabled={busy}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('Required on the tax document')}
            />
          </div>
        </>
      )}

      <p className="m-0 text-xs text-muted">
        {nothingLeft ? (
          t('This invoice has nothing left to credit.')
        ) : (
          <>
            {t('The full amount still creditable on this invoice is')}{' '}
            <span dir="ltr" className="font-mono font-semibold">
              {amountText}
            </span>
          </>
        )}
      </p>
    </Modal>
  )
}
