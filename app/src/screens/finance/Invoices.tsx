import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ListPageHeader } from '@/components/shell/ListPage'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { AdvancedFilters, type ActiveFilter, type FilterGroup } from '@/components/ui/AdvancedFilters'
import { ExportCenter, type ExportColumn } from '@/components/ui/ExportCenter'
import { Badge } from '@/components/ui/Badge'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { InvoiceRowActions } from './InvoiceActions'
import { RecordPaymentModal, type PayableInvoice } from './RecordPaymentModal'
import { fromHalalas, invoiceMoney } from './money'

type Invoice = RowOf<'invoices'>

/** Invoice status palette. Paid is brand blue, overdue is the warning orange,
 *  unpaid is neutral slate — no green or red anywhere (README §7).
 *
 *  `draft` and `partial` arrive from the API, which carries the full lifecycle
 *  the design's three statuses only sampled. */
export const INVOICE_STATUS: Record<string, readonly [string, string]> = {
  draft: ['var(--tint-neutral)', 'var(--text-muted)'],
  paid: ['var(--tint-blue)', 'var(--salis-blue)'],
  partial: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
  unpaid: ['var(--tint-neutral)', 'var(--text-muted)'],
  overdue: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  cancelled: ['var(--tint-neutral)', 'var(--text-muted)'],
}

/** The invoice's lifecycle status and, once it has a move, the move's payment state (F1-06). */
export function InvoiceStatusBadge({ status, paymentState }: { status: string; paymentState?: string | null }) {
  const { t } = usePreferences()
  const [background, color] = INVOICE_STATUS[status] ?? INVOICE_STATUS.unpaid
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge background={background} color={color}>
        {t(status[0].toUpperCase() + status.slice(1))}
      </Badge>
      <PaymentStateChip state={paymentState} />
    </span>
  )
}

/** `paymentState` of an invoice row; the fixture build's rows have none. */
export const paymentStateOf = (invoice: unknown): string | null =>
  (invoice as { paymentState?: string | null }).paymentState ?? null

/** The invoice as this screen hands it to the shared actions. */
function payable(invoice: Invoice): PayableInvoice {
  return invoice as unknown as PayableInvoice
}

/** Invoice register.
 *
 *  Every amount on this screen is the server's: `totalHalalas`, `paidHalalas`
 *  and `balanceHalalas` are computed by the API from the invoice's own lines
 *  and its payments, and rendered here without arithmetic. A build with no API
 *  configured falls back to the fixture's display string, which carries a total
 *  and nothing else — so the balance column is honestly blank rather than
 *  guessed. */
const INVOICE_EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'id', label: 'Invoice #' },
  { key: 'cust', label: 'Customer' },
  { key: 'due', label: 'Due Date' },
  { key: 'amount', label: 'Amount' },
  { key: 'balance', label: 'Balance' },
  { key: 'status', label: 'Status' },
]

