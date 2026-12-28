// Design: project/workshop-flow/Inventory.dc.html
import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Section, TabBar } from '@/components/shell/FeatureScreen'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { Button } from '@/components/ui/Button'
import { ScanButton } from '@/components/ui/CameraCapture'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { MaybeHiddenMoney, Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, ReadOnlyNotice } from '@/components/ui/States'
import { procurementInsights, type ProcurementInsightsApi } from '@/data/repository'
import { useOpenPayables, useStockValuation } from '@/data/stock-reports'
import { useEntity, usePagedCollection, useWholeCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { type Part, costHalalasOf, priceHalalasOf } from './inventory/part-row'
import {
  type BranchStockApi,
  type MovementApi,
  movementUnavailableReason,
  httpBranchStockApi,
  httpMovementApi,
} from './inventory/transport'
import { PartRequestsPanel } from '@/screens/inventory/PartRequestsPanel'
import { BranchStockTab } from './inventory/branch-stock'
import { PricingTab } from './inventory/tabs'
import { LedgerTab } from './inventory/ledger-views'
import { PartLedgerModal, AddPartModal, SetPartCostModal } from './inventory/part-modals'
import {
  type StockFilter,
  AvailabilityCell,
  LINK_PRIMARY,
  LINK_SECONDARY,
  LevelChip,
  OnOrderChip,
  PartCard,
  ReorderLink,
  STOCK_FILTERS,
  StockFigures,
  UNPRICED_FILTER,
  byShortfall,
  figuresFromCollection,
  figuresFromValuation,
  matchesFilter,
  stockLevel,
  useCollectionOpenOrders,
  useOnOrder,
} from './inventory/stock-list'

/* The ledger arithmetic, the transport, the tabs and the dialogs live in
 * `./inventory/`; this path keeps exporting everything it always did. */
export { partRef } from './inventory/part-row'
export {
  MOVEMENT_TYPES,
  movementDelta,
  checkMovement,
  checkReservation,
  checkReservationRelease,
  ledgerTotals,
  onHandFrom,
  openingFrom,
  runningBalances,
} from './inventory/ledger'
export type { MovementType, MovementCheckArgs, MovementRow, LedgerTotals } from './inventory/ledger'
export {
  movementUnavailableReason,
  httpMovementApi,
} from './inventory/transport'
export type { MovementInput, ReservationInput, MovementApi } from './inventory/transport'
export { MOVEMENT_KINDS } from './inventory/movement-modal'

/** The server reads the screen makes.
 *
 *  Three of them, and all three are the server's to answer: what is on
 *  order (the availability report), what the stock is worth (the valuation)
 *  and what is committed on open purchase orders (the open-payables report).
 *  A test injects a stand-in; production uses the real transport. */
export type InventoryReader = Pick<
  ProcurementInsightsApi,
  'availability' | 'valuation' | 'openPayables'
>

/* ═════════════════════════════════════════════════════════════════ the screen */

/** The board draws one view, the stock list. The others are the screen's own
 *  working views and stay: each has its own content (branch shelves, the
 *  transfer ledger, pricing, the reconciling audit), and none of them is
 *  anything the board replaces. The old Alerts and Auto-Reorder tabs are gone:
 *  Alerts is the board's «Low» filter now, and Auto-Reorder only pointed at
 *  Parts Auto-Reorder, which «Reorder low stock» now opens. */
const VIEWS = [
  { id: 'overview', label: 'Overview', icon: 'Package' },
  { id: 'branches', label: 'By Branch', icon: 'Warehouse' },
  { id: 'transfers', label: 'Transfers', icon: 'ArrowLeftRight' },
  { id: 'pricing', label: 'Pricing', icon: 'TrendingUp' },
  { id: 'audit', label: 'Audit', icon: 'History' },
] as const

/** A part not yet put away in any warehouse zone. */
const NO_ZONE = '__none__'

/** Inventory & parts (`Inventory`, `/inventory`), drawn to the workshop-flow
 *  board `Inventory{,.Mobile}.dc.html`.
 *
 *  Desktop, in a `max-w-[1240px]` column: breadcrumb and the session's branch
 *  scope, the title with «Receive goods», «Add part» and the one orange
 *  action «Reorder low stock», the four figures, the level filter, then the
 *  stock table — part and SKU, bin, available against the reorder point with
 *  its bar, unit cost, level, and «Reorder» on a low part. Phone:
 *  the shell's app bar titled «Inventory», `PhoneBoard`'s `h1` with the low
 *  and out counts, the views, search, filter and cards, over a
 *  `BottomActionBar` holding «Receive goods» and «Add part».
 *
 *  Every part is read (`useWholeCollection`), not the first page: the figures
 *  and the filter counts are over the whole stock, and the search and the
 *  filters narrow it in the browser because the list holds all of it. Before
 *  the port this read only the API's default first page, so a shop with more
 *  than 25 parts saw totals for 25. The SKU count under the title is the
 *  server's own total.
 *
 *  Stock quantity is never written from here. It changes only through
 *  `POST /inventory/:id/movement`, which locks the part row, applies the §A11
 *  invariant and appends to the ledger — so on-hand is a consequence of the
 *  movements, not a field a screen can set. A row opens that part's ledger.
 *
 *  «On order» — the chip, the filter and its count — is live-only: the
 *  units still to arrive come from the availability report, which counts them
 *  only for a role with procurement access. Without either, none is drawn.
 *
 *  Not drawn because nothing serves them (recorded in WAVE-0): the category
 *  column and filter, the OEM-number and vehicle search, «3 needed by open
 *  jobs», the last-count date, the branch name and the forecasting
 *  suggestion strip.
 *
 *  `api`, `branchStockApi` and `insights` are injected only by tests.
 *  Production renders `<Inventory />` and gets the real transports. */
export function Inventory({
  api,
  branchStockApi,
  insights,
}: {
  api?: MovementApi | null
  branchStockApi?: BranchStockApi | null
  insights?: InventoryReader | null
} = {}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can, canScreen, fieldHidden, user } = useSession()
  const { data: parts = [], isLoading, isError, refetch } = useWholeCollection('parts')
  // The headline SKU count is the server's own total for a one-row page, as
  // the customer and vehicle registers count theirs: it stays right even past
  // the whole-list read's page cap, and says «+» when the server stopped
  // counting at its ceiling.
  const counted = usePagedCollection('parts', { pageSize: 1 })
  const [view, setView] = useState<string>(VIEWS[0].id)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StockFilter>('all')
  const [zone, setZone] = useState('')
  // The open dialog is remembered by SKU, not by row. Holding the row would
  // pin the quantity it had when it was opened, and every figure in the dialog
  // — the projection, the running balances, the reconciliation — is derived
  // from the current quantity. After a movement lands, the list is refetched
  // and the dialog has to move with it or it starts contradicting itself.
  const [ledgerSku, setLedgerSku] = useState<string | null>(null)
  const [costSku, setCostSku] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  // `api === undefined` means "not injected", which is the production path.
  // `api === null` is a test saying "there is no transport", which is a
  // different statement and must not be overwritten by the real one.
  const movements = useMemo(() => (api === undefined ? httpMovementApi() : api), [api])
  const unavailable = movements ? null : movementUnavailableReason()
  const branchStock = useMemo(
    () => (branchStockApi === undefined ? httpBranchStockApi() : branchStockApi),
    [branchStockApi]
  )

  const mayEdit = can('inventory', 'e')
  const mayCreate = can('inventory', 'c')
  const mayReceive = canScreen('Purchase-Orders')
  const mayReorder = canScreen('Parts-Auto-Reorder')
  const mayRequest = canScreen('PartsNetwork.SendRequest')
  const ordersVisible = can('procurement', 'v')
  /* `undefined` means "not injected" — the production path. `null` means
   * "there is no server", which is a different statement and must not be
   * overwritten by the real one. */
  const reports = insights === undefined ? procurementInsights : insights
  const onOrder = useOnOrder(reports, ordersVisible)
  const onOrderOf = (part: Part) => onOrder?.get(part.sku) ?? 0
  /* The server owns the board's figures (§A10): its valuation counts every
   * part in scope and prices the stock in integer halalas, and its
   * open-payables report counts every open order. */
  const valuation = useStockValuation(reports)
  const openPayables = useOpenPayables(reports, {}, ordersVisible)
  /* The collection read is the fallback for a build with no server. Its
   * collection holds the whole dataset on that build, so the figures over it
   * are the whole stock — the one case where a browser sum is not a page's
   * worth of it. On a live build this read is not made at all. */
  const collectionOrders = useCollectionOpenOrders(ordersVisible && reports === null)
  const orders = openPayables.data
    ? {
        count: openPayables.data.openPurchaseOrders.count,
        countIsLowerBound: false,
        totalHalalas: openPayables.data.openPurchaseOrders.totalHalalas,
        isError: false,
      }
    : reports === null
      ? collectionOrders
      : { count: null, countIsLowerBound: false, totalHalalas: null, isError: openPayables.isError }
  // Purchase price is hidden from advisors, technicians, QC, front desk and
  // call centre (FIELD_RULES), so the price column drops out entirely for them
  // rather than showing a column of dashes.
  const hidePrice = fieldHidden('Supplier purchase price')
  const hideCost = fieldHidden('Part cost / margin')
  const showCost = !hideCost && parts.some((part) => costHalalasOf(part) !== null)
  /* The figures, from the server when it answered and from the whole
   * collection when there is no server. A server that answered with an error
   * leaves them absent rather than showing a number nobody counted. */
  const figures = valuation.data
    ? figuresFromValuation(valuation.data)
    : reports === null
      ? figuresFromCollection(parts, hidePrice, hideCost)
      : null

  const searched = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return parts
    // The row shows `t(part.name)`, so the name as displayed is searched as
    // well as the stored one: in Arabic a user types the name they can see.
    return parts.filter((part) =>
      [part.name, t(part.name), part.sku].some((field) => field.toLowerCase().includes(needle))
    )
  }, [parts, query, t])

  const zones = useMemo(
    () => [...new Set(parts.map((part) => part.zoneCode).filter((code): code is string => !!code))].sort(),
    [parts]
  )
  const anyUnzoned = parts.some((part) => !part.zoneCode)

  const listed = useMemo(() => {
    const rows = searched.filter(
      (part) =>
        matchesFilter(part, filter, onOrder) &&
        (zone === '' || (zone === NO_ZONE ? !part.zoneCode : part.zoneCode === zone))
    )
    return filter === 'all' ? rows : rows.slice().sort(byShortfall)
  }, [searched, filter, zone, onOrder])

  /* The low and out counts are the server's when it answered — the same
   * measurement the tiles show — and the list's own when there is no server.
   * The «On order» count is the availability report's, which is the only
   * read that knows which parts are still to arrive. */
  const unpricedCount = hideCost ? 0 : parts.filter((part) => matchesFilter(part, 'unpriced')).length
  const counts: Record<StockFilter, number> = {
    all: parts.length,
    low: figures?.lowCount ?? parts.filter((part) => matchesFilter(part, 'low')).length,
    out: figures?.outCount ?? parts.filter((part) => matchesFilter(part, 'out')).length,
    onOrder: parts.filter((part) => matchesFilter(part, 'onOrder', onOrder)).length,
    unpriced: unpricedCount,
  }
  const filters = [
    ...STOCK_FILTERS.filter(([key]) => key !== 'onOrder' || onOrder !== null),
    ...(!hideCost && (unpricedCount > 0 || filter === 'unpriced') ? [UNPRICED_FILTER] : []),
  ]

  const ledgerPart = parts.find((part) => part.sku === ledgerSku) ?? null
  const openLedger = useCallback((part: Part) => setLedgerSku(part.sku), [])
  const costPart = parts.find((part) => part.sku === costSku) ?? null
  const openSetCost = useCallback((part: Part) => setCostSku(part.sku), [])
  const canEditCost = !hideCost && mayEdit
  const narrowed = query.trim() !== '' || filter !== 'all' || zone !== ''

  /* The cost cell: the recorded cost, or — for a person who may edit cost —
   * the way to type the missing one. A part that predates the required-cost
   * rule is found under the «No cost» filter and priced here. */
  const costCell = (part: Part) => {
    const cost = costHalalasOf(part)
    if (cost !== null) return <Money sar={cost / 100} />
    if (!canEditCost) return <span className="text-muted">—</span>
    return (
      <Button
        variant="outline"
        size="sm"
        aria-label={`${t('Set cost')} ${part.name}`}
        onClick={(event) => {
          event.stopPropagation()
          openSetCost(part)
        }}
      >
        {t('Set cost')}
      </Button>
    )
  }

  const columns: Column<Part>[] = [
    {
      header: 'Part',
      cell: (part) => (
        <span className="flex flex-col">
          {/* Plain text, not the board's part-detail link: the row opens the
              part's stock ledger, which links on to `/parts/:id` itself. A
              link here would take the row's main target away from it. The
              name goes through `t()` as the table's plain text cells do, so a
              fixture part reads in Arabic; a real part's name passes through. */}
          <span className="font-semibold text-heading">{t(part.name)}</span>
          <span dir="ltr" className="text-start font-mono text-xs text-muted rtl:text-end">
            {part.sku}
          </span>
        </span>
      ),
    },
    {
      header: 'Bin',
      cell: (part) =>
        part.zoneCode ? (
          <span dir="ltr" className="font-mono text-[13px]">
            {part.zoneCode}
          </span>
        ) : (
          <span className="text-[13px] text-muted">{t('Not put away')}</span>
        ),
    },
    { header: 'Available / reorder point', cell: (part) => <AvailabilityCell part={part} /> },
    ...(!hideCost && (showCost || mayEdit)
      ? [
          {
            header: showCost ? 'Unit cost' : 'Cost',
            align: 'end' as const,
            cell: costCell,
          },
        ]
      : hidePrice
        ? []
        : [
            {
              header: 'Price',
              align: 'end' as const,
              cell: (part: Part) => <MaybeHiddenMoney halalas={priceHalalasOf(part)} />,
            },
          ]),
    {
      header: 'Status',
      cell: (part) => (
        <span className="flex flex-wrap items-center gap-1">
          <LevelChip part={part} />
          {onOrderOf(part) > 0 ? <OnOrderChip qty={onOrderOf(part)} /> : null}
        </span>
      ),
    },
    ...(mayRequest
      ? [
          {
            header: 'Action',
            className: 'text-end',
            // A part already on order is not offered again, as on the board.
            cell: (part: Part) =>
              stockLevel(part) === 'ok' || onOrderOf(part) > 0 ? null : <ReorderLink part={part} />,
          },
        ]
      : []),
  ]

  const addPart = mayCreate ? (
    <Button variant="outline" size={isMobile ? 'lg' : 'md'} onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Part')}
    </Button>
  ) : null

  const receiveGoods = mayReceive ? (
    <Link to="/purchase-orders" className={isMobile ? `${LINK_PRIMARY} w-full` : LINK_SECONDARY}>
      <Icon name="PackageCheck" size={16} />
      {t('Receive goods')}
    </Link>
  ) : null

  const toolbar = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {/* Scanner-friendly: a barcode gun types a SKU and sends Enter, so the
            box stays LTR (SKUs are Latin codes in either language), asks a soft
            keyboard for capitals, and Enter on a search that lands on exactly
            one listed part opens that part's ledger. Several matches leave the
            list as it is; the search is case-insensitive either way. */}
        <Input
          type="search"
          dir="ltr"
          autoCapitalize="characters"
          inputMode="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || listed.length !== 1) return
            event.preventDefault()
            openLedger(listed[0]!)
          }}
          placeholder={t('Part name or SKU')}
          aria-label={t('Search parts')}
          className="min-w-0 flex-[1_1_320px]"
        />
        <ScanButton kind="part" onCode={(code) => setQuery(code)} className="h-11 w-11" />
        {zones.length > 0 ? (
          <Select
            value={zone}
            onChange={(event) => setZone(event.target.value)}
            aria-label={t('Location')}
            className="w-full sm:w-auto"
          >
            <option value="">{t('All locations')}</option>
            {zones.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
            {anyUnzoned ? <option value={NO_ZONE}>{t('Not put away')}</option> : null}
          </Select>
        ) : null}
      </div>
      <ChipGroup label={t('Filter by stock level')} className="flex-nowrap overflow-x-auto">
        {filters.map(([key, label]) => (
          <Chip
            key={key}
            label={`${t(label)} (${counts[key].toLocaleString('en-US')})`}
            selected={filter === key}
            onToggle={() => setFilter(key)}
          />
        ))}
      </ChipGroup>
    </div>
  )

  const unpricedNotice =
    !hideCost && unpricedCount > 0 ? (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2 rounded border border-orange-tint bg-orange-tint px-3 py-2 text-[13px] text-orange-ink"
      >
        <span>
          {t('Unpriced parts')}:{' '}
          <span dir="ltr" className="font-mono">
            {unpricedCount}
          </span>{' '}
          {t('— set a cost so the stock can be valued.')}
        </span>
        {filter !== 'unpriced' ? (
          <Button variant="outline" size="sm" onClick={() => setFilter('unpriced')}>
            {t('Show unpriced parts')}
          </Button>
        ) : null}
      </div>
    ) : null

  const stockList = isError ? (
    <Section title={t('Inventory Summary')}>
      <ErrorState
        title={t("Couldn't load the parts list")}
        description={t('The request failed. Nothing has been changed — retry, or check the service status if this keeps happening.')}
        onRetry={() => void refetch()}
      />
    </Section>
  ) : (
    <>
      {unpricedNotice}
      {isMobile ? toolbar : null}
      <DataTable
        caption="Current stock levels by part"
        columns={columns}
        rows={listed}
        rowKey={(part) => part.sku}
        loading={isLoading}
        minWidth={960}
        onRowClick={openLedger}
        toolbar={isMobile ? undefined : toolbar}
        mobileCard={(part) => (
          <PartCard
            part={part}
            onOrderQty={onOrderOf(part)}
            /* The card itself is the ledger's tap target; the Set cost control
             * appears on the cards of the «No cost» filter, where a person is
             * looking at exactly the parts that need one. */
            onSetCost={canEditCost && filter === 'unpriced' ? openSetCost : undefined}
          />
        )}
        empty={
          narrowed ? (
            <EmptyState
              icon="SearchX"
              title="No parts match"
              description="Try the SKU, or request the part from the parts network."
              action={
                mayRequest ? (
                  <Link to="/parts-network/send-request" className={LINK_SECONDARY}>
                    <Icon name="Send" size={16} />
                    {t('Request from network')}
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <EmptyState
              icon="Package"
              title="No parts tracked yet"
              description="Add parts to start tracking stock."
              action={isMobile ? undefined : addPart}
            />
          )
        }
      />
    </>
  )

  const body =
    view === 'branches' ? (
      <BranchStockTab
        api={branchStock}
        movements={movements}
        unavailable={unavailable ?? movementUnavailableReason()}
        mayEdit={mayEdit}
      />
    ) : view === 'transfers' ? (
      <LedgerTab
        parts={parts}
        loading={isLoading}
        api={movements}
        unavailable={unavailable}
        only={['transfer']}
        title={t('Stock Transfers')}
        subtitle={t('Movements between branches, newest last, for the part you select.')}
        emptyTitle={t('No transfers recorded')}
        emptyDescription={t('This part has never been transferred between branches.')}
      />
    ) : view === 'pricing' ? (
      <PricingTab
        parts={searched}
        loading={isLoading}
        hidePrice={hidePrice}
        hideCost={hideCost}
        query={query}
        onQuery={setQuery}
        onSetCost={canEditCost ? openSetCost : undefined}
      />
    ) : view === 'audit' ? (
      <LedgerTab
        parts={parts}
        loading={isLoading}
        api={movements}
        unavailable={unavailable}
        title={t('Stock Movement Audit')}
        subtitle={t('Every movement recorded against the part you select, with the balance it left behind.')}
        emptyTitle={t('No movements recorded')}
        emptyDescription={t('Nothing has moved this part\'s stock since it was opened.')}
        reconcile
      />
    ) : (
      stockList
    )

  /* The view switcher is a `tablist` whose panel is rendered here, so the
     panel says what it is and can be reached with a keyboard rather than being
     an anonymous region that follows a set of buttons. */
  const panel = (
    <div
      role="tabpanel"
      tabIndex={0}
      aria-label={t(VIEWS.find((entry) => entry.id === view)?.label ?? 'Overview')}
      className={isMobile ? 'flex flex-col gap-3 focus-visible:outline-none' : 'flex flex-col gap-6 focus-visible:outline-none'}
    >
      {body}
    </div>
  )

  const modals = (
    <>
      {creating ? <AddPartModal onClose={() => setCreating(false)} /> : null}
      {costPart ? <SetPartCostModal part={costPart} onClose={() => setCostSku(null)} /> : null}
      {ledgerPart ? (
        <PartLedgerModal
          part={ledgerPart}
          api={movements}
          unavailable={unavailable}
          mayEdit={mayEdit}
          onClose={() => setLedgerSku(null)}
        />
      ) : null}
    </>
  )

  const readOnly = mayEdit ? null : (
    <ReadOnlyNotice message={t('Read-only — your role can view stock but not record movements.')} />
  )

  if (isMobile) {
    return (
      <>
        <PhoneBoard
          title="Inventory"
          subtitle={
            isLoading || isError ? undefined : (
              <>
                <span dir="ltr" className="font-mono">
                  {counts.low.toLocaleString('en-US')}
                </span>{' '}
                {t('Low')}
                {' · '}
                <span dir="ltr" className="font-mono">
                  {counts.out.toLocaleString('en-US')}
                </span>{' '}
                {t('Out of stock')}
              </>
            )
          }
          actionBar={receiveGoods ?? addPart ?? undefined}
          actionBarSecondary={receiveGoods ? addPart : undefined}
        >
          <TabBar tabs={VIEWS} value={view} onChange={setView} />
          {readOnly}
          {panel}
          {view === 'overview' ? <PartRequestsPanel /> : null}
        </PhoneBoard>
        {modals}
      </>
    )
  }

  return (
    <>
      <div className="flex w-full max-w-[1240px] flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <nav aria-label={t('Breadcrumb')} className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted">
            <Link to="/dashboard" className="text-muted no-underline hover:text-salis-blue">
              {t('Dashboard')}
            </Link>
            <span aria-hidden>/</span>
            <span aria-current="page" className="truncate font-semibold text-heading">
              {t('Inventory')}
            </span>
          </nav>
          <BranchScope branchId={user?.branchId ?? null} />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Inventory & Parts')}</h1>
            <span className="text-[15px] text-muted">
              {isLoading || isError ? (
                t('Inventory')
              ) : (
                <>
                  <span dir="ltr" className="font-mono">
                    {counted.data
                      ? `${counted.data.page.total.toLocaleString('en-US')}${counted.data.page.totalIsLowerBound ? '+' : ''}`
                      : parts.length.toLocaleString('en-US')}
                  </span>{' '}
                  {t('SKUs')}
                </>
              )}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {receiveGoods}
            {addPart}
            {mayReorder ? (
              <Link to="/parts-auto-reorder" className={LINK_PRIMARY}>
                {t('Reorder low stock')}
              </Link>
            ) : null}
          </div>
        </div>

        {isError ? null : (
          <StockFigures
            figures={figures}
            hidePrice={hidePrice}
            filter={filter}
            onFilter={(next) => {
              setFilter(next)
              setView('overview')
            }}
            orders={orders}
            ordersVisible={ordersVisible}
          />
        )}

        <TabBar tabs={VIEWS} value={view} onChange={setView} />
        {readOnly}
        {panel}
        {view === 'overview' ? <PartRequestsPanel /> : null}
      </div>
      {modals}
    </>
  )
}

/** Which stock these numbers are.
 *
 *  The design puts the store's name here. It used to print the branch's raw
 *  id instead, on the belief that `branches` was a table with no collection
 *  and no endpoint — it is neither: the server serves the directory, so the
 *  name is read from it and the id is not shown in its place.
 *
 *  **The branch is fetched by its id, not looked for in the list.** The list
 *  read is one page of a paged API: an organization with more branches than
 *  a page holds would find the session's branch only when it happened to be
 *  among the first, and say the name needs the server for every other one.
 *  `GET /branches/:id` answers for any branch the session may read.
 *
 *  **When the name cannot be read** — a build with no server, or a branch the
 *  directory does not list — the screen says the name needs the server
 *  rather than presenting an identifier as if it were a store. */
function BranchScope({ branchId }: { branchId: string | null }) {
  const { t, language } = usePreferences()
  const { data: branch } = useEntity('branches', branchId ?? undefined)
  /* The Arabic name when there is one, the Latin one otherwise — the same
   * fallback the branch directory itself uses. */
  const name = branch
    ? language === 'ar' && branch.nameAr
      ? branch.nameAr
      : branch.name
    : null

  return (
    <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted">
      <Icon name="Warehouse" size={15} className="flex-shrink-0" />
      {name ? (
        <>
          {t('Stock for the branch this session belongs to.')}
          {/* The Latin name is a Latin run, so it is pinned left to right; the
              Arabic one is read right to left already. */}
          <span dir={language === 'ar' ? undefined : 'ltr'} className="font-semibold text-heading">
            {name}
          </span>
        </>
      ) : branchId ? (
        t('Stock for the branch this session belongs to. Its name is read from the workshop server, which this build is not connected to.')
      ) : (
        t('Stock for the branch this session belongs to. The server decides which — it is not chosen here.')
      )}
    </p>
  )
}
