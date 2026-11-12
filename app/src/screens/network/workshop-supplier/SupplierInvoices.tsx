import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import {
  workshopSupplierApi,
  type WorkshopInvoiceFilter,
  type WorkshopSupplierInvoiceView,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AccessGate, INVOICE_STATUS, MATCH, useDay, useFailureText, useSupplierName } from './shared'

/** Supplier invoices · فواتير الموردين الشركاء.
 *
 *  The invoices partner suppliers have issued for this workshop's purchase
 *  orders (a supplier's drafts are never shown), each with how it compares with
 *  what has actually been received against the order: matches the receipt,
 *  billed above or below it, or nothing received yet. Read from
 *  `GET /procurement/supplier-invoices`. Nothing here posts to the ledger; the
 *  workshop records the bill in Accounts Payable once the invoice is checked. */
export function WorkshopSupplierInvoices() {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const nameOf = useSupplierName()
  const day = useDay()
  const failureText = useFailureText()
  const [filter, setFilter] = useState<WorkshopInvoiceFilter>('all')
  useMobileAppBar({ title: t('Supplier invoices') })
  const query = useQuery({
    queryKey: ['workshop-supplier-invoices', filter],
    queryFn: () => workshopSupplierApi!.invoices(filter),
    enabled: Boolean(workshopSupplierApi) && can('procurement', 'v'),
  })

  const data = query.data
  const to = (i: WorkshopSupplierInvoiceView) => `/supplier-invoice?id=${encodeURIComponent(i.id)}`
  const matchChip = (i: WorkshopSupplierInvoiceView) => <StatusChip tone={MATCH[i.match].tone}>{t(MATCH[i.match].label)}</StatusChip>
  const statusChip = (i: WorkshopSupplierInvoiceView) => (
    <span className="inline-flex items-center gap-1">
      <StatusChip tone={INVOICE_STATUS[i.status].tone}>{t(INVOICE_STATUS[i.status].label)}</StatusChip>
      {i.overdue ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
    </span>
  )

  const columns: Column<WorkshopSupplierInvoiceView>[] = [
    { header: 'Invoice', kind: 'id', cell: (i) => i.number, to },
    { header: 'Supplier', cell: (i) => nameOf(i) },
    { header: 'Purchase order', kind: 'id', cell: (i) => i.purchaseOrderCode, to: (i) => `/goods-receipt/${encodeURIComponent(i.purchaseOrderCode)}` },
    { header: 'Match', cell: matchChip },
    { header: 'Due', sortKey: 'due', sortValue: (i) => i.dueDate ?? '', cell: (i) => day(i.dueDate) },
    { header: 'Status', cell: statusChip },
    { header: 'Total', kind: 'money', sortKey: 'total', sortValue: (i) => i.totalHalalas, cell: (i) => <Money halalas={i.totalHalalas} /> },
    { header: 'Outstanding', kind: 'money', sortKey: 'outstanding', sortValue: (i) => i.outstandingHalalas, cell: (i) => <Money halalas={i.outstandingHalalas} /> },
  ]

  return (
    <>
      <PageHeader title="Supplier invoices" titleEn="Supplier invoices" subtitle="Invoices from partner suppliers, checked against what you received" />
      <AccessGate api={workshopSupplierApi} allowed={can('procurement', 'v')}>
        {query.isLoading ? (
          <Card>
            <Loading label={t('Loading the supplier invoices…')} />
          </Card>
        ) : query.isError ? (
          <Card padded>
            <ErrorState title={t("Couldn't load the supplier invoices")} description={failureText(query.error)} onRetry={() => void query.refetch()} />
          </Card>
        ) : data ? (
          <>
            <div className="grid grid-cols-2 gap-3 desktop:grid-cols-3">
              <KpiCard
                label={t('To review')}
                labelEn="To review"
                value={data.counts.to_review}
                context={t('Unpaid and not matching the receipt')}
                tone={data.counts.to_review > 0 ? 'attention' : 'default'}
              />
              <KpiCard label={t('Unpaid')} labelEn="Unpaid" value={data.counts.unpaid} context={t('Issued or part paid')} />
              <KpiCard label={t('Paid')} labelEn="Paid" value={data.counts.paid} context={t('Settled by the supplier')} />
            </div>
            <Card padded className="flex flex-col gap-4">
              <FilterChips
                label="Filter invoices"
                value={filter}
                onChange={(id) => setFilter(id as WorkshopInvoiceFilter)}
                options={[
                  { id: 'all', label: 'All', count: data.counts.all },
                  { id: 'to_review', label: 'To review', count: data.counts.to_review },
                  { id: 'unpaid', label: 'Unpaid', count: data.counts.unpaid },
                  { id: 'paid', label: 'Paid', count: data.counts.paid },
                ]}
              />
              <DataTable
                caption="Invoices from partner suppliers"
                columns={columns}
                rows={data.invoices}
                rowKey={(i) => i.id}
                onRowClick={(i) => navigate(to(i))}
                minWidth={980}
                empty={
                  <EmptyState
                    icon="Receipt"
                    title="No supplier invoices"
                    description="Invoices your partner suppliers issue for your purchase orders appear here."
                  />
                }
                mobileCard={(i) => (
                  <>
                    <MobileCardHeader title={i.number} trailing={statusChip(i)} />
                    <MobileCardRow label="Supplier">{nameOf(i)}</MobileCardRow>
                    <MobileCardRow label="Match">{matchChip(i)}</MobileCardRow>
                    <MobileCardRow label="Outstanding">
                      <Money halalas={i.outstandingHalalas} />
                    </MobileCardRow>
                  </>
                )}
              />
            </Card>
          </>
        ) : null}
      </AccessGate>
    </>
  )
}
