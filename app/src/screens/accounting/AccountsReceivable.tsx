import { useMemo, useState } from 'react'
import { formatSar } from '@/components/ui/Money'
import { KpiCard } from '@/components/ui/KpiCard'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import { useInvoicesSummary } from './useFinanceReports'
import { AgingPanel, PaymentsOnAccountPanel } from './ReceivablesPanels'
import { PAYMENT_TERM_LABEL, type PaymentTermKey } from './receivables-api'

/** Accounts Receivable — outstanding customer invoices, read live from
 *  `invoices`. This used to be six hand-written rows.
 *
 *  **Phase 2 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md adds the two things
 *  this screen could not say.** `AgingPanel` prints the five server-computed
 *  buckets from `GET /accounting/reports/aging` — the same five
 *  `AccountsPayable` has shown since pack S, from the same SQL — which is the
 *  current/overdue split the note below says the server could not give. And
 *  `PaymentsOnAccountPanel` is money received whose destination is not yet
 *  decided: one payment settling several invoices, with the unallocated
 *  balance visible and allocatable later. Both are server aggregates; the
 *  client sums nothing (§A10).
 *
 *  The original note still stands for what it was about: the KPI row below
 *  comes from `GET /invoices/summary`, which has no current/overdue split and
 *  does not pretend to. The split is in the aging panel, where the server
 *  computes it.
 *
 *  The API names its fields differently from the design-bundle fixture
 *  (`customerName`/`dueDate`/`code` vs. `cust`/`due`/`id`), so each row reads
 *  whichever shape is actually present rather than assuming one. The per-row
 *  amount is `invoiceMoney(row).balanceHalalas` — the server's own
 *  total-minus-paid for that invoice, not a figure this screen computes.
 *
 *  "Days overdue" is arithmetic on a single row's own `dueDate` against
 *  today, which is not a cross-row aggregate and is fine to compute here. A
 *  *total* over "current" vs. "overdue" invoices would be one, and there is
 *  no such split in `GET /invoices/summary` — the server's own `status`
 *  values are draft/issued/paid, never "overdue"; that word only ever
 *  existed in the old fixture. So the KPI row shows the real
 *  `outstandingHalalas` total plus the real per-status counts, and does not
 *  invent a current/overdue split. */

type InvoiceRow = RowOf<'invoices'> & {
  customerName?: string
  dueDate?: string
  code?: string
  status?: string
  /** One of the three stock terms, or null when the due date was entered
   *  directly (`drizzle/0149`). Absent on a fixture row. */
  paymentTerm?: string | null
}

/** The term beside the due date, or the honest answer when there is none: this
 *  invoice's due date was typed, not derived. Not a guess at a term — a null
 *  term is a fact about the row, and `PAYMENT_TERM_LABEL` is transcribed from
 *  the contract and held to it by `app/tests/receivables-parity.test.ts`. */
function paymentTermLabel(row: InvoiceRow): string {
  const term = row.paymentTerm
  if (!term || !(term in PAYMENT_TERM_LABEL)) return 'Entered directly'
  return PAYMENT_TERM_LABEL[term as PaymentTermKey]
}

function customerNameOf(row: InvoiceRow): string {
  return row.customerName ?? row.cust ?? ''
}

function dueDateOf(row: InvoiceRow): string {
  return row.dueDate ?? row.due ?? ''
}

function invoiceCodeOf(row: InvoiceRow): string {
  return row.code ?? row.id ?? ''
}

function daysOverdue(dueDate: string): number {
  if (!dueDate) return 0
  const due = Date.parse(dueDate)
  if (Number.isNaN(due)) return 0
  return Math.max(0, Math.floor((Date.now() - due) / 86_400_000))
}

