// Design: project/workshop-flow/PartDetail.dc.html (desktop), project/workshop-flow/PartDetail.Mobile.dc.html (phone)
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BackLink } from '@/components/ui/BackLink'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import {
  partRequestsApi,
  procurementInsights,
  type PartRequestsApi,
  type PartRequest,
  type ProcurementInsightsApi,
  type PurchaseOrderRow,
  type ReorderStanding,
} from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useRecord } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { type Part, partRef, reservedOf, costHalalasOf, priceHalalasOf } from '../feature/inventory/part-row'
import {
  type BranchStockApi,
  type MovementApi,
  httpBranchStockApi,
  httpMovementApi,
  movementUnavailableReason,
} from '../feature/inventory/transport'
import { type MovementRow, runningBalances } from '../feature/inventory/ledger'
import { TYPE_LABEL } from '../feature/inventory/ledger-views'
import { PartLedgerModal } from '../feature/inventory/part-modals'
import { StockBadge } from '../feature/inventory/bits'
import { procurementApi, type ProcurementApi } from '../network/Procurement'

/** How many recent purchase orders are read for the supplier list. Each order
 *  costs one `/lines` request, so the window is bounded and the card says how
 *  far back it looked. */
export const SUPPLIER_ORDER_WINDOW = 12

/** One supplier this part has been bought from, read off purchase-order lines. */
export interface PartSupplier {
  supplierName: string
  orders: number
  lastUnitPriceHalalas: number
  lastOrderCode: string
  lastOrderedAt: string | null
}

/** Suppliers of `sku`, newest first, from the lines of the given orders.
 *
 *  `orders` and `linesByOrder` share an index. The last price is the line on
 *  the most recent order — the price this workshop is paying now, not an
 *  average nobody was charged. */
export function suppliersFromLines(
  sku: string,
  orders: readonly PurchaseOrderRow[],
  linesByOrder: readonly (readonly { partSku: string | null; unitPriceHalalas: number }[])[],
): PartSupplier[] {
  const wanted = sku.toUpperCase()
  const bySupplier = new Map<string, PartSupplier>()
  orders.forEach((order, index) => {
    const hit = (linesByOrder[index] ?? []).find((line) => line.partSku?.toUpperCase() === wanted)
    if (!hit) return
    const existing = bySupplier.get(order.supplierName)
    if (existing) {
      existing.orders += 1
      return
    }
    bySupplier.set(order.supplierName, {
      supplierName: order.supplierName,
      orders: 1,
      lastUnitPriceHalalas: hit.unitPriceHalalas,
      lastOrderCode: order.code,
      lastOrderedAt: order.orderedAt,
    })
  })
  return [...bySupplier.values()]
}

const orderedAtOf = (order: PurchaseOrderRow) => order.orderedAt ?? order.approvedAt ?? ''

const STANDING_TONE: Record<ReorderStanding, StatusTone> = {
  due: 'attention',
  covered: 'progress',
  not_due: 'neutral',
  paused: 'neutral',
}
const STANDING_LABEL: Record<ReorderStanding, string> = {
  due: 'Reorder due',
  covered: 'Covered by an open requisition',
  not_due: 'Not due',
  paused: 'Paused',
}

const dateOnly = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '—')

/** تفاصيل القطعة · Part detail — `PartDetail.dc.html`.
 *
 *  One part, addressed by SKU or ULID (`GET /inventory/:id`): on hand,
 *  reserved and available; the quantity on each branch's shelf
 *  (`GET /inventory/branch-stock`); every movement with the balance it left
 *  (`GET /inventory/:id/movements`); the reorder rule and its standing
 *  (`GET /procurement/reorder/status`); the customer warranties recorded
 *  against it; and the suppliers it has been bought from, read off recent
 *  purchase-order lines.
 *
 *  Every figure is the server's. A source this build cannot reach says so in
 *  its own card rather than showing a zero. Stock changes only through
 *  `POST /inventory/:id/movement` — the one orange action opens that form.
 *
 *  The transports are injected only by tests. */
