import { useMemo, useState } from 'react'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ListPageHeader } from '@/components/shell/ListPage'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, parseSar } from '@/components/ui/Money'
import { ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection, type RowOf } from '@/data/useCollection'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { RaiseReceiptModal } from '@/screens/finance/RaiseReceiptModal'
import { AccountFormModal } from './AccountFormModal'
import { JournalEntryFormModal } from './JournalEntryFormModal'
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

/** One page of the ledger — the server's own default page size. */
const PAGE_SIZE = 25

/** A stable empty page, so the totals below are not recomputed on every
 *  render while the first page is still in flight. */
const NO_ENTRIES: readonly JournalEntry[] = []

export function JournalEntries() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)

  /* **The search runs on the server, and it reaches the accounts the entry
   * posted to as well as the entry's own words.**
   *
   * The screen used to sieve page one in the browser: `useCollection` is one
   * page of a paged API — 25 rows — so an entry past row 25 could neither be
   * seen nor found by searching, and the accounts behind a posting were not
   * searched at all. The server now searches every row, and its `?q=` reaches
   * the entry's code, its document, its narration and the accounts its lines
   * hit (`journalSearchFacet` in the contract names those places).
   *
   * The term is debounced, so a word sends one request rather than one per
   * keystroke, and a new term starts at the first page — page three of the
   * old results is not page three of the new ones. */
  const q = useDebouncedValue(term.trim(), 250)
  const listQuery = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, ...(q ? { q } : {}) }),
    [page, q],
  )
  const { data, isLoading, isError, error, refetch } = usePagedCollection('journalEntries', listQuery, {
    keepPrevious: true,
  })
  const entries = (data?.rows ?? NO_ENTRIES) as readonly JournalEntry[]
  const matched = data?.page.total ?? entries.length
  const matchedIsLowerBound = data?.page.totalIsLowerBound ?? false
  const searching = q.length > 0
  const [creatingEntry, setCreatingEntry] = useState(false)

  const onTerm = (value: string) => {
    setTerm(value)
    setPage(1)
  }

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

  /* While a search is running the banner counts the matches rather than
   * passing the whole ledger's verdict: the totals shown are the totals of
   * the entries on screen, and a reader who asked for three entries wants to
   * know there were three. */
  const balanceNotice = (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4">
      <span
        className={
          'flex rounded p-2 ' +
          (balanced || searching
            ? 'bg-tint-blue text-salis-blue'
            : 'bg-salis-orange/[.12] text-salis-orange-ink')
        }
      >
        <Icon name={searching ? 'Search' : balanced ? 'Scale' : 'AlertTriangle'} size={18} />
      </span>
      <div className="flex-1">
        <p className="text-[13px] font-semibold text-heading">
          {searching
            ? `${matched}${matchedIsLowerBound ? '+' : ''} ${t('matching entries')}`
            : balanced
              ? t('Ledger is balanced')
              : t('Ledger is out of balance')}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {t('Total Debit')} <Money sar={debit} className="text-body" /> · {t('Total Credit')}{' '}
          <Money sar={credit} className="text-body" />
        </p>
      </div>
    </div>
  )

  const pagination =
    matched > PAGE_SIZE
      ? {
          page,
          pageSize: PAGE_SIZE,
          total: matched,
          totalIsLowerBound: matchedIsLowerBound,
          onPageChange: setPage,
        }
      : undefined

  const table = (
    <DataTable
      caption="Journal entries"
      columns={columns}
      rows={entries}
      rowKey={(e) => e.id}
      loading={isLoading}
      pagination={pagination}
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
      empty={
        <EmptyState
          icon="BookOpen"
          title={t(searching ? 'No journal entries match the search' : 'No journal entries yet')}
        />
      }
    />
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
        <JournalEntryFormModal open={creatingEntry} onClose={() => setCreatingEntry(false)} />
        <Input
          type="search"
          value={term}
          onChange={(event) => onTerm(event.target.value)}
          placeholder={t('Search entry, document or account')}
          aria-label={t('Search entries')}
          inputSize="sm"
        />
        {balanceNotice}
        {table}
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Journal Entries')}
        subtitle={t(ACCOUNTING)}
        search={{
          value: term,
          onChange: onTerm,
          placeholder: t('Search entry, document or account'),
        }}
        actions={
          can('accounting', 'c') ? (
            <Button size="md" onClick={() => setCreatingEntry(true)}>
              <Icon name="Plus" size={16} />
              {t('New Journal Entry')}
            </Button>
          ) : null
        }
      />
      <JournalEntryFormModal open={creatingEntry} onClose={() => setCreatingEntry(false)} />

      {balanceNotice}

      {table}
    </>
  )
}

// ── Expenses ────────────────────────────────────────────────────────────────
type Expense = RowOf<'expenses'>

export function Expenses() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: expenses = [], isLoading, isError, error, refetch } = useCollection('expenses')
  const { query, setQuery, filtered } = useFilter(expenses, (e) => [e.id, e.category, e.vendor])
  const [creatingExpense, setCreatingExpense] = useState(false)

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<Expense>[] = [
    { header: 'Expense #', cell: (e) => e.id, code: true },
    { header: 'Date', cell: (e) => e.date },
    { header: 'Category', cell: (e) => t(e.category) },
    { header: 'Vendor', cell: (e) => e.vendor },
    { header: 'Amount', cell: (e) => <Money sar={parseSar(e.amount)} className="font-semibold" /> },
    { header: 'Status', cell: (e) => <LedgerStatus value={e.status} /> },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Receipt" title={t('Expenses')} subtitle={t(ACCOUNTING)} />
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
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Expenses')}
        subtitle={t(ACCOUNTING)}
        search={{ value: query, onChange: setQuery }}
        actions={
          can('accounting', 'c') ? (
            <Button size="md" onClick={() => setCreatingExpense(true)}>
              <Icon name="Plus" size={16} />
              {t('New Expense')}
            </Button>
          ) : null
        }
      />
      <ExpenseFormModal open={creatingExpense} onClose={() => setCreatingExpense(false)} />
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
    </>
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
