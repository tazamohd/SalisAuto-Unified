import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Money, parseSar } from '@/components/ui/Money'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Card } from '@/components/ui/Card'
import { CountBars } from '@/components/ui/Charts'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection, RepositoryError, type RowOf } from '@/data/useCollection'
import { financeTotalsApi } from '@/data/repository'
import { ExpenseFormModal } from './ExpenseFormModal'
import {
  MobileCardHeader,
  MobileCardRow,
  MobilePageHeader,
  MobileTotals,
} from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { bilingualReason } from '@/lib/refusal-text'

/** Expenses Management (`/expenses-management`) — the expense ledger, read from
 *  `expenses` (`GET /accounting/expenses`) through the repository seam.
 *
 *  The board's numbers come from `GET /accounting/expenses/summary` — status
 *  and category counts summed in SQL over the caller's whole scope, never a
 *  page of rows. The lifecycle is a named server operation, not a client
 *  status edit: a role that holds `accounting:c` records an expense
 *  (`POST /accounting/expenses`, which posts nothing), an accountant approves a
 *  pending claim (`approve`, which recognises the expense in the ledger) and
 *  pays an approved one (`pay`, which settles the payable), each through
 *  `POST /accounting/expenses/:id/approve|pay` with the role's own ceiling
 *  and segregation-of-duties enforced server-side. The screen renders a
 *  button only when the caller's role holds the grant, and never shows an
 *  action for a state the server would refuse.
 *
 *  Why no budget tiles: there is no budget collection and no endpoint rolls
 *  spend up against one, so the gap is named instead of invented. With no
 *  API configured the summary itself is unavailable and is named the same
 *  way — a fixture that answered "what does the whole ledger total" would be
 *  the fabricated figure this screen exists to delete.
 */

type Expense = RowOf<'expenses'>

/** Approved is finished, pending waits on someone, paid moved money, rejected is closed. */
const EXPENSE_TONE: Record<string, StatusTone> = {
  approved: 'done',
  pending: 'attention',
  paid: 'done',
  rejected: 'neutral',
}

function ExpenseStatus({ value }: { value: string }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone={EXPENSE_TONE[value] ?? 'attention'}>
      {t(value.charAt(0).toUpperCase() + value.slice(1))}
    </StatusChip>
  )
}

/** The budget side of "budget tracking", named as absent rather than invented.
 *  `GET /accounting/expenses` returns claims, not budgets, and no endpoint rolls
 *  spend up against one. */
function BudgetGap() {
  const { t } = usePreferences()
  return (
    <p data-endpoint="GET /accounting/expenses/summary" className="flex items-start gap-1.5 text-xs text-muted">
      <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span>
        {t('Not recorded in this dataset')}: {t('Budget')}, {t('Remaining')}, {t('Progress')}.
      </span>
    </p>
  )
}

function countByCategory(rows: readonly { category: string; count: number }[]): { label: string; value: number }[] {
  return rows
    .map(({ category, count }) => ({ label: category || '—', value: count }))
    .sort((a, b) => b.value - a.value)
}

