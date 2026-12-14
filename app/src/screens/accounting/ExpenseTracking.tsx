import { useMemo, useState } from 'react'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Money, parseSar } from '@/components/ui/Money'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { Input } from '@/components/ui/Input'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  MobileCardHeader,
  MobileCardRow,
  MobileFilterDrawer,
  MobilePageHeader,
  MobileTotals,
} from '@/components/shell/MobileShell'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { fromHalalas } from '@/screens/finance/money'

type ExpenseApiRow = RowOf<'expenses'> & {
  code?: string
  expenseDate?: string
  amountHalalas?: number
}

function amountSarOf(row: ExpenseApiRow): number {
  if (typeof row.amountHalalas === 'number') return fromHalalas(row.amountHalalas)
  return typeof row.amount === 'string' ? parseSar(row.amount) : 0
}

/** Expense Tracking — expense claims read live from `expenses`. This used to
 *  be eight hand-written rows with a fabricated description, payment method
 *  and submitter for each.
 *
 *  `expenses` (`server/src/db/schema/finance-ops.ts`) carries `code`, `expenseDate`,
 *  `category`, `vendor`, `amountHalalas` and `status` — no free-text
 *  description, no payment method, and no submitter column, so this screen
 *  shows `vendor` (a real field the old rows didn't) in place of those three
 *  invented ones. There is also no `GET /expenses/summary` endpoint, so the
 *  KPI row shows the one figure the server genuinely counts —
 *  `page.total`, the record count across the whole tenant — rather than a
 *  sum of amounts, which would only ever be a sum of whatever page happened
 *  to load. */

interface ExpenseRow {
  code: string
  date: string
  category: string
  vendor: string
  amountSar: number
  status: string
}

/** Approved is finished, pending waits on someone, rejected is closed (MASTER §2). */
const EXPENSE_TONE: Record<string, StatusTone> = {
  approved: 'done',
  pending: 'attention',
  rejected: 'neutral',
}

export function ExpenseTracking() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const expenses = usePagedCollection('expenses')

  const rows: readonly ExpenseRow[] = useMemo(
    () =>
      ((expenses.data?.rows ?? []) as readonly ExpenseApiRow[]).map((e) => ({
        code: e.code ?? e.id,
        date: e.expenseDate ?? e.date,
        category: e.category ?? '',
        vendor: e.vendor ?? '',
        amountSar: amountSarOf(e),
        status: e.status,
      })),
    [expenses.data],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter(
      (e) =>
        e.code.toLowerCase().includes(needle) ||
        e.category.toLowerCase().includes(needle) ||
        e.vendor.toLowerCase().includes(needle),
    )
  }, [rows, query])

  const stats: Stat[] = [
    { label: 'Expense Records', value: expenses.data?.page.total ?? '—', caption: 'Across the organization', highlight: true },
  ]

  const columns: Column<ExpenseRow>[] = [
    { header: 'ID', kind: 'id', cell: (e) => e.code },
    { header: 'Date', cell: (e) => <span dir="ltr" className="text-muted">{t(e.date)}</span> },
    { header: 'Category', cell: (e) => t(e.category) },
    { header: 'Vendor', cell: (e) => e.vendor || '—' },
    { header: 'Amount', cell: (e) => <Money sar={e.amountSar} className="font-semibold" />, className: 'text-end' },
    { header: 'Status', cell: (e) => {
      return <StatusChip tone={EXPENSE_TONE[e.status] ?? 'attention'}>{t(e.status)}</StatusChip>
    } },
  ]

  /* The search box: inline on desktop, in the header's filter drawer on a
   * phone, so the expense cards start at the top of the scroll. */
  const controls = (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted">{t('Search')}</span>
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('ID, category or vendor')}
          aria-label={t('Search expenses')}
          inputSize="sm"
        />
      </label>
    </div>
  )

  if (expenses.isLoading) return <Loading label={t('Loading expenses…')} />
  if (expenses.isError) return <ErrorState description={expenses.error?.message} onRetry={() => void expenses.refetch()} />

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {isMobile ? (
        <>
          <MobilePageHeader
            icon="Receipt"
            title="Expense Tracking"
            subtitle={t('Track and approve expense submissions')}
            actions={<MobileFilterDrawer label="Filters">{controls}</MobileFilterDrawer>}
          />
          <MobileTotals
            label="Totals"
            items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
          />
        </>
      ) : (
        <>
          <FeatureHeader
            icon="Receipt"
            title={t('Expense Tracking')}
            subtitle={t('Track and approve expense submissions')}
          />
          <StatRow stats={stats} />
          {controls}
        </>
      )}

      <DataTable
        caption="Expense submissions"
        columns={columns}
        rows={filtered as ExpenseRow[]}
        rowKey={(e) => e.code}
        mobileCard={(e) => {
          return (
            <>
              <MobileCardHeader title={e.code} code trailing={<StatusChip tone={EXPENSE_TONE[e.status] ?? 'attention'}>{t(e.status)}</StatusChip>} />
              <MobileCardRow>{t(e.category)}</MobileCardRow>
              <MobileCardRow label={t('Amount')}><Money sar={e.amountSar} className="font-semibold text-heading" /></MobileCardRow>
            </>
          )
        }}
        empty={<EmptyState icon="Receipt" title={t('No expenses match the filter')} />}
      />
    </div>
  )
}
