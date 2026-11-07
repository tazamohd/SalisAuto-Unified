import { useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { Modal } from '@/components/ui/Modal'
import { formatSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import {
  isLive,
  receivablesApi,
  type AgingBucketKey,
  type AgingSideReport,
  type InternalTransferList,
  type ReceivedPayment,
  type ReceivedPaymentQueue,
} from '@/data/repository'
import {
  allocationFailure,
  halalasOf,
  isRefusal,
  newIdempotencyKey,
  receivables,
  receivablesFailureMessage,
  receivablesWritable,
} from './receivables-api'

/** The receivables panels — Phase 2 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  Three panels, each mounted on a screen that already exists rather than
 *  becoming a screen of its own (Phase 5 is what folds screens together; this
 *  phase lights up the ones there are):
 *
 *   - `AgingPanel` — the five server-computed buckets for one side, from
 *     `GET /accounting/reports/aging`. The same shape the Accounts Payable
 *     screen has shown since pack S, from the same SQL.
 *   - `PaymentsOnAccountPanel` — money received whose destination is not fully
 *     decided, with "Record a payment" and "Allocate" dialogs. One payment may
 *     settle several invoices; the unallocated balance stays visible and
 *     allocatable later.
 *   - `InternalTransferPanel` — cash to bank, bank to cash. One form, one
 *     posting type.
 *
 *  **Every money figure here is a server aggregate** (§A10, `reporting.ts`).
 *  The bucket totals, the outstanding total and the unallocated total all come
 *  from SQL over every open document in the caller's scope; nothing on this
 *  file sums a page of rows. The one arithmetic the client does is adding up
 *  the amounts the user is *typing* into the allocation form, which is not a
 *  report figure — and even that is checked against a transcription of the
 *  server's own rule, held to it by `app/tests/receivables-parity.test.ts`.
 *
 *  Without an API (`isLive` false) nothing is invented: each panel says which
 *  endpoint it needs and shows no figure.
 */

const BUCKET_LABEL: Record<AgingBucketKey, string> = {
  current: 'Not yet due',
  d1_30: '1–30 days overdue',
  d31_60: '31–60 days overdue',
  d61_90: '61–90 days overdue',
  d90_plus: 'Over 90 days overdue',
}

const sar = (halalas: number) => formatSar(halalas / 100)

const AGING_KEY = (side: string) => ['receivables-aging', side] as const
const QUEUE_KEY = ['payments-on-account'] as const
const TRANSFER_KEY = ['internal-transfers'] as const

function Refusal({ message }: { message: string | null }) {
  const { t } = usePreferences()
  if (!message) return null
  return (
    <Alert variant="warning" title={t('The server refused this action')}>
      {message}
    </Alert>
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

const SELECT_CLASS =
  'h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60'

/** The endpoint a panel needs, said plainly, when there is no API to ask. */
function NeedsApi({ endpoint, detail }: { endpoint: string; detail: string }) {
  const { t } = usePreferences()
  return (
    <Alert variant="info" title={t('This panel reads a server figure')}>
      <p className="m-0">{t(detail)}</p>
      <p className="m-0 mt-1 font-mono text-[11.5px]" dir="ltr">
        {endpoint}
      </p>
    </Alert>
  )
}

/* ------------------------------------------------------------------- aging */

/** The five buckets for one side, as the server computed them.
 *
 *  `side` is `receivable` or `payable`. The columns are the bucket list the
 *  **response** carries, not a constant in this file, so a server that ever
 *  reported a different vocabulary would render its own and not silently drop
 *  a column. */
export function AgingPanel({ side }: { side: 'receivable' | 'payable' }) {
  const { t } = usePreferences()
  const report = useQuery({
    queryKey: AGING_KEY(side),
    queryFn: () => receivables.aging({ side }),
    enabled: Boolean(receivablesApi) && isLive,
  })

  if (!receivablesApi || !isLive) {
    return (
      <NeedsApi
        endpoint="GET /accounting/reports/aging"
        detail="The aging buckets are computed by the server over every open document, not by adding up the rows on this page. This build has no API configured, so no figure is shown."
      />
    )
  }
  if (report.isError) {
    return <ErrorState description={receivablesFailureMessage(report.error, t('The aging report could not be read.'))} onRetry={() => void report.refetch()} />
  }
  const data = report.data
  const figures: AgingSideReport | null = data ? (side === 'payable' ? data.payable : data.receivable) : null
  if (!data || !figures) return null

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <KpiCard label={t('Outstanding')} value={figures.outstanding} icon="Wallet" bg={TONES.blue.bg} fg={TONES.blue.fg} mono />
        <KpiCard label={t('Overdue')} value={figures.overdue} icon="AlertTriangle" bg={TONES.orange.bg} fg={TONES.orange.fg} mono />
        <KpiCard label={t('Due in the next 7 days')} value={figures.dueNext7Days} icon="Calendar" bg={TONES.navy.bg} fg={TONES.navy.fg} mono />
        <KpiCard label={t('Open documents')} value={String(figures.openCount)} icon="FileText" bg={TONES.bright.bg} fg={TONES.bright.fg} />
      </div>
      <Card className="rounded-xl p-4">
        <p className="text-xs font-semibold text-heading">
          {t(side === 'payable' ? 'Aging of open bills' : 'Aging of open invoices')}{' '}
          <span className="font-normal text-muted" dir="ltr">
            ({data.asOf})
          </span>
        </p>
        <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-5">
          {data.buckets.map((key) => {
            const bucket = figures.buckets.find((b) => b.bucket === key)
            if (!bucket) return null
            return (
              <li key={key} className="rounded-lg bg-inset p-3">
                <p className="text-[11px] font-medium text-muted">{t(BUCKET_LABEL[key])}</p>
                <p className="mt-1 font-mono text-sm font-bold text-heading" dir="ltr">
                  {bucket.balance}
                </p>
                <p className="text-[11px] text-muted">
                  {bucket.count} {t('documents')}
                </p>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-[11px] text-muted">
          {t(
            'Every figure here is computed by the server over every open document, net of credit already applied — not by adding up the rows on this page.',
          )}
        </p>
      </Card>
    </div>
  )
}

/* ------------------------------------------------- money on account */

const STATE_LABEL: Record<ReceivedPayment['state'], string> = {
  unallocated: 'Nothing allocated',
  partially_allocated: 'Partly allocated',
  allocated: 'Fully allocated',
}

/** Money received from a customer, and what it has been applied to.
 *
 *  A payment may settle several invoices. The unallocated balance stays on the
 *  payment and is allocatable later, which is the whole reason the money is
 *  recorded before its destination is known. */
export function PaymentsOnAccountPanel() {
  const { t } = usePreferences()
  const [dialog, setDialog] = useState<{ kind: 'record' } | { kind: 'allocate'; payment: ReceivedPayment } | null>(null)
  const queue = useQuery({
    queryKey: QUEUE_KEY,
    queryFn: () => receivables.receivedPayments({ state: 'unallocated' }),
    enabled: Boolean(receivablesApi) && isLive,
  })

  const columns: Column<ReceivedPayment>[] = [
    { header: 'Received', cell: (p) => <span dir="ltr" className="text-muted">{p.paidOn}</span> },
    { header: 'Method', cell: (p) => t(p.method) },
    { header: 'Reference', cell: (p) => p.reference ?? '—', code: true },
    {
      header: 'Amount',
      cell: (p) => <span dir="ltr" className="font-mono font-medium text-heading">{p.amount}</span>,
      className: 'text-end',
    },
    {
      header: 'Not yet allocated',
      cell: (p) => <span dir="ltr" className="font-mono font-bold text-heading">{p.unallocated}</span>,
      className: 'text-end',
    },
    {
      header: 'State',
      cell: (p) => (
        <Badge
          background={p.state === 'allocated' ? 'var(--tint-blue)' : 'var(--tint-orange)'}
          color={p.state === 'allocated' ? 'var(--salis-blue)' : 'var(--salis-orange)'}
        >
          {t(STATE_LABEL[p.state])}
        </Badge>
      ),
    },
    {
      header: 'Allocate',
      cell: (p) => (
        <Button
          type="button"
          variant="subtle"
          size="sm"
          disabled={!receivablesWritable || p.unallocatedHalalas <= 0}
          onClick={() => setDialog({ kind: 'allocate', payment: p })}
          aria-label={t('Allocate this payment to invoices')}
        >
          {t('Allocate')}
        </Button>
      ),
      className: 'text-end',
    },
  ]

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-base font-bold text-heading">{t('Payments on account')}</h2>
        <Button
          type="button"
          size="md"
          disabled={!receivablesWritable}
          onClick={() => setDialog({ kind: 'record' })}
          aria-label={t('Record a payment received from a customer')}
        >
          {t('Record a payment')}
        </Button>
      </div>
      <p className="m-0 text-[12.5px] text-muted">
        {t(
          'Money received before it is decided which invoices it settles. One payment may settle several; whatever is left stays here and can be allocated later.',
        )}
      </p>

      {!receivablesApi || !isLive ? (
        <NeedsApi
          endpoint="GET /accounting/customer-payments"
          detail="Recording and allocating a payment moves the general ledger, so neither is pretended without a server. This build has no API configured."
        />
      ) : queue.isError ? (
        <ErrorState
          description={receivablesFailureMessage(queue.error, t('The payments on account could not be read.'))}
          onRetry={() => void queue.refetch()}
        />
      ) : (
        <>
          {queue.data ? (
            <div className="grid grid-cols-2 gap-3 md:gap-4">
              <KpiCard label={t('Not yet allocated')} value={queue.data.unallocated} icon="Wallet" bg={TONES.orange.bg} fg={TONES.orange.fg} mono />
              <KpiCard label={t('Payments waiting')} value={String(queue.data.openCount)} icon="Clock" bg={TONES.blue.bg} fg={TONES.blue.fg} />
            </div>
          ) : null}
          <DataTable
            caption="Payments received and not yet allocated"
            columns={columns}
            rows={queue.data?.rows ?? []}
            rowKey={(p) => p._id}
            empty={<EmptyState icon="Wallet" title={t('No payment is waiting to be allocated')} />}
            mobileCard={(p) => (
              <>
                <MobileCardHeader
                  title={p.reference ?? p.method}
                  trailing={
                    <Badge
                      background={p.state === 'allocated' ? 'var(--tint-blue)' : 'var(--tint-orange)'}
                      color={p.state === 'allocated' ? 'var(--salis-blue)' : 'var(--salis-orange)'}
                    >
                      {t(STATE_LABEL[p.state])}
                    </Badge>
                  }
                />
                <MobileCardRow label={t('Received')} value={p.paidOn} />
                <MobileCardRow label={t('Amount')}>
                  <span dir="ltr" className="font-semibold">{p.amount}</span>
                </MobileCardRow>
                <MobileCardRow label={t('Not yet allocated')}>
                  <span dir="ltr" className="font-semibold">{p.unallocated}</span>
                </MobileCardRow>
              </>
            )}
          />
        </>
      )}

      {dialog?.kind === 'record' ? <RecordPaymentDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'allocate' ? (
        <AllocateDialog payment={dialog.payment} onClose={() => setDialog(null)} />
      ) : null}
    </section>
  )
}

/** The outcome of one dialog's submit: a refusal to show, or a close. */
function useOutcome(onClose: () => void) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [refusal, setRefusal] = useState<string | null>(null)
  return {
    refusal,
    clear: () => setRefusal(null),
    async run(action: () => Promise<unknown>, success: string, fallback: string) {
      setRefusal(null)
      try {
        await action()
        await client.invalidateQueries({ queryKey: QUEUE_KEY })
        await client.invalidateQueries({ queryKey: AGING_KEY('receivable') })
        toast.show({ title: t(success) })
        onClose()
        return true
      } catch (error) {
        const message = receivablesFailureMessage(error, t(fallback))
        /* A refusal stays in the dialog so the user can correct it; anything
         * else is a toast, because retrying the same thing may work. */
        if (isRefusal(error)) setRefusal(message)
        else toast.show({ title: t(fallback), description: message, error: true })
        return false
      }
    },
  }
}

/** The invoices a payment can be allocated to: unsettled, issued, read live.
 *  Each row's balance is the server's own `balanceHalalas` for that invoice —
 *  one figure per row, never a total. */
function useOpenInvoices() {
  const invoices = useCollection('invoices', { pageSize: 200 })
  return useMemo(() => {
    const rows = (invoices.data ?? []) as unknown as readonly Record<string, unknown>[]
    return rows
      .filter((row) => {
        const status = String(row.status ?? '')
        return status === 'unpaid' || status === 'partial' || status === 'overdue'
      })
      .map((row) => ({
        id: String(row._id ?? ''),
        code: String(row.code ?? row.id ?? ''),
        customer: String(row.customerName ?? row.cust ?? ''),
        balanceHalalas: Number(row.balanceHalalas ?? 0),
      }))
      .filter((row) => row.id && row.balanceHalalas > 0)
  }, [invoices.data])
}

const PAYMENT_METHODS = ['Bank transfer', 'Cash', 'Cheque', 'Mada', 'Visa', 'Mastercard'] as const

function RecordPaymentDialog({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useOutcome(onClose)
  /* One key per opening of the dialog, reused by every retry of it. */
  const [key] = useState(() => newIdempotencyKey('cpay'))
  const [busy, setBusy] = useState(false)
  const customers = useCollection('customers', { pageSize: 200, sort: 'name:asc' })
  const [customerId, setCustomerId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<string>(PAYMENT_METHODS[0])
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')

  const amountHalalas = halalasOf(amount)
  const named =
    customerName.trim() ||
    (customers.data ?? []).find((c) => (c as { _id?: string })._id === customerId)?.name ||
    ''
  const valid = amountHalalas !== null && amountHalalas > 0 && named.trim().length > 0

  async function submit() {
    if (!valid || amountHalalas === null) return
    setBusy(true)
    try {
      await outcome.run(
        () =>
          receivables.recordPayment(
            {
              ...(customerId ? { customerId } : {}),
              customerName: named.trim(),
              amountHalalas,
              method,
              ...(reference.trim() ? { reference: reference.trim() } : {}),
              ...(note.trim() ? { note: note.trim() } : {}),
            },
            key,
          ),
        'The payment was recorded',
        'The payment was not recorded',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Wallet"
      title="Record a payment on account"
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Record the payment')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <p className="m-0 text-[12.5px] text-muted">
        {t(
          'The money is recorded now and held as a customer advance until it is allocated. Allocating it later settles invoices without recognising the cash twice.',
        )}
      </p>
      <Field id="cpay-customer" label={t('Customer')}>
        <Select
          id="cpay-customer"
          value={customerId}
          disabled={busy}
          onChange={(e) => setCustomerId(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="">{t('Not a recorded customer')}</option>
          {(customers.data ?? []).map((c) => {
            const row = c as { _id?: string; name?: string }
            return (
              <option key={row._id ?? row.name} value={row._id ?? ''}>
                {row.name}
              </option>
            )
          })}
        </Select>
      </Field>
      {customerId ? null : (
        <Field id="cpay-name" label={t('Who paid')}>
          <Input
            id="cpay-name"
            inputSize="md"
            value={customerName}
            disabled={busy}
            onChange={(e) => setCustomerName(e.target.value)}
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field id="cpay-amount" label={t('Amount')}>
          <Input
            id="cpay-amount"
            inputSize="md"
            dir="ltr"
            inputMode="decimal"
            value={amount}
            invalid={amount !== '' && (amountHalalas === null || amountHalalas <= 0)}
            disabled={busy}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field id="cpay-method" label={t('Method')}>
          <Select
            id="cpay-method"
            value={method}
            disabled={busy}
            onChange={(e) => setMethod(e.target.value)}
            className={SELECT_CLASS}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(m)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field id="cpay-reference" label={t('Reference')}>
        <Input
          id="cpay-reference"
          inputSize="md"
          dir="ltr"
          value={reference}
          disabled={busy}
          onChange={(e) => setReference(e.target.value)}
        />
      </Field>
      <Field id="cpay-note" label={t('Note')}>
        <Textarea id="cpay-note" rows={2} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Modal>
  )
}

function AllocateDialog({ payment, onClose }: { payment: ReceivedPayment; onClose: () => void }) {
  const { t } = usePreferences()
  const outcome = useOutcome(onClose)
  const [key] = useState(() => newIdempotencyKey('alloc'))
  const [busy, setBusy] = useState(false)
  const invoices = useOpenInvoices()
  const [typed, setTyped] = useState<Record<string, string>>({})

  const lines = useMemo(() => {
    const out: { invoiceId: string; amountHalalas: number }[] = []
    for (const [invoiceId, value] of Object.entries(typed)) {
      const halalas = halalasOf(value)
      if (halalas === null || halalas <= 0) continue
      out.push({ invoiceId, amountHalalas: halalas })
    }
    return out
  }, [typed])

  const malformed = Object.values(typed).some((value) => halalasOf(value) === null)
  /* The running total of what the user is typing — not a report figure, and
   * checked against a transcription of the server's own allocation rule. */
  const failure = malformed
    ? t('An amount must be a number, with at most two decimal places.')
    : lines.length === 0
      ? null
      : allocationFailure(
          {
            amountHalalas: payment.amountHalalas,
            allocatedHalalas: payment.allocatedHalalas,
            lines,
          },
          sar,
        )
  const askedHalalas = lines.reduce((sum, line) => sum + line.amountHalalas, 0)
  const valid = lines.length > 0 && !failure

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      await outcome.run(
        () => receivables.allocate(payment._id, { allocations: lines }, key),
        'The payment was allocated',
        'The payment was not allocated',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="FileText"
      title="Allocate this payment"
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Allocate')}
          </Button>
        </>
      }
    >
      <Refusal message={outcome.refusal} />
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-inset p-3">
          <p className="m-0 text-[11px] font-medium text-muted">{t('Not yet allocated')}</p>
          <p className="m-0 mt-1 font-mono text-sm font-bold text-heading" dir="ltr">
            {payment.unallocated}
          </p>
        </div>
        <div className="rounded-lg bg-inset p-3">
          <p className="m-0 text-[11px] font-medium text-muted">{t('Allocating now')}</p>
          <p className="m-0 mt-1 font-mono text-sm font-bold text-heading" dir="ltr">
            {sar(askedHalalas)}
          </p>
        </div>
      </div>
      {failure ? (
        <Alert variant="warning" title={t('This allocation would be refused')}>
          {failure}
        </Alert>
      ) : null}
      {invoices.length === 0 ? (
        <p className="m-0 text-[12.5px] text-muted">{t('This customer has no outstanding invoice to allocate to.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {invoices.map((invoice) => (
            <li key={invoice.id} className="flex flex-wrap items-end gap-3 rounded-lg bg-inset p-3">
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-[12.5px] font-semibold text-heading">{invoice.customer}</p>
                <p className="m-0 font-mono text-[11.5px] text-muted" dir="ltr">
                  {invoice.code} · {sar(invoice.balanceHalalas)}
                </p>
              </div>
              <div className="w-32">
                <label
                  htmlFor={`alloc-${invoice.id}`}
                  className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
                >
                  {t('Allocate')}
                </label>
                <Input
                  id={`alloc-${invoice.id}`}
                  inputSize="md"
                  dir="ltr"
                  inputMode="decimal"
                  value={typed[invoice.id] ?? ''}
                  disabled={busy}
                  aria-label={t('Amount to allocate to this invoice')}
                  invalid={halalasOf(typed[invoice.id] ?? '') === null}
                  onChange={(e) => setTyped((prev) => ({ ...prev, [invoice.id]: e.target.value }))}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

/* ------------------------------------------------------ internal transfers */

/** Cash to bank, bank to cash. One posting type, one form.
 *
 *  The accounts the picker offers are the ones the **server** reports from the
 *  live chart, so the form cannot offer one the server will refuse. A chart
 *  with only `1000 Cash & Bank` in the liquid-funds block has nowhere to
 *  transfer to, and the panel says so rather than showing a form that cannot
 *  be submitted — the chart of accounts became writable in Phase 1 precisely
 *  so an organization can open its own bank account. */
export function InternalTransferPanel() {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const list = useQuery({
    queryKey: TRANSFER_KEY,
    queryFn: () => receivables.internalTransfers(),
    enabled: Boolean(receivablesApi) && isLive,
  })

  const columns: Column<InternalTransferList['rows'][number]>[] = [
    { header: 'Transfer', cell: (r) => r.code, code: true },
    { header: 'Date', cell: (r) => <span dir="ltr" className="text-muted">{r.transferDate}</span> },
    { header: 'From', cell: (r) => r.fromAccountCode, code: true },
    { header: 'To', cell: (r) => r.toAccountCode, code: true },
    {
      header: 'Amount',
      cell: (r) => <span dir="ltr" className="font-mono font-medium text-heading">{r.amount}</span>,
      className: 'text-end',
    },
    { header: 'Reference', cell: (r) => r.reference ?? '—', code: true },
  ]

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-base font-bold text-heading">{t('Internal transfers')}</h2>
        <Button
          type="button"
          size="md"
          disabled={!receivablesWritable || (list.data?.accounts.length ?? 0) < 2}
          onClick={() => setOpen(true)}
          aria-label={t('Move money between cash and bank')}
        >
          {t('Move money')}
        </Button>
      </div>
      <p className="m-0 text-[12.5px] text-muted">
        {t('Money moving between the workshop’s own cash and bank accounts. One journal entry per transfer.')}
      </p>

      {!receivablesApi || !isLive ? (
        <NeedsApi
          endpoint="GET /accounting/internal-transfers"
          detail="A transfer posts a journal entry, so it is not pretended without a server. This build has no API configured."
        />
      ) : list.isError ? (
        <ErrorState
          description={receivablesFailureMessage(list.error, t('The transfers could not be read.'))}
          onRetry={() => void list.refetch()}
        />
      ) : (
        <>
          {list.data ? (
            <div className="grid grid-cols-2 gap-3 md:gap-4">
              <KpiCard label={t('Moved')} value={list.data.moved} icon="ArrowLeftRight" bg={TONES.blue.bg} fg={TONES.blue.fg} mono />
              <KpiCard label={t('Transfers')} value={String(list.data.count)} icon="FileText" bg={TONES.navy.bg} fg={TONES.navy.fg} />
            </div>
          ) : null}
          {list.data && list.data.accounts.length < 2 ? (
            <Alert variant="info" title={t('This chart has one cash account')}>
              {t(
                'A transfer moves money between two cash or bank accounts. Open a second one in the chart of accounts — a code from 1000 to 1099, class Assets — and it will appear here.',
              )}
            </Alert>
          ) : null}
          <DataTable
            caption="Internal transfers between cash and bank"
            columns={columns}
            rows={list.data?.rows ?? []}
            rowKey={(r) => r._id}
            empty={<EmptyState icon="ArrowLeftRight" title={t('No transfer has been recorded')} />}
            mobileCard={(r) => (
              <>
                <MobileCardHeader
                  title={r.code}
                  trailing={<span dir="ltr" className="font-mono text-sm font-bold text-heading">{r.amount}</span>}
                />
                <MobileCardRow label={t('Date')} value={r.transferDate} />
                <MobileCardRow label={t('From')}>
                  <span dir="ltr">{r.fromAccountCode}</span>
                </MobileCardRow>
                <MobileCardRow label={t('To')}>
                  <span dir="ltr">{r.toAccountCode}</span>
                </MobileCardRow>
              </>
            )}
          />
        </>
      )}

      {open && list.data ? (
        <TransferDialog accounts={list.data.accounts} onClose={() => setOpen(false)} />
      ) : null}
    </section>
  )
}

function TransferDialog({
  accounts,
  onClose,
}: {
  accounts: { code: string; name: string }[]
  onClose: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [key] = useState(() => newIdempotencyKey('xfer'))
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [from, setFrom] = useState(accounts[0]?.code ?? '')
  const [to, setTo] = useState(accounts[1]?.code ?? '')
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')

  const amountHalalas = halalasOf(amount)
  const valid = amountHalalas !== null && amountHalalas > 0 && from !== '' && to !== '' && from !== to

  async function submit() {
    if (!valid || amountHalalas === null) return
    setBusy(true)
    setRefusal(null)
    try {
      await receivables.transfer(
        {
          fromAccountCode: from,
          toAccountCode: to,
          amountHalalas,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
        },
        key,
      )
      await client.invalidateQueries({ queryKey: TRANSFER_KEY })
      toast.show({ title: t('The transfer was posted') })
      onClose()
    } catch (error) {
      const message = receivablesFailureMessage(error, t('The transfer was not posted'))
      if (isRefusal(error)) setRefusal(message)
      else toast.show({ title: t('The transfer was not posted'), description: message, error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="ArrowLeftRight"
      title="Move money between cash and bank"
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : 'Post the transfer')}
          </Button>
        </>
      }
    >
      <Refusal message={refusal} />
      <div className="grid grid-cols-2 gap-3">
        <Field id="xfer-from" label={t('From')}>
          <Select id="xfer-from" value={from} disabled={busy} onChange={(e) => setFrom(e.target.value)} className={SELECT_CLASS}>
            {accounts.map((a) => (
              <option key={a.code} value={a.code}>
                {a.code} — {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="xfer-to" label={t('To')}>
          <Select id="xfer-to" value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} className={SELECT_CLASS}>
            {accounts.map((a) => (
              <option key={a.code} value={a.code}>
                {a.code} — {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {from === to ? (
        <Alert variant="warning" title={t('Two different accounts')}>
          {t('Money cannot move to where it already is. Choose a different account on one side.')}
        </Alert>
      ) : null}
      <Field id="xfer-amount" label={t('Amount')}>
        <Input
          id="xfer-amount"
          inputSize="md"
          dir="ltr"
          inputMode="decimal"
          value={amount}
          invalid={amount !== '' && (amountHalalas === null || amountHalalas <= 0)}
          disabled={busy}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      <Field id="xfer-reference" label={t('Reference')}>
        <Input
          id="xfer-reference"
          inputSize="md"
          dir="ltr"
          value={reference}
          disabled={busy}
          onChange={(e) => setReference(e.target.value)}
        />
      </Field>
    </Modal>
  )
}

export type { ReceivedPaymentQueue }
