// Design: project/workshop-flow/Invoices.dc.html
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ListToolbar } from '@/components/shell/ListPage'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Pagination } from '@/components/ui/Pagination'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Select } from '@/components/ui/Select'
import { ExportCenter, type ExportColumn } from '@/components/ui/ExportCenter'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { formatDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useWorkshopTimeZone, workshopDayOf, workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useWholeCollection, type RowOf } from '@/data/useCollection'
import { downloadCsv, num, toCsv } from '@/lib/csv'
import { InvoiceRowActions, useInvoiceLifecycle } from './InvoiceActions'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Unavailable } from '@/components/ui/Unavailable'
import { financeReports } from '@/data/repository'
import { INVOICE_PAYABLE_STATUSES } from '@contract'
import { isInvoiceOverdue } from '@contract/rules/overdue'
import { useInvoicesSummary } from '../accounting/useFinanceReports'
import { INVOICE_STATUS_LABEL, duplicateOfInvoice, invoiceStatusLabel } from './invoice-status'
import { RecordPaymentModal, type PayableInvoice } from './RecordPaymentModal'
import { fromHalalas, invoiceMoney } from './money'
import { Sentence } from './sentence'
import { zatcaLabel } from './zatca-label'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

type Invoice = RowOf<'invoices'>

/** The invoice statuses this register renders, and the chip each one wears.
 *
 *  Tones come from `STATUS_TONE` (master §2): draft, unpaid and cancelled are
 *  neutral, part-paid is in progress, paid is finished (solid blue), overdue
 *  is attention (orange-tint). Status is never colour alone — the chip
 *  carries the word. The labels are the contract's whole lifecycle
 *  (`invoice-status.ts`), so a raw server value never reaches `t()`. */
export const INVOICE_STATUS: Readonly<Record<string, string>> = INVOICE_STATUS_LABEL

export function InvoiceStatusBadge({
  status,
  paymentState,
  late = false,
  duplicateOf = null,
}: {
  status: string
  paymentState?: string | null
  /** The due date has passed (`invoiceIsLate`). Said beside the status, since an
   *  unpaid or part-paid invoice stays so when it falls due; an invoice whose
   *  stored status is already `overdue` does not say it twice. */
  late?: boolean
  /** The invoice this one repeats (`duplicateOfInvoice`), when it is one. */
  duplicateOf?: string | null
}) {
  const { t } = usePreferences()
  const label = invoiceStatusLabel(status)
  const chip = <StatusChip tone={statusTone(status)}>{t(label)}</StatusChip>
  const sayLate = late && status !== 'overdue'
  if (!paymentState && !sayLate && !duplicateOf) return chip
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {chip}
      {paymentState ? <PaymentStateChip state={paymentState} /> : null}
      {sayLate ? <StatusChip tone="attention">{t('Overdue')}</StatusChip> : null}
      {duplicateOf ? <StatusChip tone="attention">{t('Repeats another invoice')}</StatusChip> : null}
    </span>
  )
}

/** `paymentState` of an invoice row; the fixture build's rows have none. */
export const paymentStateOf = (invoice: unknown): string | null =>
  (invoice as { paymentState?: string | null }).paymentState ?? null

/** The calendar day of an ISO instant in the workshop's own time zone, which is
 *  the one the organization configured and Riyadh's when it set none. */
const dayOf = (iso: string | null | undefined, timeZone: string): string | null =>
  iso && !Number.isNaN(Date.parse(iso)) ? workshopDayOf(new Date(iso), timeZone) : null

/** The columns `GET /invoices` serves beside the fixture's shape
 *  (`invoiceRow` in packages/contract); absent on a fixture row. */
interface InvoiceServerExtras {
  issuedAt?: string | null
  jobCardId?: string | null
  zatcaStatus?: string | null
  /** The due date as a calendar day, `YYYY-MM-DD`.
   *
   *  The row's own `due` is that day already drawn for an English reader,
   *  and a question cannot be asked of a display string. This is what the
   *  one overdue rule is asked about. */
  dueDate?: string | null
}
const extrasOf = (invoice: unknown) => invoice as InvoiceServerExtras

