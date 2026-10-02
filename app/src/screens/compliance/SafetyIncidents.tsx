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

type Row = RowOf<'safetyIncidents'>

const SEVERITY_TONE: Record<string, [string, string]> = {
  low: ['var(--tint-neutral)', 'var(--text-muted)'],
  medium: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  high: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  critical: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function SeverityBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = SEVERITY_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

const STATUS_TONE: Record<string, [string, string]> = {
  open: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  investigating: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  resolved: ['var(--tint-blue)', 'var(--salis-blue)'],
  closed: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function SafetyIncidents() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="AlertTriangle" title={t('Safety Incidents')} subtitle={t('Incident log and corrective actions')} />
        <Card className="p-4">
          <EmptyState icon="AlertTriangle" title={t('No incidents')} description={t('Safety incident records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">safetyIncidents</span>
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

  const q = usePagedCollection('safetyIncidents', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Date'), cell: (r) => r.incidentDate },
    { header: t('Location'), cell: (r) => r.location },
    { header: t('Type'), cell: (r) => t(r.incidentType) },
    { header: t('Severity'), cell: (r) => <SeverityBadge value={r.severity} /> },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="AlertTriangle" title={t('Safety Incidents')} subtitle={t('Incident log')} />
    : <PageHeader icon="AlertTriangle" title={t('Safety Incidents')} subtitle={t('Incident log and corrective actions')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load incidents')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search incidents…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="AlertTriangle" title={t('No incidents')} description={t('No safety incident records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={`${r.incidentDate} — ${r.location}`} trailing={<SeverityBadge value={r.severity} />} />
            <MobileCardRow label={t('Type')} value={t(r.incidentType)} />
            <MobileCardRow label={t('Status')} value={t(r.status)} />
            <MobileCardRow label={t('Reported By')} value={r.reportedBy ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
