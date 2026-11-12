import { useMemo, useState, type FormEvent } from 'react'
import type { SupplierInvoiceView, SupplierPaymentMethod, SupplierPaymentView, SupplierReceivableView, SupplierStatementView } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { FilterChips } from '@/components/ui/Tabs'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerEmpty, PartnerLoading } from '@/components/partner/PartnerStates'
import { supplierApi } from '@/data/repository/apis-partner'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { SupplierBoundary, halalasFromInput, inputFromHalalas, useFailureText, useSupplierGrants, useSupplierQuery } from './shared'

/** Invoices, payouts and statements - SUPFinance (module `partnersupplier`,
 *  screen `Partner-Supplier-Finance`).
 *
 *  What workshops owe the supplier and what they have paid. The invoice is the
 *  supplier's document about a delivered order; a payment is money the
 *  supplier records as received. Nothing here moves money or talks to a bank,
 *  and sending an invoice to the tax authority is a real action that the
 *  server refuses until that connection exists: the page shows the server's
 *  wording and the invoice stays «not submitted».
 *
 *  The board also draws a returns tab. Returns are not in this build: there is
 *  no returns record on either side of the link to read or write. */

type Tab = 'invoices' | 'payments' | 'statement'

const STATUS_LABEL: Record<SupplierInvoiceView['status'], string> = {
  draft: 'Draft',
  issued: 'Issued',
  partially_paid: 'Partly paid',
  paid: 'Paid',
  void: 'Void',
}

const STATUS_TONE: Record<SupplierInvoiceView['status'], StatusTone> = {
  draft: 'neutral',
  issued: 'progress',
  partially_paid: 'progress',
  paid: 'done',
  void: 'neutral',
}

const METHOD_LABEL: Record<SupplierPaymentMethod, string> = {
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  mada: 'Mada',
  cheque: 'Cheque',
}

type Dialog =
  | { kind: 'pay'; invoice: SupplierInvoiceView }
  | { kind: 'void'; invoice: SupplierInvoiceView }
  | null