/** ZATCA statuses at which the authority has accepted the document. */
const ZATCA_DONE = new Set(['cleared', 'reported'])

const TABS = ['all', 'unpaid', 'partial', 'overdue', 'paid'] as const
type Tab = (typeof TABS)[number]
const TAB_LABEL: Record<Tab, string> = {
  all: 'All',
  unpaid: 'Unpaid',
  partial: 'Partial',
  overdue: 'Overdue',
  paid: 'Paid',
}
type Period = 'all' | 'today' | 'month'
const PERIOD_LABEL: Record<Period, string> = {
  all: 'All time',
  today: 'Today',
  month: 'This month',
}

const detailPath = (invoice: { id: string }) => `/invoice-detail?id=${encodeURIComponent(invoice.id)}`

/** The invoice as this screen hands it to the shared actions. */
function payable(invoice: Invoice): PayableInvoice {
  return invoice as unknown as PayableInvoice
}

/** Invoice register, laid out as the workshop-flow board
 *  `Invoices{,.Mobile}.dc.html`.
 *
 *  Every amount on this screen is the server's: `totalHalalas`, `paidHalalas`
 *  and `balanceHalalas` are computed by the API from the invoice's own lines
 *  and its payments, and rendered here without arithmetic of our own. No tile
 *  adds rows up in the browser: «Outstanding» and its overdue part are
 *  `GET /invoices/summary` (`useInvoicesSummary`), the server's per-status
 *  outstanding over every invoice in scope, read for the statuses still
 *  collectable (`INVOICE_PAYABLE_STATUSES`). A build with no API configured
 *  falls back to the fixture's display string, which carries a total and
 *  nothing else — so the balance column is honestly blank rather than
 *  guessed, and the tiles say they need the live server.
 *
 *  Drawn on the board and backed here: Invoiced today (the summary over
 *  today's issue date), Outstanding with its overdue part, the
 *  ZATCA tile and column (from `zatcaStatus`), the Job column (`jobCardId`),
 *  the status tabs and the period filter (client-side over the loaded
 *  register, on `issuedAt`).
 *
 *  Drawn on the board and NOT here, said so on the page:
 *  - «Collected today» and its method split: the payment rows carry a
 *    display date, not an instant, so a day's takings cannot be read from them
 *    without guessing;
 *  - «Credit note»: raised from the invoice itself, not from the register. */
const INVOICE_EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'id', label: 'Invoice #' },
  { key: 'cust', label: 'Customer' },
  { key: 'due', label: 'Due Date' },
  { key: 'amount', label: 'Amount' },
  { key: 'balance', label: 'Balance' },
  { key: 'status', label: 'Status' },
]

/** How many invoices a page of the register shows. */
const PAGE_SIZE = 25

