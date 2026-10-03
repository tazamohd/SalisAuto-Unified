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

type Row = RowOf<'equipmentCalibration'>

const STATUS_TONE: Record<string, [string, string]> = {
  calibrated: ['var(--tint-blue)', 'var(--salis-blue)'],
  due: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  overdue: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  out_of_service: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function EquipmentCalibration() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Ruler" title={t('Equipment Calibration')} subtitle={t('Calibration schedules and compliance')} />
        <Card className="p-4">
          <EmptyState icon="Ruler" title={t('No equipment')} description={t('Calibration records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">equipmentCalibration</span>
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

  const q = usePagedCollection('equipmentCalibration', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Equipment'), cell: (r) => r.equipmentName },
    { header: t('Code'), cell: (r) => <span className="font-mono">{r.equipmentCode}</span> },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
    { header: t('Next Calibration'), cell: (r) => r.nextCalibration ?? '—' },
    { header: t('Calibrated By'), cell: (r) => r.calibratedBy ?? '—' },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Ruler" title={t('Calibration')} subtitle={t('Equipment compliance')} />
    : <PageHeader icon="Ruler" title={t('Equipment Calibration')} subtitle={t('Calibration schedules and compliance')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load equipment')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search equipment…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Ruler" title={t('No equipment')} description={t('No calibration records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={`${r.equipmentCode} — ${r.equipmentName}`} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Next Calibration')} value={r.nextCalibration ?? '—'} />
            <MobileCardRow label={t('Calibrated By')} value={r.calibratedBy ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
