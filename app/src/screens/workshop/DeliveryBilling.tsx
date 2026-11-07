import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { StatusBadge } from '@/components/ui/Badge'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import type { EstimateRow, InvoiceRow } from '@/data/repository'
import {
  invoiceFromEstimate,
  issueInvoice,
  newIdempotencyKey,
  writeFailureMessage,
} from '@/screens/finance/api'
import { RecordPaymentModal, paymentBlockedReason, type PayableInvoice } from '@/screens/finance/RecordPaymentModal'
import type { PaymentMethod } from '@/screens/finance/api'

/** The board's payment-method row, as far as the contract holds it.
 *
 *  `Delivery.dc.html` draws four: mada, Apple Pay, cash and bank transfer.
 *  Three are `paymentMethod` values; Apple Pay is not, so it is omitted rather
 *  than filed under a method it is not (recorded in WAVE-0). None of these
 *  takes money online: the desk records money already received at the
 *  terminal or the counter, and the online port (G-16) has no provider. */
const DESK_METHODS: readonly PaymentMethod[] = ['Mada', 'Cash', 'Bank transfer']

/** Statuses an issued invoice can still take money in. */
const PAYABLE = new Set(['unpaid', 'partial', 'overdue'])

/** Today as the `YYYY-MM-DD` the due-date field holds. The advisor may change
 *  it; payment terms are the garage's call, so the field is shown, not hidden. */
function today(): string {
  return new Date().toLocaleDateString('en-CA')
}

/** The money at the delivery desk (workshop flow, phase 6).
 *
 *  Three steps, each the existing server route and each shown as it lands:
 *
 *  1. **Raise the invoice** from every approved estimate on the card that has
 *     none yet (`POST /estimates/:id/invoice`), then issue it
 *     (`POST /invoices/:id/issue`). Issuing moves the card to `invoiced` by
 *     itself (D-217) — this screen never moves the stage for it.
 *  2. **Issue** a draft that was raised but not issued — the issuer's
 *     approval ceiling refuses some, and that refusal is shown, not hidden.
 *  3. **Record the payment** through the finance dialog
 *     (`POST /invoices/:id/payments`, with its idempotency key). Paid in
 *     full and signed off, the card closes by itself (D-218).
 *
 *  Nothing here computes a total: every figure is the server's. */
