import type { ReactNode } from 'react'
import { partsNetworkQuotationCoverage } from '@contract'
import { Icon } from '@/components/ui/Icon'
import { Money, formatHalalas } from '@/components/ui/Money'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { rowId } from '../../registry/writes'
import { MemberRating, NetworkBadge, type Member, type NetworkRequest, type Quotation } from './bits'

/** The pieces of the Quotations screen (`PartsNetworkQuotations`, drawn to
 *  `PartsQuotes{,.Mobile}.dc.html`) that hold no data of their own: the
 *  grouping and ordering rules, the sort rail, one supplier's quote card and
 *  the selected-quote panel. The screen in `./quotations.tsx` owns the reads,
 *  the writes and the permissions. */

/* ------------------------------------------------------------------ rules */

/** A quotation priced line by line against its request: the contract's
 *  `partsNetworkQuotationCoverage`, so the total on a card is the total the
 *  accept route orders by default. */
export type QuoteCoverage = ReturnType<typeof partsNetworkQuotationCoverage>

/** Null when the request is not readable — then there are no lines to price
 *  against, and a card shows the server's total alone. */
export function coverageOf(quote: Quotation, request: NetworkRequest | undefined): QuoteCoverage | null {
  return request ? partsNetworkQuotationCoverage(request.lines, quote.lines) : null
}

/** The quotation-total rule: Σ min(requested, available) × unit price over
 *  the priced lines. The server's `totalHalalas` when the request is unread. */
export function quoteTotal(quote: Quotation, request: NetworkRequest | undefined): number {
  return coverageOf(quote, request)?.totalHalalas ?? quote.totalHalalas
}

/** Every request line priced, none short. A total only compares like with like
 *  between quotes that both cover the request; a quote that leaves a line out
 *  is cheaper because it sells less. */
export function coversRequest(coverage: QuoteCoverage | null): boolean {
  return coverage !== null && coverage.lines.length > 0 && coverage.missingLines === 0 && coverage.shortLines === 0
}

/** The pending quotation to preselect: the cheapest that covers the whole
 *  request; when none does, the one supplying the most units, then the
 *  cheapest. Ties go to the shorter lead time. */
export function bestQuotation(
  quotations: readonly Quotation[],
  request: Pick<NetworkRequest, 'lines'> | undefined,
): Quotation | undefined {
  const ranked = quotations
    .filter((q) => q.status === 'pending')
    .map((q) => {
      const coverage = request ? partsNetworkQuotationCoverage(request.lines, q.lines) : null
      return {
        q,
        covers: coversRequest(coverage),
        supplied: coverage ? coverage.lines.reduce((sum, line) => sum + line.orderableQty, 0) : 0,
        total: coverage?.totalHalalas ?? q.totalHalalas,
      }
    })
  ranked.sort(
    (a, b) =>
      Number(b.covers) - Number(a.covers) ||
      (a.covers ? 0 : b.supplied - a.supplied) ||
      a.total - b.total ||
      (a.q.leadTimeDays ?? Infinity) - (b.q.leadTimeDays ?? Infinity),
  )
  return ranked[0]?.q
}

/** The quotations of one parts request, and the request when it is readable. */
export interface QuoteGroup {
  requestId: string
  request: NetworkRequest | undefined
  quotes: Quotation[]
}

/** Quotations grouped by the request they answer. A request still waiting on
 *  a decision (any `pending` quote) comes first, then the newest request code.
 *  A quotation whose request is not in the list read still forms a group, so a
 *  quote is never hidden for want of its request. */
export function groupByRequest(
  quotations: readonly Quotation[],
  requests: readonly NetworkRequest[],
): QuoteGroup[] {
  const requestById = new Map<string, NetworkRequest>()
  for (const r of requests) {
    const id = rowId(r)
    if (id) requestById.set(id, r)
  }
  const groups = new Map<string, QuoteGroup>()
  for (const q of quotations) {
    const group = groups.get(q.requestId) ?? { requestId: q.requestId, request: requestById.get(q.requestId), quotes: [] }
    group.quotes.push(q)
    groups.set(q.requestId, group)
  }
  const open = (g: QuoteGroup) => (g.quotes.some((q) => q.status === 'pending') ? 0 : 1)
  return [...groups.values()].sort(
    (a, b) => open(a) - open(b) || (b.request?.code ?? '').localeCompare(a.request?.code ?? ''),
  )
}

