// Design: project/workshop-flow/Quotes.dc.html (desktop), project/workshop-flow/Quotes.Mobile.dc.html (phone)
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money, moneyText } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { Card } from '@/components/ui/Card'
import { PhoneFrame } from './finance-phone-parts'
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
 *  The board's «Lost» filter is the `rejected` status: a quote the customer
 *  declined, which `GET /estimates` serves and the win rate already counts.
 *
 *  OMITTED, no data behind them (recorded as owner questions): the board's
 *  per-row channel, work summary and note, the WhatsApp follow-up button
 *  (no send endpoint), «time to decide» and «expiring this week» (the row
 *  carries no validity date), and the «why quotes are lost» panel and its
 *  suggestion (no loss reason is read back).
 *
 *  Totals are the server's (`totalHalalas`); a fixture row that carries only
 *  the design's display string shows that string, never a sum made here. */

type QuoteRow = RowOf<'estimates'>

/* The board's pills: open (draft or sent), won, lost, expired, all. */
const FILTERS = ['open', 'approved', 'rejected', 'expired', 'all'] as const
type Filter = (typeof FILTERS)[number]

const FILTER_LABEL: Record<Filter, string> = {
  open: 'Open',
  approved: 'Approved',
  rejected: 'Rejected',
  expired: 'Expired',
  all: 'All',
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  sent: 'Sent',
  approved: 'Approved',
  rejected: 'Rejected',
  expired: 'Expired',
}

const inFilter = (filter: Filter, status: string) =>
  filter === 'all' || (filter === 'open' ? status === 'draft' || status === 'sent' : status === filter)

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
  const [filter, setFilter] = useState<Filter>('open')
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
      inFilter(filter, row.status) &&
      (!needle || [row.id, row.cust, row.veh].some((value) => String(value ?? '').toLowerCase().includes(needle))),
  )

  const canCreate = can('estimates', 'c')
  const newQuote = canCreate ? (
    <Button variant="primary" size={isMobile ? 'lg' : 'md'} onClick={() => navigate('/quotes/new')} className={isMobile ? 'w-full' : undefined}>
      <Icon name="Plus" size={16} />
      {t('New quote')}
    </Button>
  ) : null

  const kpis = (
    <KpiGrid label="Quote summary" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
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
  )

  /* The board's list panel: heading, filter pills, then one row per quote. */
  const list = (
    <Card padded className="flex flex-col gap-3">
      <h2 className="m-0 text-base font-bold text-heading">{t('Quotes')}</h2>
      <FilterChips
        label="Filter by status"
        value={filter}
        onChange={(id) => setFilter(id as Filter)}
        options={FILTERS.map((id) => ({
          id,
          label: FILTER_LABEL[id],
          count: id === 'all' ? quotes.length : id === 'open' ? open.length : (counts[id] ?? 0),
        }))}
      />
      <Search value={query} onChange={setQuery} placeholder={t('Search quotes')} className="w-full sm:w-[280px]" />
      {estimates.error ? (
        <ErrorState
          title={t("Couldn't load this")}
          description={estimates.error.message}
          onRetry={() => void estimates.refetch()}
        />
      ) : estimates.isLoading ? (
        <Loading />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="FileText"
          title={quotes.length ? t('No quotes match this filter.') : t('No quotes yet.')}
          description={quotes.length ? undefined : t('A quote is a price for a customer before the car is checked in.')}
          action={
            quotes.length ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setFilter('all')
                  setQuery('')
                }}
              >
                {t('Clear filters')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {visible.map((row) => (
            <li
              key={row._id ?? row.id}
              className="flex flex-wrap items-center gap-3 border-t border-border py-3 first:border-t-0 hover:bg-row-hover"
            >
              <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-heading">{row.cust}</span>
                  <StatusChip tone={statusTone(row.status)}>{t(STATUS_LABEL[row.status] ?? row.status)}</StatusChip>
                </span>
                <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  <MonoId id={row.id} to={detailPath(row)} />
                  <span>{row.veh}</span>
                </span>
              </span>
              <Total row={row} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )

  if (isMobile) {
    return (
      <PhoneFrame backTo="/dashboard" title="Quotations" subtitle={`${open.length} ${t('Open')}`} action={newQuote}>
        {kpis}
        {list}
      </PhoneFrame>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
      <PageHeader
        title="Quotations"
        titleEn="Quotations"
        subtitle="For enquiries before a job card is opened"
        breadcrumb={[{ label: t('Dashboard'), to: '/dashboard' }, { label: t('Quotations') }]}
        primaryAction={newQuote}
      />
      {kpis}
      {list}
    </div>
  )
}
