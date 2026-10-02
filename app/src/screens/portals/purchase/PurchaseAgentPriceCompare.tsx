import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Quote = RowOf<'partsNetworkQuotes'>
type StatusFilter = 'all' | Quote['status']

const STATUS_TONE: Record<string, [string, string]> = {
  requested: ['var(--tint-neutral)', 'var(--text-muted)'],
  quoted: ['var(--tint-blue)', 'var(--salis-blue)'],
  accepted: ['var(--tint-blue)', 'var(--salis-blue)'],
  declined: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  expired: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Price({ halalas }: { halalas: number | null }) {
  if (halalas == null) return <span className="text-muted">—</span>
  return <Money sar={halalas / 100} />
}

export function PurchaseAgentPriceCompare() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="GitCompare" title={t('Price Comparison')} subtitle={t('Compare quotes across suppliers')} />
        <Card className="p-4">
          <EmptyState
            icon="GitCompare"
            title={t('No quotes to compare')}
            description={t('Quotes are read from the partsNetworkQuotes collection, which needs the API.')}
          />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">partsNetworkQuotes</span>
          </p>
        </Card>
      </div>
    )
  }

  return <QuotesLive />
}

function QuotesLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search
  if (status !== 'all') query['filter[status]'] = status

  const quotes = usePagedCollection('partsNetworkQuotes', query, { keepPrevious: true })
  const rows = (quotes.data?.rows ?? []) as Quote[]
  const total = quotes.data?.page?.total ?? 0

  const columns: Column<Quote>[] = [
    { header: t('SKU'), cell: (r) => <span dir="ltr" className="font-mono text-xs">{r.partSku}</span>, code: true },
    { header: t('Part'), cell: (r) => r.partName },
    { header: t('Supplier'), cell: (r) => r.supplierName },
    { header: t('Qty'), cell: (r) => String(r.qtyRequested) },
    { header: t('Unit Price'), cell: (r) => <Price halalas={r.unitPriceHalalas} /> },
    { header: t('Lead Time'), cell: (r) => r.leadTimeDays != null ? `${r.leadTimeDays} ${t('days')}` : '—' },
    { header: t('Status'), cell: (r) => <StatusPill value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="GitCompare" title={t('Price Comparison')} subtitle={t('Compare quotes across suppliers')} />
    : <PageHeader icon="GitCompare" title={t('Price Comparison')} subtitle={t('Compare quotes across suppliers')} />

  if (quotes.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load quotes')} onRetry={() => quotes.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <Search value={search} onChange={setSearch} placeholder={t('Search parts or suppliers…')} className="w-60" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1) }}>
          <option value="all">{t('All statuses')}</option>
          <option value="requested">{t('Requested')}</option>
          <option value="quoted">{t('Quoted')}</option>
          <option value="accepted">{t('Accepted')}</option>
          <option value="declined">{t('Declined')}</option>
          <option value="expired">{t('Expired')}</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={quotes.isLoading}
        empty={<EmptyState icon="GitCompare" title={t('No quotes')} description={t('Request quotes from suppliers to compare pricing.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.partName} leading={<span className="text-xs text-muted">{r.partSku} · {r.supplierName}</span>} trailing={<StatusPill value={r.status} />} />
            <MobileCardRow label={t('Qty')} value={String(r.qtyRequested)} />
            <MobileCardRow label={t('Unit Price')} value={r.unitPriceHalalas != null ? `SAR ${(r.unitPriceHalalas / 100).toFixed(2)}` : '—'} />
            <MobileCardRow label={t('Lead Time')} value={r.leadTimeDays != null ? `${r.leadTimeDays} ${t('days')}` : '—'} />
          </Card>
        )}
      />
    </div>
  )
}
