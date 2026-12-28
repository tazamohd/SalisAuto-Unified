import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { PageHeader } from '@/components/ui/PageHeader'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar } from '@/components/ui/Money'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { InvoiceStatusBadge } from './Invoices'
import { InvoiceRowActions, useInvoiceLifecycle } from './InvoiceActions'
import { RecordPaymentModal, type PayableInvoice } from './RecordPaymentModal'
import { RegisterPaymentModal } from './RegisterPaymentModal'
import { UnappliedCardPayments } from './UnappliedCardPayments'
import { AccountPaymentStateChip } from '@/components/ui/AccountPaymentStateChip'
import { INVOICE_PAYABLE_STATUSES, PAYMENT_METHOD_LABELS, type PaymentMethodCode } from '@contract'
import { fromHalalas, invoiceMoney } from './money'
import { invoiceIsLate } from './invoice-status'
import { Sentence } from './sentence'
import { financeReports } from '@/data/repository'
import { useInvoicesSummary } from '../accounting/useFinanceReports'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'

type Invoice = RowOf<'invoices'>
type AccountPayment = RowOf<'accountPayments'>

/** The two totals of a build with no API, added from its rows. A row that
 *  carries its own balances is counted by them; a fixture row has a display
 *  total and nothing else, so it counts in full on the side its status says. */
function fixtureTotals(invoices: readonly Invoice[]): { owedHalalas: number; receivedHalalas: number } {
  const totals = { owedHalalas: 0, receivedHalalas: 0 }
  for (const invoice of invoices) {
    const money = invoiceMoney(invoice)
    const payable = (INVOICE_PAYABLE_STATUSES as readonly string[]).includes(invoice.status)
    if (money.fromServer) totals.receivedHalalas += money.paidHalalas
    else if (invoice.status === 'paid') totals.receivedHalalas += money.totalHalalas
    if (payable) totals.owedHalalas += money.fromServer ? money.balanceHalalas : money.totalHalalas
  }
  return totals
}

/** Collections view: what's owed, what's been received, and the button that
 *  takes the money.
 *
 *  Both headline figures, and the part of the first that is late, are
 *  `GET /invoices/summary`, the same read the invoice register and the
 *  accountant's dashboard show. They used to be added up here from the rows in
 *  the browser, which is one page of the register, and counted drafts and
 *  credited invoices as money owed; so this screen and the others disagreed.
 *  Lateness on a row is the server's too (`invoiceIsLate`), not the stored
 *  status, which stays "unpaid" after the due date goes by.
 *
 *  Note this departs from the prototype's numbers, deliberately.
 *  `Payments.dc.html` shows "SAR 8,090" outstanding and "SAR 61,420" collected,
 *  but the five invoices it renders directly below total 9,065 unpaid and 1,005
 *  paid. Those headline figures were hardcoded and never reconciled against the
 *  data. */
