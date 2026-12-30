import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { Search } from '@/components/ui/Search'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection } from '@/data/useCollection'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ListPage, ListToolbar } from '@/components/shell/ListPage'
import { CustomerFormModal } from '@/screens/registry/CustomerForm'
import { useLastVisit } from '@/screens/crm/useLastVisit'
import { rowId } from '@/screens/registry/writes'

const PAGE_SIZE = 25

type CustomerRow = Record<string, string>

/** A phone number is a Latin island: mono and pinned LTR so an Arabic page
 *  does not move its `+` (MASTER §9). */
function Phone({ value }: { value: string | undefined }) {
  return value ? (
    <span dir="ltr" className="font-mono text-[13px] font-semibold">
      {value}
    </span>
  ) : (
    <span className="text-muted">—</span>
  )
}

/** The customer registry as the Workshop Flow "Customers" screen draws it:
 *  header with the one orange action, two KPI tiles, then the table with its
 *  search in the toolbar. Below 860 px the search comes first, under the phone
 *  header, and each customer is one card carrying its own Open button. */
export function CustomersList() {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const lastVisit = useLastVisit()
  const isMobile = useIsMobile()
  const [search, setSearchText] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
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
  const filtered = (paged.data?.rows ?? []) as unknown as readonly CustomerRow[]
  const matched = paged.data?.page.total ?? filtered.length
  const matchedIsLowerBound = paged.data?.page.totalIsLowerBound ?? false
  const total = everyone.data?.page.total ?? matched
  /* DEF-012: over the server's count ceiling the registry's size is a lower
   * bound, and the KPI must say so ("5000+") rather than pass 5000 off as
   * the count. */
  const totalIsLowerBound = everyone.data ? everyone.data.page.totalIsLowerBound ?? false : matchedIsLowerBound
  const plus = totalIsLowerBound ? '+' : ''

  /* A row with no status counts as active, as before. The API sends no
   * customer status at all, so live this is the total; only a status
   * other than Active on the visible page is taken off it. */
  const active = total - filtered.filter((r) => r.status && r.status !== 'Active').length

  const statusChip = (r: CustomerRow) => {
    const status = r.status ?? 'Active'
    const tone = status === 'Active' ? 'progress' : toneOf(status.toLowerCase())
    return <StatusChip tone={tone}>{t(status)}</StatusChip>
  }

  const openCustomer = (r: CustomerRow) =>
    navigate(`/customer-detail?id=${encodeURIComponent(rowId(r) ?? r.name ?? '')}`)

  const columns: Column<CustomerRow>[] = [
    { header: 'Name', cell: (r) => <span className="font-semibold text-heading">{r.name ?? '—'}</span> },
    { header: 'Phone', cell: (r) => <Phone value={r.phone} /> },
    { header: 'Email', cell: (r) => r.email ?? '—', code: true },
    { header: 'Vehicles', cell: (r) => r.vehicles ?? '—', code: true, align: 'end' },
    { header: 'Last visit', cell: (r) => lastVisit(r) ?? '—', kind: 'date' },
    { header: 'Status', cell: statusChip },
    {
      header: 'Action',
      cell: (r) => (
        <Button variant="secondary" className="min-h-11" onClick={() => openCustomer(r)}>
          <Bilingual inline en="Open" />
        </Button>
      ),
    },
  ]

  const searchBox = (
    <Search
      value={search}
      onChange={setSearch}
      placeholder={t('Search customers...')}
      className="w-full sm:w-[320px]"
    />
  )

  const matchCount = (
    <span className="ms-auto text-[13px] text-muted" role="status">
      <span dir="ltr" className="font-mono font-semibold text-heading">{`${matched}${matchedIsLowerBound ? '+' : ''}`}</span>{' '}
      {t('customers')}
    </span>
  )

  const newCustomer = can('customers', 'c') ? (
    <Button onClick={() => setCreating(true)} className={isMobile ? 'w-full' : undefined}>
      <Icon name="Plus" size={16} />
      <Bilingual inline en="New Customer" subClassName="text-current opacity-80" />
    </Button>
  ) : undefined

  const kpis = (
    <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-4'}>
      <KpiCard
        dense={isMobile}
        label={t('Total Customers')}
        labelEn="Total Customers"
        value={`${total}${plus}`}
        icon="Users"
        context={`${matched}${matchedIsLowerBound ? '+' : ''} ${t('match the search')}`}
      />
      <KpiCard dense={isMobile} label={t('Active')} labelEn="Active" value={`${active}${plus}`} icon="CheckCircle" />
    </div>
  )

  const list = isError ? (
    <Card>
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Customers"
      columns={columns}
      rows={[...filtered]}
      rowKey={(r, i) => r.name ?? String(i)}
      loading={isLoading}
      toolbar={
        isMobile ? undefined : (
          <ListToolbar>
            {searchBox}
            {matchCount}
          </ListToolbar>
        )
      }
      onRowClick={openCustomer}
      empty={
        <EmptyState
          icon="Users"
          title={t('No customers found')}
          description={t(search.trim() ? 'Nothing matches the current filters.' : 'Customers are created at check-in or from the portal.')}
        />
      }
      pagination={
        matched > PAGE_SIZE ? { page, pageSize: PAGE_SIZE, total: matched, totalIsLowerBound: matchedIsLowerBound, onPageChange: setPage } : undefined
      }
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            leading={
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex rounded-lg bg-blue-tint p-1.5 text-blue-ink" aria-hidden>
                  <Icon name="User" size={14} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-heading">{r.name ?? '—'}</p>
                  <Phone value={r.phone} />
                </div>
              </div>
            }
            trailing={statusChip(r)}
          />
          <MobileCardRow label={t('Email')}>
            <span dir="ltr" className="font-mono">{r.email ?? '—'}</span>
          </MobileCardRow>
          <MobileCardRow label={t('Vehicles')}>
            <span dir="ltr" className="font-mono">{r.vehicles ?? '—'}</span>
          </MobileCardRow>
          <MobileCardRow label={t('Last visit')}>{lastVisit(r) ?? '—'}</MobileCardRow>
          <Button
            variant="secondary"
            className="w-full"
            onClick={(event) => {
              // The card opens the record too; one tap is one navigation.
              event.stopPropagation()
              openCustomer(r)
            }}
          >
            <Bilingual inline en="Open" />
          </Button>
        </>
      )}
    />
  )

  const form = <CustomerFormModal open={creating} onClose={() => setCreating(false)} />

  if (isMobile) {
    return (
      <div className="flex min-w-0 flex-col gap-4">
        <MobilePageHeader icon="Users" title="Customers" subtitle="Registry" />
        <div className="flex flex-col gap-2">
          {searchBox}
          <div className="flex">{matchCount}</div>
        </div>
        {newCustomer}
        {kpis}
        {list}
        {form}
      </div>
    )
  }

  return (
    <>
      <ListPage
        header={{
          title: 'Customers',
          titleEn: 'Customers',
          subtitle: t('Registry'),
          primaryAction: newCustomer,
        }}
      >
        {kpis}
        {list}
      </ListPage>
      {form}
    </>
  )
}