export function Invoices() {
  const { t, language } = usePreferences()
  /* On a phone the shell's navy app bar is the only header, and it names
   * the page as the board's mobile canvas does; without this it fell back
   * to the wordmark or the nav section's label. */
  useMobileAppBar({ title: t('Invoices') })
  const { can, canScreen } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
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
  const summary = useInvoicesSummary({})
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [paying, setPaying] = useState<PayableInvoice | null>(null)
  const lifecycle = useInvoiceLifecycle()
  const [tab, setTab] = useState<Tab>('all')
  const [period, setPeriod] = useState<Period>('all')
  const [showExport, setShowExport] = useState(false)

  /* Job codes for the Job column, read only where the role may view job
   * cards; without them the column links to the job by its id. */
  const mayViewJobs = can('jobcards', 'v')
  const jobs = useWholeCollection('jobs', undefined, { enabled: mayViewJobs })
  const jobCode = useMemo(() => {
    const byId = new Map<string, string>()
    for (const job of jobs.data ?? []) {
      const row = job as unknown as { _id?: string; id: string }
      if (row._id) byId.set(row._id, row.id)
    }
    return byId
  }, [jobs.data])

  /* Today, in the workshop's own calendar. Read once, so the badge on a
   * row and the filter that finds it are asked about the same day. */
  const timeZone = useWorkshopTimeZone()
  const today = workshopToday(timeZone)
  const issuedToday = useInvoicesSummary({ from: today, to: today })

  /** Whether this invoice is late.
   *
   *  The one overdue rule, asked about this row: the due date has passed
   *  and the money can still be paid. The stored `overdue` status is a
   *  snapshot of a moment — only an ageing job writes it, and no route
   *  performs one — so an invoice that passed its due date last night was
   *  still `unpaid`, and a board that filtered on the status said it was
   *  not late on the day it was.
   *
   *  A row with no due date — a fixture build, where the design's display
   *  string is all there is — falls back to the stored status, so the board
   *  never calls an invoice on time when the server has already said it is
   *  late. */
  const isLate = (invoice: Invoice) => {
    const served = (invoice as { overdue?: boolean }).overdue
    if (served !== undefined) return served
    const dueDate = extrasOf(invoice).dueDate ?? null
    if (!dueDate) return invoice.status === 'overdue'
    return isInvoiceOverdue({ dueDate, status: invoice.status, today })
  }

  const filtered = useMemo(() => {
    let result: readonly Invoice[] = invoices
    const needle = query.trim().toLowerCase()
    if (needle) {
      result = result.filter((invoice) =>
        [invoice.id, invoice.cust].some((field) => field.toLowerCase().includes(needle))
      )
    }
    if (tab === 'overdue') result = result.filter((invoice) => isLate(invoice))
    else if (tab !== 'all') result = result.filter((invoice) => invoice.status === tab)
    if (period !== 'all') {
      result = result.filter((invoice) => {
        const day = dayOf(extrasOf(invoice).issuedAt, timeZone)
        if (!day) return false
        return period === 'today' ? day === today : day.slice(0, 7) === today.slice(0, 7)
      })
    }
    return result
  }, [invoices, query, tab, period, today, timeZone])

  /** The page in view. The register itself is the whole set; this is how much
   *  of it is drawn at once. */
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const tabs = (
    <ChipGroup label={t('Status')}>
      {TABS.map((id) => (
        <Chip
          key={id}
          label={t(TAB_LABEL[id])}
          selected={tab === id}
          onToggle={() => {
            setTab(id)
            setPage(1)
          }}
        />
      ))}
    </ChipGroup>
  )

  const periodPicker = (
    <Select
      aria-label={t('Period')}
      value={period}
      onChange={(event) => {
        setPeriod(event.target.value as Period)
        setPage(1)
      }}
      className="w-full sm:w-[180px]"
    >
      {(Object.keys(PERIOD_LABEL) as Period[]).map((id) => (
        <option key={id} value={id}>
          {t(PERIOD_LABEL[id])}
        </option>
      ))}
    </Select>
  )

  const jobCell = (invoice: Invoice) => {
    const jobId = extrasOf(invoice).jobCardId
    if (!jobId) return <span className="text-xs text-muted">—</span>
    return (
      <Link
        to={`/job-card-detail?id=${encodeURIComponent(jobId)}`}
        onClick={(event) => event.stopPropagation()}
        className="font-mono text-[13px] text-salis-blue"
        dir="ltr"
      >
        {jobCode.get(jobId) ?? t('Job card')}
      </Link>
    )
  }

  const zatcaCell = (invoice: Invoice) => (
    <ZatcaCell status={invoice.status} zatcaStatus={extrasOf(invoice).zatcaStatus} />
  )

  const columns: Column<Invoice>[] = [
    { header: 'Invoice #', kind: 'id', cell: (invoice) => invoice.id, to: detailPath, sortKey: 'id', sortValue: (invoice) => invoice.id },
    { header: 'Customer', cell: (invoice) => invoice.cust },
    { header: 'Job', cell: jobCell },
    /* Through the shared formatter: the fixture carries a pre-formatted
     * English date and the server an ISO one, and either read as English
     * on an Arabic page. */
    { header: 'Due Date', cell: (invoice) => <span dir="ltr" className="font-mono">{formatDate(invoice.due, language)}</span> },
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
    {
      header: 'Status',
      cell: (invoice) => (
        <InvoiceStatusBadge
          status={invoice.status}
          paymentState={paymentStateOf(invoice)}
          late={isLate(invoice)}
          duplicateOf={duplicateOfInvoice(invoice)}
        />
      ),
      sortKey: 'status',
      sortValue: (invoice) => invoice.status,
    },
    { header: 'ZATCA', cell: zatcaCell },
    {
      header: 'Actions',
      cell: (invoice) => (
        <InvoiceRowActions invoice={payable(invoice)} lifecycle={lifecycle} onRecordPayment={setPaying} />
      ),
    },
  ]

  const emptyState = (
    <EmptyState
      icon={query ? 'SearchX' : 'Receipt'}
      title={query ? t('No matching invoices') : t('No invoices yet')}
      description={
        query
          ? t('Try a different customer or invoice number.')
          : t('Invoices are raised when a job card is delivered.')
      }
    />
  )

  const card = (invoice: Invoice) => (
    <>
      <MobileCardHeader
        title={invoice.id}
        code
        trailing={
          <InvoiceStatusBadge
            status={invoice.status}
            late={isLate(invoice)}
            duplicateOf={duplicateOfInvoice(invoice)}
          />
        }
      />
      <MobileCardRow>{invoice.cust}</MobileCardRow>
      <MobileCardRow label={t('Job')}>{jobCell(invoice)}</MobileCardRow>
      <MobileCardRow label={t('Due Date')}>
        {/* Formatted like the table's own column above; the phone card
            was the half that still read the fixture date straight out. */}
        <span dir="ltr" className="font-mono">{formatDate(invoice.due, language)}</span>
      </MobileCardRow>
      <MobileCardRow label={t('Amount')}>
        <Money
          sar={fromHalalas(invoiceMoney(invoice).totalHalalas)}
          className="font-semibold text-heading"
        />
      </MobileCardRow>
      <MobileCardRow label={t('Balance')}>
        <BalanceCell invoice={invoice} />
      </MobileCardRow>
      <MobileCardRow label={t('ZATCA')}>{zatcaCell(invoice)}</MobileCardRow>
      {/* Outside `MobileCardRow`: that row truncates its content, which
          is right for a value and wrong for a row of buttons. */}
      <div className="border-t border-border pt-2.5">
        <InvoiceRowActions invoice={payable(invoice)} lifecycle={lifecycle} onRecordPayment={setPaying} labelled />
      </div>
    </>
  )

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
          <Input
            type="search"
            aria-label={t('Search invoices...')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
            }}
            placeholder={t('Search invoices...')}
            inputSize="sm"
          />
          {tabs}
          {periodPicker}
          <NotAvailable
            title="Collected today is not available yet"
            reason="Payments carry a display date rather than an instant, so a day's takings cannot be read from them. To credit an invoice, open it and choose Credit note."
          />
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
            emptyState
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((invoice) => (
                <MobileCard key={invoice.id} onClick={() => navigate(detailPath(invoice))}>
                  {card(invoice)}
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
        {lifecycle.dialog}
        {paying ? (
          <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
        ) : null}
      </>
    )
  }

  /* «Outstanding» is the server's: `GET /invoices/summary` returns the
   * outstanding per status over every invoice in scope, and the tile reads the
   * rows for the statuses still collectable. No invoice row is added up here. */
  const payableRows = (summary.data?.byStatus ?? []).filter((row) =>
    (INVOICE_PAYABLE_STATUSES as readonly string[]).includes(row.status),
  )
  const outstanding = summary.data
    ? payableRows.reduce((sum, row) => sum + row.outstandingHalalas, 0)
    : null
  /* Late is the server's figure too: the due date has passed, by the same rule
   * the rows below use. The stored `overdue` status alone misses every invoice
   * that fell due since it was written. */
  const overdueBalance = summary.data?.overdueHalalas ?? null
  const liveReason = financeReports === null ? t('Needs the live server') : null

  const withZatca = invoices.filter((invoice) => extrasOf(invoice).zatcaStatus)
  const zatcaDone = withZatca.filter((invoice) => ZATCA_DONE.has(extrasOf(invoice).zatcaStatus ?? '')).length

  function exportRows(keys: string[]) {
    const chosen = INVOICE_EXPORT_COLUMNS.filter((column) => keys.includes(column.key))
    if (chosen.length === 0) throw new Error(t('Choose at least one column to export.'))
    const value = (invoice: Invoice, key: string): unknown => {
      const money = invoiceMoney(invoice)
      if (key === 'amount') return num(fromHalalas(money.totalHalalas).toFixed(2))
      if (key === 'balance') return money.fromServer ? num(fromHalalas(money.balanceHalalas).toFixed(2)) : ''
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
        subtitle="ZATCA tax invoices, VAT 15% on every line"
        secondaryActions={
          <>
            {canScreen('Accounts-Receivable') ? (
              <Button variant="ghost" size="md" onClick={() => navigate('/accounts-receivable')}>
                {t('Accounts Receivable')}
              </Button>
            ) : null}
            {can('payments', 'v') ? (
              <Button variant="ghost" size="md" onClick={() => navigate('/daily-close')}>
                {t('Daily close')}
              </Button>
            ) : null}
            {/* Export needs the export letter on invoices (audit RA5, RD3). */}
            {can('invoices', 'x') ? (
              <Button variant="secondary" size="md" onClick={() => { setShowExport(!showExport) }} aria-expanded={showExport}>
                <Icon name="Download" size={16} />
                {t('Export')}
              </Button>
            ) : null}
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
          label={t('Invoiced today')}
          labelEn="Invoiced today"
          icon="Receipt"
          value={
            issuedToday.data ? (
              <Money halalas={issuedToday.data.invoicedHalalas} bare />
            ) : liveReason || issuedToday.isError ? (
              <Unavailable
                label="Invoiced today"
                reason={liveReason ?? t('The invoice totals could not be read.')}
              />
            ) : (
              '—'
            )
          }
        />
        <KpiCard
          label={t('Outstanding')}
          labelEn="Outstanding"
          icon="Wallet"
          value={
            outstanding !== null ? (
              <Money halalas={outstanding} bare />
            ) : liveReason || summary.isError ? (
              <Unavailable
                label="Outstanding"
                reason={liveReason ?? t('The invoice totals could not be read.')}
              />
            ) : (
              '—'
            )
          }
          context={
            outstanding === null ? (
              liveReason || summary.isError ? undefined : t('Loading the invoice totals…')
            ) : overdueBalance && overdueBalance > 0 ? (
              <Sentence template={t('{amount} of it overdue')} values={{ amount: <Money halalas={overdueBalance} bare /> }} />
            ) : (
              t('SAR still to collect')
            )
          }
          tone={overdueBalance && overdueBalance > 0 ? 'attention' : 'default'}
        />
        <KpiCard
          label={t('ZATCA status')}
          labelEn="ZATCA status"
          icon="ShieldCheck"
          value={
            withZatca.length === 0 ? (
              '—'
            ) : (
              <span dir="ltr" className="font-mono">{`${zatcaDone} / ${withZatca.length}`}</span>
            )
          }
          context={
            withZatca.length === 0
              ? t('No invoice has a ZATCA status yet')
              : t('Cleared or reported with ZATCA')
          }
        />
      </KpiGrid>

      <NotAvailable
        title="Collected today is not available yet"
        reason="Payments carry a display date rather than an instant, so a day's takings cannot be read from them. To credit an invoice, open it and choose Credit note."
      />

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
              {tabs}
              {periodPicker}
            </ListToolbar>
          }
          mobileCard={card}
          empty={emptyState}
        />
      )}

      {lifecycle.dialog}
      {paying ? (
        <RecordPaymentModal invoice={paying} open onClose={() => setPaying(null)} />
      ) : null}
    </div>
  )
}

/** Where the invoice stands with ZATCA, in words and an icon, from the
 *  server's `zatcaStatus` alone — never a clearance the server did not report.
 *  Accepted by the authority is blue; anything still waiting or turned away is
 *  orange. */
function ZatcaCell({ status, zatcaStatus }: { status: string; zatcaStatus?: string | null }) {
  const { t } = usePreferences()
  const done = ZATCA_DONE.has(zatcaStatus ?? '')
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
        done ? 'text-salis-blue' : 'text-salis-orange-ink'
      }`}
    >
      <Icon name={done ? 'Check' : 'Clock'} size={12} />
      {t(zatcaLabel(status, zatcaStatus))}
    </span>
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
      <span className="text-xs text-muted" title={t('Needs the live server')}>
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