export function SupplierFinance() {
  const { t, language } = usePreferences()
  const toast = useToast()
  const failureText = useFailureText()
  const { can, isDriver } = useSupplierGrants()
  const [tab, setTab] = useState<Tab>('invoices')
  const query = useSupplierQuery((api) => api.finance(), 'finance')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [authorityNotice, setAuthorityNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const mayWrite = can('e') && !isDriver
  const options = [
    { id: 'invoices', label: 'Invoices' },
    { id: 'payments', label: 'Payments' },
    ...(can('x') ? [{ id: 'statement', label: 'Statements' }] : []),
  ]

  async function submitToAuthority(invoice: SupplierInvoiceView) {
    setBusyId(invoice.id)
    setAuthorityNotice(null)
    try {
      await supplierApi?.submitInvoiceToAuthority(invoice.id)
      toast.show({ title: t('Invoice submitted') })
      await query.reload()
    } catch (cause) {
      // The refusal carries its reason in both languages; show it where the
      // person is looking, not in a toast that leaves.
      setAuthorityNotice(failureText(cause))
    } finally {
      setBusyId(null)
    }
  }

  const invoiceActions = (invoice: SupplierInvoiceView) => (
    <span className="flex flex-wrap gap-2">
      {mayWrite && invoice.outstandingHalalas > 0 ? (
        <Button size="sm" onClick={() => setDialog({ kind: 'pay', invoice })}>
          {t('Record payment')}
        </Button>
      ) : null}
      {can('a') && invoice.status !== 'void' && invoice.status !== 'draft' && invoice.zatcaStatus === 'not_submitted' ? (
        <Button size="sm" variant="outline" loading={busyId === invoice.id} onClick={() => void submitToAuthority(invoice)}>
          {t('Send to the tax authority')}
        </Button>
      ) : null}
      {can('d') && invoice.status !== 'void' && invoice.paidHalalas === 0 ? (
        <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: 'void', invoice })}>
          {t('Void')}
        </Button>
      ) : null}
    </span>
  )

  const invoiceColumns: Column<SupplierInvoiceView>[] = [
    {
      header: 'Invoice',
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-mono font-semibold text-heading" dir="ltr">
            {row.number}
          </span>
          <span className="text-xs text-muted">
            {row.workshopName} · <span dir="ltr">{row.purchaseOrderCode}</span>
          </span>
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (row) => (
        <span className="flex flex-col gap-1">
          <StatusChip tone={row.overdue ? 'attention' : STATUS_TONE[row.status]}>
            {row.overdue ? t('Overdue') : t(STATUS_LABEL[row.status])}
          </StatusChip>
          {row.zatcaStatus === 'not_submitted' || row.status === 'void' ? null : (
            <span className="text-xs text-muted">{t('Submitted to the tax authority')}</span>
          )}
        </span>
      ),
    },
    { header: 'Due', cell: (row) => (row.dueDate ? formatDate(row.dueDate, language) : '') },
    { header: 'Total', cell: (row) => <Money halalas={row.totalHalalas} />, align: 'end' },
    { header: 'Balance', cell: (row) => <Money halalas={row.outstandingHalalas} />, align: 'end' },
    { header: 'Action', cell: invoiceActions },
  ]

  const paymentColumns: Column<SupplierPaymentView>[] = [
    { header: 'Received', cell: (row) => formatDate(row.receivedOn, language) },
    { header: 'Workshop', cell: (row) => row.workshopName },
    {
      header: 'Invoice',
      cell: (row) => (
        <span className="font-mono" dir="ltr">
          {row.invoiceNumber}
        </span>
      ),
    },
    { header: 'Method', cell: (row) => t(METHOD_LABEL[row.method]) },
    { header: 'Amount', cell: (row) => <Money halalas={row.amountHalalas} />, align: 'end' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('Invoices and payments')}
        titleEn="Invoices and payments"
        subtitle={t('What workshops owe you, what they have paid, and a statement for each.')}
      />

      <SupplierBoundary query={query} loading={<PartnerLoading />}>
        {(data) => {
          const owed = data.receivables.reduce((sum, r) => sum + r.outstandingHalalas, 0)
          const overdue = data.receivables.reduce((sum, r) => sum + r.overdueHalalas, 0)
          return (
            <>
              <section aria-label={t('Summary')} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <KpiCard label={t('Owed to you')} labelEn="Owed to you" value={<Money halalas={owed} />} icon="Receipt" />
                <KpiCard
                  label={t('Overdue')}
                  labelEn="Overdue"
                  value={<Money halalas={overdue} />}
                  tone={overdue > 0 ? 'attention' : 'default'}
                  icon="Clock"
                />
                <KpiCard label={t('Received this month')} labelEn="Received this month" value={<Money halalas={data.receivedThisMonthHalalas} />} icon="Wallet" />
              </section>

              {authorityNotice ? (
                <Alert variant="warning" title={authorityNotice}>
                  {null}
                </Alert>
              ) : null}

              <FilterChips label="Finance view" options={options} value={tab} onChange={(id) => setTab(id as Tab)} />

              {tab === 'invoices' ? (
                <>
                  {data.receivables.length > 0 ? <Receivables rows={data.receivables} onStatement={can('x') ? () => setTab('statement') : undefined} /> : null}
                  <Card padded className="flex flex-col gap-4">
                    {data.invoices.length === 0 ? (
                      <PartnerEmpty
                        icon="Receipt"
                        title={t('No invoices yet')}
                        description={t('Once an order is delivered, issue its invoice from the orders page.')}
                        action={{ label: t('Go to orders'), to: '/partner/supplier/orders' }}
                      />
                    ) : (
                      <DataTable
                        caption="Invoices"
                        columns={invoiceColumns}
                        rows={data.invoices}
                        rowKey={(row) => row.id}
                        mobileCard={(row) => (
                          <div className="flex flex-col gap-2">
                            <div className="flex items-start justify-between gap-2">
                              <span className="flex flex-col">
                                <span className="font-mono font-semibold text-heading" dir="ltr">
                                  {row.number}
                                </span>
                                <span className="text-xs text-muted">{row.workshopName}</span>
                              </span>
                              <StatusChip tone={row.overdue ? 'attention' : STATUS_TONE[row.status]}>
                                {row.overdue ? t('Overdue') : t(STATUS_LABEL[row.status])}
                              </StatusChip>
                            </div>
                            <Money halalas={row.outstandingHalalas} />
                            {invoiceActions(row)}
                          </div>
                        )}
                      />
                    )}
                  </Card>
                </>
              ) : null}

              {tab === 'payments' ? (
                <Card padded className="flex flex-col gap-4">
                  {data.payments.length === 0 ? (
                    <PartnerEmpty icon="Wallet" title={t('No payments recorded')} description={t('Payments you record against an invoice appear here.')} />
                  ) : (
                    <DataTable
                      caption="Payments"
                      columns={paymentColumns}
                      rows={data.payments}
                      rowKey={(row) => row.id}
                      mobileCard={(row) => (
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex flex-col">
                            <span className="font-semibold text-heading">{row.workshopName}</span>
                            <span className="text-xs text-muted">{formatDate(row.receivedOn, language)}</span>
                          </span>
                          <Money halalas={row.amountHalalas} />
                        </div>
                      )}
                    />
                  )}
                </Card>
              ) : null}

              {tab === 'statement' && can('x') ? <Statement workshops={workshopsOf(data.receivables, data.invoices)} /> : null}
            </>
          )
        }}
      </SupplierBoundary>

      {dialog?.kind === 'pay' ? (
        <PaymentModal
          invoice={dialog.invoice}
          failureText={failureText}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            setDialog(null)
            toast.show({ title: t('Payment recorded') })
            await query.reload()
          }}
        />
      ) : null}
      {dialog?.kind === 'void' ? (
        <VoidModal
          invoice={dialog.invoice}
          failureText={failureText}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            setDialog(null)
            toast.show({ title: t('Invoice voided') })
            await query.reload()
          }}
        />
      ) : null}
    </div>
  )
}