/** Whole days from `today` to an ISO date, or null when there is no date. */
export function daysUntil(isoDate: string | null | undefined, today: Date): number | null {
  if (!isoDate) return null
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  const due = Date.UTC(y, m - 1, d)
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((due - now) / 86_400_000)
}

/** Whether a quote ordered today arrives by the request's needed-by date.
 *  Null when either side is unknown — no needed-by date, or no lead time
 *  stated — rather than a guess either way. */
export function arrivesInTime(quote: Quotation, daysLeft: number | null): boolean | null {
  if (daysLeft === null || quote.leadTimeDays == null) return null
  return quote.leadTimeDays <= daysLeft
}

export type SortKey = 'fit' | 'price' | 'rating'

export const SORTS: readonly (readonly [SortKey, string])[] = [
  ['fit', 'Best for deadline'],
  ['price', 'Price'],
  ['rating', 'Rating'],
]

/** The board's three orders. Under every one, quotes that can still be
 *  accepted come before the decided ones.
 *
 *  - `fit`: quotes that arrive by the needed-by date, then those that cannot
 *    tell, then late ones; each by lead time, then price.
 *  - `price`: the quote total (`quoteTotal`), then lead time.
 *  - `rating`: the quoting member's rating, unrated last, then price. */
export function sortQuotations(
  quotes: readonly Quotation[],
  key: SortKey,
  ratingOf: (q: Quotation) => number | null,
  daysLeft: number | null,
  totalOf: (q: Quotation) => number,
): Quotation[] {
  const lead = (q: Quotation) => q.leadTimeDays ?? Number.MAX_SAFE_INTEGER
  const fitRank = (q: Quotation) => {
    const inTime = arrivesInTime(q, daysLeft)
    return inTime === true ? 0 : inTime === null ? 1 : 2
  }
  const decided = (q: Quotation) => (q.status === 'pending' ? 0 : 1)
  const order: Record<SortKey, (a: Quotation, b: Quotation) => number> = {
    fit: (a, b) => fitRank(a) - fitRank(b) || lead(a) - lead(b) || totalOf(a) - totalOf(b),
    price: (a, b) => totalOf(a) - totalOf(b) || lead(a) - lead(b),
    rating: (a, b) => (ratingOf(b) ?? -1) - (ratingOf(a) ?? -1) || totalOf(a) - totalOf(b),
  }
  return quotes.slice().sort((a, b) => decided(a) - decided(b) || order[key](a, b))
}

/** The board's two tags, among the quotes still open, and only when there is
 *  more than one to compare — a single quote is not "the lowest" of anything.
 *  `lowest` is the lowest total among the open quotes that cover the whole
 *  request, so a quote is never "lowest" for leaving parts out; null when
 *  none covers it. */
export function quoteTags(quotes: readonly Quotation[], request: NetworkRequest | undefined) {
  const pending = quotes.filter((q) => q.status === 'pending')
  if (pending.length < 2) return { lowest: null, fastest: null }
  const leads = pending.map((q) => q.leadTimeDays).filter((d): d is number => d != null)
  const covering = pending
    .map((q) => coverageOf(q, request))
    .filter((c): c is QuoteCoverage => coversRequest(c))
    .map((c) => c.totalHalalas)
  return {
    lowest: covering.length ? Math.min(...covering) : null,
    fastest: leads.length ? Math.min(...leads) : null,
  }
}

/* ------------------------------------------------------------- components */

/** «ترتيب» — the board's sort rail: 40 px pills, the chosen one navy. */
export function SortTabs({ active, onPick }: { active: SortKey; onPick: (key: SortKey) => void }) {
  const { t } = usePreferences()
  return (
    <div role="tablist" aria-label={t('Sort by')} className="flex flex-wrap gap-2">
      {SORTS.map(([key, label]) => {
        const selected = key === active
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onPick(key)}
            className={cn(
              'inline-flex h-10 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5',
              'font-action text-[13px] font-semibold',
              selected ? 'border-salis-navy bg-salis-navy text-white' : 'border-border bg-card text-body',
            )}
          >
            {t(label)}
          </button>
        )
      })}
    </div>
  )
}

/** Lead time, coloured against the needed-by date: blue when it arrives in
 *  time, orange with a clock and words when it does not. */