export function PartDetail({
  movements: injectedMovements,
  branchStock: injectedBranchStock,
  insights: injectedInsights,
  procurement: injectedProcurement,
  partRequests: injectedRequests,
}: {
  movements?: MovementApi | null
  branchStock?: BranchStockApi | null
  insights?: ProcurementInsightsApi | null
  procurement?: ProcurementApi | null
  partRequests?: PartRequestsApi | null
} = {}) {
  const { t } = usePreferences()
  const { can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const { id = '' } = useParams()
  const client = useQueryClient()
  const movements = useMemo(
    () => (injectedMovements === undefined ? httpMovementApi() : injectedMovements),
    [injectedMovements],
  )
  const branchStock = useMemo(
    () => (injectedBranchStock === undefined ? httpBranchStockApi() : injectedBranchStock),
    [injectedBranchStock],
  )
  const insights = injectedInsights === undefined ? procurementInsights : injectedInsights
  const procurement = injectedProcurement === undefined ? procurementApi() : injectedProcurement
  const requestsApi = injectedRequests === undefined ? partRequestsApi : injectedRequests

  const record = useRecord('parts', id, { naturalKey: (row) => row.sku })
  const part = record.data
  const [adjusting, setAdjusting] = useState(false)
  const mayEdit = can('inventory', 'e')
  useMobileAppBar({ title: part?.name ?? t('Part detail') })
  const sku = part?.sku ?? ''
  const waitingQuery = useQuery({
    queryKey: ['part-requests', 'open'],
    queryFn: () => requestsApi!.list(),
    enabled: Boolean(requestsApi && sku),
  })
  const waiting = (waitingQuery.data?.rows ?? []).filter(
    (row) =>
      (row.status === 'requested' || row.status === 'approved') && row.partSku?.toUpperCase() === sku.toUpperCase(),
  )
  const availabilityQuery = useQuery({
    queryKey: ['part-detail-availability', sku],
    queryFn: () => insights!.availability({ q: sku, pageSize: 25 }),
    enabled: Boolean(insights && sku),
  })
  const onOrder = availabilityQuery.data?.onOrderTracked
    ? (availabilityQuery.data.rows.find((row) => row.sku === sku)?.onOrderQty ?? 0)
    : null

  const back = isMobile ? null : <BackLink to="/inventory" label="Back to Inventory" />

  if (record.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        {back}
        <PageHeader title="Part detail" titleEn="Part detail" />
        <Card>
          <Loading label="Loading the part" />
        </Card>
      </div>
    )
  }
  if (record.isError) {
    return (
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        {back}
        <PageHeader title="Part detail" titleEn="Part detail" />
        <Card padded>
          <ErrorState title={t("Couldn't load the part")} onRetry={record.refetch} />
        </Card>
      </div>
    )
  }
  if (!part) {
    return (
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
        {back}
        <PageHeader title="Part detail" titleEn="Part detail" />
        <Card padded>
          <EmptyState icon="Package" title="Part not found" description="No part with this SKU is visible to you." />
        </Card>
      </div>
    )
  }

  const reserved = reservedOf(part)
  const low = part.stock <= part.reorder
  const cost = fieldHidden('Part cost / margin') ? null : costHalalasOf(part)
  const price = priceHalalasOf(part)
  const blockedReason = !movements
    ? movementUnavailableReason()
    : !mayEdit
      ? t('Read-only — your role can view stock but not record movements.')
      : null

  // The design's one orange action: ask the parts network for this part.
  const primary = can('network', 'c') ? (
    <Link
      to="/parts-network/send-request"
      className={
        'inline-flex items-center justify-center gap-2 rounded-md bg-salis-orange px-5 font-semibold text-on-orange no-underline ' +
        'hover:brightness-[.96] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ' +
        (isMobile ? 'h-13 flex-1 text-[15px]' : 'h-11 text-[14px]')
      }
    >
      <Icon name="Truck" size={16} />
      <Bilingual en="Source this part" inline subClassName="text-on-orange" />
    </Link>
  ) : null
  const adjust = (
    <Button variant="secondary" disabled={Boolean(blockedReason)} onClick={() => setAdjusting(true)}>
      <Icon name="ArrowLeftRight" size={16} />
      <Bilingual en="Adjust stock" inline />
    </Button>
  )

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6">
      {back}
      <PageHeader
        title={part.name}
        titleEn="Part detail"
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <MonoId id={part.sku} />
            <StockBadge part={part} />
            {part.zoneCode ? (
              <StatusChip tone="neutral">
                {t('Zone')} <span dir="ltr" className="font-mono">{part.zoneCode}</span>
              </StatusChip>
            ) : null}
          </span>
        }
        compact={isMobile}
        primaryAction={isMobile ? undefined : primary ?? undefined}
        secondaryActions={adjust}
      />
      {blockedReason ? <ReadOnlyNotice message={blockedReason} /> : null}

      <div className="grid grid-cols-2 gap-3 desktop:grid-cols-6">
        <KpiCard
          label={t('On hand')}
          labelEn="On hand"
          value={part.stock}
          context={reserved === null ? t('Across every branch') : `${reserved} ${t('reserved')}`}
        />
        <KpiCard
          label={t('Needed by jobs')}
          labelEn="Needed by jobs"
          value={requestsApi && !waitingQuery.isError ? waiting.reduce((sum, row) => sum + row.qty, 0) : '—'}
          tone={waiting.length ? 'attention' : 'default'}
          context={requestsApi ? t('Open technician part requests') : t('Read from the live API; not available in this build')}
        />
        <KpiCard
          label={t('On order')}
          labelEn="On order"
          value={onOrder === null ? '—' : onOrder}
          context={insights ? t('On open purchase orders') : t('Read from the live API; not available in this build')}
        />
        <KpiCard
          label={t('Reorder at')}
          labelEn="Reorder at"
          value={part.reorder}
          tone={low ? 'attention' : 'default'}
          context={low ? t('At or below the reorder point') : t('Above the reorder point')}
        />
        <KpiCard
          label={t('Last cost')}
          labelEn="Last cost"
          value={cost === null ? '—' : <Money halalas={cost} bare />}
          context={cost === null ? t('Not shown for your role or not recorded') : 'SAR'}
        />
        <KpiCard
          label={t('Sell price')}
          labelEn="Sell price"
          value={<Money halalas={price} bare />}
          context={
            cost !== null && price > 0 ? `${t('margin')} ${Math.round(((price - cost) * 100) / price)}%` : 'SAR'
          }
        />
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <BranchStockCard part={part} api={branchStock} />
          <MovementsCard part={part} api={movements} />
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <JobsWaitingCard rows={waiting} live={Boolean(requestsApi)} failed={waitingQuery.isError} onRetry={() => void waitingQuery.refetch()} />
          <ReorderCard part={part} insights={insights} />
          <WarrantyCard part={part} />
          <SuppliersCard part={part} api={procurement} />
        </aside>
      </div>

      {isMobile && primary ? (
        <BottomActionBar
          secondary={{ label: t('Adjust stock'), icon: 'ArrowLeftRight', onClick: () => setAdjusting(true), disabled: Boolean(blockedReason) }}
        >
          {primary}
        </BottomActionBar>
      ) : null}

      {adjusting ? (
        <PartLedgerModal
          part={part}
          api={movements}
          unavailable={movements ? null : movementUnavailableReason()}
          mayEdit={mayEdit}
          onClose={() => {
            setAdjusting(false)
            void record.refetch()
            void client.invalidateQueries({ queryKey: ['part-detail-movements', partRef(part)] })
            void client.invalidateQueries({ queryKey: ['part-detail-branch-stock', part.sku] })
          }}
        />
      ) : null}
    </div>
  )
}

