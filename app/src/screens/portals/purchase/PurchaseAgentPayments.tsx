import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Modal } from '@/components/ui/Modal'
import { Money, formatSar } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { procurementInsights, type OpenPayablesOrder } from '@/data/repository'
import { useOpenPayables, type OpenPayablesReader } from '@/data/stock-reports'
import {
  actionFailureMessage,
  isRefusal,
  newIdempotencyKey,
  payables,
} from '@/screens/accounting/payables-api'
import { fromHalalas, typedHalalas } from '@/screens/finance/money'
import { LiveOnlyNotice, SourceNote } from './insights'

/** Purchase Agent Payments (F-082) — what is owed to suppliers, and what has
 *  actually been paid.
 *
 *  Two different sums, and the screen keeps them apart because they answer
 *  two different questions:
 *
 *  - **Total on Open Orders** is what the organization has **committed** on
 *    purchase orders that are neither a draft nor closed. It is a commitment,
 *    not a payment, and no money has left because of it.
 *  - **Captured Payments** is what has actually been **captured** — payments
 *    recorded against the supplier bills those orders were invoiced on. A
 *    capture is money that left.
 *
 *  The two are never subtracted from each other: an order's total and a
 *  bill's gross are different documents' figures (the bill is the supplier's
 *  own tax invoice, and a goods receipt clears only part of an order), so
 *  "order total minus paid" would be a number neither document states.
 *
 *  Both figures and the order list come from the server
 *  (`GET /procurement/reports/open-payables`): the screen used to read one
 *  page of purchase orders and add it up in the browser, so a workshop with
 *  more than 25 open orders saw 25 orders' worth of money as the whole.
 *
 *  **A capture goes through the one boundary that exists for it**:
 *  `POST /accounting/supplier-bills/:id/payments`, which needs a supplier
 *  bill, the grant that moves cash (`payments:c`), sight of the ledger
 *  (`accounting:v`) and approval authority — and refuses an impersonated
 *  session. Where that boundary cannot be used, the action is offered as
 *  explicitly unavailable and says which of the four reasons applies, rather
 *  than as a button that would quietly do nothing. */
const PAGE_SIZE = 25

const PAYMENT_METHODS = ['Bank transfer', 'Cash', 'Cheque', 'Mada', 'Visa', 'Mastercard'] as const