export function ExpensesManagement() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data, isLoading, isError, error, refetch } = usePagedCollection('expenses')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const summary = useQuery({
    queryKey: ['expenses-summary'],
    queryFn: () => financeTotalsApi!.expenses(),
    enabled: financeTotalsApi !== null,
  })

  const rows = useMemo(() => (data?.rows ?? []) as readonly Expense[], [data])
  /* The `expenses` module, its own since FI11: recording an operating
   * expense is not ledger authority. The owner holds `c` here and no `c` on
   * `accounting`, so the owner records an expense and nothing more. */
  const mayRecord = can('expenses', 'c')
  const mayApprove = can('expenses', 'a')
  const mayPay = can('expenses', 'e')
  const live = financeTotalsApi !== null

  const addExpense = mayRecord ? (
    <Button size="md" onClick={() => setAdding(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Expense')}
    </Button>
  ) : undefined

  /** Status and category totals: the server's whole scope when it is live,
   *  the rows in hand (labeled by the gap line) on a fixture build. */
  const byCategory = useMemo(
    () =>
      live && summary.data
        ? countByCategory(summary.data.categories)
        : countByCategory(rows.map((row) => ({ category: row.category || '', count: 1 }))),
    [live, summary.data, rows],
  )

  const stats: Stat[] = live
    ? summary.data
      ? [
          { label: 'Expenses', value: summary.data.total, caption: 'records on the server', highlight: true },
          { label: 'Expense Categories', value: summary.data.categoryCount, caption: 'Expenses by category' },
          { label: 'Approved', value: summary.data.approved, caption: 'Processed' },
          { label: 'Pending', value: summary.data.pending, caption: 'Count of expense claims', tone: 'warning' },
        ]
      : [
          { label: 'Expenses', value: '…', caption: 'records on the server', highlight: true },
          { label: 'Expense Categories', value: '…', caption: 'Expenses by category' },
          { label: 'Approved', value: '…', caption: 'Processed' },
          { label: 'Pending', value: '…', caption: 'Count of expense claims', tone: 'warning' },
        ]
    : [
        {
          label: 'Expenses',
          value: data?.page.total ?? rows.length,
          caption: 'records on the server',
          highlight: true,
        },
        { label: 'Expense Categories', value: byCategory.length, caption: 'Expenses by category' },
        { label: 'Approved', value: rows.filter((row) => row.status === 'approved').length, caption: 'Processed' },
        { label: 'Pending', value: rows.filter((row) => row.status === 'pending').length, caption: 'Count of expense claims', tone: 'warning' },
      ]

  const runAction = async (id: string, kind: 'approve' | 'pay', row: Expense) => {
    setBusyId(id)
    try {
      if (kind === 'approve') await financeTotalsApi!.approveExpense(id)
      else await financeTotalsApi!.payExpense(id)
      toast.show({
        title: t(kind === 'approve' ? 'Expense approved' : 'Expense paid'),
        description: t(row.category || row.vendor || row.id),
      })
      await queryClient.invalidateQueries({ queryKey: ['expenses-summary'] })
      void refetch()
    } catch (cause) {
      toast.show({
        title: t('Could not update expense'),
        description: bilingualReason(cause, rtl) ?? (cause instanceof RepositoryError ? cause.message : String(cause)),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  const actionFor = (row: Expense) => {
    if (busyId === row.id) {
      return (
        <Button size="sm" variant="subtle" disabled>
          <Icon name="Loader" size={13} />
          {t(row.status === 'approved' ? 'Paying...' : 'Approving...')}
        </Button>
      )
    }
    if (row.status === 'pending' && mayApprove) {
      return (
        <Button size="sm" variant="subtle" onClick={() => void runAction(row.id, 'approve', row)}>
          <Icon name="Check" size={13} />
          {t('Approve')}
        </Button>
      )
    }
    if (row.status === 'approved' && mayPay) {
      return (
        <Button size="sm" variant="subtle" onClick={() => void runAction(row.id, 'pay', row)}>
          <Icon name="Send" size={13} />
          {t('Pay')}
        </Button>
      )
    }
    return null
  }

  const columns: Column<Expense>[] = [
    { header: 'Expense #', cell: (e) => e.id, code: true },
    {
      header: 'Date',
      cell: (e) => (
        <span dir="ltr" className="text-muted">
          {t(e.date)}
        </span>
      ),
    },
    { header: 'Category', cell: (e) => t(e.category) },
    { header: 'Vendor', cell: (e) => e.vendor },
    {
      header: 'Amount',
      cell: (e) => <Money sar={parseSar(e.amount)} className="font-semibold" />,
      className: 'text-end',
    },
    { header: 'Status', cell: (e) => <ExpenseStatus value={e.status} /> },
    ...(live
      ? [
          {
            header: 'Actions',
            cell: (e: Expense) => actionFor(e),
          },
        ]
      : ([] as Column<Expense>[])),
  ]

  /* The phone header is the compact 24/32 one, so the status counts are on
   * screen without scrolling past a title the width of the viewport. */
  const header = isMobile ? (
    <MobilePageHeader
      icon="CreditCard"
      title="Expenses Management"
      subtitle={t('All expense submissions with approval status')}
      actions={addExpense}
    />
  ) : (
    <FeatureHeader
      icon="CreditCard"
      title={t('Expenses Management')}
      subtitle={t('All expense submissions with approval status')}
      actions={addExpense}
    />
  )

  const modal = <ExpenseFormModal open={adding} onClose={() => setAdding(false)} />

  if (isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card className="p-6">
          <ErrorState description={error?.message} onRetry={() => void refetch()} />
        </Card>
        {modal}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {isMobile ? (
        <MobileTotals
          label="Totals"
          items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
        />
      ) : (
        <StatRow stats={stats} />
      )}
      <BudgetGap />

      <Section title={t('Expenses by category')} subtitle={t('Count of expense claims')}>
        {byCategory.length ? (
          <CountBars rows={byCategory} />
        ) : (
          <EmptyState icon="Receipt" title={t('No expenses')} />
        )}
      </Section>

      <DataTable
        caption="Expenses"
        columns={columns}
        rows={rows}
        rowKey={(e, index) => String(e.id ?? index)}
        loading={isLoading}
        mobileCard={(e) => (
          <>
            <MobileCardHeader title={e.id} code trailing={<ExpenseStatus value={e.status} />} />
            <MobileCardRow>{e.vendor}</MobileCardRow>
            <MobileCardRow label={t('Category')}>{t(e.category)}</MobileCardRow>
            <MobileCardRow label={t('Amount')}>
              <Money sar={parseSar(e.amount)} className="font-semibold text-heading" />
            </MobileCardRow>
            {live ? <div className="flex gap-2 px-4 pb-3">{actionFor(e)}</div> : null}
          </>
        )}
        empty={<EmptyState icon="CreditCard" title={t('No expenses recorded')} />}
      />
      {modal}
    </div>
  )
}
