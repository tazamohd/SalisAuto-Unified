// Design: project/workshop-flow/RecordPayment.dc.html
// Design (phone): project/workshop-flow/RecordPayment.Mobile.dc.html
import { useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { ValidationSummary, type ValidationIssue } from '@/components/ui/ValidationSummary'
import { isLive } from '@/data/repository'
import { queryKeys, useEntity } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { PAYMENT_METHODS, newIdempotencyKey, recordPayment, writeFailureMessage, type PaymentMethod } from './api'
import { invoiceEligibility, type PayableInvoice } from './eligibility'
import { invoiceMoney, toHalalas } from './money'
import { BillingPhoneFrame } from './billing-phone-parts'

/** Record payment as a page — `RecordPayment.dc.html`, the desk-side version of
 *  `RecordPaymentModal` (same endpoint, same rules, same idempotency).
 *
 *  **A split is several payments.** The board lets the cashier add a line per
 *  method; the API takes one payment per `POST /invoices/:id/payments`, so each
 *  line is its own request with its own Idempotency-Key, sent in order. If a
 *  later line is refused the earlier ones stand — they are real payments the
 *  server has already taken — so a settled line is locked and marked, the
 *  refusal names the line that failed, and a retry sends only what is left.
 *
 *  **Card methods are recorded, not charged.** Mada, Visa and Mastercard here
 *  note money the terminal already took; nothing in this screen reaches a
 *  payment provider (G-16 is not involved).
 *
 *  **The balance is the server's.** The remainder shown under the lines is the
 *  server's balance less what has been typed — a display, never sent. The
 *  server re-checks the ceiling on every line, and the balance after the last
 *  payment is the one it returns.
 *
 *  Drawn on the board and left out: Apple Pay as a method (the API has no such
 *  method; it arrives as a mada terminal payment), over-payment "goes to
 *  customer credit" (the server refuses a payment above the balance), the
 *  customer-credit "available" figure, the receipt number on the confirmation,
 *  and the Send receipt and Close job card buttons (no receipt-send or close
 *  endpoint is reachable from here). */

interface Line {
  id: number
  method: PaymentMethod
  amount: string
  tendered: string
  reference: string
}

const fieldId = (line: Line, name: string) => `record-payment-${name}-${line.id}`

export function RecordPayment() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()
  const invoiceId = params.get('id')

  const single = useEntity('invoices', invoiceId ?? undefined)
  const invoice = single.data as unknown as PayableInvoice | undefined

  const header = (
    <PageHeader
      title="Record payment"
      titleEn="Record payment"
      subtitle={invoice ? `${invoice.cust} · ${invoice.id}` : undefined}
      compact={isMobile}
      breadcrumb={
        isMobile
          ? undefined
          : [
              { label: 'Invoices', to: '/invoices' },
              ...(invoice ? [{ label: invoice.id, to: `/invoice-detail?id=${encodeURIComponent(invoice.id)}` }] : []),
              { label: 'Payment' },
            ]
      }
    />
  )

  /* The phone draws its own sub-header and one scroller (RecordPayment.Mobile);
   * `/record-payment` is in `OWNS_MOBILE_CHROME`. */
  const framed = (body: ReactNode, back = '/invoices') =>
    isMobile ? (
      <BillingPhoneFrame backTo={back} title="Record payment" subtitle={invoice?.id ?? invoiceId ?? undefined}>
        {body}
      </BillingPhoneFrame>
    ) : (
      <div className="flex flex-col gap-6">
        {header}
        {body}
      </div>
    )

  if (!invoiceId) {
    return framed(
        <Card padded>
          <EmptyState
            icon="Receipt"
            title={t('Choose an invoice to take a payment against')}
            description={t('Open an invoice and choose Record payment.')}
            action={
              <Link to="/invoices" className="font-action text-[13px] font-medium">
                {t('Invoices')}
              </Link>
            }
          />
        </Card>,
    )
  }
  if (single.isLoading) {
    return framed(
      <Card padded>
        <Loading label={t('Loading invoice...')} />
      </Card>,
    )
  }
  if (single.error || !invoice) {
    return framed(
        <Card padded>
          {single.error ? (
            <ErrorState
              title={t("Couldn't load this invoice")}
              description={single.error.message}
              onRetry={() => void single.refetch()}
            />
          ) : (
            <EmptyState
              icon="FileQuestion"
              title={t('Invoice not found')}
              description={t('It may have been deleted, or the link is out of date.')}
            />
          )}
        </Card>,
    )
  }

  if (!can('payments', 'c')) {
    return framed(<ReadOnlyNotice message={t('Only a role that takes payments can record one.')} />, `/invoice-detail?id=${encodeURIComponent(invoice.id)}`)
  }
  if (isMobile) return <PaymentLines key={invoice.id} invoice={invoice} isMobile />
  return (
    <div className="flex max-w-[1240px] flex-col gap-6">
      {header}
      <PaymentLines key={invoice.id} invoice={invoice} isMobile={false} />
    </div>
  )
}

