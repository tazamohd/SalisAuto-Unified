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

type Row = RowOf<'portalActivity'>

const PORTAL_TONE: Record<string, [string, string]> = {
  customer: ['var(--tint-blue)', 'var(--salis-blue)'],
  vendor: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  purchase: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function PortalBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = PORTAL_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function PortalDashboard() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Activity" title={t('Portal Activity')} subtitle={t('Cross-portal activity log')} />
        <Card className="p-4">
          <EmptyState icon="Activity" title={t('No activity')} description={t('Portal activity is read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">portalActivity</span>
          </p>
        </Card>
      </div>
    )
  }

  return <ActivityLive />
}

function ActivityLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('portalActivity', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Portal'), cell: (r) => <PortalBadge value={r.portal} /> },
    { header: t('Action'), cell: (r) => r.action },
    { header: t('Actor'), cell: (r) => r.actorName },
    { header: t('Entity'), cell: (r) => r.entityLabel ?? r.entityType ?? '—' },
    { header: t('Description'), cell: (r) => r.description ?? '—' },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Activity" title={t('Activity')} subtitle={t('Cross-portal activity log')} />
    : <PageHeader icon="Activity" title={t('Portal Activity')} subtitle={t('Cross-portal activity log')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load activity')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search activity…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Activity" title={t('No activity')} description={t('No portal activity found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.action} trailing={<PortalBadge value={r.portal} />} />
            <MobileCardRow label={t('Actor')} value={r.actorName} />
            <MobileCardRow label={t('Entity')} value={r.entityLabel ?? r.entityType ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
