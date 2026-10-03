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
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Supplier = RowOf<'vendorSupplierPortal'>
type StatusFilter = 'all' | 'active' | 'inactive'

const STATUS_TONE: Record<string, [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  inactive: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function VendorSupplierPortal() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {isMobile
          ? <MobilePageHeader icon="Store" title={t('Vendor Portal')} subtitle={t('Orders, deliveries, and performance metrics')} />
          : <PageHeader icon="Store" title={t('Vendor Portal')} subtitle={t('Orders, deliveries, and performance metrics')} />}
        <Card className="p-4">
          <EmptyState
            icon="Store"
            title={t('No suppliers to show')}
            description={t('Suppliers are read from the vendorSupplierPortal collection, which needs the API.')}
          />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">vendorSupplierPortal</span>
          </p>
        </Card>
      </div>
    )
  }

  return <PortalLive />
}

function PortalLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search
  if (status !== 'all') query['filter[status]'] = status

  const suppliers = usePagedCollection('vendorSupplierPortal', query, { keepPrevious: true })
  const rows = (suppliers.data?.rows ?? []) as Supplier[]
  const total = suppliers.data?.page?.total ?? 0

  const columns: Column<Supplier>[] = [
    { header: t('Code'), cell: (r) => <span dir="ltr" className="font-mono text-xs">{r.code}</span>, code: true },
    { header: t('Supplier'), cell: (r) => r.name },
    { header: t('Contact'), cell: (r) => r.contact ?? '—' },
    { header: t('Phone'), cell: (r) => r.contactPhone ? <span dir="ltr">{r.contactPhone}</span> : '—' },
    { header: t('Email'), cell: (r) => r.contactEmail ? <span dir="ltr">{r.contactEmail}</span> : '—' },
    { header: t('Status'), cell: (r) => <StatusPill value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Store" title={t('Vendor Portal')} subtitle={t('Orders, deliveries, and performance metrics')} />
    : <PageHeader icon="Store" title={t('Vendor Portal')} subtitle={t('Orders, deliveries, and performance metrics')} />

  if (suppliers.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load suppliers')} onRetry={() => suppliers.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <Search value={search} onChange={setSearch} placeholder={t('Search suppliers…')} className="w-60" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1) }}>
          <option value="all">{t('All statuses')}</option>
          <option value="active">{t('Active')}</option>
          <option value="inactive">{t('Inactive')}</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={suppliers.isLoading}
        empty={<EmptyState icon="Store" title={t('No suppliers')} description={t('Suppliers will appear once they are registered.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.name} leading={<span dir="ltr" className="font-mono text-xs text-muted">{r.code}</span>} trailing={<StatusPill value={r.status} />} />
            <MobileCardRow label={t('Contact')} value={r.contact ?? '—'} />
            <MobileCardRow label={t('Phone')} value={r.contactPhone ?? '—'} />
            <MobileCardRow label={t('Email')} value={r.contactEmail ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