/** A section card with a bilingual h2. */
function Section({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon={icon} title={<Bilingual en={title} inline />} />
      {children}
    </Card>
  )
}

function Unavailable({ message }: { message: string }) {
  const { t } = usePreferences()
  return <p className="m-0 text-sm text-muted">{t(message)}</p>
}

/* ═════════════════════════════════════════════════════════ stock per branch */

function BranchStockCard({ part, api }: { part: Part; api: BranchStockApi | null }) {
  const { t, rtl } = usePreferences()
  const query = useQuery({
    queryKey: ['part-detail-branch-stock', part.sku],
    queryFn: () => api!.list({ q: part.sku, limit: 25 }),
    enabled: Boolean(api),
  })
  const row = query.data?.rows.find((entry) => entry.sku === part.sku || entry.partId === part._id)
  const branches = query.data?.branches ?? []
  const rows = row
    ? [
        ...branches.map((branch) => ({
          key: branch.id,
          name: rtl && branch.nameAr ? branch.nameAr : branch.name,
          isMain: branch.isMain,
          qty: row.byBranch[branch.id] ?? 0,
        })),
        ...(row.unallocated !== 0
          ? [{ key: 'unallocated', name: t('Not yet on a branch shelf'), isMain: false, qty: row.unallocated }]
          : []),
      ]
    : []

  type BranchLine = (typeof rows)[number]
  const columns: Column<BranchLine>[] = [
    {
      header: 'Branch',
      cell: (line) => (
        <span className="inline-flex items-center gap-2">
          <span className="font-semibold text-heading">{line.name}</span>
          {line.isMain ? <StatusChip tone="neutral">{t('Main')}</StatusChip> : null}
        </span>
      ),
    },
    { header: 'On hand', align: 'end', cell: (line) => <span dir="ltr" className="font-mono">{line.qty}</span> },
  ]

  return (
    <Section icon="Warehouse" title="Stock by branch">
      {!api ? (
        <Unavailable message="Branch stock is read from the live API; this build is reading design fixtures." />
      ) : query.isError ? (
        <ErrorState title={t("Couldn't load branch stock")} onRetry={() => void query.refetch()} />
      ) : (
        <DataTable
          caption="Stock on each branch shelf"
          columns={columns}
          rows={rows}
          rowKey={(line) => line.key}
          loading={query.isLoading}
          empty={<EmptyState icon="Warehouse" title="No branch stock recorded" description="This part is not on any branch shelf yet." />}
          mobileCard={(line) => <MobileCardRow label={line.name}>{<span dir="ltr" className="font-mono">{line.qty}</span>}</MobileCardRow>}
        />
      )}
    </Section>
  )
}

