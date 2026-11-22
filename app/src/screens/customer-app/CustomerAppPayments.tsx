import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Bilingual } from '@/components/ui/Bilingual'
import { MonoId } from '@/components/ui/MonoId'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Money, VatLine } from '@/components/ui/Money'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { InvoiceStatusBadge } from '@/screens/registry/badges'
import { derived, UNKNOWN } from '@/screens/registry/writes'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import { AGGREGATE_GAP } from '@/screens/accounting/reporting'
import { portalApi, type CustomerSummary } from '@/data/repository'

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

/** Shown only while the tiles are unknown (no API, or the summary has not
 *  answered): the gap the fixture build has always named. */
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
 *  own row, the total, and what is paid and still owed. No pay button: no
 *  payment gateway is connected for a customer session, and a control over a
 *  capability the system does not have is the failure the note above names. */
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
        <InvoiceStatusBadge value={invoice.status} />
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
    </Card>
  )
}

export function CustomerAppPayments() {
  const { t } = usePreferences()
  const { data, isLoading, isError, error, refetch } = usePagedCollection('invoices')
  const rows = (data?.rows ?? []) as readonly Invoice[]

  /* The tiles are the server's sums over the customer's own ledger
   * (`GET /portal/customer/summary`, `r_self`), never a sum over this page of
   * cards. In a build with no API, or while the summary is loading or has
   * failed, each tile is honestly unknown. */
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
    <div className="flex animate-fade-up flex-col gap-3 motion-reduce:animate-none">
      <Bilingual en="Payments" as="h1" size="md" className="block font-display text-lg" />
      <div className="grid grid-cols-2 gap-3">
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
      {counts ? null : <AggregateNote />}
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
        rows.map((inv, index) => <InvoiceCard key={inv._id ?? `${inv.id}-${index}`} invoice={inv} />)
      )}
    </div>
  )
}
