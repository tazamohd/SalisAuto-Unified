import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Bilingual } from '@/components/ui/Bilingual'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MonoId } from '@/components/ui/MonoId'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Money, VatLine } from '@/components/ui/Money'
import { useEntity, usePagedCollection, type RowOf } from '@/data/useCollection'
import { InvoiceStatusBadge } from '@/screens/registry/badges'
import { invoiceIsLate } from '@/screens/finance/invoice-status'
import { derived, UNKNOWN } from '@/screens/registry/writes'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import { AGGREGATE_GAP } from '@/screens/accounting/reporting'
import { portalApi, type CustomerSummary } from '@/data/repository'
import { CardPayButton } from './card-payment'

/** The customer's payment history, read through the repository seam.
 *
 *  Scope is the server's — this reads `invoices`, self-scoped by RLS (F-015's
 *  pattern, extended to customers: `drizzle/0014_customer_id_link.sql`), the
 *  way `ClientPortalInvoices` does. It used to be seven hand-written rows
 *  with fabricated payment-method last-4 digits and a spending total nobody
 *  computed; a customer's *own* payment history was not the concept it
 *  showed.
 *
 *  This is invoice-level, not payment-transaction-level. `payments` (the
 *  individual charges an invoice can carry more than one of) is not scoped
 *  to a customer anywhere in this system yet — no `customer_id` column, no
 *  RLS entry — so a per-transaction ledger cannot be shown safely here
 *  without either a schema change or a query a self-scoped principal has no
 *  business running. `invoices.paidHalalas` / `balanceHalalas` are exactly
 *  what a customer needs to answer "what have I paid, what do I still owe" —
 *  server-computed, per record — so that is what this shows instead of a
 *  fabricated one.
 *
 *  The four tiles come from `GET /portal/customer/summary` (F-120), summed in
 *  SQL over the customer's whole ledger, never added up from the page of
 *  cards below: a customer with more invoices than one page holds would
 *  otherwise see a Total Paid short by every invoice past the first page.
 *  The read shares the Portal Dashboard's query key. Until it answers, and
 *  in a build with no API, the tiles show the "not known" mark rather than a
 *  figure the browser made up.
 *
 *  Saved payment methods (cards) are a card-vaulting integration this system
 *  does not have — `/stripe-payment-processing` is its own, separately
 *  tracked, unconnected placeholder — so this screen names that gap rather
 *  than listing invented card numbers next to real invoice data.
 */
type Invoice = RowOf<'invoices'> & {
  _id?: string
  totalHalalas?: number
  paidHalalas?: number
  balanceHalalas?: number
  svc?: string | null
}

/** A draft, cancelled or uncleared invoice is not the customer's to pay; the
 *  server answers 404 for one. */
const NOT_PAYABLE = ['draft', 'cancelled', 'rejected', 'pending_clearance']

function AggregateNote() {
  const { t } = usePreferences()
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted">
      <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      {t('Server aggregate:')}{' '}
      <span dir="ltr" translate="no" className="font-mono text-body">{AGGREGATE_GAP.sales}</span>
    </p>
  )
}

function PaymentMethodsGap() {
  const { t } = usePreferences()
  return (
    <Card dense>
      <div className="flex items-start gap-3">
        <span className="flex flex-shrink-0 rounded-lg bg-chip p-2 text-muted" aria-hidden>
          <Icon name="CreditCard" size={16} />
        </span>
        <div className="min-w-0">
          <h2 className="m-0 font-display text-base font-bold text-heading">{t('Payment Methods')}</h2>
          <p className="m-0 mt-1 text-xs leading-relaxed text-muted">
            {t(
              'Saving a card needs a card-vaulting integration this deployment does not have connected. Nothing is stored here today.'
            )}
          </p>
        </div>
      </div>
    </Card>
  )
}

/** One invoice as the customer reads it: ID, status, the VAT 15 % line on its
 *  own row, the total, what is paid and still owed, and — while something is
 *  owed on an issued invoice — the pay action, which shows only what the server
 *  says it offers. */
