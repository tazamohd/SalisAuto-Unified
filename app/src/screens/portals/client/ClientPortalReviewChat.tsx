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

type Row = RowOf<'clientReviewChat'>

const STATUS_TONE: Record<string, [string, string]> = {
  open: ['var(--tint-blue)', 'var(--salis-blue)'],
  resolved: ['var(--tint-neutral)', 'var(--text-muted)'],
  flagged: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Stars({ count }: { count: number | null }) {
  if (count == null) return <span className="text-muted">—</span>
  return <span className="font-mono tabular-nums">{'★'.repeat(count)}{'☆'.repeat(5 - count)}</span>
}

export function ClientPortalReviewChat() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="MessageSquare" title={t('Reviews & Chat')} subtitle={t('Feedback and advisor messages')} />
        <Card className="p-4">
          <EmptyState icon="MessageSquare" title={t('No reviews')} description={t('Reviews and chat are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">clientReviewChat</span>
          </p>
        </Card>
      </div>
    )
  }

  return <ReviewsLive />
}

function ReviewsLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('clientReviewChat', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Comment'), cell: (r) => <span className="line-clamp-2 max-w-xs">{r.comment}</span> },
    { header: t('Rating'), cell: (r) => <Stars count={r.rating} /> },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
    { header: t('Replied By'), cell: (r) => r.repliedBy ?? '—' },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="MessageSquare" title={t('Reviews')} subtitle={t('Reviews & chat')} />
    : <PageHeader icon="MessageSquare" title={t('Reviews & Chat')} subtitle={t('Feedback and advisor messages')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load reviews')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search reviews…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="MessageSquare" title={t('No reviews')} description={t('No reviews found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.comment.slice(0, 60)} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Rating')} value={r.rating != null ? `${r.rating}/5` : '—'} />
            <MobileCardRow label={t('Replied By')} value={r.repliedBy ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
