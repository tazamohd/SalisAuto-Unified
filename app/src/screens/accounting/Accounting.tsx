import { useCallback, useMemo, useState, type ReactNode } from 'react'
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
import { useCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import { RaiseReceiptModal } from '@/screens/finance/RaiseReceiptModal'
import { ACCOUNT_TYPES } from '@contract'
import { Toggle } from '@/components/ui/Toggle'
import { AccountFormModal } from './AccountFormModal'
import { AccountGroupFormModal } from './AccountGroupFormModal'
import { buildAccountTree, type TreeNode } from './coa-tree'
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

/** Finance F1-04: what kind of move an entry is, and how far its receivable or
 *  payable is settled. A plain entry shows neither. Settled is blue, open is
 *  orange (no green or red), and every label is a translated string. */
const MOVE_TYPE_LABEL: Record<string, string> = {
  out_invoice: 'Customer invoice',
  out_refund: 'Customer credit note',
  in_invoice: 'Vendor bill',
  in_refund: 'Vendor credit note',
}
const PAYMENT_STATE_LABEL: Record<string, string> = {
  not_paid: 'Not paid',
  partial: 'Partially paid',
  in_payment: 'In payment',
  paid: 'Paid',
  reversed: 'Reversed',
}
const PAYMENT_STATE_TONE: Record<string, readonly [string, string]> = {
  not_paid: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  partial: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  in_payment: ['var(--tint-blue)', 'var(--salis-blue)'],
  paid: ['var(--tint-blue)', 'var(--salis-blue)'],
  reversed: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function MoveBadges({ moveType, paymentState }: { moveType?: string; paymentState?: string | null }) {
  const { t } = usePreferences()
  const typeLabel = moveType ? MOVE_TYPE_LABEL[moveType] : undefined
  const stateLabel = paymentState ? PAYMENT_STATE_LABEL[paymentState] : undefined
  if (!typeLabel && !stateLabel) return null
  const [bg, fg] = (paymentState && PAYMENT_STATE_TONE[paymentState]) || PAYMENT_STATE_TONE.reversed
  return (
    <>
      {typeLabel && (
        <Badge background="var(--tint-neutral)" color="var(--text-muted)">
          {t(typeLabel)}
        </Badge>
      )}
      {stateLabel && (
        <Badge background={bg} color={fg}>
          {t(stateLabel)}
        </Badge>
      )}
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
        <JournalEntryFormModal open={creatingEntry} onClose={() => setCreatingEntry(false)} />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search entries...')}
          aria-label={t('Search entries')}
          inputSize="sm"
        />
        {balanceNotice}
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
              <MobileCardRow label={t('Journal')}>{journalOf(e)}</MobileCardRow>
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
      <JournalEntryFormModal open={creatingEntry} onClose={() => setCreatingEntry(false)} />

      {balanceNotice}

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
            <MobileCardRow label={t('Journal')}>{journalOf(e)}</MobileCardRow>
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
