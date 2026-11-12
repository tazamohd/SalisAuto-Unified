import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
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
import { INVOICE_PAYABLE_STATUSES } from '@contract'
import {
  invoiceFromEstimate,
  issueInvoice,
  newIdempotencyKey,
  registerPayment,
  writeFailureMessage,
} from '@/screens/finance/api'
import {
  RecordPaymentModal,
  paymentBlockedReason,
  useIdempotentAttempt,
  type PayableInvoice,
} from '@/screens/finance/RecordPaymentModal'
import type { PaymentMethod } from '@/screens/finance/api'
import { toHalalas } from '@/screens/finance/money'
import { useFinanceTerms } from '@/lib/finance-terms'

/** The board's payment-method row, as far as the contract holds it.
 *
 *  `Delivery.dc.html` draws four: mada, Apple Pay, cash and bank transfer.
 *  Three are `paymentMethod` values; Apple Pay is not, so it is omitted rather
 *  than filed under a method it is not (recorded in WAVE-0). None of these
 *  takes money online: the desk records money already received at the
 *  terminal or the counter, and the online port (G-16) has no provider. */
const DESK_METHODS: readonly PaymentMethod[] = ['Mada', 'Cash', 'Bank transfer']

/** Statuses an issued invoice can still take money in (the contract's list,
 *  the same one the Register Payment route applies). */
const PAYABLE: ReadonlySet<string> = new Set(INVOICE_PAYABLE_STATUSES)

/** How the desk settles (finance F1-09, H3): the whole balance now, part of
 *  it now, or nothing now with the invoice left open on the customer's
 *  account (F1-07 D1; the gate pass decides whether the car may leave). */
