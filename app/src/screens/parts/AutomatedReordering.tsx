import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Rule = RowOf<'automatedReordering'>
type StatusFilter = 'all' | Rule['status']

const STATUS_TONE: Record<string, [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  paused: ['var(--tint-neutral)', 'var(--text-muted)'],
  triggered: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function AutomatedReordering() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {isMobile
          ? <MobilePageHeader icon="RotateCcw" title={t('Automated Reordering')} subtitle={t('Auto-replenishment rules')} />
          : <PageHeader icon="RotateCcw" title={t('Automated Reordering')} subtitle={t('Auto-replenishment rules')} />}
        <Card className="p-4">
          <EmptyState
            icon="RotateCcw"
            title={t('No reorder rules to show')}
            description={t('Reorder rules are read from the automatedReordering collection, which needs the API.')}
          />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">automatedReordering</span>
          </p>
        </Card>
      </div>
    )
  }

  return <ReorderingLive />
}

function ReorderingLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search
  if (status !== 'all') query['filter[status]'] = status

  const rules = usePagedCollection('automatedReordering', query, { keepPrevious: true })
  const rows = (rules.data?.rows ?? []) as Rule[]
  const total = rules.data?.page?.total ?? 0

  const columns: Column<Rule>[] = [
    { header: t('SKU'), cell: (r) => <span dir="ltr" className="font-mono text-xs">{r.partSku}</span>, code: true },
    { header: t('Part'), cell: (r) => r.partName },
    { header: t('Reorder At'), cell: (r) => String(r.reorderAt) },
    { header: t('Order Qty'), cell: (r) => String(r.orderQty) },
    { header: t('Supplier'), cell: (r) => r.supplierName ?? '—' },
    { header: t('Status'), cell: (r) => <StatusPill value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="RotateCcw" title={t('Automated Reordering')} subtitle={t('Auto-replenishment rules')} />
    : <PageHeader icon="RotateCcw" title={t('Automated Reordering')} subtitle={t('Auto-replenishment rules')} />

  if (rules.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load reorder rules')} onRetry={() => rules.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <Search value={search} onChange={setSearch} placeholder={t('Search parts…')} className="w-60" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1) }}>
          <option value="all">{t('All statuses')}</option>
          <option value="active">{t('Active')}</option>
          <option value="paused">{t('Paused')}</option>
          <option value="triggered">{t('Triggered')}</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={rules.isLoading}
        empty={<EmptyState icon="RotateCcw" title={t('No reorder rules')} description={t('Create a rule to automate part replenishment.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.partName} leading={<span className="text-xs text-muted">{r.partSku}</span>} trailing={<StatusPill value={r.status} />} />
            <MobileCardRow label={t('Reorder At')} value={String(r.reorderAt)} />
            <MobileCardRow label={t('Order Qty')} value={String(r.orderQty)} />
            <MobileCardRow label={t('Supplier')} value={r.supplierName ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
