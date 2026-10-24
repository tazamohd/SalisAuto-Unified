import { useCallback, useMemo, useState } from 'react'
import { FeatureHeader, Section, StatRow, TabBar, type Stat } from '@/components/shell/FeatureScreen'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { formatSar } from '@/components/ui/Money'
import { ErrorState, ReadOnlyNotice } from '@/components/ui/States'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { type Part, reservedOf, priceHalalasOf } from './inventory/part-row'
import {
  type BranchStockApi,
  type MovementApi,
  movementUnavailableReason,
  httpBranchStockApi,
  httpMovementApi,
} from './inventory/transport'
import { BranchStockTab } from './inventory/branch-stock'
import { OverviewTab, AlertsTab, AutoReorderTab, PricingTab } from './inventory/tabs'
import { LedgerTab } from './inventory/ledger-views'
import { PartLedgerModal, AddPartModal } from './inventory/part-modals'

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
  setInventoryAccessTokenProvider,
  httpMovementApi,
} from './inventory/transport'
export type { MovementInput, ReservationInput, MovementApi } from './inventory/transport'
export { MOVEMENT_KINDS } from './inventory/movement-modal'

/* ═════════════════════════════════════════════════════════════════ the screen */

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'Package' },
  { id: 'branches', label: 'By Branch', icon: 'Warehouse' },
  { id: 'alerts', label: 'Alerts', icon: 'AlertTriangle' },
  { id: 'reorder', label: 'Auto-Reorder', icon: 'Settings' },
  { id: 'transfers', label: 'Transfers', icon: 'ArrowLeftRight' },
  { id: 'pricing', label: 'Pricing', icon: 'TrendingUp' },
  { id: 'audit', label: 'Audit', icon: 'History' },
] as const

/** Inventory & parts management.
 *
 *  Six tabs that all rendered the same table were a named piece of technical
 *  debt: the screen said "Transfers" and showed the parts list, so a reader had
 *  no way to tell a tab with nothing behind it from a tab that was lying. Each
 *  one now carries its own content, and the two that have nothing behind them
 *  yet say exactly that and why.
 *
 *  Stock quantity is never written from here. It changes only through
 *  `POST /inventory/:id/movement`, which locks the part row, applies the §A11
 *  invariant and appends to the ledger — so on-hand is a consequence of the
 *  movements, not a field a screen can set.
 *
 *  The reference screenshot tints "In Stock" green. Blue here — green is
 *  forbidden brand-wide (handoff README §7), and blue already carries positive
 *  state everywhere else in this app.
 *
 *  `api` and `branchStockApi` are injected only by tests. Production renders
 *  `<Inventory />` and gets the real transports. */
