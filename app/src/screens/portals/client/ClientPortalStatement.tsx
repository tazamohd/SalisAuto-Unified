import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, VatLine } from '@/components/ui/Money'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PrintLayout } from '@/components/ui/PrintLayout'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { Card } from '@/components/ui/Card'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { MAX_PAGE_SIZE, usePagedCollection, type RowOf } from '@/data/useCollection'
import { InvoiceStatusBadge } from '@/screens/registry/badges'
import { invoiceIsLate } from '@/screens/finance/invoice-status'
import { invoiceMoney } from '@/screens/finance/money'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** «كشف حساب شهري · Monthly statement» (`FleetInvoice.dc.html`).
 *
 *  One month of the account's issued invoices, with the month's subtotal, VAT,
 *  total, paid and balance, and a print layout for the finance office.
 *
 *  Scope is the server's, as everywhere in the portal: `invoices` returns what
 *  the signed-in account may see, and nothing here filters by identity. The
 *  month is the one place this screen reads rows by date, client-side, on each
 *  invoice's `issuedAt`; a draft has none and is not on a statement.
 *
 *  Every figure is an integer-halala amount the server computed for one invoice
 *  (`subtotalHalalas`, `taxHalalas`, `totalHalalas`, `paidHalalas`,
 *  `balanceHalalas`), added with integer arithmetic. Adding up the page a
 *  browser happens to hold and calling it a month is exactly the lie the
 *  invoice list refuses to tell, so the totals are only shown when the list
 *  holds **every** invoice the account has (`rows.length >= page.total`). When
 *  it does not, the screen says how many it holds of how many and withholds the
 *  totals rather than print a partial statement. The server has no month filter
 *  on `GET /invoices`, so that is the whole of the guarantee a client can give. */

type Invoice = RowOf<'invoices'> & {
  _id?: string
  issuedAt?: string | null
}

const monthOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

/** The sum of integer halalas, kept integer. */
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)

export function ClientPortalStatement() {
  return (
    <CustomerOwnPortal>
      <ClientPortalStatementRecords />
    </CustomerOwnPortal>
  )
}

