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

type Row = RowOf<'workflowBuilder'>

const STATUS_TONE: Record<string, [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  draft: ['var(--tint-neutral)', 'var(--text-muted)'],
  paused: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  disabled: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function WorkflowBuilder() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('Automated workflows and rules')} />
        <Card className="p-4">
          <EmptyState icon="GitBranch" title={t('No workflows')} description={t('Workflow definitions are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">workflowBuilder</span>
          </p>
        </Card>
      </div>
    )
  }

  return <Live />
}

function Live() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('workflowBuilder', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Name'), cell: (r) => r.name },
    { header: t('Trigger'), cell: (r) => t(r.trigger ?? '') },
    { header: t('Entity Type'), cell: (r) => t(r.entityType ?? '') },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
    { header: t('Last Run'), cell: (r) => r.lastRun ?? '—' },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="GitBranch" title={t('Workflows')} subtitle={t('Automated rules')} />
    : <PageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('Automated workflows and rules')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load workflows')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search workflows…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="GitBranch" title={t('No workflows')} description={t('No workflow definitions found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.name} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Trigger')} value={t(r.trigger ?? '')} />
            <MobileCardRow label={t('Entity Type')} value={t(r.entityType ?? '')} />
            <MobileCardRow label={t('Last Run')} value={r.lastRun ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