function workshopsOf(receivables: SupplierReceivableView[], invoices: SupplierInvoiceView[]): Array<{ id: string; name: string }> {
  const map = new Map<string, string>()
  for (const r of receivables) map.set(r.workshopId, r.workshopName)
  for (const i of invoices) map.set(i.workshopId, i.workshopName)
  return [...map].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}

function Receivables({ rows, onStatement }: { rows: SupplierReceivableView[]; onStatement?: () => void }) {
  const { t, language } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-3">
      <CardHeader icon="Building2" title={t('Who owes you')} />
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.workshopId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
            <span className="flex flex-col">
              <span className="font-semibold text-heading">{r.workshopName}</span>
              <span className="text-xs text-muted">
                {r.invoiceCount} {t('invoices')}
                {r.oldestDueDate ? ` · ${t('oldest due')} ${formatDate(r.oldestDueDate, language)}` : ''}
              </span>
            </span>
            <span className="flex items-center gap-3">
              {r.overdueHalalas > 0 ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
              <Money halalas={r.outstandingHalalas} />
              {onStatement ? (
                <Button size="sm" variant="outline" onClick={onStatement}>
                  {t('Statement')}
                </Button>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Statement({ workshops }: { workshops: Array<{ id: string; name: string }> }) {
  const { t, language } = usePreferences()
  const [workshopId, setWorkshopId] = useState(workshops[0]?.id ?? '')
  const query = useSupplierQuery<SupplierStatementView | null>((api) => (workshopId ? api.statement(workshopId) : Promise.resolve(null)), workshopId)

  if (workshops.length === 0) {
    return (
      <Card padded>
        <PartnerEmpty icon="FileText" title={t('No statements yet')} description={t('A statement appears once you have invoiced a workshop.')} />
      </Card>
    )
  }

  const columns: Column<SupplierStatementView['entries'][number]>[] = [
    { header: 'Date', cell: (row) => formatDate(row.date, language) },
    {
      header: 'Reference',
      cell: (row) => (
        <span dir="ltr" className="font-mono">
          {row.reference}
        </span>
      ),
    },
    { header: 'Type', cell: (row) => (row.kind === 'invoice' ? t('Invoice') : t('Payment')) },
    { header: 'Invoiced', cell: (row) => (row.debitHalalas ? <Money halalas={row.debitHalalas} /> : ''), align: 'end' },
    { header: 'Paid', cell: (row) => (row.creditHalalas ? <Money halalas={row.creditHalalas} /> : ''), align: 'end' },
    { header: 'Balance', cell: (row) => <Money halalas={row.balanceHalalas} />, align: 'end' },
  ]

  return (
    <Card padded className="flex flex-col gap-4">
      <PartnerField label={t('Workshop')}>
        {(props) => (
          <Select {...props} value={workshopId} onChange={(e) => setWorkshopId(e.target.value)}>
            {workshops.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        )}
      </PartnerField>
      <SupplierBoundary query={query} loading={<PartnerLoading />}>
        {(statement) =>
          !statement || statement.entries.length === 0 ? (
            <PartnerEmpty icon="FileText" title={t('Nothing to show for this workshop')} description={t('Issued invoices and payments appear here.')} />
          ) : (
            <>
              <DataTable
                caption="Statement"
                columns={columns}
                rows={statement.entries}
                rowKey={(row, index) => `${row.kind}-${row.reference}-${index}`}
                mobileCard={(row) => (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex flex-col">
                      <span className="font-mono" dir="ltr">
                        {row.reference}
                      </span>
                      <span className="text-xs text-muted">{formatDate(row.date, language)}</span>
                    </span>
                    <Money halalas={row.balanceHalalas} />
                  </div>
                )}
              />
              <p className="flex items-center justify-between gap-2 border-t border-border pt-3 font-semibold text-heading">
                <span>{t('Closing balance')}</span>
                <Money halalas={statement.closingBalanceHalalas} />
              </p>
            </>
          )
        }
      </SupplierBoundary>
    </Card>
  )
}

function PaymentModal({
  invoice,
  onClose,
  onSaved,
  failureText,
}: {
  invoice: SupplierInvoiceView
  onClose: () => void
  onSaved: () => Promise<void>
  failureText: (cause: unknown) => string
}) {
  const { t } = usePreferences()
  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const [amount, setAmount] = useState(inputFromHalalas(invoice.outstandingHalalas))
  const [receivedOn, setReceivedOn] = useState(today)
  const [method, setMethod] = useState<SupplierPaymentMethod>('bank_transfer')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const halalas = halalasFromInput(amount)
    if (halalas === null || halalas <= 0) {
      setError(t('Enter the amount in riyals.'))
      return
    }
    if (halalas > invoice.outstandingHalalas) {
      setError(t('That is more than the invoice still owes.'))
      return
    }
    setBusy(true)
    try {
      await supplierApi?.recordPayment(invoice.id, { amountHalalas: halalas, receivedOn, method, ...(reference.trim() ? { reference: reference.trim() } : {}) })
      await onSaved()
    } catch (cause) {
      setError(failureText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Record a payment"
      subject={invoice.number}
      description={invoice.workshopName}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="supplier-payment-form" loading={busy}>
            {t('Record payment')}
          </Button>
        </>
      }
    >
      <form id="supplier-payment-form" onSubmit={submit} className="grid grid-cols-2 gap-3" noValidate>
        <PartnerField label={t('Amount (SAR)')}>
          {(props) => <Input {...props} dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Received on')}>
          {(props) => <Input {...props} type="date" dir="ltr" max={today} value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Method')}>
          {(props) => (
            <Select {...props} value={method} onChange={(e) => setMethod(e.target.value as SupplierPaymentMethod)}>
              {(Object.keys(METHOD_LABEL) as SupplierPaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {t(METHOD_LABEL[m])}
                </option>
              ))}
            </Select>
          )}
        </PartnerField>
        <PartnerField label={t('Reference')}>
          {(props) => <Input {...props} dir="ltr" maxLength={64} value={reference} onChange={(e) => setReference(e.target.value)} />}
        </PartnerField>
        {error ? (
          <div className="col-span-2">
            <Alert variant="warning" title={error}>
              {null}
            </Alert>
          </div>
        ) : null}
      </form>
    </Modal>
  )
}

function VoidModal({
  invoice,
  onClose,
  onSaved,
  failureText,
}: {
  invoice: SupplierInvoiceView
  onClose: () => void
  onSaved: () => Promise<void>
  failureText: (cause: unknown) => string
}) {
  const { t } = usePreferences()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!reason.trim()) {
      setError(t('Say why you are voiding it.'))
      return
    }
    setBusy(true)
    try {
      await supplierApi?.voidInvoice(invoice.id, reason.trim())
      await onSaved()
    } catch (cause) {
      setError(failureText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Void this invoice"
      subject={invoice.number}
      description={invoice.workshopName}
      destructive
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="supplier-void-form" variant="destructive" loading={busy}>
            {t('Void')}
          </Button>
        </>
      }
    >
      <form id="supplier-void-form" onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <PartnerField label={t('Reason')} error={error}>
          {(props) => <Textarea {...props} rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </PartnerField>
      </form>
    </Modal>
  )
}
