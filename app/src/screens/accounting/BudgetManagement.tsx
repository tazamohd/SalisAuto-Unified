import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Row = RowOf<'budgetManagement'>

const TONE: Record<string, [string, string]> = {
  approved: ['var(--tint-blue)', 'var(--salis-blue)'],
  closed: ['var(--tint-neutral)', 'var(--text-muted)'],
  draft: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Money({ halalas }: { halalas: number }) {
  const sar = (halalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })
  return <span className="font-mono tabular-nums">{sar}</span>
}

export function BudgetManagement() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Wallet" title={t('Budget Management')} subtitle={t('Financial planning and budget tracking')} />
        <Card className="p-4">
          <EmptyState icon="Wallet" title={t('No budgets')} description={t('Budgets are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">budgetManagement</span>
          </p>
        </Card>
      </div>
    )
  }

  return <BudgetsLive />
}

function BudgetsLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('budgetManagement', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Department'), cell: (r) => r.department },
    { header: t('Category'), cell: (r) => r.category },
    { header: t('Fiscal Year'), cell: (r) => r.fiscalYear },
    { header: t('Planned'), cell: (r) => <Money halalas={r.plannedHalalas} /> },
    { header: t('Actual'), cell: (r) => <Money halalas={r.actualHalalas} /> },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Wallet" title={t('Budgets')} subtitle={t('Financial planning and budget tracking')} />
    : <PageHeader icon="Wallet" title={t('Budgets')} subtitle={t('Financial planning and budget tracking')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load budgets')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search budgets…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Wallet" title={t('No budgets')} description={t('No budgets found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.department} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Category')} value={r.category} />
            <MobileCardRow label={t('Planned')} value={<Money halalas={r.plannedHalalas} />} />
            <MobileCardRow label={t('Actual')} value={<Money halalas={r.actualHalalas} />} />
          </Card>
        )}
      />
    </div>
  )
}
