// Design: project/workshop-flow/Invoices.dc.html
// Design (phone): project/workshop-flow/Invoices.Mobile.dc.html
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ListToolbar } from '@/components/shell/ListPage'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Pagination } from '@/components/ui/Pagination'
import { FilterChips } from '@/components/ui/Tabs'
import { MobileCard, MobileCardHeader, MobileCardRow, MobileTabBar, MobileTopHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { WORKSHOP_TABS } from '@/screens/dashboard/MainDashboard'
import { AdvancedFilters, type ActiveFilter, type FilterGroup } from '@/components/ui/AdvancedFilters'
import { ExportCenter, type ExportColumn } from '@/components/ui/ExportCenter'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useWholeCollection, type RowOf } from '@/data/useCollection'
import { downloadCsv, toCsv } from '../accounting/reporting'
import { InvoiceRowActions } from './InvoiceActions'
import { RecordPaymentModal, type PayableInvoice } from './RecordPaymentModal'
import { fromHalalas, invoiceMoney } from './money'
import { zatcaLabel } from './zatca-label'

type Invoice = RowOf<'invoices'>

/** The invoice statuses this register renders, and the chip each one wears.
 *
 *  Tones come from `STATUS_TONE` (master §2): draft, unpaid and cancelled are
 *  neutral, part-paid is in progress, paid is finished (solid blue), overdue
 *  is attention (orange-tint). Status is never colour alone — the chip
 *  carries the word. `draft` and `partial` arrive from the API, which carries
 *  the full lifecycle the design's three statuses only sampled. */
export const INVOICE_STATUS: Record<string, string> = {
  draft: 'Draft',
  paid: 'Paid',
  partial: 'Partial',
  unpaid: 'Unpaid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
}

export function InvoiceStatusBadge({ status, paymentState }: { status: string; paymentState?: string | null }) {
  const { t } = usePreferences()
  const label = INVOICE_STATUS[status] ?? (status ? status[0].toUpperCase() + status.slice(1) : '')
  const chip = <StatusChip tone={statusTone(status)}>{t(label)}</StatusChip>
  if (!paymentState) return chip
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {chip}
      <PaymentStateChip state={paymentState} />
    </span>
  )
}

/** `paymentState` of an invoice row; the fixture build's rows have none. */
export const paymentStateOf = (invoice: unknown): string | null =>
  (invoice as { paymentState?: string | null }).paymentState ?? null

const detailPath = (invoice: { id: string }) => `/invoice-detail?id=${encodeURIComponent(invoice.id)}`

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

/** The board's filter row: everything, what still awaits money, what is
 *  settled. Credit notes are not an invoice status in this system (a credit
 *  note is its own document), so the board's fourth chip is not drawn. */
type InvoiceView = 'all' | 'open' | 'paid'
const VIEW_FILTER: Record<InvoiceView, (status: string) => boolean> = {
  all: () => true,
  open: (status) => status === 'unpaid' || status === 'partial' || status === 'overdue',
  paid: (status) => status === 'paid',
}

/** How many invoices a page of the register shows. */
const PAGE_SIZE = 25

