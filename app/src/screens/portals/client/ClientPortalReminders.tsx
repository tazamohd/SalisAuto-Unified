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

type Row = RowOf<'clientReminders'>

const STATUS_TONE: Record<string, [string, string]> = {
  pending: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  sent: ['var(--tint-blue)', 'var(--salis-blue)'],
  cancelled: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function ClientPortalReminders() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Bell" title={t('Service Reminders')} subtitle={t('Upcoming maintenance schedule')} />
        <Card className="p-4">
          <EmptyState icon="Bell" title={t('No reminders')} description={t('Service reminders are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">clientReminders</span>
          </p>
        </Card>
      </div>
    )
  }

  return <RemindersLive />
}

function RemindersLive() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('clientReminders', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Title'), cell: (r) => r.title },
    { header: t('Channel'), cell: (r) => r.channel },
    { header: t('Date'), cell: (r) => formatDate(r.reminderDate, language) },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Bell" title={t('Reminders')} subtitle={t('Service reminders')} />
    : <PageHeader icon="Bell" title={t('Service Reminders')} subtitle={t('Upcoming maintenance schedule')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load reminders')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search reminders…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Bell" title={t('No reminders')} description={t('No service reminders found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.title} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Channel')} value={r.channel} />
            <MobileCardRow label={t('Date')} value={formatDate(r.reminderDate, language)} />
          </Card>
        )}
      />
    </div>
  )
}
