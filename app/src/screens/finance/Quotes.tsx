// Design: project/workshop-flow/Quotes.dc.html
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { MaybeHiddenMoney, Money, moneyText } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { ErrorState } from '@/components/ui/States'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Bilingual } from '@/components/ui/Bilingual'
import { Unavailable } from '@/components/ui/Unavailable'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { ListToolbar } from '@/components/shell/ListPage'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { refusalText } from '@/lib/refusal-text'
import { QuoteLossReasons } from './QuoteLossReasons'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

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
 *  the design's display string shows that string, never a sum made here.
 *
 *  The board's four figures keep the board's labels. "Time to decide" has no
 *  figure behind it — the estimate row carries no decision time — so its slot
 *  says not available rather than showing a different metric in its place.
 *  The right-hand column is the board's order: the suggestion card (not
 *  available: nothing generates suggestions), then the loss-reason breakdown
 *  (`QuoteLossReasons`).
 *
 *  The board draws two things on each row that the estimate record cannot
 *  back. Its WhatsApp follow-up sits on the open rows; no WhatsApp provider
 *  is configured, so each open row carries that slot as not available and no
 *  control. Its second line reads number · channel · vehicle · work, then a
 *  follow-up note; `GET /estimates` serves the number and the vehicle but no
 *  enquiry channel, work summary or note, so the row shows what is real and
 *  one not-available note under the list names the rest. */

type QuoteRow = RowOf<'estimates'>

/** The board's chips: open (the default), then each decided status, then
 *  all. "Open" is draft and sent together (`isOpen`); a declined quote's
 *  status is `rejected`, which the board calls lost. */
const FILTERS = ['open', 'draft', 'sent', 'approved', 'rejected', 'expired', 'all'] as const
type Filter = (typeof FILTERS)[number]

const FILTER_LABEL: Record<Filter, string> = {
  open: 'Open',
  draft: 'Draft',
  sent: 'Sent',
  approved: 'Approved',
  rejected: 'Lost',
  expired: 'Expired',
  all: 'All',
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** `validUntil` is on the wire (`server/src/registry.ts`, estimates present)
 *  but not on the app's row type; `undefined` means the row did not carry it
 *  (a fixture row), `null` means the quote has no expiry. */
const validUntilOf = (row: QuoteRow): string | null | undefined =>
  (row as QuoteRow & { validUntil?: string | null }).validUntil

/** A KPI slot with no figure behind it: the board's label, then "not
 *  available yet" and why — never a zero or a dash that reads as a value. */
function KpiNotAvailable({ label, reason }: { label: string; reason: string }) {
  const { t } = usePreferences()
  return (
    <div role="group" aria-label={t(label)} className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card p-6">
      <Bilingual en={label} className="text-sm font-semibold" />
      <Unavailable label={`${t(label)} · ${t('Not available yet')}`} reason={t(reason)} />
    </div>
  )
}

const isOpen = (row: QuoteRow) => row.status === 'draft' || row.status === 'sent'

/** The board's per-row "Follow up" button, as a slot that says why it is not
 *  there. Only open quotes carry it, as on the board. */
function FollowUpSlot({ row }: { row: QuoteRow }) {
  return isOpen(row) ? (
    <Unavailable label="Follow up on WhatsApp" reason="No WhatsApp provider is configured." />
  ) : null
}

const detailPath = (row: QuoteRow) => `/estimate-detail?id=${encodeURIComponent(row._id ?? row.id)}`

function Total({ row }: { row: QuoteRow }) {
  if (row.amount === null) return <MaybeHiddenMoney />
  return typeof row.totalHalalas === 'number' ? (
    <Money halalas={row.totalHalalas} className="font-semibold" />
  ) : (
    <span dir="ltr" className="font-mono font-semibold">
      {moneyText(row.amount)}
    </span>
  )
}

export function Quotes() {
  const { t, rtl } = usePreferences()
  /* On a phone the shell's navy app bar is the only header, and it names
   * the page as the board's mobile canvas does; without this it fell back
   * to the wordmark or the nav section's label. */
  useMobileAppBar({ title: t('Quotations before check-in') })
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

  const open = quotes.filter(isOpen)
  /* Only when every open quote carries the server's total: a partial sum
   * would understate the pipeline and look exact. */
  const openValue = open.every((row) => typeof row.totalHalalas === 'number')
    ? open.reduce((sum, row) => sum + (row.totalHalalas ?? 0), 0)
    : null

  /* Open quotes lapsing in the next seven days. Known only when every open
   * row carries its validity; otherwise the count could undercount. */
  const now = Date.now()
  const expiringKnown = open.every((row) => validUntilOf(row) !== undefined)
  const expiring = expiringKnown
    ? open.filter((row) => {
        const until = validUntilOf(row)
        if (!until) return false
        const at = Date.parse(until)
        return at >= now && at - now <= WEEK_MS
      }).length
    : null

  /* Of the quotes the customer has decided — accepted, declined or let
   * lapse. Open quotes are not counted either way. */
  const decided = (counts.approved ?? 0) + (counts.rejected ?? 0) + (counts.expired ?? 0)
  const winRate = decided > 0 ? Math.round(((counts.approved ?? 0) / decided) * 100) : null

  const needle = query.trim().toLowerCase()
  const visible = quotes.filter(
    (row) =>
      (filter === 'all' || (filter === 'open' ? isOpen(row) : row.status === filter)) &&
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
    { header: 'Follow up', cell: (row) => <FollowUpSlot row={row} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Quotations before check-in"
        titleEn="Quotations before check-in"
        subtitle="For enquiries before a job card is opened"
        breadcrumb={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Quotations before check-in' }]}
        primaryAction={isMobile ? undefined : newQuote}
      />

      <KpiGrid label="Quote summary">
        <KpiCard
          label={t('Open quotes')}
          labelEn="Open"
          value={open.length}
          context={openValue === null ? t('Draft or sent') : (
            <>
              {t('Worth')} <Money halalas={openValue} bare />
            </>
          )}
        />
        <KpiCard
          label={t('Win rate')}
          labelEn="Win rate"
          value={winRate === null ? '—' : `${winRate}%`}
          context={t('Accepted, of the quotes decided')}
        />
        <KpiNotAvailable
          label="Time to decide"
          reason="The server does not record when each quote was decided, so no average is shown."
        />
        {expiring === null ? (
          <KpiNotAvailable
            label="Expiring this week"
            reason="Quote validity dates are read from the live server."
          />
        ) : (
          <KpiCard
            label={t('Expiring this week')}
            labelEn="Expiring"
            tone={expiring > 0 ? 'attention' : 'default'}
            value={expiring}
            context={t('Follow up before they lapse')}
          />
        )}
      </KpiGrid>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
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

          {estimates.error ? (
            <ErrorState
              title={t("Couldn't load this")}
              description={refusalText(estimates.error, t, rtl)}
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
                  <FollowUpSlot row={row} />
                </div>
              )}
            />
          )}
          <NotAvailable
            level={3}
            title="Channel, work and note"
            reason="The estimate record carries no enquiry channel, work summary or follow-up note, so each quote shows its number, customer and vehicle only."
          />
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <NotAvailable
            title="Suggestion only"
            reason="Nothing generates suggestions from past quotes yet."
          />
          <QuoteLossReasons />
        </aside>
      </div>

      {isMobile && newQuote ? <BottomActionBar>{newQuote}</BottomActionBar> : null}
    </div>
  )
}
