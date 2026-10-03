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

type Row = RowOf<'cashFlowStatement'>

const TONE: Record<string, [string, string]> = {
  operating: ['var(--tint-blue)', 'var(--salis-blue)'],
  investing: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  financing: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function ActivityBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Money({ halalas }: { halalas: number }) {
  const sar = (halalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })
  return <span className="font-mono tabular-nums">{sar}</span>
}

export function CashFlowStatement() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="ArrowDownUp" title={t('Cash Flow')} subtitle={t('Operating, investing, and financing flows')} />
        <Card className="p-4">
          <EmptyState icon="ArrowDownUp" title={t('No entries')} description={t('Cash flow entries are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">cashFlowStatement</span>
          </p>
        </Card>
      </div>
    )
  }

  return <CashFlowLive />
}

function CashFlowLive() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('cashFlowStatement', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const fmtDate = (v: string | null) => (v ? formatDate(v, language) : '—')

  const columns: Column<Row>[] = [
    { header: t('Activity'), cell: (r) => <ActivityBadge value={r.activityType} /> },
    { header: t('Category'), cell: (r) => r.category },
    { header: t('Amount'), cell: (r) => <Money halalas={r.amountHalalas} /> },
    { header: t('Date'), cell: (r) => fmtDate(r.entryDate) },
    { header: t('Description'), cell: (r) => r.description ?? '—' },
    { header: t('Reference'), cell: (r) => r.reference ?? '—' },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="ArrowDownUp" title={t('Cash Flow')} subtitle={t('Operating, investing, and financing flows')} />
    : <PageHeader icon="ArrowDownUp" title={t('Cash Flow')} subtitle={t('Operating, investing, and financing flows')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load cash flow')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search entries…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="ArrowDownUp" title={t('No entries')} description={t('No cash flow entries found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.category} trailing={<ActivityBadge value={r.activityType} />} />
            <MobileCardRow label={t('Amount')} value={<Money halalas={r.amountHalalas} />} />
            <MobileCardRow label={t('Date')} value={fmtDate(r.entryDate)} />
          </Card>
        )}
      />
    </div>
  )
}
