import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Bilingual } from '@/components/ui/Bilingual'
import { MonoId } from '@/components/ui/MonoId'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Money, VatLine } from '@/components/ui/Money'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { RepositoryError, portalApi, type CustomerSummary } from '@/data/repository'
import { InvoiceStatusBadge } from '@/screens/registry/badges'
import { derived, UNKNOWN } from '@/screens/registry/writes'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import { AppNotice } from './bits'

/** The customer's payment history, read through the repository seam.
 *
 *  Scope is the server's — this reads `invoices`, self-scoped by RLS (F-015's
 *  pattern, extended to customers: `drizzle/0014_customer_id_link.sql`), the
 *  way `ClientPortalInvoices` does. It used to be seven hand-written rows
 *  with fabricated payment-method last-4 digits and a spending total nobody
 *  computed; a customer's *own* payment history was not the concept it
 *  showed.
 *
 *  The four tiles are not read off the cards. The cards are one page of
 *  `GET /invoices`; Total Paid and the invoice counts come from
 *  `GET /portal/customer/summary`, where the server counts and sums in SQL
 *  over every invoice the signed-in customer can see (F-120). They used to
 *  be added up in the browser from the page on screen, so a customer with
 *  more than one page of invoices was shown a total that quietly stopped at
 *  row 25. The two reads stay independent: when the summary fails the cards
 *  stay, the tiles say the totals are unavailable, and nothing is added up
 *  from the page.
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

/** The read the tiles come from: one SQL aggregate over every invoice the
 *  signed-in customer can see, so it reaches past the page of cards below. A
 *  build with no API cannot make it, and says so by name. */
const SUMMARY_READ = 'GET /portal/customer/summary'

function AggregateNote() {
  const { t } = usePreferences()
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted">
      <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      {t('Server aggregate:')}{' '}
      <span dir="ltr" translate="no" className="font-mono text-body">{SUMMARY_READ}</span>
    </p>
  )
}

/** What the summary answers about the customer's invoices. The money stays
 *  integer halalas here — the one division is `<Money>`'s, at display. */
interface InvoiceTotals {
  paidHalalas: number
  invoicesTotal: number
  invoicesOutstanding: number
  invoicesSettled: number
}

/** A figure the server sent as a whole number — a halala amount or a count. */
function whole(n: number | undefined): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n)
}

/** The four figures of a summary's `counts`, or `undefined` when they are not
 *  all there as whole numbers.
 *
 *  `undefined` means *not known*: the read has not answered, or failed. A
 *  real 0 is kept — a customer with no invoices has paid nothing and owns no
 *  invoice, and that is an answer, not a gap. The shape is checked rather
 *  than trusted because a field that is simply missing must never reach
 *  `<Money>`: `BigInt(undefined)` throws, and that would take the invoice
 *  cards down with the tiles. */
function invoiceTotals(counts: Partial<InvoiceTotals> | undefined): InvoiceTotals | undefined {
  if (
    !counts ||
    !whole(counts.paidHalalas) ||
    !whole(counts.invoicesTotal) ||
    !whole(counts.invoicesOutstanding) ||
    !whole(counts.invoicesSettled)
  ) {
    return undefined
  }
  return {
    paidHalalas: counts.paidHalalas,
    invoicesTotal: counts.invoicesTotal,
    invoicesOutstanding: counts.invoicesOutstanding,
    invoicesSettled: counts.invoicesSettled,
  }
}

/** The four tiles. Each value is the server's figure for *every* invoice the
 *  customer can see, or the em dash while it is not known; a figure is pinned
 *  LTR so an Arabic session reads `24,500.00` and `31` left to right.
 *
 *  Each tile is a named group, as `KpiCard`'s are, so a figure is announced
 *  with the label it belongs to. */
function TotalsTiles({ totals, pending }: { totals: InvoiceTotals | undefined; pending: boolean }) {
  const { t } = usePreferences()
  const count = (n: number | undefined) => <span dir="ltr">{n === undefined ? UNKNOWN : n}</span>
  const tiles = [
    { label: t('Total Paid'), value: totals ? <Money halalas={totals.paidHalalas} /> : UNKNOWN, icon: 'DollarSign', attention: false },
    { label: t('Invoices'), value: count(totals?.invoicesTotal), icon: 'Receipt', attention: false },
    { label: t('Outstanding'), value: count(totals?.invoicesOutstanding), icon: 'Clock', attention: (totals?.invoicesOutstanding ?? 0) > 0 },
    { label: t('Settled'), value: count(totals?.invoicesSettled), icon: 'CheckCircle', attention: false },
  ]
  return (
    <div className="grid grid-cols-2 gap-3" aria-busy={pending}>
      {tiles.map((tile) => (
        <Card key={tile.label} role="group" aria-label={tile.label} dense tint={tile.attention ? 'orange' : undefined}>
          <div className="flex items-center gap-2 text-muted">
            <Icon name={tile.icon} size={14} aria-hidden />
            <span className="text-xs font-medium">{tile.label}</span>
          </div>
          <p className="m-0 mt-1.5 font-mono text-lg font-bold text-heading">{tile.value}</p>
        </Card>
      ))}
    </div>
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

  /* The tiles' own read. It shares the portal dashboard's cache key, so those
   * screens read one answer — and it is not tied to the cards' read above:
   * either can load, fail or retry without the other. */
  const summary = useQuery<CustomerSummary>({
    queryKey: ['portal', 'customer', 'summary'],
    queryFn: () => portalApi!.customerSummary(),
    enabled: portalApi !== null,
  })
  const totals = invoiceTotals(summary.data?.counts)
  /* A summary that answered without the figures (an older server, say) is as
   * unreadable as one that failed. A failed refetch keeps the last good
   * figures on screen rather than wiping them. */
  const unreadable = summary.isError || (summary.data !== undefined && totals === undefined)
  const pending = portalApi !== null && totals === undefined && !unreadable

  const totalsNote =
    portalApi === null ? (
      <AggregateNote />
    ) : totals ? (
      <AppNotice>{t('Totals are summed by the server over every invoice on your account.')}</AppNotice>
    ) : unreadable ? (
      /* Said outright, because the em dashes alone read as "nothing to show":
       * the tiles are unknown, not zero, and the cards below are unaffected. */
      <ErrorState
        title={t('Totals unavailable')}
        description={
          summary.error instanceof RepositoryError && summary.error.status === 403
            ? t('This is only visible to the customer account it belongs to.')
            : t('The invoice totals could not be read.')
        }
        onRetry={() => void summary.refetch()}
      />
    ) : null

  return (
    <div className="flex animate-fade-up flex-col gap-3 motion-reduce:animate-none">
      <Bilingual en="Payments" as="h1" size="md" className="block font-display text-lg" />
      <TotalsTiles totals={totals} pending={pending} />
      {totalsNote}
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