/* ═════════════════════════════════════════════════════════════════ movements */

function MovementsCard({ part, api }: { part: Part; api: MovementApi | null }) {
  const { t } = usePreferences()
  const query = useQuery({
    queryKey: ['part-detail-movements', partRef(part)],
    queryFn: () => api!.list(partRef(part)),
    enabled: Boolean(api),
  })
  const rows = query.data ?? []
  const balances = runningBalances(part.stock, rows)
  // Newest first on screen; the balance stays the one each row left behind.
  const shown = rows.map((row, index) => ({ row, balance: balances[index] ?? 0 })).reverse()
  type Line = (typeof shown)[number]

  const columns: Column<Line>[] = [
    { header: 'Date', cell: ({ row }) => <span dir="ltr" className="font-mono text-[13px]">{dateOnly(row.createdAt)}</span> },
    {
      header: 'Movement',
      cell: ({ row }) => <StatusChip tone={row.delta < 0 ? 'neutral' : 'progress'}>{t(TYPE_LABEL[row.type] ?? row.type)}</StatusChip>,
    },
    {
      header: 'Qty',
      align: 'end',
      cell: ({ row }) => (
        <span dir="ltr" className="font-mono font-semibold">
          {row.delta > 0 ? `+${row.delta}` : row.delta}
        </span>
      ),
    },
    { header: 'Reference', cell: ({ row }) => (row.ref ? <MonoId id={row.ref} /> : '—') },
    { header: 'Balance', align: 'end', cell: ({ balance }) => <span dir="ltr" className="font-mono">{balance}</span> },
  ]

  return (
    <Section icon="History" title="Stock movements">
      {!api ? (
        <Unavailable message="Stock movements need the API. This build is reading design fixtures, which hold no ledger and refuse writes." />
      ) : query.isError ? (
        <ErrorState title={t("Couldn't load the movements")} onRetry={() => void query.refetch()} />
      ) : (
        <DataTable
          caption="Stock movements for this part"
          columns={columns}
          rows={shown}
          rowKey={({ row }) => row.id}
          loading={query.isLoading}
          minWidth={560}
          empty={<EmptyState icon="History" title="No movements recorded" description="Nothing has moved this part's stock since it was opened." />}
          mobileCard={({ row, balance }: { row: MovementRow; balance: number }) => (
            <>
              <MobileCardHeader title={t(TYPE_LABEL[row.type] ?? row.type)} trailing={<span dir="ltr" className="font-mono font-semibold">{row.delta > 0 ? `+${row.delta}` : row.delta}</span>} />
              <MobileCardRow label="Date">
                <span dir="ltr" className="font-mono">{dateOnly(row.createdAt)}</span>
              </MobileCardRow>
              <MobileCardRow label="Balance">
                <span dir="ltr" className="font-mono">{balance}</span>
              </MobileCardRow>
            </>
          )}
        />
      )}
    </Section>
  )
}

