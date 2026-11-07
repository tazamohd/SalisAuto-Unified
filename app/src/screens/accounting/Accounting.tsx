import { useMemo, useState } from 'react'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ListPageHeader } from '@/components/shell/ListPage'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { MobileActionBar, MobileCardHeader, MobileCardRow, MobilePageHeader, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, parseSar } from '@/components/ui/Money'
import { ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { RaiseReceiptModal } from '@/screens/finance/RaiseReceiptModal'
import { AccountFormModal } from './AccountFormModal'
import { JournalEntryFormModal } from './JournalEntryFormModal'
import { PeriodLock } from './PeriodLock'
import { ExpenseFormModal } from './ExpenseFormModal'
import { DepartmentFormModal } from './DepartmentFormModal'

/** The accounting ledger screens. Each pairs its title with the module name,
 *  as the design does ("Chart of Accounts" above "Accounting").
 *
 *  Every amount runs through `Money`, so the SAR convention (comma thousands,
 *  2 decimals, mono, LTR) is applied uniformly — the mock tables store these as
 *  display strings like "SAR 842,500", which `parseSar` normalises. */

const ACCOUNTING = 'Accounting'

/** Ledger status palette. Posted, approved and cleared are settled states and
 *  take brand blue; pending needs action and takes orange; rejected and
 *  unposted are neutral. No green or red anywhere (README §7). */
const LEDGER_STATUS: Record<string, readonly [string, string]> = {
  posted: ['var(--tint-blue)', 'var(--salis-blue)'],
  unposted: ['var(--tint-neutral)', 'var(--text-muted)'],
  approved: ['var(--tint-blue)', 'var(--salis-blue)'],
  cleared: ['var(--tint-blue)', 'var(--salis-blue)'],
  pending: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  rejected: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function LedgerStatus({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = LEDGER_STATUS[value] ?? LEDGER_STATUS.pending
  return (
    <Badge background={bg} color={fg}>
      {t(value[0].toUpperCase() + value.slice(1))}
    </Badge>
  )
}

/** Account-type palette for the chart of accounts. */
const ACCOUNT_TYPE: Record<string, readonly [string, string]> = {
  Assets: ['var(--tint-blue)', 'var(--salis-blue)'],
  Liabilities: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  Equity: ['var(--tint-navy)', 'var(--salis-navy)'],
  Revenue: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
  Expense: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function useFilter<TRow>(rows: readonly TRow[], fields: (row: TRow) => (string | number)[]) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) =>
      fields(row).some((value) => String(value).toLowerCase().includes(needle))
    )
  }, [rows, query, fields])
  return { query, setQuery, filtered }
}

// ── Chart of accounts ───────────────────────────────────────────────────────
type Account = RowOf<'chartOfAccounts'>