export function Invoices() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data: invoices = [], isLoading, error, refetch } = useCollection('invoices')
  const [query, setQuery] = useState('')
  const [paying, setPaying] = useState<PayableInvoice | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([])
  const [showExport, setShowExport] = useState(false)

  const filterGroups = useMemo<FilterGroup[]>(() => {
    const statuses = [...new Set(invoices.map((inv) => inv.status))].filter(Boolean)
    return [
      { id: 'status', label: 'Status', icon: 'Activity', options: statuses },
    ]
  }, [invoices])

  const filtered = useMemo(() => {
    let result = invoices
    const needle = query.trim().toLowerCase()
    if (needle) {
      result = result.filter((invoice) =>
        [invoice.id, invoice.cust].some((field) => field.toLowerCase().includes(needle))
      )
    }
    if (activeFilters.length > 0) {
      const values = activeFilters.filter((f) => f.groupId === 'status').map((f) => f.value)
      if (values.length > 0) {
        result = result.filter((invoice) => values.includes(invoice.status))
      }
    }
    return result
  }, [invoices, query, activeFilters])

  const columns: Column<Invoice>[] = [
    { header: 'Invoice #', cell: (invoice) => invoice.id, code: true },
    { header: 'Customer', cell: (invoice) => invoice.cust },
    { header: 'Due Date', cell: (invoice) => invoice.due },
    {
      header: 'Amount',
      cell: (invoice) => (
        <Money sar={fromHalalas(invoiceMoney(invoice).totalHalalas)} className="font-semibold" />
      ),
    },
    {
      header: 'Balance',
      cell: (invoice) => <BalanceCell invoice={invoice} />,
    },
    { header: 'Status', cell: (invoice) => <InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} /> },
    {
      header: 'Actions',
      cell: (invoice) => (
        <InvoiceRowActions invoice={payable(invoice)} onRecordPayment={setPaying} />
      ),
    },
  ]

  if (isMobile) {
    return (
      <>
        <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
          <MobilePageHeader
            icon="Receipt"
            title={t('Invoices')}
            actions={
              can('invoices', 'c') ? (
                <Button
                  size="md"
                  onClick={() => navigate('/invoice-create')}
                  aria-label={t('New Invoice')}
                >
                  <Icon name="Plus" size={16} />
                  <span className="sr-only">{t('New Invoice')}</span>
                </Button>
              ) : null
            }
          />
          <div className="flex items-center gap-2">
            <Input
              type="search"
              aria-label={t('Search invoices...')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Search invoices...')}
              inputSize="sm"
              className="flex-1"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              aria-label={t('Filters')}
              aria-expanded={showFilters}
            >
              <Icon name="SlidersHorizontal" size={14} />
              {activeFilters.length > 0 ? `(${activeFilters.length})` : null}
            </Button>
          </div>
          {showFilters ? (
            <AdvancedFilters
              groups={filterGroups}
              active={activeFilters}
              onSelect={(groupId, value) => setActiveFilters((prev) => [...prev, { groupId, value }])}
              onRemove={(groupId, value) => setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))}
              onClear={() => setActiveFilters([])}
            />
          ) : null}
          {error ? (
            <Card className="p-4">
              <ErrorState
                title={t("Couldn't load the invoices")}
                description={error.message}
                onRetry={() => void refetch()}
              />
            </Card>
          ) : isLoading ? (
            <Loading label={t('Loading invoices...')} inline />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={query ? 'SearchX' : 'Receipt'}
              title={query ? t('No matching invoices') : t('No invoices yet')}
              description={
                query
                  ? t('Try a different customer or invoice number.')
                  : t('Invoices are raised when a job card is delivered.')
              }
            />
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((invoice) => (
                <MobileCard key={invoice.id} onClick={() => navigate(`/invoice-detail?id=${encodeURIComponent(invoice.id)}`)}>
                  <MobileCardHeader
                    title={invoice.id}
                    code
                    trailing={<InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} />}
                  />
                  <MobileCardRow>{invoice.cust}</MobileCardRow>
                  <MobileCardRow label={t('Due Date')}>{t(invoice.due)}</MobileCardRow>
                  <MobileCardRow label={t('Amount')}>
                    <Money
                      sar={fromHalalas(invoiceMoney(invoice).totalHalalas)}
                      className="font-semibold text-heading"
                    />
                  </MobileCardRow>
                  <MobileCardRow label={t('Balance')}>
                    <BalanceCell invoice={invoice} />
                  </MobileCardRow>
                  <div className="border-t border-border pt-2.5">
                    <InvoiceRowActions invoice={payable(invoice)} onRecordPayment={setPaying} labelled />
                  </div>
                </MobileCard>
              ))}
            </div>
          )}
        </div>
        {paying ? (
          <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
        ) : null}
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Invoices')}
        search={{ value: query, onChange: setQuery, placeholder: t('Search invoices...') }}
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
              <Icon name="SlidersHorizontal" size={16} />
              {t('Filters')}
              {activeFilters.length > 0 ? ` (${activeFilters.length})` : null}
            </Button>
            <Button variant="outline" size="md" onClick={() => { setShowExport(!showExport) }}>
              <Icon name="Download" size={16} />
              {t('Export')}
            </Button>
            {can('invoices', 'c') ? (
              <Button size="md" onClick={() => navigate('/invoice-create')}>
                <Icon name="Plus" size={16} />
                {t('New Invoice')}
              </Button>
            ) : null}
          </>
        }
      />

      {showFilters ? (
        <AdvancedFilters
          groups={filterGroups}
          active={activeFilters}
          onSelect={(groupId, value) => setActiveFilters((prev) => [...prev, { groupId, value }])}
          onRemove={(groupId, value) => setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))}
          onClear={() => setActiveFilters([])}
        />
      ) : null}

      {showExport ? (
        <ExportCenter
          title="Export Invoices"
          description="Export invoice records to a file"
          columns={INVOICE_EXPORT_COLUMNS}
          totalRows={filtered.length}
          onExport={async () => { /* server-side export */ }}
          className="mb-4"
        />
      ) : null}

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
          caption="Invoices"
          columns={columns}
          rows={filtered}
          rowKey={(invoice) => invoice.id}
          loading={isLoading}
          onRowClick={(invoice) => navigate(`/invoice-detail?id=${encodeURIComponent(invoice.id)}`)}
          mobileCard={(invoice) => (
            <>
              <MobileCardHeader
                title={invoice.id}
                code
                trailing={<InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} />}
              />
              <MobileCardRow>{invoice.cust}</MobileCardRow>
              <MobileCardRow label={t('Due Date')}>{t(invoice.due)}</MobileCardRow>
              <MobileCardRow label={t('Amount')}>
                <Money
                  sar={fromHalalas(invoiceMoney(invoice).totalHalalas)}
                  className="font-semibold text-heading"
                />
              </MobileCardRow>
              <MobileCardRow label={t('Balance')}>
                <BalanceCell invoice={invoice} />
              </MobileCardRow>
              {/* Outside `MobileCardRow`: that row truncates its content, which
                  is right for a value and wrong for a row of buttons. */}
              <div className="border-t border-border pt-2.5">
                <InvoiceRowActions invoice={payable(invoice)} onRecordPayment={setPaying} labelled />
              </div>
            </>
          )}
          empty={
            <EmptyState
              icon={query ? 'SearchX' : 'Receipt'}
              title={query ? t('No matching invoices') : t('No invoices yet')}
              description={
                query
                  ? t('Try a different customer or invoice number.')
                  : t('Invoices are raised when a job card is delivered.')
              }
            />
          }
        />
      )}

      {paying ? (
        <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
      ) : null}
    </>
  )
}

/** Outstanding money is orange — it is the number that needs chasing. A
 *  settled invoice shows a blue zero rather than an empty cell, because a blank
 *  reads as "unknown" and a settled invoice is a known nothing. */
function BalanceCell({ invoice }: { invoice: Invoice }) {
  const { t } = usePreferences()
  const money = invoiceMoney(invoice)
  if (!money.fromServer) {
    return (
      <span className="text-[11px] text-muted" title={t('Needs the API')}>
        —
      </span>
    )
  }
  return (
    <Money
      sar={fromHalalas(money.balanceHalalas)}
      className={
        money.balanceHalalas > 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-salis-blue'
      }
    />
  )
}
