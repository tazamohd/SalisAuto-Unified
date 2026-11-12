import type { ReactNode } from 'react'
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
 *  - `price`: unit price, then lead time.
 *  - `rating`: the quoting member's rating, unrated last, then price. */
export function sortQuotations(
  quotes: readonly Quotation[],
  key: SortKey,
  ratingOf: (q: Quotation) => number | null,
  daysLeft: number | null,
): Quotation[] {
  const lead = (q: Quotation) => q.leadTimeDays ?? Number.MAX_SAFE_INTEGER
  const fitRank = (q: Quotation) => {
    const inTime = arrivesInTime(q, daysLeft)
    return inTime === true ? 0 : inTime === null ? 1 : 2
  }
  const decided = (q: Quotation) => (q.status === 'pending' ? 0 : 1)
  const order: Record<SortKey, (a: Quotation, b: Quotation) => number> = {
    fit: (a, b) => fitRank(a) - fitRank(b) || lead(a) - lead(b) || a.unitPriceHalalas - b.unitPriceHalalas,
    price: (a, b) => a.unitPriceHalalas - b.unitPriceHalalas || lead(a) - lead(b),
    rating: (a, b) => (ratingOf(b) ?? -1) - (ratingOf(a) ?? -1) || a.unitPriceHalalas - b.unitPriceHalalas,
  }
  return quotes.slice().sort((a, b) => decided(a) - decided(b) || order[key](a, b))
}

/** The board's two tags, among the quotes still open, and only when there is
 *  more than one to compare — a single quote is not "the lowest" of anything. */
export function quoteTags(quotes: readonly Quotation[]) {
  const pending = quotes.filter((q) => q.status === 'pending')
  if (pending.length < 2) return { lowest: null, fastest: null }
  const leads = pending.map((q) => q.leadTimeDays).filter((d): d is number => d != null)
  return {
    lowest: Math.min(...pending.map((q) => q.unitPriceHalalas)),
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

/** One supplier's quote, as a radio card. The whole card is the label, so a
 *  tap anywhere on it chooses it; a decided quote shows its status and cannot
 *  be chosen for accepting. `compact` is the phone board's shorter card. */
export function QuoteCard({
  quote,
  qty,
  member,
  daysLeft,
  selected,
  onPick,
  tags,
  compact,
}: {
  quote: Quotation
  qty: number | null
  member: Member | undefined
  daysLeft: number | null
  selected: boolean
  onPick: () => void
  tags: { lowest: number | null; fastest: number | null }
  compact?: boolean
}) {
  const { t } = usePreferences()
  const open = quote.status === 'pending'
  const total = qty === null ? quote.unitPriceHalalas : quote.unitPriceHalalas * qty
  const lowest = open && quote.unitPriceHalalas === tags.lowest
  const fastest = open && tags.fastest !== null && quote.leadTimeDays === tags.fastest
  /* The accept route refuses an order for more than the supplier has, so a
   * short quote is flagged on both cards, not only the desktop one. */
  const short = qty !== null && quote.qtyAvailable < qty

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
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
          <span>
            {t('Available')}{' '}
            <span dir="ltr" className="font-mono font-semibold text-heading">
              {quote.qtyAvailable}
            </span>
          </span>
          {short ? <span className={cn(TAG, 'bg-orange-tint text-orange-ink')}>{t('Short of request')}</span> : null}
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
          {qty === null ? null : (
            <span dir="ltr" className="font-mono text-xs text-muted">
              {`${formatHalalas(quote.unitPriceHalalas, { bare: true })} × ${qty}`}
            </span>
          )}
        </span>
      </span>
      <dl className="m-0 grid grid-cols-2 gap-3 border-t border-border pt-3 desktop:grid-cols-4">
        <div>
          <dt className="text-xs text-muted">{t('Available')}</dt>
          <dd className="m-0 mt-0.5 flex flex-wrap items-center gap-2 text-sm font-semibold text-heading">
            <span dir="ltr" className="font-mono">
              {quote.qtyAvailable}
            </span>
            {short ? (
              <span className={cn(TAG, 'bg-orange-tint text-orange-ink')}>{t('Short of request')}</span>
            ) : null}
          </dd>
        </div>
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
 *  cost. The figure is unit price × the request's quantity, which is exactly
 *  the `totalHalalas` the accept route computes for the network order; that
 *  order carries no VAT line, so none is previewed here. */
export function SelectedQuote({
  quote,
  qty,
  children,
}: {
  quote: Quotation | null
  qty: number | null
  children?: ReactNode
}) {
  const { t } = usePreferences()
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
          <div className="flex justify-between gap-3 text-sm text-body">
            <span>{t('Unit price')}</span>
            <span className="inline-flex items-baseline gap-1">
              <Money halalas={quote.unitPriceHalalas} />
              {qty === null ? null : (
                <span dir="ltr" className="font-mono text-muted">
                  × {qty}
                </span>
              )}
            </span>
          </div>
          {qty === null ? null : (
            <div className="flex justify-between gap-3 border-t border-border pt-2.5 text-base font-semibold text-heading">
              <span>{t('Order total')}</span>
              <Money halalas={quote.unitPriceHalalas * qty} />
            </div>
          )}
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
