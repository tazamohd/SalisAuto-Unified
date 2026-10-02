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

type Row = RowOf<'partnersCurrentAccount'>

const TYPE_TONE: Record<string, [string, string]> = {
  debit: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  credit: ['var(--tint-blue)', 'var(--salis-blue)'],
}

function TypeBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TYPE_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Money({ halalas }: { halalas: number }) {
  return <>{(halalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })}</>
}

export function PartnersCurrentAccount() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Users" title={t('Partners Current Account')} subtitle={t('Partner transactions and balances')} />
        <Card className="p-4">
          <EmptyState icon="Users" title={t('No transactions')} description={t('Partner account records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">partnersCurrentAccount</span>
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

  const q = usePagedCollection('partnersCurrentAccount', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Partner'), cell: (r) => r.partnerName },
    { header: t('Type'), cell: (r) => t(r.partnerType) },
    { header: t('Transaction'), cell: (r) => <TypeBadge value={r.transactionType} /> },
    { header: t('Amount (SAR)'), cell: (r) => <Money halalas={r.amountHalalas} /> },
    { header: t('Balance (SAR)'), cell: (r) => <Money halalas={r.balanceHalalas} /> },
    { header: t('Date'), cell: (r) => r.transactionDate },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Users" title={t('Partners Account')} subtitle={t('Transactions and balances')} />
    : <PageHeader icon="Users" title={t('Partners Current Account')} subtitle={t('Partner transactions and balances')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load transactions')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search partners…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Users" title={t('No transactions')} description={t('No partner account records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.partnerName} trailing={<TypeBadge value={r.transactionType} />} />
            <MobileCardRow label={t('Type')} value={t(r.partnerType)} />
            <MobileCardRow label={t('Amount (SAR)')} value={(r.amountHalalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })} />
            <MobileCardRow label={t('Balance (SAR)')} value={(r.balanceHalalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })} />
            <MobileCardRow label={t('Date')} value={r.transactionDate} />
          </Card>
        )}
      />
    </div>
  )
}