export function AccountsReceivable() {
  const { t } = usePreferences()
  const { data: invoices = [], isLoading, isError, error, refetch } = useCollection('invoices')
  const summary = useInvoicesSummary({})
  const [filter, setFilter] = useState<'all' | 'current' | 'overdue'>('all')

  const rows = useMemo(
    () =>
      (invoices as readonly InvoiceRow[])
        .filter((r) => r.status !== 'paid')
        .map((r) => {
          const overdue = daysOverdue(dueDateOf(r))
          return {
            customer: customerNameOf(r),
            invoice: invoiceCodeOf(r),
            amountHalalas: invoiceMoney(r).balanceHalalas,
            dueDate: dueDateOf(r),
            paymentTerm: paymentTermLabel(r),
            daysOverdue: overdue,
            status: overdue > 0 ? t('Overdue') : t('Current'),
          }
        }),
    [invoices, t],
  )

  const filtered = filter === 'overdue' ? rows.filter((r) => r.daysOverdue > 0) : filter === 'current' ? rows.filter((r) => r.daysOverdue === 0) : rows

  const s = summary.data
  const kpis = [
    { label: t('Total Outstanding'), value: s ? formatSar(fromHalalas(s.outstandingHalalas)) : '—', icon: 'DollarSign', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Total Invoiced'), value: s ? formatSar(fromHalalas(s.invoicedHalalas)) : '—', icon: 'FileText', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
    { label: t('Collected'), value: s ? formatSar(fromHalalas(s.paidHalalas)) : '—', icon: 'CheckCircle', bg: 'var(--tint-navy)', fg: 'var(--text-heading)' },
    { label: t('Open Invoices'), value: String(rows.length), icon: 'Clock', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  ]

  const columns: Column<(typeof rows)[number]>[] = [
    { header: 'Customer', cell: (r) => <span className="font-medium text-heading">{r.customer}</span> },
    { header: 'Invoice', cell: (r) => r.invoice, code: true },
    { header: 'Amount', cell: (r) => <span dir="ltr" className="font-mono font-medium text-heading">{formatSar(fromHalalas(r.amountHalalas))}</span>, className: 'text-end' },
    { header: 'Due Date', cell: (r) => <span dir="ltr" className="text-muted">{t(r.dueDate)}</span> },
    { header: 'Terms', cell: (r) => <span className="text-muted">{t(r.paymentTerm)}</span> },
    { header: 'Days Overdue', cell: (r) => <span className="font-mono text-heading">{r.daysOverdue || '—'}</span>, className: 'text-end' },
    { header: 'Status', cell: (r) => (
      <Badge background={r.daysOverdue > 0 ? 'var(--tint-orange)' : 'var(--tint-blue)'}
        color={r.daysOverdue > 0 ? 'var(--salis-orange)' : 'var(--salis-blue)'}>{t(r.status)}</Badge>
    ) },
  ]

  if (isLoading) return <Loading label={t('Loading receivables…')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ArrowDownRight" title={t('Accounts Receivable')} subtitle={t('Accounting')} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} mono />
        ))}
      </div>

      <AgingPanel side="receivable" />

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-heading">{t('Outstanding Invoices')}</h2>
        <ChipGroup label={t('Status')}>
          {(['all', 'current', 'overdue'] as const).map((f) => (
            <Chip
              key={f}
              label={t(f === 'all' ? 'All' : f === 'current' ? 'Current' : 'Overdue')}
              selected={filter === f}
              onToggle={() => setFilter(f)}
            />
          ))}
        </ChipGroup>
      </div>

      <DataTable
        caption="Outstanding receivable invoices"
        columns={columns}
        rows={filtered}
        rowKey={(r) => r.invoice}
        mobileCard={(r) => (
          <>
            <MobileCardHeader
              title={r.customer}
              trailing={
                <Badge background={r.daysOverdue > 0 ? 'var(--tint-orange)' : 'var(--tint-blue)'}
                  color={r.daysOverdue > 0 ? 'var(--salis-orange)' : 'var(--salis-blue)'}>{t(r.status)}</Badge>
              }
            />
            <MobileCardRow label={t('Invoice')}><span dir="ltr">{r.invoice}</span></MobileCardRow>
            <MobileCardRow label={t('Amount')}><span dir="ltr" className="font-semibold">{formatSar(fromHalalas(r.amountHalalas))}</span></MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="FileText" title={t('No outstanding invoices')} />}
      />

      <PaymentsOnAccountPanel />
    </div>
  )
}