export function Invoices() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const openNav = useMobileNav()
  /* The whole register, not its first page.
   *
   *  Every figure on this screen is a figure over the register: the
   *  outstanding balance, the overdue and unpaid counts, the export. They
   *  were computed over the API's default page of 25 invoices, so a garage
   *  with more invoices than that showed an outstanding balance that was a
   *  fraction of the truth — a total made from one page, looking like a
   *  total — and exported a file of 25 invoices from a register of hundreds.
   *  `useWholeCollection` reads the pages until one comes back short, so the
   *  figures are the register's, and the screen paginates over the whole set
   *  rather than over a page of it. */
  const { data: invoices = [], isLoading, error, refetch } = useWholeCollection('invoices')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [paying, setPaying] = useState<PayableInvoice | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([])
  const [showExport, setShowExport] = useState(false)
  const [view, setView] = useState<InvoiceView>('all')

  const filterGroups = useMemo<FilterGroup[]>(() => {
    const statuses = [...new Set(invoices.map((inv) => inv.status))].filter(Boolean)
    return [
      { id: 'status', label: 'Status', icon: 'Activity', options: statuses },
    ]
  }, [invoices])

  const filtered = useMemo(() => {
    let result = invoices.filter((invoice) => VIEW_FILTER[view](invoice.status))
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
  }, [invoices, query, activeFilters, view])

  /** The page in view. The register itself is the whole set; this is how much
   *  of it is drawn at once. */
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const columns: Column<Invoice>[] = [
    { header: 'Invoice #', kind: 'id', cell: (invoice) => invoice.id, to: detailPath, sortKey: 'id', sortValue: (invoice) => invoice.id },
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
    { header: 'Status', cell: (invoice) => <InvoiceStatusBadge status={invoice.status} paymentState={paymentStateOf(invoice)} />, sortKey: 'status', sortValue: (invoice) => invoice.status },
    {
      header: 'ZATCA',
      cell: (invoice) => (
        <span className="text-xs text-body">
          {t(zatcaLabel(invoice.status, (invoice as { zatcaStatus?: string | null }).zatcaStatus))}
        </span>
      ),
    },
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
        {/* `/invoices` is in `OWNS_MOBILE_CHROME`: navy header with the search,
         *  one scroller, the workshop tab bar (Invoices.Mobile). */}
        <MobileTopHeader
          title="Invoices"
          search={{
            value: query,
            onChange: (value) => {
              setQuery(value)
              setPage(1)
            },
            placeholder: t('Search invoices...'),
          }}
          action={
            <span className="ms-auto flex items-center gap-2">
              {can('payments', 'v') ? (
                <Button variant="secondary" size="md" onClick={() => navigate('/daily-close')}>
                  {t('Daily close')}
                </Button>
              ) : null}
              {can('invoices', 'c') ? (
                <Button size="md" onClick={() => navigate('/invoice-create')} aria-label={t('New Invoice')}>
                  <Icon name="Plus" size={16} />
                  <span className="sr-only">{t('New Invoice')}</span>
                </Button>
              ) : null}
            </span>
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          <FilterChips
            label="Filter"
            value={view}
            onChange={(next) => {
              setView(next as InvoiceView)
              setPage(1)
            }}
            options={[
              { id: 'all', label: 'All', count: invoices.length },
              { id: 'open', label: 'Open', count: invoices.filter((invoice) => VIEW_FILTER.open(invoice.status)).length },
              { id: 'paid', label: 'Paid', count: invoices.filter((invoice) => VIEW_FILTER.paid(invoice.status)).length },
            ]}
          />
          <div className="flex items-center gap-2">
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
            <Button variant="ghost" size="sm" onClick={() => navigate('/accounts-receivable')}>
              {t('Accounts Receivable')}
            </Button>
          </div>
          {showFilters ? (
            <AdvancedFilters
              groups={filterGroups}
              active={activeFilters}
              onSelect={(groupId, value) => {
                setActiveFilters((prev) => [...prev, { groupId, value }])
                setPage(1)
              }}
              onRemove={(groupId, value) => {
                setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))
                setPage(1)
              }}
              onClear={() => {
                setActiveFilters([])
                setPage(1)
              }}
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
              {pageRows.map((invoice) => (
                <MobileCard key={invoice.id} onClick={() => navigate(detailPath(invoice))}>
                  <MobileCardHeader
                    title={invoice.id}
                    code
                    trailing={<InvoiceStatusBadge status={invoice.status} />}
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
          {filtered.length > PAGE_SIZE ? (
            <Pagination
              page={current}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          ) : null}
        </div>
        <MobileTabBar items={WORKSHOP_TABS} onOpenNav={openNav} />
        {paying ? (
          <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
        ) : null}
      </>
    )
  }

  /* The KPI row reads only the server's money columns. A fixture row carries
   * a display total and no balance, so the outstanding figure is a dash
   * rather than a sum of guesses. */
  const fromServer = invoices.length > 0 && invoices.every((invoice) => invoiceMoney(invoice).fromServer)
  const outstanding = fromServer
    ? invoices
        .filter((invoice) => invoice.status !== 'cancelled' && invoice.status !== 'draft')
        .reduce((sum, invoice) => sum + invoiceMoney(invoice).balanceHalalas, 0)
    : null
  const overdue = invoices.filter((invoice) => invoice.status === 'overdue').length
  const unpaid = invoices.filter((invoice) => invoice.status === 'unpaid' || invoice.status === 'partial').length
  const paid = invoices.filter((invoice) => invoice.status === 'paid').length

  function exportRows(keys: string[]) {
    const chosen = INVOICE_EXPORT_COLUMNS.filter((column) => keys.includes(column.key))
    if (chosen.length === 0) throw new Error(t('Choose at least one column to export.'))
    const value = (invoice: Invoice, key: string): unknown => {
      const money = invoiceMoney(invoice)
      if (key === 'amount') return fromHalalas(money.totalHalalas).toFixed(2)
      if (key === 'balance') return money.fromServer ? fromHalalas(money.balanceHalalas).toFixed(2) : ''
      return (invoice as unknown as Record<string, unknown>)[key] ?? ''
    }
    const csv = toCsv(
      chosen.map((column) => t(column.label)),
      filtered.map((invoice) => chosen.map((column) => value(invoice, column.key))),
    )
    if (!downloadCsv('invoices.csv', csv)) throw new Error(t('This browser could not save the file.'))
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Invoices"
        titleEn="Invoices"
        breadcrumb={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Invoices' }]}
        subtitle="ZATCA tax invoices, VAT 15% on every line"
        secondaryActions={
          <>
            <Button variant="ghost" size="md" onClick={() => navigate('/accounts-receivable')}>
              {t('Accounts Receivable')}
            </Button>
            {can('payments', 'v') ? (
              <Button variant="ghost" size="md" onClick={() => navigate('/daily-close')}>
                {t('Daily close')}
              </Button>
            ) : null}
            <Button variant="secondary" size="md" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
              <Icon name="SlidersHorizontal" size={16} />
              {t('Filters')}
              {activeFilters.length > 0 ? ` (${activeFilters.length})` : null}
            </Button>
            <Button variant="secondary" size="md" onClick={() => { setShowExport(!showExport) }} aria-expanded={showExport}>
              <Icon name="Download" size={16} />
              {t('Export')}
            </Button>
          </>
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

      <KpiGrid label="Invoice summary">
        <KpiCard
          label={t('Outstanding')}
          labelEn="Outstanding"
          icon="Wallet"
          value={outstanding === null ? '—' : <Money halalas={outstanding} bare />}
          context={outstanding === null ? t('Balances arrive from the live API') : t('SAR still to collect')}
        />
        <KpiCard
          label={t('Overdue')}
          labelEn="Overdue"
          icon="AlertTriangle"
          tone={overdue > 0 ? 'attention' : 'default'}
          value={overdue}
          context={t('Past the due date')}
        />
        <KpiCard label={t('Awaiting payment')} labelEn="Awaiting payment" icon="Clock" value={unpaid} context={t('Unpaid or part-paid')} />
        <KpiCard label={t('Paid')} labelEn="Paid" icon="CircleCheck" value={paid} context={t('Settled in full')} />
      </KpiGrid>

      <FilterChips
        label="Filter"
        value={view}
        onChange={(next) => {
          setView(next as InvoiceView)
          setPage(1)
        }}
        options={[
          { id: 'all', label: 'All', count: invoices.length },
          { id: 'open', label: 'Open', count: invoices.filter((invoice) => VIEW_FILTER.open(invoice.status)).length },
          { id: 'paid', label: 'Paid', count: invoices.filter((invoice) => VIEW_FILTER.paid(invoice.status)).length },
        ]}
      />
      {showFilters ? (
        <AdvancedFilters
          groups={filterGroups}
          active={activeFilters}
          onSelect={(groupId, value) => {
            setActiveFilters((prev) => [...prev, { groupId, value }])
            setPage(1)
          }}
          onRemove={(groupId, value) => {
            setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))
            setPage(1)
          }}
          onClear={() => {
            setActiveFilters([])
            setPage(1)
          }}
        />
      ) : null}

      {showExport ? (
        <ExportCenter
          title={t('Export Invoices')}
          description={t('The invoices in view, as a CSV file.')}
          formats={['csv']}
          columns={INVOICE_EXPORT_COLUMNS.map((column) => ({ ...column, label: t(column.label) }))}
          totalRows={filtered.length}
          onExport={async (_format, keys) => exportRows(keys)}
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
          rows={pageRows}
          rowKey={(invoice) => invoice.id}
          loading={isLoading}
          onRowClick={(invoice) => navigate(detailPath(invoice))}
          pagination={
            filtered.length > PAGE_SIZE
              ? { page: current, pageSize: PAGE_SIZE, total: filtered.length, onPageChange: setPage }
              : undefined
          }
          toolbar={
            <ListToolbar>
              <Search
                value={query}
                onChange={(value) => {
                  setQuery(value)
                  setPage(1)
                }}
                placeholder={t('Search invoices...')}
                className="w-full sm:w-[280px]"
              />
            </ListToolbar>
          }
          mobileCard={(invoice) => (
            <>
              <MobileCardHeader
                title={invoice.id}
                code
                trailing={<InvoiceStatusBadge status={invoice.status} />}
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
    </div>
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
      <span className="text-xs text-muted" title={t('Needs the API')}>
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