function ClientPortalStatementRecords() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [month, setMonth] = useState(() => monthOf(new Date()))
  const { data, isLoading, isError, error, refetch } = usePagedCollection('invoices', {
    pageSize: MAX_PAGE_SIZE,
    sort: 'createdAt:desc',
  })

  const loaded = (data?.rows ?? []) as readonly Invoice[]
  const total = data?.page.total
  const complete = total !== undefined && !data?.page.totalIsLowerBound && loaded.length >= total

  const invoices = useMemo(
    () =>
      loaded
        .filter((invoice) => invoice.issuedAt?.slice(0, 7) === month && invoice.status !== 'cancelled')
        .sort((a, b) => (a.issuedAt ?? '').localeCompare(b.issuedAt ?? '')),
    [loaded, month],
  )

  const figures = useMemo(() => {
    const money = invoices.map((invoice) => invoiceMoney(invoice))
    return {
      subtotal: sum(money.map((m) => m.subtotalHalalas)),
      vat: sum(money.map((m) => m.taxHalalas)),
      total: sum(money.map((m) => m.totalHalalas)),
      paid: sum(money.map((m) => m.paidHalalas)),
      balance: sum(money.map((m) => m.balanceHalalas)),
    }
  }, [invoices])

  const account = invoices[0]?.cust
  const reliable = complete && !isLoading
  const dash = '—'

  const columns: Column<Invoice>[] = [
    { header: 'Invoice', kind: 'id', cell: (invoice) => invoice.id },
    { header: 'Issued', code: true, cell: (invoice) => invoice.issuedAt?.slice(0, 10) ?? dash },
    { header: 'Subtotal', kind: 'money', cell: (invoice) => invoiceMoney(invoice).subtotalHalalas },
    { header: 'VAT 15%', kind: 'money', cell: (invoice) => invoiceMoney(invoice).taxHalalas },
    { header: 'Total', kind: 'money', cell: (invoice) => invoiceMoney(invoice).totalHalalas },
    { header: 'Balance', kind: 'money', cell: (invoice) => invoiceMoney(invoice).balanceHalalas },
    { header: 'Status', cell: (invoice) => <InvoiceStatusBadge value={invoice.status} late={invoiceIsLate(invoice)} /> },
  ]

  const print = (
    <Button
      variant="primary"
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'flex-1' : undefined}
      disabled={!reliable || invoices.length === 0}
      onClick={() => window.print()}
    >
      <Icon name="Printer" size={16} />
      {t('Print statement')}
    </Button>
  )

  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-6 print:hidden">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
            {t('Statement month')}
            <Input
              type="month"
              value={month}
              onChange={(event) => event.target.value && setMonth(event.target.value)}
              className="w-[200px]"
            />
          </label>
          {isMobile ? null : print}
        </div>

        {!isLoading && !complete ? (
          <Card tint="orange" className="p-4 text-sm text-orange-ink">
            {`${loaded.length} / ${total ?? dash} `}
            {t('invoices are loaded. A statement needs all of them, so its totals are not shown.')}
          </Card>
        ) : null}

        <KpiGrid label="Statement totals">
          <KpiCard
            label={t('Invoiced')}
            labelEn="Invoiced"
            icon="FileText"
            value={reliable ? <Money halalas={figures.total} /> : dash}
            context={reliable ? `${invoices.length} ${t('invoices')}` : undefined}
          />
          <KpiCard
            label={t('VAT 15%')}
            labelEn="VAT 15%"
            icon="Percent"
            value={reliable ? <Money halalas={figures.vat} /> : dash}
          />
          <KpiCard
            label={t('Paid')}
            labelEn="Paid"
            icon="CheckCircle"
            value={reliable ? <Money halalas={figures.paid} /> : dash}
          />
          <KpiCard
            label={t('Balance due')}
            labelEn="Balance due"
            icon="Clock"
            tone={reliable && figures.balance > 0 ? 'attention' : 'default'}
            value={reliable ? <Money halalas={figures.balance} /> : dash}
          />
        </KpiGrid>

        <DataTable
          caption="Monthly statement"
          columns={columns}
          rows={invoices}
          rowKey={(invoice, index) => invoice._id ?? `${invoice.id}-${index}`}
          loading={isLoading}
          minWidth={760}
          emptyState={{
            title: 'No invoices were issued this month',
            description: 'Pick another month, or check back after the next invoice is issued.',
          }}
          mobileCard={(invoice) => (
            <>
              <MobileCardHeader title={invoice.id} code trailing={<InvoiceStatusBadge value={invoice.status} late={invoiceIsLate(invoice)} />} />
              <MobileCardRow label={t('Issued')}>
                <span dir="ltr" className="font-mono">
                  {invoice.issuedAt?.slice(0, 10) ?? dash}
                </span>
              </MobileCardRow>
              <MobileCardRow label={t('Total')}>
                <Money halalas={invoiceMoney(invoice).totalHalalas} />
              </MobileCardRow>
              <MobileCardRow label={t('Balance')}>
                <Money halalas={invoiceMoney(invoice).balanceHalalas} />
              </MobileCardRow>
            </>
          )}
        />

        {reliable && invoices.length > 0 ? (
          <Card className="ms-auto flex w-full max-w-[420px] flex-col gap-2 p-6">
            <StatementLine label={t('Subtotal')} halalas={figures.subtotal} />
            <VatLine vatHalalas={figures.vat} />
            <StatementLine label={t('Total')} halalas={figures.total} strong />
            <StatementLine label={t('Paid')} halalas={figures.paid} />
            <StatementLine label={t('Balance due')} halalas={figures.balance} strong />
          </Card>
        ) : null}

        {isMobile ? <BottomActionBar>{print}</BottomActionBar> : null}
      </div>

      {/* The printed statement: the issuing workshop's header, the same rows
          and totals. Hidden on screen, shown by `window.print()`. */}
      {reliable && invoices.length > 0 ? (
        <div className="hidden print:block">
          <PrintLayout
            documentTitle={t('Monthly statement')}
            documentNumber={`STM-${month}`}
            date={month}
            customerInfo={account ? <p className="m-0 text-sm text-heading">{account}</p> : undefined}
          >
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-start">
                  {['Invoice', 'Issued', 'Subtotal', 'VAT 15%', 'Total', 'Balance'].map((header) => (
                    <th key={header} scope="col" className="px-2 py-2 text-start font-semibold">
                      {t(header)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice, index) => {
                  const money = invoiceMoney(invoice)
                  return (
                    <tr key={invoice._id ?? `${invoice.id}-${index}`} className="border-b border-border">
                      <td className="px-2 py-2 font-mono" dir="ltr">{invoice.id}</td>
                      <td className="px-2 py-2 font-mono" dir="ltr">{invoice.issuedAt?.slice(0, 10)}</td>
                      <td className="px-2 py-2"><Money halalas={money.subtotalHalalas} bare /></td>
                      <td className="px-2 py-2"><Money halalas={money.taxHalalas} bare /></td>
                      <td className="px-2 py-2"><Money halalas={money.totalHalalas} bare /></td>
                      <td className="px-2 py-2"><Money halalas={money.balanceHalalas} bare /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="ms-auto mt-4 flex w-full max-w-[320px] flex-col gap-1.5">
              <StatementLine label={t('Subtotal')} halalas={figures.subtotal} />
              <VatLine vatHalalas={figures.vat} />
              <StatementLine label={t('Total')} halalas={figures.total} strong />
              <StatementLine label={t('Paid')} halalas={figures.paid} />
              <StatementLine label={t('Balance due')} halalas={figures.balance} strong />
            </div>
          </PrintLayout>
        </div>
      ) : null}
    </div>
  )
}

function StatementLine({ label, halalas, strong }: { label: string; halalas: number; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm text-body">
      <span className={strong ? 'font-semibold text-heading' : undefined}>{label}</span>
      <Money halalas={halalas} className={strong ? 'font-semibold text-heading' : 'font-semibold'} />
    </div>
  )
}
