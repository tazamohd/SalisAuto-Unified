/* Design: project/finance-flow/JobBilling.dc.html */
import { useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { StatusChip, statusTone, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { invoiceIsLate, invoiceStatusLabel } from '@/screens/finance/invoice-status'
import { queryKeys, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import type { EstimateRow, InvoiceRow } from '@/data/repository'
import { INVOICE_PAYABLE_STATUSES, invoiceHoldsJobCard } from '@contract'
import {
  invoiceFromEstimate,
  newIdempotencyKey,
  registerPayment,
  writeFailureMessage,
} from '@/screens/finance/api'
import { fromHalalas, invoiceMoney, lineUnitHalalas, roundHalfUp } from '@/screens/finance/money'
import { AmountError, isUnreadableAmount } from '@/screens/finance/AmountError'
import { bilingualReason } from '@/lib/refusal-text'
import { useInvoiceDueDate } from '@/screens/finance/useInvoiceDueDate'
import { usePastDueIssue } from '@/screens/finance/usePastDueIssue'
import { zatcaLabel } from '@/screens/finance/zatca-label'
import {
  RecordPaymentModal,
  paymentBlockedReason,
  useIdempotentAttempt,
  type PayableInvoice,
} from '@/screens/finance/RecordPaymentModal'
import type { PaymentMethod } from '@/screens/finance/api'
import { typedHalalas } from '@/screens/finance/money'
import { useFinanceTerms } from '@/lib/finance-terms'

/** The board's payment-journal list, as far as the contract holds it.
 *
 *  `JobBilling.dc.html` draws four journals: mada and cards, the branch cash
 *  box, a bank transfer, and a disabled BNPL row marked phase 2. The first
 *  three are `paymentMethod` values; BNPL has no provider behind it, so it is
 *  omitted rather than drawn as an option nobody can pick. None of these takes
 *  money online: the desk records money already received at the terminal or
 *  the counter, and the online port (G-16) has no provider. */
const DESK_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: 'Mada', label: 'Mada & cards' },
  { value: 'Cash', label: 'Cash box' },
  { value: 'Bank transfer', label: 'Bank transfer' },
]

/** Statuses an issued invoice can still take money in (the contract's list,
 *  the same one the Register Payment route applies). */
const PAYABLE: ReadonlySet<string> = new Set(INVOICE_PAYABLE_STATUSES)

/** Whether an invoice's balance is an amount the customer can be told. The
 *  server works a balance out whatever the status, so a cancelled or rejected
 *  invoice carries its whole total; only one that can take money is owed, and
 *  a paid one says nothing is left. */
const statesAmountDue = (status: string): boolean => PAYABLE.has(status) || status === 'paid'

/** How the desk settles (finance F1-09, H3): the whole balance now, part of
 *  it now, or nothing now with the invoice left open on the customer's
 *  account (F1-07 D1; the gate pass decides whether the car may leave). */
type Settle = 'now' | 'partial' | 'account'

/** Statuses that leave nothing to collect on an invoice. */
const SETTLED = new Set(['paid', 'credited', 'cancelled'])

/** What the delivery desk still has to do about money on this card, read from
 *  the rows the server sent — the same split the panel below acts on, shared
 *  so the screen can tell which of its actions is the next step.
 *
 *  One live invoice bills a job card (`invoiceHoldsJobCard`, drizzle/0184), and
 *  the server refuses another whichever way the first was raised. So nothing is
 *  left to invoice while the card has one, even when that invoice was typed in
 *  and names no estimate. An approved estimate it may not cover is listed as
 *  `toCompare` instead: any estimate beside the one it names, or every one when
 *  it names none and there are several. */
export function billingState(invoices: readonly InvoiceRow[], estimates: readonly EstimateRow[]) {
  const invoiced = new Set(
    invoices.filter((row) => invoiceHoldsJobCard(row.status)).map((row) => row.estimateId).filter(Boolean),
  )
  const unlinked = estimates.filter((row) => row.status === 'approved' && row._id && !invoiced.has(row._id))
  const holder = invoices.find((row) => invoiceHoldsJobCard(row.status))
  const toInvoice = holder ? [] : unlinked
  const toCompare = holder && (holder.estimateId || unlinked.length > 1) ? unlinked : []
  const drafts = invoices.filter((row) => row.status === 'draft')
  const payable = invoices.filter((row) => PAYABLE.has(row.status) && (row.balanceHalalas ?? 0) > 0)
  const settled =
    invoices.length > 0 && toInvoice.length === 0 && invoices.every((row) => SETTLED.has(row.status))
  return {
    toInvoice,
    toCompare,
    holder,
    drafts,
    payable,
    settled,
    /** Raising or issuing is the next step: the desk's orange action. */
    invoicing: toInvoice.length > 0 || drafts.length > 0,
  }
}

/** The collect-payment heading chip: what the customer still owes, in words. */
export function collectionChip(invoices: readonly InvoiceRow[]): { tone: StatusTone; label: string } | null {
  if (invoices.length === 0) return null
  if (invoices.every((row) => SETTLED.has(row.status))) return { tone: 'done', label: 'Paid' }
  if (invoices.some((row) => row.status === 'partial')) return { tone: 'progress', label: 'Partially paid' }
  if (invoices.some((row) => PAYABLE.has(row.status))) return { tone: 'attention', label: 'Not paid' }
  return { tone: 'neutral', label: 'Not issued' }
}

/** The estimates to invoice, one group per customer billed: an estimate may name
 *  another customer than its job card, or than the estimate beside it. */
function byBilledCustomer(estimates: readonly EstimateRow[]) {
  const groups = new Map<string | null, EstimateRow[]>()
  for (const row of estimates) {
    const customerId = row.customerId ?? null
    groups.set(customerId, [...(groups.get(customerId) ?? []), row])
  }
  return [...groups].map(([customerId, rows]) => ({ customerId, estimates: rows }))
}

/** The due date and the raise button for one billed customer.
 *
 *  The customer's own payment term sets the date, else the garage's default
 *  one; with neither, the desk collects today. What is typed wins. `name` is
 *  given when the card bills several customers, to tell their dates apart. */
function RaiseInvoice({
  customerId,
  name,
  primary,
  busy,
  onRaise,
}: {
  customerId: string | null
  name?: string
  primary: boolean
  busy: boolean
  onRaise: (dueDate: string) => void
}) {
  const { t } = usePreferences()
  const id = useId()
  const due = useInvoiceDueDate(0, customerId)
  const [typed, setTyped] = useState<string | null>(null)
  const dueDate = typed ?? due.value
  const label = (text: string) => (name ? `${text} · ${name}` : text)

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold text-heading">
          {label(t('Due date'))}
        </label>
        <Input
          id={id}
          type="date"
          value={dueDate}
          onChange={(e) => setTyped(e.target.value)}
          aria-describedby={due.failed ? `${id}-hint` : undefined}
          dir="ltr"
          className="font-mono"
        />
      </div>
      <Button
        variant={primary ? 'primary' : 'secondary'}
        onClick={() => onRaise(dueDate)}
        loading={busy || due.loading}
      >
        <Icon name="Receipt" size={16} />
        {label(t('Raise invoice'))}
      </Button>
      {due.failed ? (
        <p id={`${id}-hint`} className="m-0 w-full text-xs text-muted">
          {t('The default due date could not be read. Enter the due date.')}
        </p>
      ) : null}
    </div>
  )
}

