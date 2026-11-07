import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money, moneyText } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { ErrorState } from '@/components/ui/States'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { ListToolbar } from '@/components/shell/ListPage'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Quotes (Quotes.dc.html) — the counter's price quotes.
 *
 *  A quote is an estimate that is not tied to a job card: a price given to a
 *  customer before the car is checked in. There is no separate entity — the
 *  rows are `GET /estimates` with no `jobCardId` — so a quote the customer
 *  accepts is approved, signed and invoiced through exactly the estimate
 *  controls (ceiling, segregation of duties, customer signature). An estimate
 *  raised on a job card stays on that card's estimate stage, not here.
 *
 *  Totals are the server's (`totalHalalas`); a fixture row that carries only
 *  the design's display string shows that string, never a sum made here. */

type QuoteRow = RowOf<'estimates'>

const FILTERS = ['all', 'draft', 'sent', 'approved', 'expired'] as const
type Filter = (typeof FILTERS)[number]

const FILTER_LABEL: Record<Filter, string> = {
  all: 'All',
  draft: 'Draft',
  sent: 'Sent',
  approved: 'Approved',
  expired: 'Expired',
}

const detailPath = (row: QuoteRow) => `/estimate-detail?id=${encodeURIComponent(row._id ?? row.id)}`

function Total({ row }: { row: QuoteRow }) {
  return typeof row.totalHalalas === 'number' ? (
    <Money halalas={row.totalHalalas} className="font-semibold" />
  ) : (
    <span dir="ltr" className="font-mono font-semibold">
      {moneyText(row.amount)}
    </span>
  )
}

export function Quotes() {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const estimates = useCollection('estimates', { pageSize: MAX_PAGE_SIZE })

  /* Not on a job card: the quote is the price before the visit. */
  const quotes = useMemo(
    () => ((estimates.data ?? []) as readonly QuoteRow[]).filter((row) => !row.jobCardId),
    [estimates.data],
  )

  const counts = useMemo(() => {
    const byStatus: Record<string, number> = {}
    for (const row of quotes) byStatus[row.status] = (byStatus[row.status] ?? 0) + 1
    return byStatus
  }, [quotes])

  const open = quotes.filter((row) => row.status === 'draft' || row.status === 'sent')
  /* Only when every open quote carries the server's total: a partial sum
   * would understate the pipeline and look exact. */
  const openValue = open.every((row) => typeof row.totalHalalas === 'number')
    ? open.reduce((sum, row) => sum + (row.totalHalalas ?? 0), 0)
    : null

  /* Of the quotes the customer has decided — accepted, declined or let
   * lapse. Open quotes are not counted either way. */
  const decided = (counts.approved ?? 0) + (counts.rejected ?? 0) + (counts.expired ?? 0)
  const winRate = decided > 0 ? Math.round(((counts.approved ?? 0) / decided) * 100) : null

  const needle = query.trim().toLowerCase()
  const visible = quotes.filter(
    (row) =>
      (filter === 'all' || row.status === filter) &&
      (!needle || [row.id, row.cust, row.veh].some((value) => String(value ?? '').toLowerCase().includes(needle))),
  )

  const canCreate = can('estimates', 'c')
  const newQuote = canCreate ? (
    <Button variant="primary" size={isMobile ? 'lg' : 'md'} onClick={() => navigate('/quotes/new')} className={isMobile ? 'flex-1' : undefined}>
      <Icon name="Plus" size={16} />
      {t('New quote')}
    </Button>
  ) : null

  const columns: Column<QuoteRow>[] = [
    { header: 'Quote', kind: 'id', cell: (row) => row.id, to: detailPath, sortKey: 'id', sortValue: (row) => row.id },
    { header: 'Customer', cell: (row) => row.cust, sortKey: 'cust', sortValue: (row) => row.cust },
    { header: 'Vehicle', cell: (row) => row.veh },
    {
      header: 'Status',
      cell: (row) => <StatusChip tone={statusTone(row.status)}>{t(FILTER_LABEL[row.status as Filter] ?? row.status)}</StatusChip>,
    },
    { header: 'Total', align: 'end', cell: (row) => <Total row={row} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Quotations"
        titleEn="Quotations"
        subtitle="For enquiries before a job card is opened"
        breadcrumb={[{ label: t('Finance'), to: '/payments' }, { label: t('Quotations') }]}
        primaryAction={isMobile ? undefined : newQuote}
      />

      <KpiGrid label="Quote summary">
        <KpiCard label={t('Open')} labelEn="Open" value={open.length} context={t('Draft or sent')} />
        <KpiCard
          label={t('Win rate')}
          labelEn="Win rate"
          value={winRate === null ? '—' : `${winRate}%`}
          context={t('Accepted, of the quotes decided')}
        />
        <KpiCard
          label={t('Open value')}
          labelEn="Open value"
          value={openValue === null ? '—' : <Money halalas={openValue} bare />}
          context={openValue === null ? t('Totals arrive from the live API') : t('SAR, incl. VAT 15%')}
        />
        <KpiCard
          label={t('Awaiting the customer')}
          labelEn="Awaiting the customer"
          tone={(counts.sent ?? 0) > 0 ? 'attention' : 'default'}
          value={counts.sent ?? 0}
          context={t('Sent, not yet answered')}
        />
      </KpiGrid>

      <FilterChips
        label="Filter by status"
        value={filter}
        onChange={(id) => setFilter(id as Filter)}
        options={FILTERS.map((id) => ({
          id,
          label: FILTER_LABEL[id],
          count: id === 'all' ? quotes.length : (counts[id] ?? 0),
        }))}
      />

      {estimates.error ? (
        <ErrorState
          title={t("Couldn't load this")}
          description={estimates.error.message}
          onRetry={() => void estimates.refetch()}
        />
      ) : (
        <DataTable
          caption="Quotes"
          columns={columns}
          rows={visible}
          rowKey={(row) => row._id ?? row.id}
          loading={estimates.isLoading}
          onRowClick={(row) => navigate(detailPath(row))}
          toolbar={
            <ListToolbar>
              <Search
                value={query}
                onChange={setQuery}
                placeholder={t('Search quotes')}
                className="w-full sm:w-[280px]"
              />
            </ListToolbar>
          }
          emptyState={{
            title: quotes.length ? t('No quotes match this filter.') : t('No quotes yet.'),
            description: quotes.length ? undefined : t('A quote is a price for a customer before the car is checked in.'),
            onClearFilters: quotes.length
              ? () => {
                  setFilter('all')
                  setQuery('')
                }
              : undefined,
          }}
          mobileCard={(row) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <MonoId id={row.id} to={detailPath(row)} />
                <StatusChip tone={statusTone(row.status)}>{t(FILTER_LABEL[row.status as Filter] ?? row.status)}</StatusChip>
              </div>
              <span className="text-sm font-semibold text-heading">{row.cust}</span>
              <div className="flex items-center justify-between gap-2 text-sm text-muted">
                <span>{row.veh}</span>
                <Total row={row} />
              </div>
            </div>
          )}
        />
      )}

      {isMobile && newQuote ? <BottomActionBar>{newQuote}</BottomActionBar> : null}
    </div>
  )
}
