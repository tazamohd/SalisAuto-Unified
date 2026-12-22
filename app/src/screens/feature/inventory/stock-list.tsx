// Design: project/workshop-flow/Inventory.dc.html, Inventory.Mobile.dc.html
import { type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { formatSar } from '@/components/ui/Money'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { type InventoryValuation, type ProcurementInsightsApi } from '@/data/repository'
import { MAX_PAGE_SIZE, usePagedCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type Part, availableOf, costHalalasOf, priceHalalasOf, reservedOf } from './part-row'

/* The board's stock list: the four figures, the level filter, the level chip,
 * the available-against-reorder bar and the phone card. The screen itself
 * (`../Inventory.tsx`) owns the data reads and the four states. */

/* ───────────────────────────────────────────────────────────── stock level */

export type StockLevel = 'ok' | 'low' | 'out'

/** The part's level against its own reorder point. The same rule the screen
 *  always used: nothing on hand is out, at or under the reorder point is low. */
export function stockLevel(part: Part): StockLevel {
  if (part.stock <= 0) return 'out'
  return part.stock <= part.reorder ? 'low' : 'ok'
}

/** The board's level filter. «Low» includes the parts that are out, as the
 *  board's own filter does — an empty shelf is the lowest stock there is.
 *  «On order» is offered only when the on-order quantities are known. */
export type StockFilter = 'all' | 'low' | 'out' | 'onOrder' | 'unpriced'

export const STOCK_FILTERS: readonly [StockFilter, string][] = [
  ['all', 'All'],
  ['low', 'Low'],
  ['out', 'Out of stock'],
  ['onOrder', 'On order'],
]

/** The parts that carry no cost: listed only when some exist (or the filter is
 *  the one in force), because a catalogue where every part is priced has no
 *  unpriced parts to find. */
export const UNPRICED_FILTER: readonly [StockFilter, string] = ['unpriced', 'No cost']

export function matchesFilter(
  part: Part,
  filter: StockFilter,
  onOrder: ReadonlyMap<string, number> | null = null,
): boolean {
  if (filter === 'all') return true
  if (filter === 'onOrder') return (onOrder?.get(part.sku) ?? 0) > 0
  if (filter === 'unpriced') return costHalalasOf(part) === null
  const level = stockLevel(part)
  return filter === 'out' ? level === 'out' : level !== 'ok'
}

/** Worst shortfall first — the order the Alerts tab used, kept for the two
 *  filters that list only parts needing stock. */
export function byShortfall(a: Part, b: Part): number {
  return b.reorder - b.stock - (a.reorder - a.stock)
}

/* ─────────────────────────────────────────────────────────── level chip */

const CHIP = 'inline-flex h-7 items-center whitespace-nowrap rounded-pill px-3 text-xs font-semibold'

/** In stock is neutral, low is the orange tint, out is solid orange — the
 *  board's three level chips. Its fourth, «On order», is `OnOrderChip`, drawn
 *  beside the level rather than instead of it: a part on order can still be
 *  out today. */
export function LevelChip({ part }: { part: Part }) {
  const { t } = usePreferences()
  const level = stockLevel(part)
  if (level === 'out') return <span className={cn(CHIP, 'bg-salis-orange text-on-orange')}>{t('Out of stock')}</span>
  if (level === 'low') return <span className={cn(CHIP, 'bg-orange-tint text-orange-ink')}>{t('Low')}</span>
  return <span className={cn(CHIP, 'bg-chip text-body')}>{t('In stock')}</span>
}

/* ──────────────────────────────────────────────────── available / reorder */

/** Available stock against the reorder point, as the board draws it: the bar
 *  is full at twice the reorder point, blue while there is headroom and orange
 *  once the part is low or the unreserved stock has fallen under the point. */
export function StockBar({ part }: { part: Part }) {
  const { t } = usePreferences()
  const available = Math.max(availableOf(part) ?? part.stock, 0)
  const reorder = part.reorder
  const pct = reorder > 0 ? Math.min(100, Math.round((available / (reorder * 2)) * 100)) : available > 0 ? 100 : 0
  const width = available > 0 ? Math.max(pct, 4) : 0
  const short = stockLevel(part) !== 'ok' || available < reorder
  return (
    <span
      role="img"
      aria-label={`${available} ${t('available')} · ${t('reorder at')} ${reorder}`}
      className="block h-1.5 overflow-hidden rounded-pill bg-chip"
    >
      <span
        className={cn('block h-full rounded-pill', short ? 'bg-salis-orange' : 'bg-salis-blue')}
        style={{ width: `${width}%` }}
      />
    </span>
  )
}

/** «12 / 20» — available over the reorder point, pinned LTR. */
export function AvailableOverReorder({ part, className }: { part: Part; className?: string }) {
  return (
    <span dir="ltr" className={cn('font-mono font-semibold text-heading', className)}>
      {`${Math.max(availableOf(part) ?? part.stock, 0)} / ${part.reorder}`}
    </span>
  )
}

/** The cell the board draws under «Available / reorder point»: the figures,
 *  what is held for jobs when anything is, and the bar. */
export function AvailabilityCell({ part }: { part: Part }) {
  const { t } = usePreferences()
  const reserved = reservedOf(part)
  return (
    <span className="flex min-w-[180px] flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-2 text-[13px]">
        <AvailableOverReorder part={part} />
        {reserved ? (
          <span className="text-xs text-muted">
            <span dir="ltr" className="font-mono">
              {reserved}
            </span>{' '}
            {t('reserved')}
          </span>
        ) : null}
      </span>
      <StockBar part={part} />
    </span>
  )
}

/* ────────────────────────────────────────────────────────────── phone card */

/** One part on the phone, as `Inventory.Mobile.dc.html` draws it: name and
 *  level, SKU · bin and available / reorder, then the bar. The table's row
 *  click (the stock ledger) is the card's tap. The name goes through `t()`
 *  like the table's, so a fixture part reads in Arabic. */
export function PartCard({
  part,
  onOrderQty,
  onSetCost,
}: {
  part: Part
  onOrderQty: number
  /** Present when the caller may edit, the role may see cost, and the part
   *  carries none: the card offers the way to type it. */
  onSetCost?: (part: Part) => void
}) {
  const { t } = usePreferences()
  const needsCost = onSetCost !== undefined && costHalalasOf(part) === null
  return (
    <span className="flex flex-col gap-2">
      <span className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[15px] font-semibold text-heading">{t(part.name)}</span>
        <span className="flex flex-shrink-0 items-center gap-1">
          {onOrderQty > 0 ? <OnOrderChip qty={onOrderQty} /> : null}
          <LevelChip part={part} />
        </span>
      </span>
      <span className="flex items-center justify-between gap-2 text-xs text-muted">
        <span dir="ltr" className="min-w-0 truncate font-mono">
          <span>{part.sku}</span>
          {part.zoneCode ? (
            <>
              {' · '}
              <span>{part.zoneCode}</span>
            </>
          ) : null}
        </span>
        <span className="flex-shrink-0">
          {t('Available')} <AvailableOverReorder part={part} />
        </span>
      </span>
      <StockBar part={part} />
      {needsCost ? (
        <span className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            aria-label={`${t('Set cost')} ${part.name}`}
            onClick={(event) => {
              event.stopPropagation()
              onSetCost(part)
            }}
          >
            {t('Set cost')}
          </Button>
        </span>
      ) : null}
    </span>
  )
}

/* ──────────────────────────────────────────────────────────── open orders */

/** The statuses that are ordered and not yet fully in: approved and not sent,
 *  sent, and part-received. A draft has not been ordered; received and closed
 *  are done. */
const OPEN_PO_STATUSES = ['approved', 'sent', 'receiving'] as const

export interface OpenOrders {
  /** Null while loading or after a failure. */
  count: number | null
  countIsLowerBound: boolean
  /** Null when any status has more open orders than one page holds, so the
   *  sum would leave some out. */
  totalHalalas: number | null
  isError: boolean
}

/** The board's figures, whoever states them.
 *
 *  The server owns these on a live build: its valuation counts every part in
 *  scope and prices the stock in integer halalas, so the tile is the whole
 *  stock rather than a page of it. A build with no server has no aggregate to
 *  read, and states the same figures over its own **whole** collection — the
 *  one case where a browser sum is not a page's worth of stock.
 */
export interface StockFiguresData {
  /** Parts in scope. */
  trackedSkus: number
  unitsOnHand: number
  /** Units held for jobs. Null when the dataset records no reservations. */
  unitsReserved: number | null
  /** Parts at or below their reorder level (an empty shelf included). */
  lowCount: number
  /** Parts with nothing on hand. */
  outCount: number
  /** The value of the stock, in halalas. Null when the role may see neither
   *  the cost nor the sell price. */
  valueHalalas: number | null
  /** Which basis `valueHalalas` is on — the server's own decision. */
  basis: 'cost' | 'retail' | 'units'
  /** Parts with no cost on record, so the cost figure is a lower bound. */
  partsWithoutCost: number
}

/** The figures, as the server states them. */
export function figuresFromValuation(valuation: InventoryValuation): StockFiguresData {
  return {
    trackedSkus: valuation.trackedSkus,
    unitsOnHand: valuation.unitsOnHand,
    unitsReserved: valuation.unitsReserved,
    lowCount: valuation.lowCount,
    outCount: valuation.outCount,
    valueHalalas:
      valuation.basis === 'cost'
        ? valuation.costValueHalalas
        : valuation.basis === 'retail'
          ? valuation.retailValueHalalas
          : null,
    basis: valuation.basis,
    partsWithoutCost: valuation.partsWithoutCost,
  }
}

/** The figures, as a collection with no server states them.
 *
 *  The same rule the server uses — `on_hand <= reorder_level` is low, and an
 *  empty shelf is out — so the tile and the list below it are the same
 *  measurement. The value is at cost when every part carries a cost the role
 *  may see, else at the sell price, else there is no value to show.
 */
export function figuresFromCollection(
  parts: readonly Part[],
  hidePrice: boolean,
  hideCost: boolean,
): StockFiguresData {
  const atCost = !hideCost && parts.length > 0 && parts.every((part) => costHalalasOf(part) !== null)
  const basis: StockFiguresData['basis'] = atCost ? 'cost' : !hidePrice ? 'retail' : 'units'
  const knowsReserved = parts.some((part) => reservedOf(part) !== null)
  return {
    trackedSkus: parts.length,
    unitsOnHand: parts.reduce((sum, part) => sum + part.stock, 0),
    unitsReserved: knowsReserved
      ? parts.reduce((sum, part) => sum + (reservedOf(part) ?? 0), 0)
      : null,
    lowCount: parts.filter((part) => matchesFilter(part, 'low')).length,
    outCount: parts.filter((part) => matchesFilter(part, 'out')).length,
    valueHalalas: atCost
      ? parts.reduce((sum, part) => sum + (costHalalasOf(part) ?? 0) * part.stock, 0)
      : !hidePrice
        ? parts.reduce((sum, part) => sum + priceHalalasOf(part) * part.stock, 0)
        : null,
    basis,
    partsWithoutCost: parts.filter((part) => costHalalasOf(part) === null).length,
  }
}

/** Open purchase orders from the collection, for a build with no server.
 *
 *  One server-filtered read per open status. The count is the server's own
 *  total; the value is summed only when every open order arrived in the one
 *  page, so it is never a partial figure. On a live build the board reads
 *  the open-payables report instead, and this is not used. */
export function useCollectionOpenOrders(enabled: boolean): OpenOrders {
  const approved = usePagedCollection(
    'purchaseOrders',
    { pageSize: MAX_PAGE_SIZE, filter: { status: OPEN_PO_STATUSES[0] } },
    { enabled },
  )
  const sent = usePagedCollection(
    'purchaseOrders',
    { pageSize: MAX_PAGE_SIZE, filter: { status: OPEN_PO_STATUSES[1] } },
    { enabled },
  )
  const receiving = usePagedCollection(
    'purchaseOrders',
    { pageSize: MAX_PAGE_SIZE, filter: { status: OPEN_PO_STATUSES[2] } },
    { enabled },
  )
  const reads = [approved, sent, receiving]
  const isError = reads.some((read) => read.isError)
  const pages = reads.map((read) => read.data)
  if (isError || pages.some((page) => !page)) {
    return { count: null, countIsLowerBound: false, totalHalalas: null, isError }
  }
  const loaded = pages.filter((page) => page !== undefined)
  const count = loaded.reduce((sum, page) => sum + page.page.total, 0)
  const complete = loaded.every((page) => page.rows.length >= page.page.total && !page.page.totalIsLowerBound)
  return {
    count,
    countIsLowerBound: loaded.some((page) => page.page.totalIsLowerBound === true),
    totalHalalas: complete
      ? loaded.reduce((sum, page) => sum + page.rows.reduce((rows, row) => rows + row.totalHalalas, 0), 0)
      : null,
    isError: false,
  }
}

/* ─────────────────────────────────────────────────────────────── on order */

export type AvailabilityReader = Pick<ProcurementInsightsApi, 'availability'>

/** How many units of each part are still to arrive on open purchase orders,
 *  by SKU — `GET /inventory/reports/availability`'s `onOrderQty`, which sums
 *  the unreceived quantity of approved, sent and part-received order lines.
 *  Read page by page so every part is covered.
 *
 *  `null` when nothing can say: a build with no API, a role without
 *  procurement access (the server reports `onOrderTracked: false` and sends
 *  no quantities), or a failed read. The screen then draws no «On order» at
 *  all rather than a zero nobody counted. Cached under `['parts']`, so a
 *  movement that refreshes the stock refreshes this too. */
export function useOnOrder(reader: AvailabilityReader | null, enabled: boolean): ReadonlyMap<string, number> | null {
  const query = useQuery({
    queryKey: ['parts', 'on-order'],
    enabled: enabled && reader !== null,
    queryFn: async () => {
      if (!reader) return null
      const bySku = new Map<string, number>()
      for (let page = 1; page <= 50; page += 1) {
        const report = await reader.availability({ page, pageSize: MAX_PAGE_SIZE })
        if (!report.onOrderTracked) return null
        for (const row of report.rows) bySku.set(row.sku, row.onOrderQty ?? 0)
        if (page >= report.page.totalPages) break
      }
      return bySku
    },
  })
  return query.data ?? null
}

/** «On order · 12» beside the level — units still to arrive. */
export function OnOrderChip({ qty }: { qty: number }) {
  const { t } = usePreferences()
  return (
    <span className={cn(CHIP, 'gap-1 bg-blue-tint text-blue-ink')}>
      {t('On order')}
      <span dir="ltr" className="font-mono">
        {qty}
      </span>
    </span>
  )
}

/* ──────────────────────────────────────────────────────────────── figures */

const NUMBER = new Intl.NumberFormat('en-US')

/** A figure that is also a filter — the board's two orange tiles. A button,
 *  pressed while its filter is on, in the KPI tile's attention shell. */
function FilterFigure({
  label,
  value,
  context,
  pressed,
  onPress,
}: {
  label: string
  value: string
  context: ReactNode
  pressed: boolean
  onPress: () => void
}) {
  const { t } = usePreferences()
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={cn(
        'flex min-w-0 cursor-pointer flex-col gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-6 text-start text-orange-ink',
        'transition-[filter] duration-200 hover:brightness-[.96]',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        pressed && 'ring-2 ring-salis-orange',
      )}
    >
      <span className="text-sm font-semibold">{t(label)}</span>
      <span dir="ltr" className="font-mono text-[26px] font-semibold leading-tight desktop:text-[34px] desktop:leading-[40px]">
        {value}
      </span>
      <span className="text-xs">{context}</span>
    </button>
  )
}