/** The money at the delivery desk (workshop flow, phase 6) — the board's
 *  «التحصيل · Collect payment» card.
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
 *  While raising or issuing is outstanding, that button is the screen's one
 *  orange action (the board's «إصدار الفاتورة · Issue invoice»); the screen
 *  drops the hand-over to secondary for as long (`billingState().invoicing`).
 *
 *  The board's «ادفع الآن / على الحساب» switch is drawn as the settle choice
 *  above. «على الحساب» is offered only for an invoice already on a customer's
 *  account: putting a card on a fleet's account is an org rule the gate pass
 *  applies (D-221, F1-07 D1), not a choice the desk records per card, and no
 *  route takes it.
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
  const [busy, setBusy] = useState(false)
  const pastDue = usePastDueIssue()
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

  const { toInvoice, toCompare, holder, payable } = billingState(invoices, estimates)
  const billed = byBilledCustomer(toInvoice)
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

  async function issue(ref: string, code: string, dueDate?: string | null, customerId?: string | null) {
    const outcome = await pastDue.issue({ ref, code, dueDate, customerId }, { onCommit: () => setBusy(true) })
    if (outcome.kind === 'back') return false
    if (outcome.kind === 'issued') {
      toast.show({ title: t('Invoice issued'), description: code })
      return true
    }
    if (outcome.told) return false
    const reason =
      bilingualReason(outcome.error, rtl) ??
      t(writeFailureMessage(outcome.error, 'The invoice could not be issued.', outcome.savedDueDate !== null))
    toast.show({
      title: t(outcome.savedDueDate ? 'Saved, not issued' : 'Could not issue the invoice'),
      description: outcome.savedDueDate ? `${t('The new due date is saved on the draft.')} ${reason}` : reason,
      error: true,
    })
    return false
  }

  async function raise(rows: readonly EstimateRow[], dueDate: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      toast.show({ title: t('Enter the due date'), error: true })
      return
    }
    setBusy(true)
    try {
      for (const estimate of rows) {
        let created: Awaited<ReturnType<typeof invoiceFromEstimate>>
        try {
          created = await invoiceFromEstimate(estimate._id!, { dueDate }, newIdempotencyKey('inv'))
        } catch (cause) {
          toast.show({
            title: t('Could not raise the invoice'),
            description: bilingualReason(cause, rtl) ?? writeFailureMessage(cause, t('The invoice could not be raised.')),
            error: true,
          })
          return
        }
        /* The server presents every row with `_id`; `id` is the INV code. */
        const issued = await issue(String(created._id ?? created.id), created.id ?? estimate.id, dueDate, estimate.customerId)
        if (!issued) return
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
    const amountHalalas = settle === 'partial' ? typedHalalas(partialBy[refOf(row)] ?? '') : balance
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
    try {
      await issue(row._id ?? row.id, row.id, row.dueDate, row.customerId)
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
    <div className="flex flex-col gap-4">
      {pastDue.dialog}
      {nothing ? (
        <p className="m-0 text-sm text-muted">
          {t('No approved estimate on this job card to invoice yet.')}
        </p>
      ) : null}

      {toInvoice.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-muted">
            {t('Approved estimates not yet invoiced')}:{' '}
            <span dir="ltr" className="font-mono">{toInvoice.map((row) => row.id).join(', ')}</span>
          </p>
          {mayRaise && mayIssue ? (
            billed.map((group, index) => (
              <RaiseInvoice
                key={group.customerId ?? ''}
                customerId={group.customerId}
                name={billed.length > 1 ? group.estimates[0]?.cust : undefined}
                primary={index === 0}
                busy={busy}
                onRaise={(dueDate) => void raise(group.estimates, dueDate)}
              />
            ))
          ) : (
            <p className="m-0 text-xs text-muted">
              {t('Raising and issuing the invoice needs create and edit on invoices.')}
            </p>
          )}
        </div>
      ) : null}

      {holder && toCompare.length > 0 ? (
        <p className="m-0 text-sm text-muted">
          {t('Check that the invoice covers every approved estimate.')}{' '}
          <span dir="ltr" className="font-mono">{holder.id}</span>
          {' · '}
          <span dir="ltr" className="font-mono">{toCompare.map((row) => row.id).join(', ')}</span>
        </p>
      ) : null}

      {payable.some((row) => settleOf(row) !== 'account') && mayPay ? (
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-semibold text-heading">{t('Payment journal')}</legend>
          {DESK_METHODS.map((option) => {
            const selected = method === option.value
            return (
              <label
                key={option.value}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-semibold text-heading',
                  'focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-salis-blue',
                  selected ? 'border-salis-blue bg-blue-tint' : 'border-border bg-card hover:bg-row-hover',
                )}
              >
                <input
                  type="radio"
                  name="delivery-payment-journal"
                  value={option.value}
                  checked={selected}
                  onChange={() => setMethod(option.value)}
                  className="h-4 w-4 accent-salis-blue"
                />
                {t(option.label)}
              </label>
            )
          })}
        </fieldset>
      ) : null}

      {invoices.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {invoices.map((row) => {
            const blocked = paymentBlockedReason(row as PayableInvoice)
            const ref = refOf(row)
            const settle = settleOf(row)
            const settles = payable.includes(row) && mayPay && !blocked
            const choices = settleChoices(row)
            return (
              <li
                key={ref}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-inset px-3 py-2.5"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    {/* Its page holds ZATCA's reasons and the cancel that frees the card. */}
                    <MonoId
                      id={row.id}
                      to={row.status === 'rejected' ? `/invoice-detail?id=${encodeURIComponent(row._id ?? row.id)}` : undefined}
                    />
                    <StatusChip tone={statusTone(row.status)}>{t(invoiceStatusLabel(row.status))}</StatusChip>
                    {invoiceIsLate(row) && row.status !== 'overdue' ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
                  </span>
                  {row.balanceHalalas != null && statesAmountDue(row.status) ? (
                    <span className="text-sm text-muted">
                      {t('Amount due')}{' '}
                      <Money
                        sar={fromHalalas(row.balanceHalalas)}
                        className={row.balanceHalalas > 0 ? 'font-semibold text-orange-ink' : 'font-semibold text-heading'}
                      />
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {row.status === 'draft' && mayIssue ? (
                    <Button size="sm" onClick={() => void issueDraft(row)} disabled={busy}>
                      <Icon name="Send" size={14} />
                      {t('Issue invoice')}
                    </Button>
                  ) : null}
                  {settles && settle !== 'account' && mayRegister ? (
                    <Button size="sm" variant="secondary" onClick={() => void register(row)} disabled={busy}>
                      <Icon name="CreditCard" size={14} />
                      {settle === 'partial' ? term('partialPayment') : term('payNow')}
                    </Button>
                  ) : null}
                  {settles && settle !== 'account' && !mayRegister ? (
                    <Button size="sm" variant="secondary" onClick={() => setPaying(row as PayableInvoice)} disabled={busy}>
                      <Icon name="CreditCard" size={14} />
                      {t('Record payment')}
                    </Button>
                  ) : null}
                </div>
                {settles && choices.length > 1 ? (
                  <fieldset className="m-0 flex w-full flex-col gap-2 border-0 p-0">
                    <legend className="mb-1.5 p-0 text-sm font-semibold text-heading">
                      {invoices.length > 1 ? `${t('Payment')} · ${row.id}` : t('Payment')}
                    </legend>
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
                          className="min-h-11 rounded-lg text-sm font-semibold"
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
                          invalid={isUnreadableAmount(partialBy[ref] ?? '')}
                          aria-describedby={isUnreadableAmount(partialBy[ref] ?? '') ? `delivery-partial-amount-${ref}-error` : undefined}
                          onChange={(e) => setPartialBy((prev) => ({ ...prev, [ref]: e.target.value }))}
                          inputSize="sm"
                          dir="ltr"
                        />
                        <AmountError id={`delivery-partial-amount-${ref}-error`} text={partialBy[ref] ?? ''} />
                      </div>
                    ) : null}
                  </fieldset>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}

      {payable.length > 0 && mayPay ? (
        <p className="m-0 text-xs text-muted">
          {t('A partial payment is accepted; the balance is updated when it is recorded.')}
        </p>
      ) : null}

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

/** The invoice line as the delivery desk reads it: the API's line row, or the
 *  fixture's, which carries `unit` in SAR and no `unitPriceHalalas`. */
type InvoiceLine = RowOf<'invoiceLines'> & { unitPriceHalalas?: number }

const KIND_LABEL: Record<string, string> = { labour: 'Labour', part: 'Parts', fee: 'Fee' }

/** The board's «الفاتورة · Invoice preview» card body: the invoice's lines
 *  with their type, and the server's totals. The line amount is a display
 *  `qty × unit`; the subtotal, discount, VAT and total are the invoice's own
 *  columns, never a sum made here. */
export function InvoicePreview({
  invoice,
  lines,
  ledgerNote = true,
}: {
  invoice: InvoiceRow & { zatcaStatus?: string | null }
  lines: readonly InvoiceLine[]
  /** The posting rule under the totals. A card with several invoices says it
   *  once, under the last. */
  ledgerNote?: boolean
}) {
  const { t, rtl } = usePreferences()
  const money = invoiceMoney(invoice)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <MonoId id={invoice.id} />
        <StatusChip tone={statusTone(invoice.status)}>{t(invoiceStatusLabel(invoice.status))}</StatusChip>
        {invoiceIsLate(invoice) && invoice.status !== 'overdue' ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
        <StatusChip tone={invoice.zatcaStatus === 'rejected' ? 'attention' : 'neutral'}>
          {t(zatcaLabel(invoice.status, invoice.zatcaStatus))}
        </StatusChip>
      </div>

      {/* `Delivery.dc.html` leads with what the customer owes. The balance is the
       * server's. A draft, a cancelled or a rejected invoice owes nothing
       * (`statesAmountDue`), so it shows its total alone. */}
      {statesAmountDue(invoice.status) && invoice.balanceHalalas != null ? (
        <div className="flex flex-col gap-1 rounded-lg bg-inset p-3 desktop:p-5">
          <BiLabel label="Amount due incl. VAT" inline size="sm" />
          <Money
            sar={fromHalalas(invoice.balanceHalalas)}
            className="self-start font-mono text-[30px] font-semibold leading-tight text-heading desktop:text-[34px]"
          />
        </div>
      ) : null}

      {lines.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('This invoice carries no priced lines.')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th scope="col" className="border-b border-border px-2.5 py-2 text-start text-xs font-semibold text-muted">
                  {t('Item')}
                </th>
                <th scope="col" className="border-b border-border px-2.5 py-2 text-start text-xs font-semibold text-muted">
                  {t('Type')}
                </th>
                <th scope="col" className="border-b border-border px-2.5 py-2 text-end text-xs font-semibold text-muted">
                  {t('Qty')}
                </th>
                <th scope="col" className="border-b border-border px-2.5 py-2 text-end text-xs font-semibold text-muted">
                  {t('Price')}
                </th>
                <th scope="col" className="border-b border-border px-2.5 py-2 text-end text-xs font-semibold text-muted">
                  {t('Amount')}
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={`${line.part || line.desc}-${index}`}>
                  <td className="border-b border-border px-2.5 py-2.5 align-top text-body">
                    <span className="block">{rtl && line.ar ? line.ar : line.desc}</span>
                    {line.part ? (
                      <span dir="ltr" className="block font-mono text-xs text-muted">
                        {line.part}
                      </span>
                    ) : null}
                  </td>
                  <td className="border-b border-border px-2.5 py-2.5 align-top">
                    <StatusChip tone={line.kind === 'labour' ? 'progress' : 'neutral'}>
                      {t(KIND_LABEL[line.kind] ?? 'Parts')}
                    </StatusChip>
                  </td>
                  <td className="border-b border-border px-2.5 py-2.5 text-end align-top">
                    <span dir="ltr" className="font-mono">{line.qty}</span>
                  </td>
                  <td className="border-b border-border px-2.5 py-2.5 text-end align-top">
                    <Money sar={fromHalalas(lineUnitHalalas(line))} />
                  </td>
                  <td className="border-b border-border px-2.5 py-2.5 text-end align-top">
                    <Money
                      sar={fromHalalas(roundHalfUp(line.qty * lineUnitHalalas(line)))}
                      className="font-semibold text-heading"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dl className="m-0 grid w-full max-w-[420px] grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 self-end text-sm">
        {money.fromServer ? (
          <>
            <dt className="text-body">{t('Subtotal')}</dt>
            <dd className="m-0 text-end"><Money sar={fromHalalas(money.subtotalHalalas)} /></dd>
            {money.discountHalalas > 0 ? (
              <>
                <dt className="text-body">{t('Discount')}</dt>
                <dd className="m-0 text-end"><Money sar={-fromHalalas(money.discountHalalas)} /></dd>
              </>
            ) : null}
            <dt className="text-body">{t('VAT (15%)')}</dt>
            <dd className="m-0 text-end"><Money sar={fromHalalas(money.taxHalalas)} /></dd>
          </>
        ) : null}
        <dt className="border-0 border-t border-solid border-border pt-2 text-base font-bold text-heading">
          {t('Total')}
        </dt>
        <dd className="m-0 border-0 border-t border-solid border-border pt-2 text-end">
          <Money sar={fromHalalas(money.totalHalalas)} className="text-lg font-bold text-heading" />
        </dd>
      </dl>
      {money.fromServer ? null : (
        <p className="m-0 text-xs text-muted">
          {t("The subtotal and VAT split is computed on the workshop's server, which this build is not connected to.")}
        </p>
      )}

      {/* What issuing does to the books — the posting `POST /invoices/:id/issue`
       * makes (routes/invoices.ts, DF-001), stated as the server writes it. */}
      {ledgerNote ? (
        <div className="rounded-lg bg-page px-3.5 py-3 text-[13px] leading-5 text-muted">
          <p className="m-0 font-semibold text-heading">{t('What the ledger does')}</p>
          <p className="m-0">
            {t(
              'On issue, the invoice is posted to the sales journal: receivables are debited with the total; revenue is credited with the net and VAT payable with the tax. A standard (B2B) invoice is posted once ZATCA clears it.'
            )}
          </p>
        </div>
      ) : null}
    </div>
  )
}
