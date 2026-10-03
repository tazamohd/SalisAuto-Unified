import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Shipment = RowOf<'shipments'>
type StatusFilter = 'all' | Shipment['status']

const STATUS_TONE: Record<string, [string, string]> = {
  pending: ['var(--tint-neutral)', 'var(--text-muted)'],
  in_transit: ['var(--tint-blue)', 'var(--salis-blue)'],
  delivered: ['var(--tint-blue)', 'var(--salis-blue)'],
  cancelled: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function StatusPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value.replace(/_/g, ' '))}</Badge>
}

export function PurchaseAgentDelivery() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Truck" title={t('Deliveries')} subtitle={t('Track incoming shipments and deliveries')} />
        <Card className="p-4">
          <EmptyState
            icon="Truck"
            title={t('No deliveries to show')}
            description={t('Deliveries are read from the shipments collection, which needs the API.')}
          />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">shipments</span>
          </p>
        </Card>
      </div>
    )
  }

  return <DeliveriesLive />
}

function DeliveriesLive() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search
  if (status !== 'all') query['filter[status]'] = status

  const shipments = usePagedCollection('shipments', query, { keepPrevious: true })
  const rows = (shipments.data?.rows ?? []) as Shipment[]
  const total = shipments.data?.page?.total ?? 0

  const fmtDate = (v: string | null) => (v ? formatDate(v, language) : '—')

  const columns: Column<Shipment>[] = [
    { header: t('Code'), cell: (r) => <span dir="ltr" className="font-mono text-xs">{r.code}</span>, code: true },
    { header: t('Supplier'), cell: (r) => r.supplierName },
    { header: t('Carrier'), cell: (r) => r.carrier ?? '—' },
    { header: t('Tracking #'), cell: (r) => r.trackingNumber ? <span dir="ltr" className="font-mono text-xs">{r.trackingNumber}</span> : '—', code: true },
    { header: t('Status'), cell: (r) => <StatusPill value={r.status} /> },
    { header: t('Expected'), cell: (r) => fmtDate(r.expectedAt) },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Truck" title={t('Deliveries')} subtitle={t('Track incoming shipments and deliveries')} />
    : <PageHeader icon="Truck" title={t('Deliveries')} subtitle={t('Track incoming shipments and deliveries')} />

  if (shipments.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load shipments')} onRetry={() => shipments.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <Search value={search} onChange={setSearch} placeholder={t('Search shipments…')} className="w-60" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1) }}>
          <option value="all">{t('All statuses')}</option>
          <option value="pending">{t('Pending')}</option>
          <option value="in_transit">{t('In transit')}</option>
          <option value="delivered">{t('Delivered')}</option>
          <option value="cancelled">{t('Cancelled')}</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={shipments.isLoading}
        empty={<EmptyState icon="Truck" title={t('No shipments')} description={t('Shipments will appear here once deliveries are tracked.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.supplierName} leading={<span dir="ltr" className="font-mono text-xs text-muted">{r.code}</span>} trailing={<StatusPill value={r.status} />} />
            <MobileCardRow label={t('Carrier')} value={r.carrier ?? '—'} />
            <MobileCardRow label={t('Tracking #')} value={r.trackingNumber ?? '—'} />
            <MobileCardRow label={t('Expected')} value={fmtDate(r.expectedAt)} />
          </Card>
        )}
      />
    </div>
  )
}