export function Inventory({
  api,
  branchStockApi,
}: { api?: MovementApi | null; branchStockApi?: BranchStockApi | null } = {}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can, fieldHidden, user } = useSession()
  const { data: parts = [], isLoading, isError, refetch } = useCollection('parts')
  const [tab, setTab] = useState<string>(TABS[0].id)
  const [query, setQuery] = useState('')
  // The open dialog is remembered by SKU, not by row. Holding the row would
  // pin the quantity it had when it was opened, and every figure in the dialog
  // — the projection, the running balances, the reconciliation — is derived
  // from the current quantity. After a movement lands, the list is refetched
  // and the dialog has to move with it or it starts contradicting itself.
  const [ledgerSku, setLedgerSku] = useState<string | null>(null)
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
  // Purchase price is hidden from advisors, technicians, QC, front desk and
  // call centre (FIELD_RULES), so the price column drops out entirely for them
  // rather than showing a column of dashes.
  const hidePrice = fieldHidden('Supplier purchase price')
  const hideCost = fieldHidden('Part cost / margin')

  const lowStock = useMemo(
    () =>
      parts
        .filter((part) => part.stock <= part.reorder)
        .slice()
        .sort((a, b) => b.reorder - b.stock - (a.reorder - a.stock)),
    [parts]
  )

  const searched = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return parts
    return parts.filter((part) =>
      [part.name, part.sku].some((field) => field.toLowerCase().includes(needle))
    )
  }, [parts, query])

  // A dataset that carries no reservations says so. Summing it to zero would
  // claim that nothing is committed, which is a different statement from
  // not knowing.
  const knowsReserved = parts.some((part) => reservedOf(part) !== null)

  const stats: Stat[] = [
    { label: 'Total Parts', value: parts.length, caption: 'Active items', highlight: true },
    {
      label: 'Low Stock Alerts',
      value: lowStock.length,
      caption: 'Requires attention',
      tone: 'warning',
    },
    {
      label: 'Reserved Units',
      value: knowsReserved ? parts.reduce((sum, part) => sum + (reservedOf(part) ?? 0), 0) : '—',
      caption: knowsReserved ? 'Committed to open jobs' : 'Not recorded in this dataset',
      tone: 'info',
    },
    hidePrice
      ? {
          label: 'Units On Hand',
          value: parts.reduce((sum, part) => sum + part.stock, 0),
          caption: 'Across every tracked part',
        }
      : {
          label: 'Stock Value',
          value: formatSar(
            parts.reduce((sum, part) => sum + priceHalalasOf(part) * part.stock, 0) / 100,
            { bare: true }
          ),
          caption: 'On hand at sell price',
        },
  ]

  const ledgerPart = parts.find((part) => part.sku === ledgerSku) ?? null
  const openLedger = useCallback((part: Part) => setLedgerSku(part.sku), [])

  const body = isError ? (
    <Section title={t('Inventory Summary')}>
      <ErrorState
        title={t("Couldn't load the parts list")}
        description={t('The request failed. Nothing has been changed — retry, or check the service status if this keeps happening.')}
        onRetry={() => void refetch()}
      />
    </Section>
  ) : tab === 'branches' ? (
    <BranchStockTab
      api={branchStock}
      movements={movements}
      unavailable={unavailable ?? movementUnavailableReason()}
      mayEdit={mayEdit}
    />
  ) : tab === 'alerts' ? (
    <AlertsTab
      parts={lowStock}
      loading={isLoading}
      mayEdit={mayEdit}
      onReceive={openLedger}
    />
  ) : tab === 'reorder' ? (
    <AutoReorderTab candidates={lowStock.length} />
  ) : tab === 'transfers' ? (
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
  ) : tab === 'pricing' ? (
    <PricingTab
      parts={searched}
      loading={isLoading}
      hidePrice={hidePrice}
      hideCost={hideCost}
      query={query}
      onQuery={setQuery}
    />
  ) : tab === 'audit' ? (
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
    <OverviewTab
      parts={searched}
      loading={isLoading}
      hidePrice={hidePrice}
      query={query}
      onQuery={setQuery}
      onOpen={openLedger}
    />
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Package" title={t('Inventory & Parts')} />
        <TabBar tabs={TABS} value={tab} onChange={setTab} />
        <StatRow stats={stats} />
        <div role="tabpanel" tabIndex={0}
          aria-label={t(TABS.find((entry) => entry.id === tab)?.label ?? 'Overview')}
          className="flex flex-col gap-4 focus-visible:outline-none">
          {body}
        </div>
        {creating ? <AddPartModal onClose={() => setCreating(false)} /> : null}
        {ledgerPart ? (
          <PartLedgerModal part={ledgerPart} api={movements} unavailable={unavailable}
            mayEdit={mayEdit} onClose={() => setLedgerSku(null)} />
        ) : null}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Package"
        title={t('Inventory & Parts Management')}
        subtitle={t('Advanced inventory control with stock alerts, auto-reordering, and multi-location transfers')}
        actions={
          mayCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Part')}
            </Button>
          ) : undefined
        }
      />

      <BranchScope branchId={user?.branchId ?? null} />
      <TabBar tabs={TABS} value={tab} onChange={setTab} />
      <StatRow stats={stats} />

      {mayEdit ? null : (
        <ReadOnlyNotice
          message={t('Read-only — your role can view stock but not record movements.')}
        />
      )}

      {/* The tab bar is a `tablist` whose panel is rendered here, so the panel
          says what it is and can be reached with a keyboard rather than being
          an anonymous region that follows a set of buttons. */}
      <div
        role="tabpanel"
        tabIndex={0}
        aria-label={t(TABS.find((entry) => entry.id === tab)?.label ?? 'Overview')}
        className="flex flex-col gap-6 focus-visible:outline-none"
      >
        {body}
      </div>

      {creating ? <AddPartModal onClose={() => setCreating(false)} /> : null}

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
}

/** Which stock these numbers are.
 *
 *  The design puts a branch dropdown here. It cannot be one: reads are scoped
 *  by row-level security to the branch in the caller's token, so a client-side
 *  picker could only ever re-label the same rows — and the three branch names
 *  the prototype offered exist nowhere in the system. Nothing lists branches
 *  either: `branches` is a table with no collection and no endpoint. So this
 *  states the scope instead of pretending to change it. */
function BranchScope({ branchId }: { branchId: string | null }) {
  const { t } = usePreferences()
  return (
    <p className="flex flex-wrap items-center gap-2 rounded border border-border bg-inset px-3 py-2 text-[13px] text-body">
      <Icon name="Warehouse" size={15} className="flex-shrink-0 text-muted" />
      {branchId ? (
        <>
          {t('Stock for the branch this session belongs to.')}
          <span dir="ltr" className="font-mono text-xs text-muted">
            {branchId}
          </span>
        </>
      ) : (
        t('Stock for the branch this session belongs to. The server decides which — it is not chosen here.')
      )}
    </p>
  )
}
