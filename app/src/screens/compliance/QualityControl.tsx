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
import { formatDate } from '@/lib/format'

type Row = RowOf<'qualityControl'>

const STATUS_TONE: Record<string, [string, string]> = {
  passed: ['var(--tint-blue)', 'var(--salis-blue)'],
  failed: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  pending: ['var(--tint-neutral)', 'var(--text-muted)'],
  rework: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function QualityControl() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="ShieldCheck" title={t('Quality Control')} subtitle={t('Inspection and defect tracking')} />
        <Card className="p-4">
          <EmptyState icon="ShieldCheck" title={t('No inspections')} description={t('Quality inspections are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">qualityControl</span>
          </p>
        </Card>
      </div>
    )
  }

  return <QCLive />
}

function QCLive() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('qualityControl', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Type'), cell: (r) => r.inspectionType },
    { header: t('Inspector'), cell: (r) => r.inspector },
    { header: t('Defects'), cell: (r) => <span className="font-mono tabular-nums">{r.defectsFound}</span> },
    { header: t('Checked'), cell: (r) => formatDate(r.checkedAt, language) },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="ShieldCheck" title={t('QC')} subtitle={t('Quality control')} />
    : <PageHeader icon="ShieldCheck" title={t('Quality Control')} subtitle={t('Inspection and defect tracking')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load inspections')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search inspections…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="ShieldCheck" title={t('No inspections')} description={t('No quality inspections found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.inspectionType} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Inspector')} value={r.inspector} />
            <MobileCardRow label={t('Defects')} value={String(r.defectsFound)} />
            <MobileCardRow label={t('Checked')} value={formatDate(r.checkedAt, language)} />
          </Card>
        )}
      />
    </div>
  )
}