export function ChartOfAccounts() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: accounts = [], isLoading, isError, error, refetch } = useCollection('chartOfAccounts')
  const { query, setQuery, filtered } = useFilter(accounts, (a) => [a.code, a.name, a.type])
  const [addingAccount, setAddingAccount] = useState(false)

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const typeBadge = (value: string) => {
    const [bg, fg] = ACCOUNT_TYPE[value] ?? ACCOUNT_TYPE.Expense
    return (
      <Badge background={bg} color={fg}>
        {t(value)}
      </Badge>
    )
  }

  const columns: Column<Account>[] = [
    { header: 'Account Code', cell: (a) => a.code, code: true },
    { header: 'Account Name', cell: (a) => t(a.name) },
    { header: 'Account Type', cell: (a) => typeBadge(a.type) },
    { header: 'Sub-Accounts', cell: (a) => a.children },
    { header: 'Balance', cell: (a) => <Money sar={parseSar(a.balance)} className="font-semibold" /> },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="BookOpen" title={t('Chart of Accounts')} subtitle={t(ACCOUNTING)} />
        <DataTable
          caption="Chart of accounts"
          columns={columns}
          rows={filtered}
          rowKey={(a) => a.code}
          loading={isLoading}
          mobileCard={(a) => (
            <>
              <MobileCardHeader title={a.code} code trailing={typeBadge(a.type)} />
              <MobileCardRow>{t(a.name)}</MobileCardRow>
              <MobileCardRow label={t('Balance')}>
                <Money sar={parseSar(a.balance)} className="font-semibold text-heading" />
              </MobileCardRow>
              <MobileCardRow label={t('Sub-Accounts')}>{a.children}</MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="BookOpen" title={t('No accounts yet')} />}
        />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Chart of Accounts')}
        subtitle={t(ACCOUNTING)}
        search={{ value: query, onChange: setQuery, placeholder: t('Search accounts...') }}
        actions={
          can('accounting', 'c') ? (
            <Button size="md" onClick={() => setAddingAccount(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Account')}
            </Button>
          ) : null
        }
      />
      <AccountFormModal open={addingAccount} onClose={() => setAddingAccount(false)} />
      <DataTable
        caption="Chart of accounts"
        columns={columns}
        rows={filtered}
        rowKey={(a) => a.code}
        loading={isLoading}
        mobileCard={(a) => (
          <>
            <MobileCardHeader title={a.code} code trailing={typeBadge(a.type)} />
            <MobileCardRow>{t(a.name)}</MobileCardRow>
            <MobileCardRow label={t('Balance')}>
              <Money sar={parseSar(a.balance)} className="font-semibold text-heading" />
            </MobileCardRow>
            <MobileCardRow label={t('Sub-Accounts')}>{a.children}</MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="BookOpen" title={t('No accounts yet')} />}
      />
    </>
  )
}

// ── Journal entries ─────────────────────────────────────────────────────────
type JournalEntry = RowOf<'journalEntries'>

export function JournalEntries() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: entries = [], isLoading, isError, error, refetch } = useCollection('journalEntries')
  const { query, setQuery, filtered } = useFilter(entries, (e) => [e.id, e.ref, e.narration])
  const [creatingEntry, setCreatingEntry] = useState(false)

  // Double entry: debits must equal credits. Showing the totals makes an
  // unbalanced batch obvious instead of leaving it to be found at close.
  const { debit, credit } = useMemo(() => {
    let d = 0
    let c = 0
    for (const entry of entries) {
      d += parseSar(entry.debit)
      c += parseSar(entry.credit)
    }
    return { debit: d, credit: c }
  }, [entries])
  const balanced = Math.abs(debit - credit) < 0.005

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<JournalEntry>[] = [
    { header: 'Entry #', cell: (e) => e.id, code: true },
    { header: 'Date', cell: (e) => e.date },
    { header: 'Reference', cell: (e) => e.ref, code: true },
    { header: 'Narration', cell: (e) => t(e.narration) },
    { header: 'Debit', cell: (e) => <Money sar={parseSar(e.debit)} /> },
    { header: 'Credit', cell: (e) => <Money sar={parseSar(e.credit)} /> },
    { header: 'Status', cell: (e) => <LedgerStatus value={e.status} /> },
  ]

  const balanceNotice = (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4">
      <span
        className={
          'flex rounded p-2 ' +
          (balanced
            ? 'bg-tint-blue text-salis-blue'
            : 'bg-salis-orange/[.12] text-salis-orange-ink')
        }
      >
        <Icon name={balanced ? 'Scale' : 'AlertTriangle'} size={18} />
      </span>
      <div className="flex-1">
        <p className="text-[13px] font-semibold text-heading">
          {balanced ? t('Ledger is balanced') : t('Ledger is out of balance')}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {t('Total Debit')} <Money sar={debit} className="text-body" /> · {t('Total Credit')}{' '}
          <Money sar={credit} className="text-body" />
        </p>
      </div>
    </div>
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="BookOpen"
          title={t('Journal Entries')}
          actions={
            can('accounting', 'c') ? (
              <Button size="md" onClick={() => setCreatingEntry(true)}>
                <Icon name="Plus" size={16} />
                {t('New Journal Entry')}
              </Button>
            ) : null
          }
        />
        <JournalEntryFormModal
          open={creatingEntry}
          onClose={() => setCreatingEntry(false)}
          /* A posted entry changes this list and the ledger totals above it, so
           * the list is refetched rather than left showing the state before
           * the posting. */
          onPosted={() => void refetch()}
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search entries...')}
          aria-label={t('Search entries')}
          inputSize="sm"
        />
        {balanceNotice}
        <PeriodLock />
        <DataTable
          caption="Journal entries"
          columns={columns}
          rows={filtered}
          rowKey={(e) => e.id}
          loading={isLoading}
          mobileCard={(e) => (
            <>
              <MobileCardHeader title={e.id} code trailing={<LedgerStatus value={e.status} />} />
              <MobileCardRow>{t(e.narration)}</MobileCardRow>
              <MobileCardRow label={t('Reference')}>
                <span className="font-mono" dir="ltr">
                  {e.ref}
                </span>
              </MobileCardRow>
              <MobileCardRow label={t('Debit')}>
                <Money sar={parseSar(e.debit)} className="text-heading" />
              </MobileCardRow>
              <MobileCardRow label={t('Credit')}>
                <Money sar={parseSar(e.credit)} className="text-heading" />
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="BookOpen" title={t('No journal entries yet')} />}
        />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Journal Entries')}
        subtitle={t(ACCOUNTING)}
        search={{ value: query, onChange: setQuery }}
        actions={
          can('accounting', 'c') ? (
            <Button size="md" onClick={() => setCreatingEntry(true)}>
              <Icon name="Plus" size={16} />
              {t('New Journal Entry')}
            </Button>
          ) : null
        }
      />
      <JournalEntryFormModal
          open={creatingEntry}
          onClose={() => setCreatingEntry(false)}
          /* A posted entry changes this list and the ledger totals above it, so
           * the list is refetched rather than left showing the state before
           * the posting. */
          onPosted={() => void refetch()}
        />

      {balanceNotice}

      <PeriodLock />

      <DataTable
        caption="Journal entries"
        columns={columns}
        rows={filtered}
        rowKey={(e) => e.id}
        loading={isLoading}
        mobileCard={(e) => (
          <>
            <MobileCardHeader title={e.id} code trailing={<LedgerStatus value={e.status} />} />
            <MobileCardRow>{t(e.narration)}</MobileCardRow>
            <MobileCardRow label={t('Reference')}>
              <span className="font-mono" dir="ltr">
                {e.ref}
              </span>
            </MobileCardRow>
            <MobileCardRow label={t('Debit')}>
              <Money sar={parseSar(e.debit)} className="text-heading" />
            </MobileCardRow>
            <MobileCardRow label={t('Credit')}>
              <Money sar={parseSar(e.credit)} className="text-heading" />
            </MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="BookOpen" title={t('No journal entries yet')} />}
      />
    </>
  )
}

// ── Expenses ────────────────────────────────────────────────────────────────
type Expense = RowOf<'expenses'>

/** Expenses — the Expenses boards in `project/workshop-flow/`.
 *
 *  Desktop: breadcrumb, title and the board's two cross-links over two
 *  columns — the board's "New expense" and its "Recent". Phone:
 *  `MobileSubHeader` over one scroller over `MobileActionBar`;
 *  `/expenses` is in `OWNS_MOBILE_CHROME`.
 *
 *  The board's inline form is not drawn. Its cost centre, reclaimable-VAT
 *  switch, supplier VAT number and receipt photo have no column on an expense
 *  (`server/src/db/schema.ts` holds code, date, category, vendor, amount and
 *  status), and its VAT figure would be computed in the browser from the
 *  gross amount, which the money rule forbids. "New expense" opens the
 *  existing form, which records what an expense does hold. The board's
 *  "last month by category" totals are absent for the same money rule: the
 *  server returns no per-category sum. Recorded in WAVE-0. */
export function Expenses() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const { data: expenses = [], isLoading, isError, error, refetch } = useCollection('expenses')
  const { query, setQuery, filtered } = useFilter(expenses, (e) => [e.id, e.category, e.vendor])
  const [creatingExpense, setCreatingExpense] = useState(false)
  const mayCreate = can('accounting', 'c')

  const columns: Column<Expense>[] = [
    { header: 'Expense #', cell: (e) => e.id, code: true },
    { header: 'Date', cell: (e) => e.date },
    { header: 'Category', cell: (e) => t(e.category) },
    { header: 'Vendor', cell: (e) => e.vendor },
    { header: 'Amount', cell: (e) => <Money sar={parseSar(e.amount)} className="font-semibold" /> },
    { header: 'Status', cell: (e) => <LedgerStatus value={e.status} /> },
  ]

  const newExpense = (
    <Button size="md" className={isMobile ? 'w-full' : undefined} onClick={() => setCreatingExpense(true)}>
      <Icon name="Plus" size={16} />
      {t('New Expense')}
    </Button>
  )

  const recent = (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 flex items-baseline gap-2 font-display text-title-md text-heading">
          {t('Recent')}
          <span dir="ltr" className="font-mono text-label font-normal text-muted">
            {filtered.length}
          </span>
        </h2>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search')}
          aria-label={t('Search')}
          className="max-w-xs"
        />
      </div>
      {isError ? (
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          caption="Expenses"
          columns={columns}
          rows={filtered}
          rowKey={(e) => e.id}
          loading={isLoading}
          mobileCard={(e) => (
            <>
              <MobileCardHeader title={e.id} code trailing={<LedgerStatus value={e.status} />} />
              <MobileCardRow>{e.vendor}</MobileCardRow>
              <MobileCardRow label={t('Category')}>{t(e.category)}</MobileCardRow>
              <MobileCardRow label={t('Amount')}>
                <Money sar={parseSar(e.amount)} className="font-semibold text-heading" />
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Receipt" title={t('No expenses recorded')} />}
        />
      )}
    </Card>
  )

  const modal = <ExpenseFormModal open={creatingExpense} onClose={() => setCreatingExpense(false)} />

  if (isMobile) {
    return (
      <>
        <MobileSubHeader
          backTo="/dashboard"
          title={t('Expenses')}
          subtitle={t(ACCOUNTING)}
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at a
                   phone width, so it is added here as on the stage screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          {recent}
        </div>
        {mayCreate ? <MobileActionBar primary={newExpense} /> : null}
        {modal}
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
        <Link to="/profit-analysis" className="text-muted no-underline hover:text-salis-blue">
          {t('Finance')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="text-body">
          {t('Expenses')}
        </span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-title-xl text-heading">{t('Expenses')}</h1>
          <span className="text-copy text-muted">{t(ACCOUNTING)}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/bank-reconciliation"
            className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-label font-semibold text-body no-underline hover:text-salis-blue"
          >
            {t('Bank Reconciliation')}
          </Link>
          <Link
            to="/profit-analysis"
            className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-label font-semibold text-body no-underline hover:text-salis-blue"
          >
            {t('Profit & Loss')}
          </Link>
        </div>
      </div>
      <div
        className={
          mayCreate
            ? 'grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'
            : 'flex flex-col gap-6'
        }
      >
        {mayCreate ? (
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="m-0 font-display text-title-md text-heading">{t('New Expense')}</h2>
            <p className="m-0 text-copy text-muted">
              {t('Record an expense with its vendor, category, date and amount.')}
            </p>
            <div>{newExpense}</div>
          </Card>
        ) : null}
        {recent}
      </div>
      {modal}
    </div>
  )
}

// ── Receipts ────────────────────────────────────────────────────────────────
type Receipt = RowOf<'receipts'>

export function Receipts() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: receipts = [], isLoading, isError, error, refetch } = useCollection('receipts')
  const { query, setQuery, filtered } = useFilter(receipts, (r) => [r.id, r.customer, r.invoice])
  const [raising, setRaising] = useState(false)

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<Receipt>[] = [
    { header: 'Receipt #', cell: (r) => r.id, code: true },
    { header: 'Date', cell: (r) => r.date },
    { header: 'Customer', cell: (r) => r.customer },
    { header: 'Invoice', cell: (r) => r.invoice, code: true },
    { header: 'Payment Method', cell: (r) => t(r.method) },
    { header: 'Amount', cell: (r) => <Money sar={parseSar(r.amount)} className="font-semibold" /> },
    { header: 'Status', cell: (r) => <LedgerStatus value={r.status} /> },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="Receipt"
          title={t('Receipts')}
          actions={
            can('payments', 'c') ? (
              <Button size="md" onClick={() => setRaising(true)}>
                <Icon name="Plus" size={16} />
                {t('New Receipt')}
              </Button>
            ) : null
          }
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search receipts...')}
          aria-label={t('Search receipts')}
          inputSize="sm"
        />
        <DataTable
          caption="Cash receipts"
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.id}
          loading={isLoading}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.id} code trailing={<LedgerStatus value={r.status} />} />
              <MobileCardRow>{r.customer}</MobileCardRow>
              <MobileCardRow label={t('Invoice')}>
                <span className="font-mono" dir="ltr">
                  {r.invoice}
                </span>
              </MobileCardRow>
              <MobileCardRow label={t('Amount')}>
                <Money sar={parseSar(r.amount)} className="font-semibold text-heading" />
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Receipt" title={t('No receipts yet')} />}
        />
        <RaiseReceiptModal open={raising} onClose={() => setRaising(false)} />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Receipts')}
        subtitle={t(ACCOUNTING)}
        search={{ value: query, onChange: setQuery }}
        actions={
          can('payments', 'c') ? (
            <Button size="md" onClick={() => setRaising(true)}>
              <Icon name="Plus" size={16} />
              {t('New Receipt')}
            </Button>
          ) : null
        }
      />
      <DataTable
        caption="Cash receipts"
        columns={columns}
        rows={filtered}
        rowKey={(r) => r.id}
        loading={isLoading}
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.id} code trailing={<LedgerStatus value={r.status} />} />
            <MobileCardRow>{r.customer}</MobileCardRow>
            <MobileCardRow label={t('Invoice')}>
              <span className="font-mono" dir="ltr">
                {r.invoice}
              </span>
            </MobileCardRow>
            <MobileCardRow label={t('Amount')}>
              <Money sar={parseSar(r.amount)} className="font-semibold text-heading" />
            </MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Receipt" title={t('No receipts yet')} />}
      />
      <RaiseReceiptModal open={raising} onClose={() => setRaising(false)} />
    </>
  )
}

// ── Departments ─────────────────────────────────────────────────────────────
type Department = RowOf<'departments'>

export function Departments() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: departments = [], isLoading, isError, error, refetch } = useCollection('departments')
  const { query, setQuery, filtered } = useFilter(departments, (d) => [d.name, d.head, d.branch])
  const [addingDepartment, setAddingDepartment] = useState(false)

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<Department>[] = [
    {
      header: 'Name',
      cell: (d) => (
        <span className="flex items-center gap-2">
          <Icon name={d.icon} size={15} className="text-salis-blue" />
          {t(d.name)}
        </span>
      ),
    },
    { header: 'Department Head', cell: (d) => d.head },
    { header: 'Headcount', cell: (d) => d.headcount },
    { header: 'Cost Center', cell: (d) => d.costCenter, code: true },
    { header: 'Branch', cell: (d) => t(d.branch) },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Building2" title={t('Departments')} subtitle={t('Administration')} />
        <DataTable
          caption="Departments and cost centres"
          columns={columns}
          rows={filtered}
          rowKey={(d) => d.costCenter}
          loading={isLoading}
          mobileCard={(d) => (
            <>
              <MobileCardHeader title={t(d.name)} />
              <MobileCardRow label={t('Department Head')}>{d.head}</MobileCardRow>
              <MobileCardRow label={t('Headcount')}>{d.headcount}</MobileCardRow>
              <MobileCardRow label={t('Cost Center')}>
                <span className="font-mono" dir="ltr">
                  {d.costCenter}
                </span>
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Building2" title={t('No departments yet')} />}
        />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Departments')}
        subtitle={t('Administration')}
        search={{ value: query, onChange: setQuery }}
        actions={
          can('hr', 'c') ? (
            <Button size="md" onClick={() => setAddingDepartment(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Department')}
            </Button>
          ) : null
        }
      />
      <DepartmentFormModal open={addingDepartment} onClose={() => setAddingDepartment(false)} />
      <DataTable
        caption="Departments and cost centres"
        columns={columns}
        rows={filtered}
        rowKey={(d) => d.costCenter}
        loading={isLoading}
        mobileCard={(d) => (
          <>
            <MobileCardHeader title={t(d.name)} />
            <MobileCardRow label={t('Department Head')}>{d.head}</MobileCardRow>
            <MobileCardRow label={t('Headcount')}>{d.headcount}</MobileCardRow>
            <MobileCardRow label={t('Cost Center')}>
              <span className="font-mono" dir="ltr">
                {d.costCenter}
              </span>
            </MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Building2" title={t('No departments yet')} />}
      />
    </>
  )
}
