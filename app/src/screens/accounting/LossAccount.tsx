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
import { formatDate } from '@/lib/format'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Row = RowOf<'lossAccount'>

const TONE: Record<string, [string, string]> = {
  confirmed: ['var(--tint-blue)', 'var(--salis-blue)'],
  reversed: ['var(--tint-neutral)', 'var(--text-muted)'],
  pending: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Money({ halalas }: { halalas: number }) {
  const sar = (halalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })
  return <span className="font-mono tabular-nums">{sar}</span>
}

export function LossAccount() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="TrendingDown" title={t('Loss Account')} subtitle={t('Loss tracking and write-offs')} />
        <Card className="p-4">
          <EmptyState icon="TrendingDown" title={t('No losses')} description={t('Loss entries are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">lossAccount</span>
          </p>
        </Card>
      </div>
    )
  }

  return <LossLive />
}

function LossLive() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('lossAccount', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const fmtDate = (v: string | null) => (v ? formatDate(v, language) : '—')

  const columns: Column<Row>[] = [
    { header: t('Account'), cell: (r) => r.accountName },
    { header: t('Category'), cell: (r) => r.category },
    { header: t('Amount'), cell: (r) => <Money halalas={r.amountHalalas} /> },
    { header: t('Date'), cell: (r) => fmtDate(r.lossDate) },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="TrendingDown" title={t('Loss Account')} subtitle={t('Loss tracking and write-offs')} />
    : <PageHeader icon="TrendingDown" title={t('Loss Account')} subtitle={t('Loss tracking and write-offs')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load losses')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search losses…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="TrendingDown" title={t('No losses')} description={t('No loss entries found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.accountName} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Category')} value={r.category} />
            <MobileCardRow label={t('Amount')} value={<Money halalas={r.amountHalalas} />} />
            <MobileCardRow label={t('Date')} value={fmtDate(r.lossDate)} />
          </Card>
        )}
      />
    </div>
  )
}
