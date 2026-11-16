// Design: project/workshop-flow/Receivables.dc.html
// Design (phone): project/workshop-flow/Receivables.Mobile.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { formatSar } from '@/components/ui/Money'
import { KpiCard } from '@/components/ui/KpiCard'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { StatusChip } from '@/components/ui/StatusChip'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { BillingPhoneFrame } from '@/screens/finance/billing-phone-parts'
import { useCollection, type RowOf } from '@/data/useCollection'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import type { AgingBucket } from '@contract'
import { useAging, useInvoicesSummary } from './useFinanceReports'
import { AgingBoard, CustomerBalances } from './AccountsReceivable-parts'

/** Accounts Receivable — outstanding customer invoices, read live from
 *  `invoices`. This used to be six hand-written rows.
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
 *  invent a current/overdue split.
 *
 *  The aging below it (finance F2-09) is the cross-row answer the summary
 *  could not give: `GET /accounting/reports/aging` buckets every open invoice
 *  in SQL and splits it by customer, as of the server's own calendar date. The
 *  per-row "days overdue" column stays — it is one row's own arithmetic — but
 *  the totals are the server's. */

type InvoiceRow = RowOf<'invoices'> & {
  customerName?: string
  dueDate?: string
  code?: string
  status?: string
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
  const isMobile = useIsMobile()
  const { data: invoices = [], isLoading, isError, error, refetch } = useCollection('invoices')
  const summary = useInvoicesSummary({})
  const aging = useAging({ side: 'receivable' })
  const [bucket, setBucket] = useState<AgingBucket | ''>('')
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
    { header: 'Days Overdue', cell: (r) => <span className="font-mono text-heading">{r.daysOverdue || '—'}</span>, className: 'text-end' },
    { header: 'Status', cell: (r) => (
      <StatusChip tone={r.daysOverdue > 0 ? 'attention' : 'progress'}>{t(r.status)}</StatusChip>
    ) },
  ]

  /* `/accounts-receivable` is in `OWNS_MOBILE_CHROME` (Receivables.Mobile): the
   * phone gets the screen's own sub-header and one scroller. */
  const phone = (body: ReactNode) => (
    <BillingPhoneFrame
      backTo="/invoices"
      title="Receivables"
      subtitle={s ? <span dir="ltr">{formatSar(fromHalalas(s.outstandingHalalas))}</span> : undefined}
    >
      {body}
    </BillingPhoneFrame>
  )

  if (isLoading) return isMobile ? phone(<Loading label={t('Loading receivables…')} />) : <Loading label={t('Loading receivables…')} />
  if (isError) {
    const failed = <ErrorState description={error?.message} onRetry={() => void refetch()} />
    return isMobile ? phone(failed) : failed
  }

  const page = (
    <>
      {isMobile ? null : <PageHeader title="Receivables" titleEn="Receivables" subtitle="Who owes the garage, and for how long" breadcrumb={[{ label: 'Invoices', to: '/invoices' }, { label: 'Receivables' }]}>
        <div className="flex flex-col items-end">
          <span className="text-sm text-muted">{t('Total outstanding')}</span>
          <span className="font-mono text-[28px] font-semibold text-heading">
            {s ? formatSar(fromHalalas(s.outstandingHalalas)) : '—'}
          </span>
        </div>
      </PageHeader>}

      <AgingBoard aging={aging} selected={bucket} onSelect={setBucket} />
      {/* Only once there is a report: while it loads or after it fails, AgingBoard
        * says so, and an absent report must not read as nothing owed. */}
      {aging.data ? <CustomerBalances report={aging.data} selected={bucket} /> : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} mono />
        ))}
      </div>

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
                <StatusChip tone={r.daysOverdue > 0 ? 'attention' : 'progress'}>{t(r.status)}</StatusChip>
              }
            />
            <MobileCardRow label={t('Invoice')}><span dir="ltr">{r.invoice}</span></MobileCardRow>
            <MobileCardRow label={t('Amount')}><span dir="ltr" className="font-semibold">{formatSar(fromHalalas(r.amountHalalas))}</span></MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="FileText" title={t('No outstanding invoices')} />}
      />
    </>
  )

  if (isMobile) return phone(page)
  return <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">{page}</div>
}