function InvoiceCard({ invoice }: { invoice: Invoice }) {
  const { t } = usePreferences()
  const money = invoiceMoney(invoice)
  return (
    <Card dense className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <MonoId id={invoice.id} />
          <p className="m-0 mt-0.5 truncate text-sm text-body">{derived(invoice.svc)}</p>
        </div>
        <InvoiceStatusBadge value={invoice.status} late={invoiceIsLate(invoice)} />
      </div>
      {money.fromServer ? (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
          <div className="flex items-baseline justify-between gap-3 text-sm text-body">
            <span>{t('Subtotal')}</span>
            <Money halalas={money.subtotalHalalas} className="font-semibold text-heading" />
          </div>
          <VatLine vatHalalas={money.taxHalalas} />
          <div className="flex items-baseline justify-between gap-3 text-sm font-bold text-heading">
            <span>{t('Total')}</span>
            <Money halalas={money.totalHalalas} />
          </div>
          <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
            <span>{t('Paid')}</span>
            <Money halalas={money.paidHalalas} />
          </div>
          <div
            className={
              'flex items-baseline justify-between gap-3 text-sm font-semibold ' +
              (money.balanceHalalas > 0 ? 'text-orange-ink' : 'text-link')
            }
          >
            <span>{t('Balance')}</span>
            <Money halalas={money.balanceHalalas} />
          </div>
        </div>
      ) : (
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3 text-sm text-body">
          <span>{t('Amount')}</span>
          <Money sar={fromHalalas(money.totalHalalas)} className="font-semibold text-heading" />
        </div>
      )}
      <p className="m-0 text-xs text-muted">
        {t('Due')}: {t(derived(invoice.due))}
      </p>
      {invoice._id && money.fromServer && money.balanceHalalas > 0 && !NOT_PAYABLE.includes(invoice.status) ? (
        <CardPayButton invoiceId={invoice._id} />
      ) : null}
    </Card>
  )
}

export function CustomerAppPayments() {
  return (
    <CustomerOwnPortal>
      <CustomerAppPaymentsRecords />
    </CustomerOwnPortal>
  )
}

function CustomerAppPaymentsRecords() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data, isLoading, isError, error, refetch } = usePagedCollection('invoices')
  /* A notice about one invoice opens this page with it named. It comes first,
   * and is read by itself because it may be older than this page holds. */
  const [params] = useSearchParams()
  const named = useEntity('invoices', params.get('invoice') ?? undefined).data as Invoice | undefined
  const page = (data?.rows ?? []) as readonly Invoice[]
  const rows = named?._id ? [named, ...page.filter((row) => row._id !== named._id)] : page
  const summary = useQuery<CustomerSummary>({
    queryKey: ['portal', 'customer', 'summary'],
    queryFn: () => portalApi!.customerSummary(),
    enabled: portalApi !== null,
    retry: false,
  })
  const counts = summary.data?.counts

  const kpis = [
    {
      label: t('Total Paid'),
      value: counts ? <Money halalas={counts.paidHalalas} /> : UNKNOWN,
      icon: 'DollarSign',
    },
    { label: t('Invoices'), value: counts ? String(counts.invoicesTotal) : UNKNOWN, icon: 'Receipt' },
    {
      label: t('Outstanding'),
      value: counts ? String(counts.invoicesOutstanding) : UNKNOWN,
      icon: 'Clock',
      attention: (counts?.invoicesOutstanding ?? 0) > 0,
    },
    { label: t('Settled'), value: counts ? String(counts.invoicesSettled) : UNKNOWN, icon: 'CheckCircle' },
  ]

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-3' : 'gap-6'}`}>
      {/* A phone gets the compact header and a 2-up tile grid with one invoice
       * card per row; a wide screen gets the page header, the four tiles in a
       * row and the invoice cards side by side. Same reads, same cards. */}
      {isMobile ? (
        <MobilePageHeader icon="CreditCard" title={t('Payments')} subtitle={t('Payment History')} />
      ) : (
        <PageHeader icon="CreditCard" title={t('Payments')} titleEn="Payments" subtitle={t('Payment History')} />
      )}
      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-4 xl:grid-cols-4'}>
        {kpis.map((k) => (
          <Card key={k.label} dense tint={k.attention ? 'orange' : undefined}>
            <div className="flex items-center gap-2 text-muted">
              <Icon name={k.icon} size={14} aria-hidden />
              <span className="text-xs font-medium">{k.label}</span>
            </div>
            <p className="m-0 mt-1.5 font-mono text-lg font-bold text-heading">{k.value}</p>
          </Card>
        ))}
      </div>
      <AggregateNote />
      <PaymentMethodsGap />

      <Bilingual en="Payment History" as="h2" className="mt-1 block" />
      {isLoading ? (
        <Loading label="Loading invoices..." />
      ) : isError ? (
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      ) : rows.length === 0 ? (
        <Card dense>
          <EmptyState
            icon="Receipt"
            title={t('No invoices yet')}
            description={t('Invoices and payments for your services appear here.')}
          />
        </Card>
      ) : (
        <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'}>
          {rows.map((inv, index) => <InvoiceCard key={inv._id ?? `${inv.id}-${index}`} invoice={inv} />)}
        </div>
      )}
    </div>
  )
}