function Arrival({ quote, daysLeft }: { quote: Quotation; daysLeft: number | null }) {
  const { t } = usePreferences()
  if (quote.leadTimeDays == null) return <span className="text-muted">—</span>
  const text = quote.leadTimeDays === 0 ? t('Same day') : `${quote.leadTimeDays} ${t('days')}`
  const inTime = arrivesInTime(quote, daysLeft)
  if (inTime === false) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1 font-semibold text-orange-ink">
        <Icon name="Clock" size={13} />
        {text}
        <span className="text-xs font-normal">· {t('Misses the needed-by date')}</span>
      </span>
    )
  }
  return <span className={cn('font-semibold', inTime ? 'text-blue-ink' : 'text-heading')}>{text}</span>
}

function Warranty({ months }: { months: number | null }) {
  const { t } = usePreferences()
  return <>{months == null ? t('None stated') : `${months} ${t('months')}`}</>
}

const TAG = 'inline-flex h-[26px] items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold'

/** A line's coverage tag: short of the request (orange, the accept route
 *  orders no more than is available), or not quoted (neutral). A covered line
 *  carries none. */
function LineTag({ state }: { state: QuoteCoverage['lines'][number]['state'] }) {
  const { t } = usePreferences()
  if (state === 'short') return <span className={cn(TAG, 'bg-orange-tint text-orange-ink')}>{t('Short of request')}</span>
  if (state === 'not_quoted') return <span className={cn(TAG, 'bg-chip text-muted')}>{t('Not quoted')}</span>
  return null
}

/** The coverage lines with the request line each prices. */
function linesOf(coverage: QuoteCoverage, request: NetworkRequest) {
  const byId = new Map(request.lines.map((line) => [line.id, line]))
  return coverage.lines.map((line) => ({ ...line, part: byId.get(line.requestLineId) }))
}

/** «3 of 4 lines priced», under a multi-line quote's total. */
function pricedText(coverage: QuoteCoverage, t: (key: string) => string): string {
  return t('%q of %n lines priced')
    .replace('%q', String(coverage.lines.length - coverage.missingLines))
    .replace('%n', String(coverage.lines.length))
}

/** One supplier's prices, line by line: the part, the quantity asked, the
 *  unit price, what the member has and the line total, with a tag for a short
 *  or unquoted line. The line total column is drawn only when there is more
 *  than one line — with one it is the card's total. */
