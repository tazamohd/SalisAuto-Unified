import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { BackLink } from '@/components/ui/BackLink'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { workshopSupplierApi, type WorkshopSupplierInvoiceDetail } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AccessGate, INVOICE_STATUS, MATCH, METHOD_LABEL, StageChip, useDay, useFailureText, useSupplierName } from './shared'

type Line = WorkshopSupplierInvoiceDetail['lines'][number]
type Payment = WorkshopSupplierInvoiceDetail['payments'][number]

/** One supplier invoice · فاتورة مورد.
 *
 *  Three-way view: the invoice, the purchase order it bills (line by line, with
 *  what has been received of each) and the supplier's delivery record. The match
 *  line compares the invoice's pre-VAT amount with the value received; it is the
 *  server's figure. The tax-authority status is whatever the supplier's own
 *  e-invoicing port recorded; this screen never submits anything. Opened as
 *  `/supplier-invoice?id=…`; read from `GET /procurement/supplier-invoices/:id`. */
export function WorkshopSupplierInvoice() {
  const { t } = usePreferences()
  const { can } = useSession()
  const failureText = useFailureText()
  const [params] = useSearchParams()
  const id = params.get('id') ?? ''
  useMobileAppBar({ title: t('Supplier invoice') })
  const query = useQuery({
    queryKey: ['workshop-supplier-invoice', id],
    queryFn: () => workshopSupplierApi!.invoice(id),
    enabled: Boolean(workshopSupplierApi) && Boolean(id) && can('procurement', 'v'),
  })

  return (
    <>
      <BackLink to="/supplier-invoices" label="Back to supplier invoices" />
      <PageHeader title="Supplier invoice" titleEn="Supplier invoice" subtitle={id ? undefined : t('Choose an invoice from the list')} />
      {!id ? (
        <Card padded>
          <EmptyState icon="Receipt" title="Choose an invoice" description="Open this screen from the supplier invoices list." />
        </Card>
      ) : (
        <AccessGate api={workshopSupplierApi} allowed={can('procurement', 'v')}>
          {query.isLoading ? (
            <Card>
              <Loading label={t('Loading the invoice…')} />
            </Card>
          ) : query.isError ? (
            <Card padded>
              <ErrorState title={t("Couldn't load the invoice")} description={failureText(query.error)} onRetry={() => void query.refetch()} />
            </Card>
          ) : query.data ? (
            <InvoiceBody detail={query.data} />
          ) : null}
        </AccessGate>
      )}
    </>
  )
}

