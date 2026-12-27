import { useMemo, useState } from 'react'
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
import { InvoiceOverdueChip } from './InvoiceOverdueChip'
import { InvoiceRowActions, useInvoiceLifecycle } from './InvoiceActions'
import { RecordPaymentModal, type PayableInvoice } from './RecordPaymentModal'
import { RegisterPaymentModal } from './RegisterPaymentModal'
import { UnappliedCardPayments } from './UnappliedCardPayments'
import { AccountPaymentStateChip } from '@/components/ui/AccountPaymentStateChip'
import { PAYMENT_METHOD_LABELS, type PaymentMethodCode } from '@contract'
import { fromHalalas, invoiceMoney } from './money'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'

type Invoice = RowOf<'invoices'>
type AccountPayment = RowOf<'accountPayments'>

/** Collections view: what's owed, what's been received, and the button that
 *  takes the money.
 *
 *  Both headline figures are sums of the server's per-invoice columns —
 *  `balanceHalalas` for what is outstanding, `paidHalalas` for what has been
 *  collected — added as integer halalas. Nothing here divides, applies a rate
 *  or rounds; the only division is the one that turns halalas into the SAR the
 *  formatter renders.
 *
 *  Note this departs from the prototype's numbers, deliberately.
 *  `Payments.dc.html` shows "SAR 8,090" outstanding and "SAR 61,420" collected,
 *  but the five invoices it renders directly below total 9,065 unpaid and 1,005
 *  paid. Those headline figures were hardcoded and never reconciled against the
 *  data. A collections screen whose total contradicts the rows under it is
 *  worse than one showing an unfamiliar number.
 *
 *  The earlier rebuild summed the *whole invoice amount* into one bucket or the
 *  other by status, which counts a part-paid invoice entirely as outstanding
 *  and loses the money already received against it. With the API's paid and
 *  balance columns available, both figures are now exact. */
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
  const today = workshopToday(useWorkshopTimeZone())

  const { outstandingHalalas, collectedHalalas, derived } = useMemo(() => {
    let owed = 0
    let received = 0
    let fromServer = true
    for (const invoice of invoices) {
      const money = invoiceMoney(invoice)
      if (!money.fromServer) fromServer = false
      if (invoice.status === 'cancelled') {
        /* A cancelled invoice is not receivable. Money already taken against
         * one still counts as collected until it is refunded. */
        received += money.paidHalalas
        continue
      }
      if (money.fromServer) {
        owed += money.balanceHalalas
        received += money.paidHalalas
      } else if (invoice.status === 'paid') {
        received += money.totalHalalas
      } else {
        owed += money.totalHalalas
      }
    }
    return { outstandingHalalas: owed, collectedHalalas: received, derived: !fromServer }
  }, [invoices])

  const statusOf = (invoice: Invoice) => (
    <span className="inline-flex flex-wrap items-center gap-1">
      <InvoiceStatusBadge status={invoice.status} />
      <InvoiceOverdueChip invoice={invoice} today={today} />
    </span>
  )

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
    { header: 'Status', cell: (invoice) => statusOf(invoice) },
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
        value={formatSar(fromHalalas(outstandingHalalas))}
        tone="warning"
        note={derived ? t('Invoice totals — this build has no API to give balances.') : undefined}
      />
      <StatCard
        label={t('Collected')}
        value={formatSar(fromHalalas(collectedHalalas))}
        note={derived ? t('Paid invoices only — part payments need the API.') : undefined}
      />
    </div>
  )

  const mobileCard = (invoice: Invoice) => (
    <>
      <MobileCardHeader
        title={invoice.id}
        code
        trailing={statusOf(invoice)}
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
  /** Said out loud when the figure is less exact than it looks. */
  note?: string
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