/* ═══════════════════════════════════════════════════════════════ jobs waiting */

function JobsWaitingCard({
  rows,
  live,
  failed,
  onRetry,
}: {
  rows: readonly PartRequest[]
  live: boolean
  failed: boolean
  onRetry: () => void
}) {
  const { t } = usePreferences()
  return (
    <Section icon="Wrench" title="Jobs waiting">
      {!live ? (
        <Unavailable message="Part requests need a live server" />
      ) : failed ? (
        <ErrorState title={t("Couldn't load the part requests")} onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No job card is waiting on this part.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="flex min-w-0 flex-col">
                <MonoId id={row.jobCode} to={`/job-card-detail?id=${encodeURIComponent(row.jobCode)}`} />
                <span className="truncate text-xs text-muted">
                  {[row.technicianName, row.vehicle].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span dir="ltr" className="font-mono font-semibold text-heading">×{row.qty}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/* ═══════════════════════════════════════════════════════════════ reorder rule */

function ReorderCard({ part, insights }: { part: Part; insights: ProcurementInsightsApi | null }) {
  const { t } = usePreferences()
  const query = useQuery({
    queryKey: ['procurement-reorder-status'],
    queryFn: () => insights!.reorderStatus(),
    enabled: Boolean(insights),
  })
  const rule = query.data?.rows.find((row) => row.partId === part._id || row.partSku === part.sku)

  return (
    <Section icon="RefreshCw" title="Reorder rule">
      {!insights ? (
        <Unavailable message="Reorder rules are read from the live API; this build is reading design fixtures." />
      ) : query.isError ? (
        <ErrorState title={t("Couldn't load the reorder rule")} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <Loading inline />
      ) : rule ? (
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Fact label="Standing">
            <StatusChip tone={STANDING_TONE[rule.standing]}>{t(STANDING_LABEL[rule.standing])}</StatusChip>
          </Fact>
          <Fact label="Reorder point">
            <span dir="ltr" className="font-mono">{rule.reorderPoint}</span>
          </Fact>
          <Fact label="Reorder quantity">
            <span dir="ltr" className="font-mono">{rule.reorderQty}</span>
          </Fact>
          <Fact label="Preferred supplier">{rule.preferredSupplierName ?? t('None set')}</Fact>
          {rule.lastRequisitionCode ? (
            <Fact label="Last requisition">
              <MonoId id={rule.lastRequisitionCode} />
            </Fact>
          ) : null}
          <Fact label="Lead time">
            {query.data?.leadTime.days == null ? t('Not configured') : `${query.data.leadTime.days} ${t('days')}`}
          </Fact>
        </dl>
      ) : (
        <p className="m-0 text-sm text-muted">
          {t('No reorder rule for this part. The part reorders at its own reorder point:')}{' '}
          <span dir="ltr" className="font-mono font-semibold text-heading">{part.reorder}</span>
        </p>
      )}
    </Section>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt>
        <Bilingual en={label} size="sm" className="text-muted" />
      </dt>
      <dd className="m-0 min-w-0 font-semibold text-heading">{children}</dd>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════ warranty */

function WarrantyCard({ part }: { part: Part }) {
  const { t } = usePreferences()
  const query = useCollection('partWarranties', { q: part.sku, pageSize: MAX_PAGE_SIZE })
  const today = new Date().toISOString().slice(0, 10)
  const rows = (query.data ?? []).filter(
    (row) => (part._id && row.partId === part._id) || row.partNumber.toUpperCase() === part.sku.toUpperCase(),
  )
  const active = rows.filter((row) => row.warrantyEnd >= today)

  return (
    <Section icon="ShieldCheck" title="Warranty">
      {query.isError ? (
        <ErrorState title={t("Couldn't load the warranties")} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <Loading inline />
      ) : rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No customer warranties have been recorded against this part.')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-body">
            <span dir="ltr" className="font-mono font-semibold text-heading">{active.length}</span>{' '}
            {t('under warranty now, of')}{' '}
            <span dir="ltr" className="font-mono">{rows.length}</span> {t('fitted')}
          </p>
          <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
            {rows.slice(0, 5).map((row) => (
              <li key={row._id ?? `${row.jobCardCode}-${row.warrantyEnd}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="flex min-w-0 flex-col">
                  <MonoId id={row.jobCardCode} to={`/job-card-detail?id=${encodeURIComponent(row.jobCardCode)}`} />
                  <span className="truncate text-xs text-muted">{row.vehicleLabel}</span>
                </span>
                <StatusChip tone={row.warrantyEnd >= today ? 'progress' : 'neutral'}>
                  {t('Until')} <span dir="ltr">{row.warrantyEnd}</span>
                </StatusChip>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}

/* ═══════════════════════════════════════════════════════════════════ suppliers */

function SuppliersCard({ part, api }: { part: Part; api: ProcurementApi | null }) {
  const { t } = usePreferences()
  // The purchase price is hidden from the roles FIELD_RULES names; the
  // supplier list stays, its price column does not.
  const hidePrice = useSession().fieldHidden('Supplier purchase price')
  const query = useQuery({
    queryKey: ['part-detail-suppliers', part.sku],
    enabled: Boolean(api),
    queryFn: async () => {
      const orders = (await api!.listPurchaseOrders())
        .filter((order) => order.status !== 'draft')
        .slice()
        .sort((a, b) => orderedAtOf(b).localeCompare(orderedAtOf(a)))
        .slice(0, SUPPLIER_ORDER_WINDOW)
      const lines = await Promise.all(orders.map((order) => api!.purchaseOrderLines(order.id)))
      return suppliersFromLines(part.sku, orders, lines)
    },
  })

  return (
    <Section icon="Truck" title="Suppliers">
      {!api ? (
        <Unavailable message="Suppliers are read from purchase orders on the live API; this build is reading design fixtures." />
      ) : query.isError ? (
        <ErrorState title={t("Couldn't load the suppliers")} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <Loading inline />
      ) : (query.data ?? []).length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('Not on any of the recent purchase orders.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
          {(query.data ?? []).map((supplier) => (
            <li key={supplier.supplierName} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold text-heading">{supplier.supplierName}</span>
                <span className="text-xs text-muted">
                  <MonoId id={supplier.lastOrderCode} className="text-xs" /> · {dateOnly(supplier.lastOrderedAt)} ·{' '}
                  <span dir="ltr" className="font-mono">{supplier.orders}</span> {t('orders')}
                </span>
              </span>
              {hidePrice ? null : (
                <Money halalas={supplier.lastUnitPriceHalalas} className="text-sm font-semibold text-heading" />
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 text-xs text-muted">
        {t('From the most recent purchase orders:')} <span dir="ltr" className="font-mono">{SUPPLIER_ORDER_WINDOW}</span>
      </p>
    </Section>
  )
}