export function Payments() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data: invoices = [], isLoading, error, refetch } = useCollection('invoices')
  const [paying, setPaying] = useState<PayableInvoice | null>(null)
  const lifecycle = useInvoiceLifecycle()
  const [registering, setRegistering] = useState(false)
  const canRegister = can('accounting', 'c')

  const summary = useInvoicesSummary({})
  const live = financeReports !== null
  const figure = (halalas: number | undefined) => (halalas === undefined ? '—' : formatSar(fromHalalas(halalas)))
  const unread = live && summary.isError ? t('The invoice totals could not be read.') : undefined
  const overdueHalalas = summary.data?.overdueHalalas ?? 0
  const fixture = useMemo(() => fixtureTotals(invoices), [invoices])

  const columns: Column<Invoice>[] = [
    { header: 'Invoice', cell: (invoice) => invoice.id, code: true },
    { header: 'Customer', cell: (invoice) => invoice.cust },
    {
      header: 'Amount',
      cell: (invoice) => (
        <Money sar={fromHalalas(invoiceMoney(invoice).totalHalalas)} className="font-semibold" />
      ),
    },
    { header: 'Due Date', cell: (invoice) => invoice.due },
    { header: 'Status', cell: (invoice) => <InvoiceStatusBadge status={invoice.status} late={invoiceIsLate(invoice)} /> },
    {
      header: 'Actions',
      cell: (invoice) => (
        <InvoiceRowActions
          invoice={invoice as unknown as PayableInvoice}
          lifecycle={lifecycle}
          onRecordPayment={setPaying}
        />
      ),
    },
  ]

  const statCards = (
    <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-1 gap-6 sm:grid-cols-2'}>
      <StatCard
        label={t('Outstanding')}
        value={live ? figure(summary.data?.payableOutstandingHalalas) : figure(fixture.owedHalalas)}
        tone="warning"
        note={
          live
            ? (unread ??
              (overdueHalalas > 0 ? (
                <Sentence
                  template={t('{amount} of it overdue')}
                  values={{ amount: <Money halalas={overdueHalalas} bare /> }}
                />
              ) : undefined))
            : t('Invoice totals — this build has no API to give balances.')
        }
      />
      <StatCard
        label={t('Collected')}
        value={live ? figure(summary.data?.paidHalalas) : figure(fixture.receivedHalalas)}
        note={live ? unread : t('Paid invoices only — part payments need the API.')}
      />
    </div>
  )

  const mobileCard = (invoice: Invoice) => (
    <>
      <MobileCardHeader
        title={invoice.id}
        code
        trailing={<InvoiceStatusBadge status={invoice.status} late={invoiceIsLate(invoice)} />}
      />
      <MobileCardRow>{invoice.cust}</MobileCardRow>
      <MobileCardRow label={t('Due Date')}>{t(invoice.due)}</MobileCardRow>
      <MobileCardRow label={t('Amount')}>
        <Money
          sar={fromHalalas(invoiceMoney(invoice).totalHalalas)}
          className="font-semibold text-heading"
        />
      </MobileCardRow>
      <div className="border-t border-border pt-2.5">
        <InvoiceRowActions
          invoice={invoice as unknown as PayableInvoice}
          lifecycle={lifecycle}
          onRecordPayment={setPaying}
          labelled
        />
      </div>
    </>
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="Wallet"
          title={t('Payments')}
          actions={
            canRegister || can('invoices', 'c') ? (
              <div className="flex flex-wrap items-center gap-2">
                {canRegister ? (
                  <Button size="md" variant="outline" onClick={() => setRegistering(true)}>
                    <Icon name="HandCoins" size={16} />
                    {t('Register payment')}
                  </Button>
                ) : null}
                {can('invoices', 'c') ? (
                  <Button size="md" onClick={() => navigate('/invoice-create')}>
                    <Icon name="Plus" size={16} />
                    {t('New Invoice')}
                  </Button>
                ) : null}
              </div>
            ) : undefined
          }
        />

        <UnappliedCardPayments />
        {statCards}

        {error ? (
          <Card className="p-6">
            <ErrorState
              title={t("Couldn't load the invoices")}
              description={error.message}
              onRetry={() => void refetch()}
            />
          </Card>
        ) : (
          <DataTable
            caption="Payments"
            columns={columns}
            rows={invoices}
            rowKey={(invoice) => invoice.id}
            loading={isLoading}
            onRowClick={(invoice) => navigate(`/invoice-detail?id=${encodeURIComponent(invoice.id)}`)}
            mobileCard={mobileCard}
            empty={
              <EmptyState
                icon="Wallet"
                title={t('No payments yet')}
                description={t('Payments appear here once invoices are raised.')}
              />
            }
          />
        )}

        {lifecycle.dialog}
        {paying ? (
          <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
        ) : null}
        {can('accounting', 'v') ? <AccountPaymentsCard /> : null}
        {registering ? <RegisterPaymentModal open onClose={() => setRegistering(false)} /> : null}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Payments"
        titleEn="Payments"
        secondaryActions={
          can('payments', 'v') || canRegister ? (
            <div className="flex flex-wrap items-center gap-2">
              {canRegister ? (
                <Button variant="secondary" size="md" onClick={() => setRegistering(true)}>
                  <Icon name="HandCoins" size={16} />
                  {t('Register payment')}
                </Button>
              ) : null}
              {can('payments', 'v') ? (
                <Button variant="secondary" size="md" onClick={() => navigate('/daily-close')}>
                  <Icon name="Banknote" size={16} />
                  {t('Daily close')}
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
        primaryAction={
          can('invoices', 'c') ? (
            <Button size="md" onClick={() => navigate('/invoice-create')}>
              <Icon name="Plus" size={16} />
              {t('New Invoice')}
            </Button>
          ) : undefined
        }
      />

      <UnappliedCardPayments />
      {statCards}

      {error ? (
        <Card className="p-6">
          <ErrorState
            title={t("Couldn't load the invoices")}
            description={error.message}
            onRetry={() => void refetch()}
          />
        </Card>
      ) : (
        <DataTable
          caption="Payments"
          columns={columns}
          rows={invoices}
          rowKey={(invoice) => invoice.id}
          loading={isLoading}
          onRowClick={(invoice) => navigate(`/invoice-detail?id=${encodeURIComponent(invoice.id)}`)}
          mobileCard={mobileCard}
          empty={
            <EmptyState
              icon="Wallet"
              title={t('No payments yet')}
              description={t('Payments appear here once invoices are raised.')}
            />
          }
        />
      )}

      {lifecycle.dialog}
      {paying ? (
        <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
      ) : null}
      {can('accounting', 'v') ? <AccountPaymentsCard /> : null}
      {registering ? <RegisterPaymentModal open onClose={() => setRegistering(false)} /> : null}
    </div>
  )
}

/** The payments Accounting holds (finance F1-07, `GET /accounting/payments`):
 *  every movement of money with a customer or vendor, what of it is matched to
 *  documents and what stays open on account. Read-only; the figures are the
 *  server's. */
function AccountPaymentsCard() {
  const { t, rtl } = usePreferences()
  const { data: payments = [], isLoading, error, refetch } = useCollection('accountPayments')

  const methodLabel = (code: string | null) =>
    code && code in PAYMENT_METHOD_LABELS ? PAYMENT_METHOD_LABELS[code as PaymentMethodCode][rtl ? 'ar' : 'en'] : '—'

  const columns: Column<AccountPayment>[] = [
    { header: 'Date', cell: (p) => <span dir="ltr">{p.paymentDate}</span> },
    { header: 'Partner', cell: (p) => (rtl && p.partnerNameAr ? p.partnerNameAr : (p.partnerName ?? '—')) },
    { header: 'Journal', cell: (p) => p.journalCode ?? '—', code: true },
    { header: 'Method', cell: (p) => methodLabel(p.methodCode) },
    {
      header: 'Amount',
      cell: (p) => <Money sar={fromHalalas(p.paymentType === 'outbound' ? -p.amountHalalas : p.amountHalalas)} className="font-semibold" />,
    },
    { header: 'On account', cell: (p) => <Money sar={fromHalalas(Math.abs(p.residualHalalas))} /> },
    { header: 'State', cell: (p) => <AccountPaymentStateChip state={p.state} /> },
  ]

  return (
    <Card className="mt-6">
      <div className="border-b border-border px-[18px] py-[13px]">
        <p className="font-display text-sm font-bold text-heading">{t('Registered payments')}</p>
      </div>
      {error ? (
        <div className="p-6">
          <ErrorState title={t("Couldn't load the payments")} description={error.message} onRetry={() => void refetch()} />
        </div>
      ) : (
        <DataTable
          caption="Registered payments"
          columns={columns}
          rows={payments}
          rowKey={(p) => p._id ?? `${p.paymentDate}-${p.amountHalalas}`}
          loading={isLoading}
          mobileCard={(p) => (
            <div className="flex flex-col gap-1.5 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-heading">{rtl && p.partnerNameAr ? p.partnerNameAr : (p.partnerName ?? '—')}</span>
                <AccountPaymentStateChip state={p.state} />
              </div>
              <div className="flex items-center justify-between gap-3 text-body">
                <span dir="ltr">{p.paymentDate} · {p.journalCode ?? '—'} · {methodLabel(p.methodCode)}</span>
                <Money sar={fromHalalas(p.paymentType === 'outbound' ? -p.amountHalalas : p.amountHalalas)} className="font-semibold" />
              </div>
            </div>
          )}
          empty={
            <EmptyState
              icon="HandCoins"
              title={t('No payments registered')}
              description={t('Payments taken at the counter or registered here appear in this list.')}
            />
          }
        />
      )}
    </Card>
  )
}

function StatCard({
  label,
  value,
  tone,
  note,
}: {
  label: string
  value: string
  /** Outstanding money is orange — it's the number that needs chasing. */
  tone?: 'warning'
  /** What the figure leaves out, or the part of it that is late. */
  note?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <Card className="p-5">
      <p className="text-[13px] text-muted">{t(label)}</p>
      <p
        dir="ltr"
        className={
          'mt-1.5 font-display text-[28px] font-black ' +
          (tone === 'warning' ? 'text-salis-orange-ink' : 'text-heading')
        }
      >
        {value}
      </p>
      {note ? <p className="mt-1 text-xs text-muted">{note}</p> : null}
    </Card>
  )
}