export function DeliveryBilling({
  invoices,
  estimates,
  onChanged,
}: {
  invoices: readonly InvoiceRow[]
  estimates: readonly EstimateRow[]
  onChanged?: () => void
}) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const [dueDate, setDueDate] = useState(today)
  const [busy, setBusy] = useState(false)
  const [paying, setPaying] = useState<PayableInvoice | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('Mada')

  const mayRaise = isLive && can('invoices', 'c') && can('estimates', 'v')
  const mayIssue = isLive && can('invoices', 'e')
  const mayPay = isLive && can('payments', 'c')

  const invoiced = new Set(invoices.map((row) => row.estimateId).filter(Boolean))
  const toInvoice = estimates.filter((row) => row.status === 'approved' && row._id && !invoiced.has(row._id))
  const payable = invoices.filter((row) => PAYABLE.has(row.status) && (row.balanceHalalas ?? 0) > 0)

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.all('invoices') }),
      client.invalidateQueries({ queryKey: queryKeys.all('estimates') }),
      client.invalidateQueries({ queryKey: queryKeys.all('jobs') }),
    ])
    onChanged?.()
  }

  async function issue(ref: string, code: string) {
    try {
      await issueInvoice(ref)
      toast.show({ title: t('Invoice issued'), description: code })
      return true
    } catch (cause) {
      toast.show({
        title: t('Could not issue the invoice'),
        description: writeFailureMessage(cause, t('The invoice could not be issued.')),
        error: true,
      })
      return false
    }
  }

  async function raise() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      toast.show({ title: t('Enter the due date'), error: true })
      return
    }
    setBusy(true)
    try {
      for (const estimate of toInvoice) {
        let created: Awaited<ReturnType<typeof invoiceFromEstimate>>
        try {
          created = await invoiceFromEstimate(estimate._id!, { dueDate }, newIdempotencyKey('inv'))
        } catch (cause) {
          toast.show({
            title: t('Could not raise the invoice'),
            description: writeFailureMessage(cause, t('The invoice could not be raised.')),
            error: true,
          })
          return
        }
        /* The server presents every row with `_id`; `id` is the INV code. */
        if (!(await issue(String(created._id ?? created.id), created.id ?? estimate.id))) return
      }
    } finally {
      setBusy(false)
      await refresh()
    }
  }

  async function issueDraft(row: InvoiceRow) {
    setBusy(true)
    try {
      await issue(row._id ?? row.id, row.id)
    } finally {
      setBusy(false)
      await refresh()
    }
  }

  const nothing = invoices.length === 0 && toInvoice.length === 0
  /* Finance F1-07 (D1): a corporate, insurer or fleet customer's invoices
   * stay open on its account; within its credit limit it takes the car. The
   * line names the account the invoice is on, not whether the pass was issued
   * (the gate pass itself says that). */
  const onAccount = invoices.find((row) => row.onAccount)
  const onAccountName = onAccount
    ? (rtl && onAccount.onAccountPartnerNameAr ? onAccount.onAccountPartnerNameAr : onAccount.onAccountPartnerName) ?? ''
    : ''

  return (
    <div className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-3">
      {nothing ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('No approved estimate on this job card to invoice yet.')}
        </p>
      ) : null}

      {toInvoice.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[12.5px] text-muted">
            {t('Approved estimates not yet invoiced')}: <span dir="ltr">{toInvoice.map((row) => row.id).join(', ')}</span>
          </p>
          {mayRaise && mayIssue ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="delivery-invoice-due" className="font-action text-[11px] font-medium text-heading">
                  {t('Due date')}
                </label>
                <Input
                  id="delivery-invoice-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  inputSize="sm"
                  dir="ltr"
                />
              </div>
              <Button size="sm" onClick={() => void raise()} disabled={busy}>
                <Icon name="Receipt" size={16} />
                {busy ? t('Saving...') : t('Raise invoice')}
              </Button>
            </div>
          ) : (
            <p className="m-0 text-[11.5px] text-muted">
              {t('Raising and issuing the invoice needs create and edit on invoices.')}
            </p>
          )}
        </div>
      ) : null}

      {payable.length > 0 && mayPay ? (
        <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
          <legend className="mb-2.5 p-0 text-label font-semibold text-heading">{t('Payment method')}</legend>
          <ChipGroup label={t('Payment method')} className="grid grid-cols-3 gap-2">
            {DESK_METHODS.map((value) => (
              <Chip
                key={value}
                label={t(value)}
                selected={method === value}
                onToggle={() => setMethod(value)}
                className="min-h-14 rounded-lg text-copy font-semibold"
              />
            ))}
          </ChipGroup>
        </fieldset>
      ) : null}

      {invoices.map((row) => {
        const blocked = paymentBlockedReason(row as PayableInvoice)
        return (
          <div key={row._id ?? row.id} className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="font-mono text-[12.5px] font-semibold text-heading" dir="ltr">
                {row.id}
              </span>
              <StatusBadge value={row.status} label={t(row.status.replace(/_/g, ' '))} />
            </div>
            <div className="flex items-center gap-2">
              {row.balanceHalalas != null && row.status !== 'draft' ? (
                <span className="text-[12px] text-muted">
                  {t('Balance')} <Money sar={row.balanceHalalas / 100} />
                </span>
              ) : null}
              {row.status === 'draft' && mayIssue ? (
                <Button size="sm" variant="outline" onClick={() => void issueDraft(row)} disabled={busy}>
                  {t('Issue invoice')}
                </Button>
              ) : null}
              {payable.includes(row) && mayPay && !blocked ? (
                <Button size="sm" onClick={() => setPaying(row as PayableInvoice)} disabled={busy}>
                  <Icon name="CreditCard" size={16} />
                  {t('Record payment')}
                </Button>
              ) : null}
            </div>
          </div>
        )
      })}

      {onAccount ? (
        <p className="m-0 flex items-center gap-1.5 text-[12.5px] text-body" role="status">
          <Icon name="Building2" size={14} className="flex-shrink-0 text-salis-blue" />
          <span>
            {t('On account')}: <span className="font-semibold text-heading">{onAccountName}</span>
          </span>
        </p>
      ) : null}

      {invoices.length > 0 && invoices.every((row) => row.status === 'paid') && toInvoice.length === 0 ? (
        <p className="m-0 text-[12.5px] text-muted">{t('Every invoice on this job card is settled.')}</p>
      ) : null}

      {paying ? (
        <RecordPaymentModal
          invoice={paying}
          open
          initialMethod={method}
          onClose={() => {
            setPaying(null)
            void refresh()
          }}
        />
      ) : null}
    </div>
  )
}