const today = (now: Date = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** Why a capture is not offered for this order, in the reader's language.
 *  The server states the reason in its own vocabulary; the screen words it. */
function captureReasonOf(
  order: OpenPayablesOrder,
  t: (source: string) => string,
): string | null {
  if (order.blockedBy === 'none') return null
  if (order.blockedBy === 'no_permission') {
    return t('Your role may not capture supplier payments.')
  }
  if (order.blockedBy === 'no_bill') {
    return t('No supplier bill for this order yet. This system pays against the supplier invoice, not against the order.')
  }
  if (order.blockedBy === 'bill_not_payable') {
    return t('This bill is not on the books yet. Post it before paying it.')
  }
  if (order.blockedBy === 'bill_paid') {
    return t('This bill is already paid.')
  }
  return null
}

export function PurchaseAgentPayments({ reader }: { reader?: OpenPayablesReader | null } = {}) {
  const { t } = usePreferences()
  /* "undefined" means "not injected" — the production path. "null" means
   * "there is no server", which is a different statement. */
  const reports = reader === undefined ? procurementInsights : reader
  const [page, setPage] = useState(1)
  const report = useOpenPayables(reports, { page, pageSize: PAGE_SIZE })
  const [capturing, setCapturing] = useState<OpenPayablesOrder | null>(null)
  const isMobile = useIsMobile()
  const header = isMobile ? (
    <MobilePageHeader icon="Wallet" title="Payments" subtitle="Amounts owed to suppliers, by purchase order" />
  ) : (
    <PageHeader icon="Wallet" title={t('Payments')} subtitle={t('Amounts owed to suppliers, by purchase order')} />
  )

  if (reports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <LiveOnlyNotice endpoint="GET /procurement/reports/open-payables" />
      </div>
    )
  }

  if (report.isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card className="p-6">
          <ErrorState description={report.error?.message} onRetry={() => void report.refetch()} />
        </Card>
      </div>
    )
  }

  const data = report.data
  const rows = data?.orders.rows ?? []

  const kpis = [
    {
      label: t('Total on Open Orders'),
      value: formatSar(fromHalalas(data?.openOrders.totalHalalas ?? 0), { bare: true }),
      icon: 'Wallet',
      bg: 'var(--tint-blue)',
      fg: 'var(--salis-blue)',
    },
    {
      label: t('Captured Payments'),
      value: formatSar(fromHalalas(data?.capturedPayments.totalHalalas ?? 0), { bare: true }),
      icon: 'Banknote',
      bg: 'var(--tint-bright)',
      fg: 'var(--salis-bright-ink)',
    },
    {
      label: t('Open Orders'),
      value: String(data?.openOrders.count ?? 0),
      icon: 'FileText',
      bg: 'var(--tint-bright)',
      fg: 'var(--salis-bright-ink)',
    },
  ]

  const columns: Column<OpenPayablesOrder>[] = [
    { header: t('PO'), cell: (o) => o.code, code: true },
    { header: t('Supplier'), cell: (o) => o.supplierName },
    { header: t('Amount'), cell: (o) => <Money sar={fromHalalas(o.totalHalalas)} /> },
    {
      header: t('Supplier Bill'),
      cell: (o) =>
        o.billCode ? (
          <span className="flex flex-col">
            <span dir="ltr" className="font-mono text-[13px]">
              {o.billCode}
            </span>
            <span className="text-xs text-muted">
              {t('owes')} <Money sar={fromHalalas(o.billBalanceHalalas ?? 0)} />
            </span>
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: t('Captured'),
      cell: (o) =>
        o.billPaidHalalas === null ? (
          <span className="text-muted">—</span>
        ) : (
          <Money sar={fromHalalas(o.billPaidHalalas)} />
        ),
    },
    { header: t('Status'), cell: (o) => <StatusBadge value={o.status} label={t(o.status)} /> },
    {
      header: t('Action'),
      className: 'text-end',
      cell: (o) => {
        const reason = captureReasonOf(o, t)
        /* An action that cannot be used is still shown — disabled, with the
         * reason beside it — so the reader is told it exists and why it is
         * closed, rather than being left to wonder where it went. */
        return (
          <span className="flex flex-col items-end gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={reason !== null}
              onClick={() => setCapturing(o)}
              title={reason ?? undefined}
              aria-label={`${t('Record payment')} ${o.code}`}
            >
              {t('Record payment')}
            </Button>
            {reason ? (
              <span className="flex max-w-[22ch] items-start gap-1 text-[11px] text-muted">
                <Icon name="Lock" size={12} className="mt-0.5 flex-shrink-0" />
                {reason}
              </span>
            ) : null}
          </span>
        )
      },
    },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <SourceNote>
        {t('Total on Open Orders is what the workshop has committed on purchase orders that are neither a draft nor closed. Captured Payments is what has actually been paid, recorded against supplier bills. The two are not subtracted: an order and a bill are different documents, and only a bill can be paid.')}
      </SourceNote>

      <DataTable
        caption="Open purchase orders"
        columns={columns}
        rows={rows}
        rowKey={(o) => o._id}
        loading={report.isLoading}
        pagination={
          data
            ? {
                page: data.orders.page.page,
                pageSize: data.orders.page.pageSize,
                total: data.orders.page.total,
                onPageChange: setPage,
              }
            : undefined
        }
        mobileCard={(o) => (
          <>
            <MobileCardHeader
              title={o.code}
              code
              trailing={<StatusBadge value={o.status} label={t(o.status)} />}
            />
            <MobileCardRow>{o.supplierName}</MobileCardRow>
            <MobileCardRow label={t('Amount')}>
              <Money sar={fromHalalas(o.totalHalalas)} className="font-semibold text-heading" />
            </MobileCardRow>
            <MobileCardRow label={t('Captured')}>
              {o.billPaidHalalas === null ? (
                <span className="text-muted">—</span>
              ) : (
                <Money sar={fromHalalas(o.billPaidHalalas)} />
              )}
            </MobileCardRow>
            {/* The row's one action, full width and thumb-sized on a phone;
             * a closed action keeps its reason under it, as on the desktop. */}
            <Button
              variant="outline"
              size="lg"
              className="w-full"
              disabled={captureReasonOf(o, t) !== null}
              onClick={() => setCapturing(o)}
              aria-label={`${t('Record payment')} ${o.code}`}
            >
              {t('Record payment')}
            </Button>
            {captureReasonOf(o, t) ? (
              <span className="flex items-start gap-1 text-[11px] text-muted">
                <Icon name="Lock" size={12} className="mt-0.5 flex-shrink-0" />
                {captureReasonOf(o, t)}
              </span>
            ) : null}
          </>
        )}
        empty={<EmptyState icon="FileText" title={t('No purchase orders yet')} />}
      />

      {capturing ? <CaptureDialog order={capturing} onClose={() => setCapturing(null)} /> : null}
    </div>
  )
}

