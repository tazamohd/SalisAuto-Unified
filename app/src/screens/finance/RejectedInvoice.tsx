import { useId, useState } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { queryKeys } from '@/data/useCollection'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { cancelRejectedInvoice } from './api'

/** What an invoice ZATCA rejected shows on its own page (ZATCA-3): the reasons
 *  ZATCA gave, the way to cancel it, and once cancelled the way to bill again.
 *
 *  It is cancelled by its own route, `POST /zatca/invoices/:id/cancel`, which
 *  takes a reason. The ordinary cancel stays for drafts. A simplified invoice
 *  rejected after it was issued stays open on our side; the route does not
 *  take it, so only the reasons are shown. */
export function RejectedInvoice({ invoice, invoiceRef }: {
  invoice: {
    id: string
    status: string
    zatcaStatus?: string | null
    zatcaErrors?: readonly string[]
    jobCardId?: string | null
  }
  /** The row's own id, which the API is asked to cancel. */
  invoiceRef: string
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const [cancelling, setCancelling] = useState(false)
  const headingId = useId()
  if (invoice.zatcaStatus !== 'rejected') return null

  const reasons = invoice.zatcaErrors ?? []
  const cancelled = invoice.status === 'cancelled'
  const mayCancel = invoice.status === 'rejected' && can('invoices', 'e')

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-lg border border-orange-tint-border bg-orange-tint p-4 text-sm"
    >
      <h2 id={headingId} className="m-0 flex items-center gap-2 text-sm font-semibold text-orange-ink">
        <Icon name="AlertTriangle" size={16} />
        {t(cancelled ? 'Cancelled after ZATCA rejected it' : 'ZATCA rejected this invoice')}
      </h2>
      {reasons.length > 0 ? (
        <div>
          <p className="m-0 text-body">{t('The reasons ZATCA gave:')}</p>
          <ul className="m-0 mt-1 list-disc ps-5 text-body">
            {reasons.map((reason, index) => (
              /* ZATCA's own words, in whichever language it sent them. */
              <li key={index} dir="auto" className="break-words">
                {reason}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="m-0 text-body">{t('No reason was recorded with the rejection.')}</p>
      )}
      {mayCancel ? (
        <Button variant="secondary" className="min-h-11 self-start" onClick={() => setCancelling(true)}>
          <Icon name="CircleX" size={15} />
          {t('Cancel the rejected invoice')}
        </Button>
      ) : null}
      {cancelled && can('invoices', 'c') ? (
        <Link
          to={invoice.jobCardId ? `/invoice-create?job=${encodeURIComponent(invoice.jobCardId)}` : '/invoice-create'}
          className="inline-flex min-h-11 items-center self-start font-semibold text-link"
        >
          {t('Create a corrected invoice')}
        </Link>
      ) : null}
      {cancelling && mayCancel ? (
        <CancelDialog code={invoice.id} invoiceRef={invoiceRef} onClose={() => setCancelling(false)} />
      ) : null}
    </section>
  )
}

function CancelDialog({ code, invoiceRef, onClose }: { code: string; invoiceRef: string; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const fieldId = useId()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function submit() {
    if (busy || !reason.trim()) return
    setBusy(true)
    setRefusal(null)
    try {
      await cancelRejectedInvoice(invoiceRef, reason.trim())
    } catch (error) {
      setRefusal(refusalText(error, t, rtl))
      setBusy(false)
      return
    }
    toast.show({ title: t('Invoice cancelled'), description: code })
    onClose()
    void client.invalidateQueries({ queryKey: queryKeys.all('invoices') })
  }

  return (
    <Modal
      open
      onClose={onClose}
      dismissible={!busy}
      variant="lifecycle"
      sheet="bottom"
      icon="CircleX"
      title="Cancel the rejected invoice"
      subject={code}
      description={t('It stays on record as cancelled, and what it billed can be invoiced again.')}
      footer={
        <>
          <Button variant="ghost" className="min-h-11" disabled={busy} onClick={onClose}>
            {t('Keep it')}
          </Button>
          <Button className="min-h-11" loading={busy} disabled={!reason.trim()} onClick={() => void submit()}>
            {t('Cancel invoice')}
          </Button>
        </>
      }
    >
      <label htmlFor={fieldId} className="text-sm font-semibold text-heading">
        {t('Reason for cancelling')}
      </label>
      <Textarea
        id={fieldId}
        rows={3}
        maxLength={1000}
        required
        value={reason}
        disabled={busy}
        onChange={(event) => setReason(event.target.value)}
      />
      {refusal ? (
        <p role="alert" className="m-0 text-[13px] text-orange-ink">
          {refusal}
        </p>
      ) : null}
    </Modal>
  )
}
