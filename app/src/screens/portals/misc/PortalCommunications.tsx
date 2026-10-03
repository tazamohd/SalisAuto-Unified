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

type Row = RowOf<'portalCommunications'>

const STATUS_TONE: Record<string, [string, string]> = {
  sent: ['var(--tint-blue)', 'var(--salis-blue)'],
  delivered: ['var(--tint-blue)', 'var(--salis-blue)'],
  read: ['var(--tint-neutral)', 'var(--text-muted)'],
  pending: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  failed: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function PortalCommunications() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="MessageSquare" title={t('Communications')} subtitle={t('Messages, notifications, and alerts')} />
        <Card className="p-4">
          <EmptyState icon="MessageSquare" title={t('No messages')} description={t('Communication records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">portalCommunications</span>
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

  const q = usePagedCollection('portalCommunications', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Sender'), cell: (r) => r.sender },
    { header: t('Recipient'), cell: (r) => r.recipient },
    { header: t('Channel'), cell: (r) => t(r.channel) },
    { header: t('Subject'), cell: (r) => r.subject },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="MessageSquare" title={t('Communications')} subtitle={t('Messages & alerts')} />
    : <PageHeader icon="MessageSquare" title={t('Communications')} subtitle={t('Messages, notifications, and alerts')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load messages')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search messages…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="MessageSquare" title={t('No messages')} description={t('No communication records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.subject ?? '—'} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Sender')} value={r.sender ?? '—'} />
            <MobileCardRow label={t('Recipient')} value={r.recipient ?? '—'} />
            <MobileCardRow label={t('Channel')} value={t(r.channel ?? '')} />
          </Card>
        )}
      />
    </div>
  )
}
