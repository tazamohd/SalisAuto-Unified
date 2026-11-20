import { useCallback, useMemo, useState, type ReactNode } from 'react'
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
import { useCollection, usePagedCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { RaiseReceiptModal } from '@/screens/finance/RaiseReceiptModal'
import { ACCOUNT_TYPES, MOVE_TYPES } from '@contract'
import { Toggle } from '@/components/ui/Toggle'
import { AccountFormModal } from './AccountFormModal'
import { AccountGroupFormModal } from './AccountGroupFormModal'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { buildAccountTree, type TreeNode } from './coa-tree'
import { JournalEntryFormModal } from './JournalEntryFormModal'
import { PartnerLedger } from './PartnerLedger'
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

/** Finance F1-04: what kind of move an entry is, and how far its receivable or
 *  payable is settled. A plain entry shows neither. Settled is blue, open is
 *  orange (no green or red), and every label is a translated string. */
/** The move's kind (Odoo `move_type`) as a neutral badge, then its payment state as the shared chip. */
function MoveBadges({ moveType, paymentState }: { moveType?: string; paymentState?: string | null }) {
  const { rtl } = usePreferences()
  const kind = MOVE_TYPES.find((item) => item.value === moveType && item.value !== 'entry')
  if (!kind && !paymentState) return null
  return (
    <>
      {kind && (
        <Badge background="var(--tint-neutral)" color="var(--text-muted)">
          {rtl ? kind.ar : kind.en}
        </Badge>
      )}
      <PaymentStateChip state={paymentState} />
    </>
  )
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
type AccountGroup = RowOf<'accountGroups'>

/** The five-class badge, from the row's derived `type`. */
function ClassBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = ACCOUNT_TYPE[value] ?? ACCOUNT_TYPE.Expense
  return (
    <Badge background={bg} color={fg}>
      {t(value)}
    </Badge>
  )
}

const ACCOUNT_TYPE_LABEL = new Map<string, { en: string; ar: string }>(ACCOUNT_TYPES.map((type) => [type.value, type]))

/** A row's name in the reader's language: the Arabic name when there is one. */
function localName(row: { name: string; nameAr?: string }, rtl: boolean, t: (key: string) => string): string {
  return rtl && row.nameAr ? row.nameAr : t(row.name)
}

/** Whether a node, or anything under it, passes the screen's filters. A group
 *  with nothing beneath it stays listed unless a search is on: its name is
 *  the only way to open it for editing or deletion, and a group is empty the
 *  moment it is created and again when its last account moves elsewhere. */
function visible(node: TreeNode, keep: (account: Account) => boolean, searching: boolean): boolean {
  if (node.kind === 'account') return keep(node.account)
  if (node.children.length === 0) return !searching
  return node.children.some((child) => visible(child, keep, searching))
}

/** The chart as a tree: groups, by code-prefix range and nested by parent,
 *  holding their accounts, with each group's balance rolled up from every
 *  account beneath it. Roll-ups are always the whole group's total —
 *  archived accounts included, since their balances are still on the books —
 *  and `keep` only decides which rows are shown. */
export function AccountTree({
  groups,
  accounts,
  keep = () => true,
  searching = false,
  onEditAccount,
  onEditGroup,
}: {
  groups: readonly AccountGroup[]
  accounts: readonly Account[]
  keep?: (account: Account) => boolean
  /** A text search is on: groups with no matching account are hidden too. */
  searching?: boolean
  onEditAccount?: (account: Account) => void
  onEditGroup?: (group: AccountGroup) => void
}) {
  const { t, rtl } = usePreferences()
  const tree = useMemo(() => buildAccountTree(groups, accounts), [groups, accounts])
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())

  const toggle = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const rows: ReactNode[] = []
  const walk = (nodes: readonly TreeNode[], depth: number) => {
    for (const node of nodes) {
      if (!visible(node, keep, searching)) continue
      const indent = { paddingInlineStart: `${12 + depth * 20}px` }
      if (node.kind === 'group') {
        const { group } = node
        const key = group._id ?? `${group.codePrefixStart}-${group.codePrefixEnd}`
        const open = !collapsed.has(key)
        const name = localName(group, rtl, t)
        rows.push(
          <li
            key={`g-${key}`}
            data-kind="group"
            data-group={key}
            className="flex items-center gap-2 border-b border-border bg-inset py-2.5 pe-3"
            style={indent}
          >
            <button
              type="button"
              className="flex rounded p-0.5 text-muted hover:text-heading"
              aria-expanded={open}
              aria-label={`${t(open ? 'Collapse group' : 'Expand group')} ${name}`}
              onClick={() => toggle(key)}
            >
              <Icon name={open ? 'ChevronDown' : rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} />
            </button>
            <Icon name="FolderTree" size={15} className="text-salis-blue" />
            <span dir="ltr" className="font-mono text-xs text-muted">
              {group.codePrefixStart === group.codePrefixEnd
                ? group.codePrefixStart
                : `${group.codePrefixStart}–${group.codePrefixEnd}`}
            </span>
            {onEditGroup ? (
              <button
                type="button"
                className="min-w-0 truncate text-start font-semibold text-heading hover:text-salis-blue"
                aria-label={`${t('Edit Group')} ${name}`}
                onClick={() => onEditGroup(group)}
              >
                {name}
              </button>
            ) : (
              <span className="min-w-0 truncate font-semibold text-heading">{name}</span>
            )}
            <span className="flex-1" />
            <Money sar={node.balanceHalalas / 100} className="font-semibold text-heading" />
          </li>,
        )
        if (open) walk(node.children, depth + 1)
      } else {
        const { account } = node
        const name = localName(account, rtl, t)
        const label = account.accountType ? ACCOUNT_TYPE_LABEL.get(account.accountType) : undefined
        rows.push(
          <li
            key={`a-${account._id ?? account.code}`}
            data-kind="account"
            data-code={account.code}
            className="flex flex-wrap items-center gap-2 border-b border-border py-2.5 pe-3"
            style={indent}
          >
            <span dir="ltr" className="font-mono text-[13px] font-semibold text-heading">
              {account.code}
            </span>
            {onEditAccount ? (
              <button
                type="button"
                className="min-w-0 truncate text-start text-body hover:text-salis-blue"
                aria-label={`${t('Edit Account')} ${account.code} ${name}`}
                onClick={() => onEditAccount(account)}
              >
                {name}
              </button>
            ) : (
              <span className="min-w-0 truncate text-body">{name}</span>
            )}
            {label ? <span className="text-xs text-muted">{rtl ? label.ar : label.en}</span> : null}
            <ClassBadge value={account.type} />
            {account.deprecated ? (
              <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
                {t('Archived')}
              </Badge>
            ) : null}
            <span className="flex-1" />
            <Money sar={node.balanceHalalas / 100} className="font-semibold" />
          </li>,
        )
      }
    }
  }
  walk(tree, 0)

  if (rows.length === 0) return <EmptyState icon="BookOpen" title={t('No accounts yet')} />
  return (
    <ul aria-label={t('Chart of accounts')} className="m-0 list-none p-0">
      {rows}
    </ul>
  )
}