function PaymentLines({ invoice, isMobile }: { invoice: PayableInvoice; isMobile: boolean }) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const money = invoiceMoney(invoice)
  const blocked = invoiceEligibility(invoice).paymentBlock
  const reference = invoice._id ?? invoice.id
  const nextId = useRef(2)
  /* One key per line attempt: a retry of the same line replays on the server. */
  const keys = useRef(new Map<string, string>())

  const [lines, setLines] = useState<Line[]>([
    {
      id: 1,
      method: 'Mada',
      amount: money.fromServer && money.balanceHalalas > 0 ? halalasInput(money.balanceHalalas) : '',
      tendered: '',
      reference: '',
    },
  ])
  const [settled, setSettled] = useState<ReadonlySet<number>>(new Set())
  const [issues, setIssues] = useState<ValidationIssue[]>([])
  const [saving, setSaving] = useState(false)
  const [after, setAfter] = useState<{ balanceHalalas: number | null } | null>(null)

  const [serverBalance, setServerBalance] = useState<number | null>(null)
  /* The balance before the first line settled. Once one has, the refreshed
   * invoice already has it deducted, so re-subtracting every line would call
   * a retry of the outstanding one an overpayment. */
  const opening = useRef(money.balanceHalalas)
  if (settled.size === 0) opening.current = money.balanceHalalas
  const amountOf = (line: Line) => toHalalas(line.amount) ?? 0
  const entered = lines.reduce((sum, line) => sum + amountOf(line), 0)
  const unsettled = lines.reduce((sum, line) => sum + (settled.has(line.id) ? 0 : amountOf(line)), 0)
  const remaining = !money.fromServer
    ? null
    : settled.size === 0
      ? money.balanceHalalas - entered
      : serverBalance !== null
        ? serverBalance - unsettled
        : opening.current - entered
  const locked = after !== null

  const update = (id: number, patch: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)))
  const addLine = (method: PaymentMethod) => {
    const id = nextId.current++
    setLines((current) => [
      ...current,
      { id, method, amount: remaining !== null && remaining > 0 ? halalasInput(remaining) : '', tendered: '', reference: '' },
    ])
  }

  function validate(): ValidationIssue[] {
    const found: ValidationIssue[] = []
    if (lines.length === 0) {
      found.push({ fieldId: 'record-payment-methods', message: t('Add a payment method.') })
    }
    for (const line of lines) {
      if (settled.has(line.id)) continue
      const halalas = toHalalas(line.amount)
      if (halalas === null) {
        found.push({ fieldId: fieldId(line, 'amount'), message: `${t(line.method)}: ${t('Enter the amount received.')}` })
      } else if (halalas <= 0) {
        found.push({ fieldId: fieldId(line, 'amount'), message: `${t(line.method)}: ${t('A payment must be greater than zero.')}` })
      }
    }
    if (remaining !== null && remaining < 0) {
      found.push({ fieldId: 'record-payment-methods', message: t('A payment cannot exceed the outstanding balance.') })
    }
    return found
  }

  async function submit() {
    const found = validate()
    setIssues(found)
    if (found.length) return
    setSaving(true)
    const done = new Set(settled)
    let latest: number | null = null
    let current: Line | null = null
    try {
      for (const line of lines) {
        if (done.has(line.id)) continue
        current = line
        const amountHalalas = toHalalas(line.amount) as number
        const signature = [reference, line.id, amountHalalas, line.method, line.reference.trim()].join('|')
        let key = keys.current.get(signature)
        if (!key) {
          key = newIdempotencyKey('pay')
          keys.current.set(signature, key)
        }
        const result = await recordPayment(
          reference,
          {
            amountHalalas,
            method: line.method,
            ...(line.reference.trim() ? { reference: line.reference.trim() } : {}),
          },
          key,
        )
        done.add(line.id)
        setSettled(new Set(done))
        const body = result.invoice
        latest =
          typeof body?.balanceHalalas === 'number'
            ? body.balanceHalalas
            : typeof body?.totalHalalas === 'number' && typeof body?.paidHalalas === 'number'
              ? body.totalHalalas - body.paidHalalas
              : null
        if (latest !== null) setServerBalance(latest)
      }
      for (const key of ['invoices', 'invoicePayments', 'receipts'] as const) {
        void client.invalidateQueries({ queryKey: queryKeys.all(key) })
      }
      setAfter({ balanceHalalas: latest })
    } catch (error) {
      for (const key of ['invoices', 'invoicePayments', 'receipts'] as const) {
        void client.invalidateQueries({ queryKey: queryKeys.all(key) })
      }
      const message = writeFailureMessage(error, t('The payment could not be recorded.'))
      setIssues([
        {
          fieldId: current ? fieldId(current, 'amount') : 'record-payment-methods',
          message: current ? `${t(current.method)}: ${message}` : message,
        },
      ])
    } finally {
      setSaving(false)
    }
  }

  const back = `/invoice-detail?id=${encodeURIComponent(invoice.id)}`
  const phone = (body: ReactNode, primary?: ReactNode) =>
    isMobile ? (
      <BillingPhoneFrame backTo={back} title="Record payment" subtitle={invoice.id} primary={primary}>
        {body}
      </BillingPhoneFrame>
    ) : (
      body
    )

  if (after) {
    return phone(
      <Card padded tint="blue" role="status" className="flex flex-col gap-3">
        <p className="m-0 flex items-center gap-2 font-display text-xl font-bold text-heading">
          <Icon name="CircleCheck" size={20} className="text-salis-blue" />
          {t('Payment recorded')}
        </p>
        <p className="m-0 text-sm text-body">
          {after.balanceHalalas === null ? (
            t('The receipt has been raised against this invoice.')
          ) : after.balanceHalalas > 0 ? (
            <>
              {t('Remaining')} <Money halalas={after.balanceHalalas} className="font-semibold text-orange-ink" />
              {' · '}
              {t('Partially paid')}
            </>
          ) : (
            t('Paid in full')
          )}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to={`/invoice-detail?id=${encodeURIComponent(invoice.id)}`}
            className="inline-flex min-h-[44px] items-center font-action text-sm font-medium"
          >
            {t('Back to the invoice')}
          </Link>
        </div>
      </Card>,
    )
  }

  if (blocked) {
    return phone(
      <Card padded className="flex flex-col gap-3">
        <p role="alert" className="m-0 flex items-start gap-2.5 text-[13px] text-body">
          <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
          {t(blocked)}
        </p>
        <Link to={`/invoice-detail?id=${encodeURIComponent(invoice.id)}`} className="font-action text-sm font-medium">
          {t('Back to the invoice')}
        </Link>
      </Card>,
    )
  }

  const verdict =
    remaining === null
      ? null
      : remaining > 0
        ? 'Remaining (partial payment)'
        : remaining < 0
          ? 'Over the balance'
          : 'Fully paid'
  const submitLabel = remaining !== null && remaining > 0 ? 'Record partial payment' : 'Record payment'

  const submitButton = (
    <Button
      size="lg"
      loading={saving}
      disabled={saving || locked || lines.length === 0}
      onClick={() => void submit()}
      className={isMobile ? 'w-full' : undefined}
    >
      {t(submitLabel)}
    </Button>
  )

  return phone(
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm text-muted">{t('Amount due')}</span>
          {money.fromServer ? (
            <Money halalas={money.balanceHalalas} className="font-mono text-[32px] font-semibold text-heading" />
          ) : (
            <span className="text-sm text-muted">{t('This build has no API configured, so the outstanding balance is unknown.')}</span>
          )}
        </div>
      </div>

      <Card padded className="flex flex-col gap-4">
        <h2 className="m-0 font-display text-xl font-bold text-heading">{t('Add a payment method')}</h2>
        <p className="m-0 text-xs text-muted">
          {t('Card amounts are recorded as taken on your terminal. Nothing is charged from this screen.')}
        </p>
        <div id="record-payment-methods" className="flex flex-wrap gap-2" role="group" aria-label={t('Payment methods')}>
          {PAYMENT_METHODS.map((method) => (
            <Button key={method} variant="secondary" size="md" disabled={saving} onClick={() => addLine(method)}>
              <Icon name="Plus" size={14} />
              {t(method)}
            </Button>
          ))}
        </div>
        <ValidationSummary issues={issues} />

        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {lines.map((line) => {
            const isSettled = settled.has(line.id)
            const amountHalalas = toHalalas(line.amount)
            const tenderedHalalas = toHalalas(line.tendered)
            const change =
              line.method === 'Cash' && amountHalalas !== null && tenderedHalalas !== null
                ? Math.max(0, tenderedHalalas - amountHalalas)
                : null
            return (
              <li key={line.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-semibold text-heading">
                    {t(line.method)}
                    {isSettled ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-ink">
                        <Icon name="CircleCheck" size={14} />
                        {t('Recorded')}
                      </span>
                    ) : null}
                  </span>
                  {lines.length > 1 && !isSettled ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={saving}
                      aria-label={`${t('Remove')} ${t(line.method)}`}
                      onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}
                    >
                      <Icon name="Trash2" size={14} />
                    </Button>
                  ) : null}
                </div>
                <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-3 gap-3'}>
                  <label htmlFor={fieldId(line, 'amount')} className="flex flex-col gap-1 text-sm font-semibold">
                    {t('Amount')}
                    <Input
                      id={fieldId(line, 'amount')}
                      inputMode="decimal"
                      dir="ltr"
                      className="font-mono"
                      value={line.amount}
                      disabled={isSettled || saving}
                      invalid={issues.some((issue) => issue.fieldId === fieldId(line, 'amount'))}
                      aria-label={`${t('Amount')} ${t(line.method)}`}
                      onChange={(event) => update(line.id, { amount: event.target.value })}
                    />
                  </label>
                  {line.method === 'Cash' ? (
                    <label htmlFor={fieldId(line, 'tendered')} className="flex flex-col gap-1 text-sm font-semibold">
                      {t('Tendered')}
                      <Input
                        id={fieldId(line, 'tendered')}
                        inputMode="decimal"
                        dir="ltr"
                        className="font-mono"
                        value={line.tendered}
                        disabled={isSettled || saving}
                        aria-label={`${t('Tendered')} ${t(line.method)}`}
                        onChange={(event) => update(line.id, { tendered: event.target.value })}
                      />
                      {change !== null ? (
                        <span className="text-xs font-normal text-muted">
                          {t('Change')} <Money halalas={change} />
                        </span>
                      ) : null}
                    </label>
                  ) : (
                    <label htmlFor={fieldId(line, 'reference')} className="flex flex-col gap-1 text-sm font-semibold">
                      {t('Reference')}
                      <Input
                        id={fieldId(line, 'reference')}
                        dir="ltr"
                        className="font-mono"
                        value={line.reference}
                        disabled={isSettled || saving}
                        aria-label={`${t('Reference')} ${t(line.method)}`}
                        onChange={(event) => update(line.id, { reference: event.target.value })}
                      />
                    </label>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        {remaining !== null && verdict ? (
          <div
            className={
              remaining === 0
                ? 'flex items-center justify-between gap-3 rounded-lg bg-blue-tint px-4 py-3 text-sm font-semibold text-blue-ink'
                : 'flex items-center justify-between gap-3 rounded-lg bg-orange-tint px-4 py-3 text-sm font-semibold text-orange-ink'
            }
          >
            <span>{t(verdict)}</span>
            <Money halalas={Math.abs(remaining)} />
          </div>
        ) : null}

        {!isLive ? (
          <p className="m-0 text-xs text-muted">{t('Writes need the API. Set VITE_API_URL to record a real payment.')}</p>
        ) : null}

        {isMobile ? null : (
          <div className="flex flex-wrap justify-end gap-3">
            <Link
              to={back}
              className="inline-flex min-h-[44px] items-center px-3 font-action text-sm font-medium"
            >
              {t('Cancel')}
            </Link>
            {submitButton}
          </div>
        )}
      </Card>
    </div>,
    submitButton,
  )
}

/** Halalas → the plain decimal an amount field takes (`1546.75`), integer
 *  arithmetic only. */
function halalasInput(halalas: number): string {
  const sign = halalas < 0 ? '-' : ''
  const abs = Math.abs(halalas)
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}