function InvoiceBody({ detail }: { detail: WorkshopSupplierInvoiceDetail }) {
  const { t } = usePreferences()
  const nameOf = useSupplierName()
  const day = useDay()
  const { invoice, lines, payments, delivery, supplierBill } = detail
  const lineColumns: Column<Line>[] = [
    { header: 'Item', cell: (l) => l.description },
    { header: 'Ordered', cell: (l) => <span dir="ltr" className="font-mono">{l.orderedQty}</span> },
    { header: 'Received', cell: (l) => <span dir="ltr" className="font-mono">{l.receivedQty}</span> },
    { header: 'Unit price', kind: 'money', cell: (l) => <Money halalas={l.unitPriceHalalas} /> },
    { header: 'Received value', kind: 'money', cell: (l) => <Money halalas={l.receivedQty * l.unitPriceHalalas} /> },
  ]
  const paymentColumns: Column<Payment>[] = [
    { header: 'Date', cell: (p) => day(p.receivedOn) },
    { header: 'Method', cell: (p) => t(METHOD_LABEL[p.method] ?? p.method) },
    { header: 'Reference', code: true, cell: (p) => p.reference ?? '—' },
    { header: 'Amount', kind: 'money', cell: (p) => <Money halalas={p.amountHalalas} /> },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <MonoId id={invoice.number} />
        <span className="font-semibold text-heading">{nameOf(invoice)}</span>
        <StatusChip tone={INVOICE_STATUS[invoice.status].tone}>{t(INVOICE_STATUS[invoice.status].label)}</StatusChip>
        {invoice.overdue ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <Card padded className="flex flex-col gap-3">
            <CardHeader icon="Scale" title={<Bilingual en="Match against the order and receipt" inline />} />
            <p className="m-0">
              <StatusChip tone={MATCH[invoice.match].tone}>{t(MATCH[invoice.match].label)}</StatusChip>
            </p>
            <dl className="m-0 grid grid-cols-1 gap-2 text-sm desktop:grid-cols-3">
              <div><dt className="text-muted">{t('Invoice before VAT')}</dt><dd className="m-0"><Money halalas={invoice.subtotalHalalas} className="font-semibold text-heading" /></dd></div>
              <div><dt className="text-muted">{t('Order before VAT')}</dt><dd className="m-0"><Money halalas={invoice.orderSubtotalHalalas} /></dd></div>
              <div><dt className="text-muted">{t('Received so far')}</dt><dd className="m-0"><Money halalas={invoice.receivedValueHalalas} /></dd></div>
            </dl>
            {invoice.match === 'not_received' ? (
              <p className="m-0 text-sm text-muted">{t('Nothing has been received against this order yet. Receive the goods before paying the invoice.')}</p>
            ) : null}
            {invoice.match === 'billed_over_received' || invoice.match === 'billed_under_received' ? (
              <p className="m-0 text-sm text-orange-ink">{t('The invoice does not equal the value received. Check the counted quantities and ask the supplier before paying.')}</p>
            ) : null}
          </Card>

          <Card padded className="flex flex-col gap-3">
            <CardHeader icon="Package" title={<Bilingual en="Order lines and receipt" inline />} />
            <DataTable
              caption="Lines of the purchase order and what was received"
              columns={lineColumns}
              rows={lines}
              rowKey={(l) => l.id}
              minWidth={620}
              empty={<EmptyState icon="Package" title="No lines" description="This order has no lines." />}
            />
          </Card>

          <Card padded className="flex flex-col gap-3">
            <CardHeader icon="Banknote" title={<Bilingual en="Payments the supplier recorded" inline />} />
            <DataTable
              caption="Payments recorded by the supplier against this invoice"
              columns={paymentColumns}
              rows={payments}
              rowKey={(p) => p.id}
              minWidth={520}
              empty={<EmptyState icon="Banknote" title="No payments recorded" description="The supplier has not recorded a payment on this invoice." />}
            />
          </Card>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <Card padded className="flex flex-col gap-3">
            <CardHeader icon="Receipt" title={<Bilingual en="Amounts" inline />} />
            <dl className="m-0 flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted">{t('Subtotal')}</dt><dd className="m-0"><Money halalas={invoice.subtotalHalalas} /></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">{t('VAT')}</dt><dd className="m-0"><Money halalas={invoice.taxHalalas} /></dd></div>
              <div className="flex justify-between gap-3 border-t border-border pt-2"><dt className="font-semibold text-heading">{t('Total')}</dt><dd className="m-0"><Money halalas={invoice.totalHalalas} className="font-semibold text-heading" /></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">{t('Paid')}</dt><dd className="m-0"><Money halalas={invoice.paidHalalas} /></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">{t('Outstanding')}</dt><dd className="m-0"><Money halalas={invoice.outstandingHalalas} className="font-semibold text-heading" /></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">{t('Issued')}</dt><dd className="m-0">{day(invoice.issueDate)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">{t('Due')}</dt><dd className="m-0">{day(invoice.dueDate)}</dd></div>
            </dl>
            <p className="m-0 text-xs text-muted">
              {invoice.zatcaStatus === 'not_submitted'
                ? t('The supplier has not submitted this invoice to the tax authority.')
                : t('The supplier has submitted this invoice to the tax authority.')}
            </p>
          </Card>

          <Card padded className="flex flex-col gap-3">
            <CardHeader icon="Truck" title={<Bilingual en="Delivery" inline />} />
            {delivery ? (
              <>
                <p className="m-0 flex items-center justify-between gap-2 text-sm">
                  <MonoId id={invoice.purchaseOrderCode} />
                  <StageChip stage={delivery.stage} />
                </p>
                {delivery.receivedByName ? <p className="m-0 text-sm text-muted">{t('Received by')}: {delivery.receivedByName}</p> : null}
              </>
            ) : (
              <p className="m-0 text-sm text-muted">{t('No delivery record from the supplier.')}</p>
            )}
            <div className="flex flex-col gap-1 text-sm font-semibold">
              <Link to={`/goods-receipt/${encodeURIComponent(invoice.purchaseOrderCode)}`}>{t('Open the goods receipt')}</Link>
              <Link to={`/supplier-delivery?po=${encodeURIComponent(invoice.purchaseOrderCode)}`}>{t('Open the delivery')}</Link>
            </div>
          </Card>

          <Card padded className="flex flex-col gap-3">
            <CardHeader icon="BookOpen" title={<Bilingual en="Accounts payable" inline />} />
            {supplierBill ? (
              <p className="m-0 flex items-center justify-between gap-2 text-sm">
                <MonoId id={supplierBill.code} />
                <Money halalas={supplierBill.totalHalalas} />
              </p>
            ) : (
              <p className="m-0 text-sm text-muted">{t('No supplier bill has been recorded for this order yet.')}</p>
            )}
            <Link to="/accounts-payable" className="text-sm font-semibold">{t('Open Accounts Payable')}</Link>
          </Card>
        </aside>
      </div>
    </>
  )
}