export function ChartOfAccounts() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  /* The whole chart, not page 1: group balances are sums over every account. */
  const { data: accounts = [], isLoading, isError, error, refetch } = useWholeCollection('chartOfAccounts')
  const { data: groups = [] } = useWholeCollection('accountGroups')
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [addingAccount, setAddingAccount] = useState(false)
  const [addingGroup, setAddingGroup] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [editingGroup, setEditingGroup] = useState<AccountGroup | null>(null)

  const keep = useCallback(
    (account: Account) => {
      if (account.deprecated && !showArchived) return false
      const needle = query.trim().toLowerCase()
      if (!needle) return true
      return [account.code, account.name, account.nameAr ?? '', t(account.name)].some((value) =>
        value.toLowerCase().includes(needle),
      )
    },
    [query, showArchived, t],
  )

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const canEdit = can('accounting', 'e')
  const actions = can('accounting', 'c') ? (
    <>
      <Link
        to="/accounting/configuration/import-odoo"
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-label font-semibold text-body no-underline hover:text-salis-blue"
      >
        <Icon name="FileUp" size={16} />
        {t('Import from Odoo')}
      </Link>
      <Button size="md" variant="subtle" onClick={() => setAddingGroup(true)}>
        <Icon name="FolderTree" size={16} />
        {t('Add Group')}
      </Button>
      <Button size="md" onClick={() => setAddingAccount(true)}>
        <Icon name="Plus" size={16} />
        {t('Add Account')}
      </Button>
    </>
  ) : null

  return (
    <>
      {isMobile ? (
        <>
          <MobilePageHeader icon="BookOpen" title={t('Chart of Accounts')} subtitle={t(ACCOUNTING)} />
          <Input
            icon="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search accounts...')}
            aria-label={t('Search accounts...')}
          />
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </>
      ) : (
        <ListPageHeader
          title={t('Chart of Accounts')}
          subtitle={t(ACCOUNTING)}
          search={{ value: query, onChange: setQuery, placeholder: t('Search accounts...') }}
          actions={actions}
        />
      )}
      <div className="flex items-center gap-3">
        <Toggle on={showArchived} onToggle={() => setShowArchived((on) => !on)} label={t('Show archived accounts')} />
        <span className="text-[13px] text-body">{t('Show archived accounts')}</span>
      </div>
      <AccountFormModal open={addingAccount} onClose={() => setAddingAccount(false)} />
      <AccountGroupFormModal open={addingGroup} onClose={() => setAddingGroup(false)} />
      {editingAccount ? (
        <AccountFormModal open onClose={() => setEditingAccount(null)} existingRecord={editingAccount} />
      ) : null}
      {editingGroup ? (
        <AccountGroupFormModal open onClose={() => setEditingGroup(null)} existingRecord={editingGroup} />
      ) : null}
      <Card className="overflow-hidden p-0">
        {isLoading ? (
          <div className="p-6 text-[13px] text-muted">{t('Loading...')}</div>
        ) : (
          <AccountTree
            groups={groups}
            accounts={accounts}
            keep={keep}
            searching={query.trim().length > 0}
            onEditAccount={canEdit ? setEditingAccount : undefined}
            onEditGroup={canEdit ? setEditingGroup : undefined}
          />
        )}
      </Card>
      <p className="text-xs text-muted" dir={rtl ? 'rtl' : 'ltr'}>
        {t('A group’s balance is the sum of every account inside it, archived accounts included.')}
      </p>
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

  /* Finance F1-03: the journal is the prefix of the entry's own number; an
   * entry posted before journals existed has none. */
  const journalOf = (e: JournalEntry) => (e.journalId && e.journal ? e.journal : t('Legacy JE'))

  const columns: Column<JournalEntry>[] = [
    { header: 'Entry #', cell: (e) => e.id, code: true },
    { header: 'Journal', cell: (e) => journalOf(e) },
    { header: 'Date', cell: (e) => e.date },
    { header: 'Reference', cell: (e) => e.ref, code: true },
    { header: 'Narration', cell: (e) => t(e.narration) },
    { header: 'Debit', cell: (e) => <Money sar={parseSar(e.debit)} /> },
    { header: 'Credit', cell: (e) => <Money sar={parseSar(e.credit)} /> },
    {
      header: 'Status',
      cell: (e) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <LedgerStatus value={e.status} />
          <MoveBadges moveType={e.moveType} paymentState={e.paymentState} />
        </span>
      ),
    },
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
        {/* `onPosted` refetches: a posted entry is in the table and in the
            debit/credit totals beside it, and both are read from the server,
            so without this the screen keeps showing the ledger as it was
            before the entry the user just posted. */}
        <JournalEntryFormModal
          open={creatingEntry}
          onClose={() => setCreatingEntry(false)}
          onPosted={() => void refetch()}
        />
        <Input
          type="search"
          value={term}
          onChange={(event) => onTerm(event.target.value)}
          placeholder={t('Search entry, document or account')}
          aria-label={t('Search entries')}
          inputSize="sm"
        />
        {balanceNotice}
        <PeriodLock />
        <PartnerLedger />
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
      <JournalEntryFormModal
        open={creatingEntry}
        onClose={() => setCreatingEntry(false)}
        onPosted={() => void refetch()}
      />

      <PeriodLock />
      <PartnerLedger />
      {balanceNotice}

      {table}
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
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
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
