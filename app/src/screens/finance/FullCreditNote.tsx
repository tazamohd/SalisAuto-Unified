import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { usePreferences } from '@/providers/PreferencesProvider'
import { queryKeys } from '@/data/useCollection'
import { type CreditNoteReasonCode } from '@/data/repository'
import {
  CREDIT_NOTE_REASONS,
  actionFailureMessage,
  isRefusal,
  refunds,
} from '@/screens/accounting/refunds-api'
import { invoiceMoney } from './money'
import type { PayableInvoice } from './eligibility'

/** Issue a full credit note against an issued invoice.
 *
 *  An issued invoice is immutable: the server refuses to cancel one — "An
 *  issued invoice is immutable. Raise a credit note instead." — so the only
 *  way to undo it is a credit note. This dialog is that way.
 *
 *  The note is drafted with no lines, which the contract reads as "everything
 *  still creditable" on the invoice — the full credit — and it is then issued,
 *  which reverses the revenue. The part of the credit that covers money
 *  already paid becomes a refund owed to the customer, and that is the
 *  credit-notes screen's work, not this dialog's.
 *
 *  The reason is the note's own words on the tax document, so it is asked for
 *  rather than assumed: ZATCA KSA-10 wants the code and the reason in words.
 */
export function FullCreditNoteDialog({
  invoice,
  onClose,
  onIssued,
}: {
  invoice: PayableInvoice
  onClose: () => void
  /** Runs once the note is issued, so the screen behind can refresh. */
  onIssued?: () => void
}) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const [reasonCode, setReasonCode] = useState<CreditNoteReasonCode>('cancellation')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const valid = reason.trim().length > 0
  const money = invoiceMoney(invoice)

  async function submit() {
    if (!valid) return
    setBusy(true)
    setRefusal(null)
    try {
      const note = (await refunds.create(invoice._id ?? invoice.id, {
        reasonCode,
        reason: reason.trim(),
      })) as { _id?: string; code?: string }
      const id = note._id ?? note.code
      if (!id) throw new Error('The credit note came back without an id.')
      await refunds.issue(id)
      /* The invoice behind the note, and the credit-notes list the note now
       * belongs to. */
      void client.invalidateQueries({ queryKey: queryKeys.all('invoices') })
      void client.invalidateQueries({ queryKey: ['credit-notes'] })
      onIssued?.()
      onClose()
    } catch (cause) {
      /* A refusal is the server's answer about the invoice or the note, and it
       * belongs in the dialog where the reason is being given; anything else
       * is a failure to report. */
      const message = actionFailureMessage(cause, t('Could not issue the credit note'))
      if (isRefusal(cause)) setRefusal(message)
      else setRefusal(message)
    } finally {
      setBusy(false)
    }
  }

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
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Keep it')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Issue full credit note')}
          </Button>
        </>
      }
    >
      {refusal ? (
        <Alert variant="warning" title={t('The server refused this action')}>
          {refusal}
        </Alert>
      ) : null}

      <p className="m-0 text-sm text-body">
        <span className="font-mono font-semibold" dir="ltr">
          {invoice.id}
        </span>{' '}
        — {invoice.cust}
      </p>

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

      <p className="m-0 text-xs text-muted">
        {t('The full amount still creditable on this invoice is')}
        {' '}
        <span dir="ltr" className="font-mono font-semibold">
          {money.balanceHalalas ? `${(money.balanceHalalas / 100).toFixed(2)} SAR` : '—'}
        </span>
      </p>
    </Modal>
  )
}
