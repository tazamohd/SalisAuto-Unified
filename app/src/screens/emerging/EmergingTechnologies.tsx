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

type Row = RowOf<'emergingTechnologies'>

const MATURITY_TONE: Record<string, [string, string]> = {
  research: ['var(--tint-neutral)', 'var(--text-muted)'],
  pilot: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  adopted: ['var(--tint-blue)', 'var(--salis-blue)'],
}

function MaturityBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = MATURITY_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function EmergingTechnologies() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Cpu" title={t('Emerging Technologies')} subtitle={t('Technology radar and readiness tracking')} />
        <Card className="p-4">
          <EmptyState icon="Cpu" title={t('No technologies')} description={t('Emerging technology records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">emergingTechnologies</span>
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

  const q = usePagedCollection('emergingTechnologies', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Name'), cell: (r) => r.name },
    { header: t('Category'), cell: (r) => t(r.category) },
    { header: t('Maturity'), cell: (r) => <MaturityBadge value={r.maturity} /> },
    { header: t('Relevance'), cell: (r) => t(r.relevance) },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Cpu" title={t('Emerging Tech')} subtitle={t('Technology radar')} />
    : <PageHeader icon="Cpu" title={t('Emerging Technologies')} subtitle={t('Technology radar and readiness tracking')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load technologies')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search technologies…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Cpu" title={t('No technologies')} description={t('No emerging technology records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.name} trailing={<MaturityBadge value={r.maturity} />} />
            <MobileCardRow label={t('Category')} value={t(r.category)} />
            <MobileCardRow label={t('Relevance')} value={t(r.relevance)} />
          </Card>
        )}
      />
    </div>
  )
}
