import { useMemo, useState } from 'react'
import { KpiCard } from '@/components/ui/KpiCard'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Search } from '@/components/ui/Search'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { usePagedCollection } from '@/data/useCollection'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'

const PAGE_SIZE = 25
import { PageHeader } from '@/components/ui/PageHeader'

export function CustomersList() {
  const { t } = usePreferences()
  const [search, setSearchText] = useState('')
  const [page, setPage] = useState(1)
  const setSearch = (value: string) => {
    setSearchText(value)
    setPage(1)
  }

  /* Searched and paged on the server (DEF-002). This screen used to filter
   * page 1 of `useCollection('customers')` in the browser, so a customer past
   * row 25 could not be found, and "Total Customers" counted at most 25. The
   * server searches name, phone and email over every row. */
  const listQuery = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, ...(search.trim() ? { q: search.trim() } : {}) }),
    [page, search],
  )
  const paged = usePagedCollection('customers', listQuery, { keepPrevious: true })
  /* The whole registry's size, independent of the search box: one row, and
   * the server's `page.total`. */
  const everyone = usePagedCollection('customers', { pageSize: 1 })
  const { isLoading, isError, error, refetch } = paged
  const filtered = (paged.data?.rows ?? []) as unknown as readonly Record<string, string>[]
  const matched = paged.data?.page.total ?? filtered.length
  const matchedIsLowerBound = paged.data?.page.totalIsLowerBound ?? false
  const total = everyone.data?.page.total ?? matched
  /* DEF-012: over the server's count ceiling the registry's size is a lower
   * bound, and the KPI must say so ("5000+") rather than pass 5000 off as
   * the count. */
  const totalIsLowerBound = everyone.data ? everyone.data.page.totalIsLowerBound ?? false : matchedIsLowerBound

  if (isLoading) return <Loading label={t('Loading customers...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const kpis = [
    { label: t('Total Customers'), value: `${total}${totalIsLowerBound ? '+' : ''}`, icon: 'Users', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    /* A row with no status counts as active, as before. The API sends no
     * customer status at all, so live this is the total; only a status
     * other than Active on the visible page is taken off it. */
    { label: t('Active'), value: `${total - filtered.filter((r) => r.status && r.status !== 'Active').length}${totalIsLowerBound ? '+' : ''}`, icon: 'CheckCircle', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
  ]

  const columns: Column<Record<string, string>>[] = [
    { header: 'Name', cell: (r) => <span className="font-medium text-heading">{r.name ?? '—'}</span> },
    { header: 'Phone', cell: (r) => r.phone ?? '—', code: true },
    { header: 'Email', cell: (r) => r.email ?? '—', code: true },
    { header: 'Vehicles', cell: (r) => r.vehicleCount ?? '—', code: true },
    {
      header: 'Status',
      cell: (r) => (
        <Badge background="var(--tint-blue)" color="var(--salis-blue)">{r.status ?? t('Active')}</Badge>
      ),
    },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader icon="Users" title={t('Customers')} subtitle={t('Registry')} />
        <Search value={search} onChange={setSearch} placeholder={t('Search customers...')} className="w-full sm:w-[260px]" compact />
      </div>

      <div className="grid grid-cols-2 gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <DataTable
        caption="Customers"
        columns={columns}
        rows={[...filtered]}
        rowKey={(r, i) => r.name ?? String(i)}
        empty={t('No customers found')}
        pagination={
          matched > PAGE_SIZE ? { page, pageSize: PAGE_SIZE, total: matched, totalIsLowerBound: matchedIsLowerBound, onPageChange: setPage } : undefined
        }
        mobileCard={(r) => (
          <>
            <MobileCardHeader
              leading={
                <div className="flex items-center gap-2">
                  <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="User" size={14} /></span>
                  <div>
                    <p className="text-[13px] font-semibold text-heading">{r.name ?? '—'}</p>
                    <p className="text-xs text-muted" dir="ltr">{r.phone ?? '—'}</p>
                  </div>
                </div>
              }
            />
            <MobileCardRow label={t('Email')} value={r.email ?? '—'} />
            <MobileCardRow label={t('Vehicles')} value={r.vehicleCount ?? '—'} />
            <MobileCardRow label={t('Status')} value={<Badge background="var(--tint-blue)" color="var(--salis-blue)">{r.status ?? t('Active')}</Badge>} />
          </>
        )}
      />
    </div>
  )
}