type Settle = 'now' | 'partial' | 'account'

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
 *  Finance F1-09 (H3) adds the settle choice: pay now, partial pay or on
 *  account. With `accounting:c` the desk registers the payment through the
 *  F1-07 Register Payment route (`POST /accounting/payments`), which matches
 *  it against the invoice; a cashier without it keeps the counter dialog.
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
  /* Each open invoice is settled on its own: its choice and its partial
   * amount are kept per invoice, keyed by the invoice's id. */
  const [settleBy, setSettleBy] = useState<Readonly<Record<string, Settle>>>({})
  const [partialBy, setPartialBy] = useState<Readonly<Record<string, string>>>({})
  const { term } = useFinanceTerms()
  const keyFor = useIdempotentAttempt()
  /* Counts the payments registered here. It is part of the attempt's
   * signature, so a retry after a failure reuses its key while a second,
   * identical payment after a success gets a key of its own. */
  const registered = useRef(0)

  const mayRaise = isLive && can('invoices', 'c') && can('estimates', 'v')
  const mayIssue = isLive && can('invoices', 'e')
  const mayPay = isLive && can('payments', 'c')
  const mayRegister = isLive && can('accounting', 'c')

  const invoiced = new Set(invoices.map((row) => row.estimateId).filter(Boolean))
  const toInvoice = estimates.filter((row) => row.status === 'approved' && row._id && !invoiced.has(row._id))
  const payable = invoices.filter((row) => PAYABLE.has(row.status) && (row.balanceHalalas ?? 0) > 0)
  const refOf = (row: InvoiceRow) => row._id ?? row.id
  const settleOf = (row: InvoiceRow): Settle => settleBy[refOf(row)] ?? 'now'
  /* Partial pay goes through Register Payment, so it is offered only with
   * `accounting:c`; on account only for an invoice already on an account. */
  const settleChoices = (row: InvoiceRow): Settle[] => [
    'now',
    ...(mayRegister ? (['partial'] as const) : []),
    ...(row.onAccount ? (['account'] as const) : []),
  ]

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

  /** Pay now or partial pay through Register Payment. */
  async function register(row: InvoiceRow) {
    const balance = row.balanceHalalas ?? 0
    const settle = settleOf(row)
    const amountHalalas = settle === 'partial' ? toHalalas(partialBy[refOf(row)] ?? '') : balance
    if (!amountHalalas || amountHalalas <= 0 || amountHalalas > balance || (settle === 'partial' && amountHalalas === balance)) {
      toast.show({ title: t('Enter an amount below the balance due.'), error: true })
      return
    }
    const body = { paymentType: 'inbound' as const, invoiceIds: [refOf(row)], method, amountHalalas }
    setBusy(true)
    try {
      await registerPayment(body, keyFor(`${registered.current}:${JSON.stringify(body)}`))
      registered.current += 1
      toast.show({ title: term('registerPayment'), description: row.id })
      setPartialBy((prev) => ({ ...prev, [refOf(row)]: '' }))
    } catch (cause) {
      toast.show({
        title: t('Could not save'),
        description: writeFailureMessage(cause, t('The payment could not be recorded.')),
        error: true,
      })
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
        <p className="m-0 text-sm text-muted">
          {t('No approved estimate on this job card to invoice yet.')}
        </p>
      ) : null}

      {toInvoice.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm text-muted">
            {t('Approved estimates not yet invoiced')}: <span dir="ltr">{toInvoice.map((row) => row.id).join(', ')}</span>
          </p>
          {mayRaise && mayIssue ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="delivery-invoice-due" className="text-sm font-semibold text-heading">
                  {t('Due date')}
                </label>
                <Input
                  id="delivery-invoice-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  dir="ltr"
                  className="font-mono"
                />
              </div>
              {/* Secondary: the delivery screen's one orange action is the
                * hand-over itself (MASTER §1.3). */}
              <Button variant="secondary" onClick={() => void raise()} loading={busy}>
                <Icon name="Receipt" size={16} />
                {t('Raise invoice')}
              </Button>
            </div>
          ) : (
            <p className="m-0 text-xs text-muted">
              {t('Raising and issuing the invoice needs create and edit on invoices.')}
            </p>
          )}
        </div>
      ) : null}

      {payable.some((row) => settleOf(row) !== 'account') && mayPay ? (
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
        const ref = refOf(row)
        const settle = settleOf(row)
        const settles = payable.includes(row) && mayPay && !blocked
        const choices = settleChoices(row)
        return (
          <div key={ref} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <MonoId id={row.id} />
                <StatusBadge value={row.status} label={t(row.status.replace(/_/g, ' '))} />
              </div>
              <div className="flex items-center gap-2">
                {row.balanceHalalas != null && row.status !== 'draft' ? (
                  <span className="text-sm text-muted">
                    {t('Balance')} <Money sar={row.balanceHalalas / 100} />
                  </span>
                ) : null}
                {row.status === 'draft' && mayIssue ? (
                  <Button size="sm" variant="secondary" onClick={() => void issueDraft(row)} disabled={busy}>
                    {t('Issue invoice')}
                  </Button>
                ) : null}
                {settles && settle !== 'account' && mayRegister ? (
                  <Button size="sm" variant="secondary" onClick={() => void register(row)} disabled={busy}>
                    <Icon name="CreditCard" size={16} />
                    {settle === 'partial' ? term('partialPayment') : term('payNow')}
                  </Button>
                ) : null}
                {settles && settle !== 'account' && !mayRegister ? (
                  <Button size="sm" variant="secondary" onClick={() => setPaying(row as PayableInvoice)} disabled={busy}>
                    <Icon name="CreditCard" size={16} />
                    {t('Record payment')}
                  </Button>
                ) : null}
              </div>
            </div>
            {settles && choices.length > 1 ? (
              <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
                <legend className="mb-2.5 p-0 text-label font-semibold text-heading">{t('Payment')}</legend>
                <ChipGroup
                  label={invoices.length > 1 ? `${t('Payment')} · ${row.id}` : t('Payment')}
                  className={choices.length === 3 ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-2'}
                >
                  {choices.map((value) => (
                    <Chip
                      key={value}
                      label={term(value === 'now' ? 'payNow' : value === 'partial' ? 'partialPayment' : 'onAccount')}
                      selected={settle === value}
                      onToggle={() => setSettleBy((prev) => ({ ...prev, [ref]: value }))}
                      className="min-h-14 rounded-lg text-copy font-semibold"
                    />
                  ))}
                </ChipGroup>
                {settle === 'partial' ? (
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`delivery-partial-amount-${ref}`} className="text-sm font-semibold text-heading">
                      {term('partialPayment')}
                    </label>
                    <Input
                      id={`delivery-partial-amount-${ref}`}
                      inputMode="decimal"
                      value={partialBy[ref] ?? ''}
                      onChange={(e) => setPartialBy((prev) => ({ ...prev, [ref]: e.target.value }))}
                      inputSize="sm"
                      dir="ltr"
                    />
                  </div>
                ) : null}
              </fieldset>
            ) : null}
          </div>
        )
      })}

      {onAccount ? (
        <p className="m-0 flex items-center gap-1.5 text-sm text-body" role="status">
          <Icon name="Building2" size={14} className="flex-shrink-0 text-salis-blue" />
          <span>
            {t('On account')}: <span className="font-semibold text-heading">{onAccountName}</span>
          </span>
        </p>
      ) : null}

      {invoices.length > 0 && invoices.every((row) => row.status === 'paid') && toInvoice.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('Every invoice on this job card is settled.')}</p>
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