/* ───────────────────────────────────────────────────────────── the capture */

/** Records a payment against the order's supplier bill.
 *
 *  The one boundary: `POST /accounting/supplier-bills/:id/payments`. The
 *  server re-checks everything this screen checked — the grant, the ledger
 *  sight, the approval ceiling against the bill's *running* paid total, the
 *  date, and the idempotency key — and refuses an impersonated session. A
 *  refusal is shown here as the server's own sentence. */
function CaptureDialog({ order, onClose }: { order: OpenPayablesOrder; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [key] = useState(() => newIdempotencyKey('po-capture'))
  const [refusal, setRefusal] = useState<string | null>(null)
  const balance = order.billBalanceHalalas ?? 0
  const [amount, setAmount] = useState(formatSar(fromHalalas(balance), { bare: true }))
  const [method, setMethod] = useState<string>('Bank transfer')
  const [paidOn, setPaidOn] = useState(today())
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)

  const amountHalalas = typedHalalas(amount)
  const amountProblem =
    amountHalalas === null && amount.trim()
      ? 'Enter the amount in riyals, with at most two decimals.'
      : amountHalalas === null || amountHalalas <= 0
        ? 'A payment must be greater than zero.'
        : amountHalalas > balance
          ? 'A payment cannot exceed the outstanding balance.'
          : null
  const valid = amountProblem === null

  async function submit() {
    if (!valid || !order.billId) return
    setBusy(true)
    try {
      const result = await payables.pay(
        order.billId,
        {
          amountHalalas: amountHalalas as number,
          method,
          paidOn,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
        },
        key,
      )
      void client.invalidateQueries({ queryKey: ['procurement', 'open-payables'] })
      toast.show({
        title: t('Payment recorded'),
        description: `${result.bill.code} · ${result.payment.amount}`,
      })
      onClose()
    } catch (cause) {
      const message = actionFailureMessage(cause, t('Something went wrong. Nothing was saved.'))
      if (isRefusal(cause)) {
        setRefusal(message)
      } else {
        toast.show({ title: t('Could not record the payment'), description: message, error: true })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Banknote"
      title="Record a payment"
      meta={<span dir="ltr">{order.code}</span>}
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Record payment')}
          </Button>
        </>
      }
    >
      {refusal ? (
        <Alert variant="warning" title={t('The server refused this action')}>
          {refusal}
        </Alert>
      ) : null}
      <p className="text-[13px] text-body">
        {order.supplierName} · <span dir="ltr">{order.billCode}</span> ·{' '}
        <Money sar={fromHalalas(balance)} className="font-semibold" />
      </p>
      <p className="text-[12px] text-muted">
        {t('The payment is recorded against the supplier bill, which is the workshop payable document. The purchase order keeps its own total.')}
      </p>
      <Field id="capture-amount" label={t('Amount (SAR)')}>
        <Input
          id="capture-amount"
          inputSize="md"
          inputMode="decimal"
          dir="ltr"
          value={amount}
          invalid={!valid}
          aria-describedby={amountProblem ? 'capture-amount-error' : undefined}
          disabled={busy}
          onChange={(event) => setAmount(event.target.value)}
        />
        {amountProblem ? (
          <p id="capture-amount-error" role="alert" className="text-[11px] text-salis-orange-ink">
            {t(amountProblem)}
          </p>
        ) : null}
      </Field>
      <Field id="capture-method" label={t('Payment method')}>
        <Select id="capture-method" value={method} disabled={busy} onChange={(event) => setMethod(event.target.value)}>
          {PAYMENT_METHODS.map((entry) => (
            <option key={entry} value={entry}>
              {t(entry)}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="capture-date" label={t('Paid on')}>
        <Input
          id="capture-date"
          type="date"
          inputSize="md"
          dir="ltr"
          value={paidOn}
          max={today()}
          disabled={busy}
          onChange={(event) => setPaidOn(event.target.value)}
        />
      </Field>
      <Field id="capture-reference" label={t('Reference')}>
        <Input
          id="capture-reference"
          inputSize="md"
          dir="ltr"
          value={reference}
          disabled={busy}
          onChange={(event) => setReference(event.target.value)}
        />
      </Field>
    </Modal>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {label}
      </label>
      {children}
    </div>
  )
}