function LinePriceTable({ quote, coverage, request }: { quote: Quotation; coverage: QuoteCoverage; request: NetworkRequest }) {
  const { t } = usePreferences()
  const several = coverage.lines.length > 1
  return (
    <table className="w-full border-collapse border-t border-border text-[13px]">
      <caption className="sr-only">{`${t('Price per part line')} — ${quote.memberName}`}</caption>
      <thead>
        <tr className="text-xs text-muted">
          <th scope="col" className="py-2 pe-3 text-start font-semibold">{t('Part')}</th>
          <th scope="col" className="py-2 pe-3 text-end font-semibold">{t('Requested')}</th>
          <th scope="col" className="py-2 pe-3 text-end font-semibold">{t('Unit price')}</th>
          <th scope="col" className="py-2 pe-3 text-end font-semibold">{t('Available')}</th>
          {several ? <th scope="col" className="py-2 pe-3 text-end font-semibold">{t('Line total')}</th> : null}
          <th scope="col" className="py-2 text-start font-semibold">
            <span className="sr-only">{t('Coverage')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {linesOf(coverage, request).map((line) => (
          <tr key={line.requestLineId} className="border-t border-border">
            <td className="py-2 pe-3 text-heading">{line.part?.partName ?? '—'}</td>
            <td dir="ltr" className="py-2 pe-3 text-end font-mono">{line.requestedQty}</td>
            <td className="py-2 pe-3 text-end">
              {line.unitPriceHalalas === null ? <span className="text-muted">—</span> : <Money halalas={line.unitPriceHalalas} />}
            </td>
            <td dir="ltr" className="py-2 pe-3 text-end font-mono">
              {line.state === 'not_quoted' ? '—' : line.qtyAvailable}
            </td>
            {several ? (
              <td className="py-2 pe-3 text-end">
                {line.state === 'not_quoted' ? <span className="text-muted">—</span> : <Money halalas={line.lineTotalHalalas} />}
              </td>
            ) : null}
            <td className="py-2">
              <LineTag state={line.state} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** One supplier's quote, as a radio card. The whole card is the label, so a
 *  tap anywhere on it chooses it; a decided quote shows its status and cannot
 *  be chosen for accepting. `compact` is the phone board's shorter card.
 *
 *  The figure is the quote total (`quoteTotal`); beneath it, every request
 *  line with its price and a short or not-quoted tag, so a total that covers
 *  only part of the request never reads as the whole of it. */
export function QuoteCard({
  quote,
  request,
  member,
  daysLeft,
  selected,
  onPick,
  tags,
  compact,
}: {
  quote: Quotation
  request: NetworkRequest | undefined
  member: Member | undefined
  daysLeft: number | null
  selected: boolean
  onPick: () => void
  tags: { lowest: number | null; fastest: number | null }
  compact?: boolean
}) {
  const { t } = usePreferences()
  const open = quote.status === 'pending'
  const coverage = coverageOf(quote, request)
  const total = coverage?.totalHalalas ?? quote.totalHalalas
  const lowest = open && tags.lowest !== null && coversRequest(coverage) && total === tags.lowest
  const fastest = open && tags.fastest !== null && quote.leadTimeDays === tags.fastest
  const single = coverage !== null && coverage.lines.length === 1 ? coverage.lines[0] : undefined

  const radio = (
    <input
      type="radio"
      name="parts-network-quote"
      className="h-5 w-5 flex-shrink-0 accent-salis-blue"
      checked={selected}
      disabled={!open}
      aria-label={`${t('Choose quotation')} ${quote.code} — ${quote.memberName}`}
      onChange={onPick}
    />
  )
  const marks: ReactNode = (
    <>
      {fastest ? <span className={cn(TAG, 'bg-blue-tint text-blue-ink')}>{t('Fastest')}</span> : null}
      {lowest ? <span className={cn(TAG, 'bg-chip text-heading')}>{t('Lowest price')}</span> : null}
      {open ? null : <NetworkBadge dictionary="quotationStatus" value={quote.status} />}
    </>
  )
  const frame = cn(
    'flex flex-col rounded-xl bg-card text-body',
    open ? 'cursor-pointer' : 'cursor-default',
    selected ? 'border-2 border-salis-blue' : 'border border-border',
    compact ? 'gap-2 px-4 py-3.5' : 'gap-3 p-5',
  )

  if (compact) {
    return (
      <label className={frame}>
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2.5">
            {radio}
            <span className="truncate text-[15px] font-semibold text-heading">{quote.memberName}</span>
          </span>
          <Money halalas={total} className="text-[17px] font-semibold text-heading" />
        </span>
        {coverage && request ? (
          <span className="flex flex-col gap-1.5 border-y border-border py-2">
            {linesOf(coverage, request).map((line) => (
              <span key={line.requestLineId} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span className="font-semibold text-heading">{line.part?.partName ?? '—'}</span>
                {line.unitPriceHalalas === null ? null : (
                  <span className="inline-flex items-baseline gap-1">
                    <Money halalas={line.unitPriceHalalas} />
                    <span dir="ltr" className="font-mono">
                      × {line.orderableQty}
                    </span>
                  </span>
                )}
                {line.state === 'not_quoted' ? null : (
                  <span>
                    {t('Available')}{' '}
                    <span dir="ltr" className="font-mono font-semibold text-heading">
                      {line.qtyAvailable}
                    </span>
                  </span>
                )}
                <LineTag state={line.state} />
              </span>
            ))}
          </span>
        ) : null}
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
          <NetworkBadge dictionary="condition" value={quote.condition} />
          <Arrival quote={quote} daysLeft={daysLeft} />
          <span>
            {t('Warranty')} <Warranty months={quote.warrantyMonths} />
          </span>
          <MemberRating rating={member?.rating ?? null} />
          {marks}
        </span>
      </label>
    )
  }

  return (
    <label className={frame}>
      <span className="flex flex-wrap items-center gap-3">
        {radio}
        <span className="flex min-w-0 flex-[1_1_200px] flex-col">
          <span className="text-base font-semibold text-heading">{quote.memberName}</span>
          <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {member?.city ? <span>{member.city}</span> : null}
            <MemberRating rating={member?.rating ?? null} />
          </span>
        </span>
        {marks}
        <span className="flex flex-col items-end">
          <Money halalas={total} className="text-[22px] font-semibold text-heading" />
          {single && single.unitPriceHalalas !== null ? (
            <span dir="ltr" className="font-mono text-xs text-muted">
              {`${formatHalalas(single.unitPriceHalalas, { bare: true })} × ${single.orderableQty}`}
            </span>
          ) : coverage && coverage.lines.length > 1 ? (
            <span className="text-xs text-muted">{pricedText(coverage, t)}</span>
          ) : null}
        </span>
      </span>
      {coverage && request ? <LinePriceTable quote={quote} coverage={coverage} request={request} /> : null}
      <dl className="m-0 grid grid-cols-2 gap-3 border-t border-border pt-3 desktop:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">{t('Condition')}</dt>
          <dd className="m-0 mt-0.5 text-sm">
            <NetworkBadge dictionary="condition" value={quote.condition} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('Arrives')}</dt>
          <dd className="m-0 mt-0.5 text-sm">
            <Arrival quote={quote} daysLeft={daysLeft} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t('Warranty')}</dt>
          <dd className="m-0 mt-0.5 text-sm font-semibold text-heading">
            <Warranty months={quote.warrantyMonths} />
          </dd>
        </div>
      </dl>
    </label>
  )
}

/** «العرض المختار» — the quote the actions apply to, and what the order will
 *  cost. The figure is the quote total, which is exactly the `totalHalalas`
 *  the accept route computes for the network order when no quantities are
 *  named: min(requested, available) of every priced line. That order carries
 *  no VAT line, so none is previewed here. */
export function SelectedQuote({
  quote,
  request,
  children,
}: {
  quote: Quotation | null
  request: NetworkRequest | undefined
  children?: ReactNode
}) {
  const { t } = usePreferences()
  const coverage = quote ? coverageOf(quote, request) : null
  const single = coverage !== null && coverage.lines.length === 1 ? coverage.lines[0] : undefined
  return (
    <section
      aria-labelledby="parts-network-selected-quote"
      className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-6"
    >
      <h2
        id="parts-network-selected-quote"
        className="m-0 mb-1 font-display text-xl font-bold leading-7 text-heading"
      >
        {t('Selected')}
      </h2>
      {quote ? (
        <>
          <span className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-heading">
            {quote.memberName}
            {quote.status === 'pending' ? null : <NetworkBadge dictionary="quotationStatus" value={quote.status} />}
          </span>
          {single && single.unitPriceHalalas !== null ? (
            <div className="flex justify-between gap-3 text-sm text-body">
              <span>{t('Unit price')}</span>
              <span className="inline-flex items-baseline gap-1">
                <Money halalas={single.unitPriceHalalas} />
                <span dir="ltr" className="font-mono text-muted">
                  × {single.orderableQty}
                </span>
              </span>
            </div>
          ) : null}
          {coverage && coverage.lines.length > 1 ? (
            <div className="flex flex-col gap-1 text-sm text-body">
              <span>{pricedText(coverage, t)}</span>
              {coverage.shortLines > 0 ? (
                <span className="text-orange-ink">
                  {t('%n lines short of the request').replace('%n', String(coverage.shortLines))}
                </span>
              ) : null}
            </div>
          ) : null}
          {coverage ? (
            <div className="flex justify-between gap-3 border-t border-border pt-2.5 text-base font-semibold text-heading">
              <span>{t('Order total')}</span>
              <Money halalas={coverage.totalHalalas} />
            </div>
          ) : null}
        </>
      ) : (
        <p className="m-0 text-sm text-muted">{t('Choose a pending quotation to accept.')}</p>
      )}
      {children}
    </section>
  )
}

/** «3 of 5 replied» as far as the data can say it: how many quotes came back
 *  and how many are still open. Who was asked is not recorded. */
export function ReplyCount({ quotes, className }: { quotes: readonly Quotation[]; className?: string }) {
  const { t } = usePreferences()
  const pending = quotes.filter((q) => q.status === 'pending').length
  return (
    <span
      role="status"
      className={cn(
        'inline-flex min-h-9 items-center gap-2 rounded-full bg-blue-tint px-3.5 text-[13px] font-semibold text-blue-ink',
        className,
      )}
    >
      {`${t('Quotes received')}: ${quotes.length} · ${t('Pending')}: ${pending}`}
    </span>
  )
}