/** The board's four figures:
 *
 *  1. Stock value — at cost when the server says the stock is valued at
 *     cost; else at sell price, said so; else, for a role that may see
 *     neither, the units on hand.
 *  2. Below reorder point and 3. Out of stock — the server's counts over
 *     every part, and buttons that set the level filter.
 *  4. Open purchase orders, with their value when the role may see purchase
 *     prices, and the units held for jobs. Without procurement access, the
 *     units held for jobs alone.
 *
 *  The figures arrive as one object the server or the whole collection
 *  stated; the board never sums a page of rows itself. */
export function StockFigures({
  figures,
  hidePrice,
  filter,
  onFilter,
  orders,
  ordersVisible,
}: {
  figures: StockFiguresData | null
  hidePrice: boolean
  filter: StockFilter
  onFilter: (next: StockFilter) => void
  orders: OpenOrders
  ordersVisible: boolean
}) {
  const { t } = usePreferences()
  const low = figures?.lowCount ?? null
  const out = figures?.outCount ?? null
  const reserved = figures?.unitsReserved ?? null
  const knowsReserved = reserved !== null

  const value = !figures ? (
    <KpiCard
      label={t('Stock Value')}
      labelEn="Stock Value"
      icon="Coins"
      value="—"
      context={t('The server did not answer')}
    />
  ) : figures.basis === 'cost' && figures.valueHalalas !== null ? (
    <KpiCard
      label={t('Stock Value')}
      labelEn="Stock Value"
      icon="Coins"
      value={formatSar(figures.valueHalalas / 100, { bare: true })}
      context={t('At cost')}
    />
  ) : figures.basis === 'retail' && figures.valueHalalas !== null ? (
    <KpiCard
      label={t('Stock Value')}
      labelEn="Stock Value"
      icon="Coins"
      value={formatSar(figures.valueHalalas / 100, { bare: true })}
      context={
        figures.partsWithoutCost > 0 ? (
          <>
            {t('On hand at sell price')}
            {' · '}
            <span dir="ltr" className="font-mono">
              {figures.partsWithoutCost}
            </span>{' '}
            {t('parts have no cost on record')}
          </>
        ) : (
          t('On hand at sell price')
        )
      }
    />
  ) : (
    <KpiCard
      label={t('Units On Hand')}
      labelEn="Units On Hand"
      icon="Boxes"
      value={NUMBER.format(figures.unitsOnHand)}
      context={t('Across every tracked part')}
    />
  )

  const reservedLine = knowsReserved ? (
    <>
      <span dir="ltr" className="font-mono">
        {NUMBER.format(reserved)}
      </span>{' '}
      {t('reserved for jobs')}
    </>
  ) : (
    t('Not recorded in this dataset')
  )

  const ordersValue =
    orders.count === null
      ? orders.isError
        ? '—'
        : '…'
      : `${NUMBER.format(orders.count)}${orders.countIsLowerBound ? '+' : ''}`

  return (
    <KpiGrid label="Key figures">
      {value}
      <FilterFigure
        label="Below reorder point"
        value={low === null ? '—' : NUMBER.format(low)}
        context={t('Show list')}
        pressed={filter === 'low'}
        onPress={() => onFilter(filter === 'low' ? 'all' : 'low')}
      />
      <FilterFigure
        label="Out of stock"
        value={out === null ? '—' : NUMBER.format(out)}
        context={t('Show list')}
        pressed={filter === 'out'}
        onPress={() => onFilter(filter === 'out' ? 'all' : 'out')}
      />
      {ordersVisible ? (
        <KpiCard
          label={t('Open purchase orders')}
          labelEn="Open purchase orders"
          icon="ShoppingCart"
          value={ordersValue}
          context={
            orders.isError ? (
              t('Purchase orders could not be loaded')
            ) : (
              <>
                {!hidePrice && orders.totalHalalas !== null ? (
                  <>
                    <span dir="ltr" className="font-mono">
                      {formatSar(orders.totalHalalas / 100)}
                    </span>
                    {' · '}
                  </>
                ) : null}
                {reservedLine}
              </>
            )
          }
        />
      ) : (
        <KpiCard
          label={t('Reserved Units')}
          labelEn="Reserved Units"
          icon="Package"
          value={knowsReserved ? NUMBER.format(reserved) : '—'}
          context={knowsReserved ? t('Committed to open jobs') : t('Not recorded in this dataset')}
        />
      )}
    </KpiGrid>
  )
}

/* ─────────────────────────────────────────────────────────── link buttons */

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-semibold no-underline hover:no-underline'
export const LINK_SECONDARY = `${LINK_BUTTON} border-border bg-card text-heading hover:text-salis-blue`
export const LINK_PRIMARY = `${LINK_BUTTON} border-salis-orange bg-salis-orange text-on-orange hover:text-on-orange hover:brightness-[.96]`
export const LINK_ROW =
  'inline-flex h-9 items-center whitespace-nowrap rounded-lg border border-salis-orange px-3 text-[13px] font-semibold text-orange-ink no-underline hover:no-underline'

/** The board's per-row «Reorder» for a low or out part: to the parts-network
 *  request, which is where the board sends it. */
export function ReorderLink({ part }: { part: Part }) {
  const { t } = usePreferences()
  return (
    <Link
      to="/parts-network/send-request"
      aria-label={`${t('Reorder')} ${part.name}`}
      className={LINK_ROW}
      onClick={(event) => event.stopPropagation()}
    >
      {t('Reorder')}
    </Link>
  )
}
