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

type Row = RowOf<'technicianDocs'>

const STATUS_TONE: Record<string, [string, string]> = {
  current: ['var(--tint-blue)', 'var(--salis-blue)'],
  archived: ['var(--tint-neutral)', 'var(--text-muted)'],
  draft: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function TechnicianPortalDocumentation() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="BookOpen" title={t('Documentation')} subtitle={t('Service manuals and technical guides')} />
        <Card className="p-4">
          <EmptyState icon="BookOpen" title={t('No documents')} description={t('Documentation is read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">technicianDocs</span>
          </p>
        </Card>
      </div>
    )
  }

  return <DocsLive />
}

function DocsLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('technicianDocs', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Title'), cell: (r) => r.title },
    { header: t('Category'), cell: (r) => r.category },
    { header: t('Version'), cell: (r) => r.versionLabel },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="BookOpen" title={t('Docs')} subtitle={t('Technical documentation')} />
    : <PageHeader icon="BookOpen" title={t('Documentation')} subtitle={t('Service manuals and technical guides')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load documents')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search documents…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="BookOpen" title={t('No documents')} description={t('No documentation found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.title} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Category')} value={r.category} />
            <MobileCardRow label={t('Version')} value={r.versionLabel} />
          </Card>
        )}
      />
    </div>
  )
}
