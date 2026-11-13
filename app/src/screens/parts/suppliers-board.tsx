// Design: project/workshop-flow/Suppliers.dc.html (and .Mobile)
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ROLE_META } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { MonoId } from '@/components/ui/MonoId'
import { formatSar } from '@/components/ui/Money'
import { StatusChip } from '@/components/ui/StatusChip'
import { payablesApi, procurementInsights, type PayablesSummary, type ProcurementSummary } from '@/data/repository'
import { queryKeys, type RowOf } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { procurementApi } from '@/screens/network/procurement/transport'
import { SupplierModal } from '@/screens/network/purchase-order/modals'
import { SupplierFacts } from './supplier-facts'

export type Supplier = RowOf<'suppliers'>

export const LIST_ROUTE = '/suppliers'

const NUMBER = new Intl.NumberFormat('en-US')

/** The key a supplier is matched to the report by: the ULID the server
 *  groups purchase orders on. A fixture row carries none and matches nothing. */
export const supplierKey = (supplier: Supplier): string => supplier._id ?? supplier.id

/* ─────────────────────────────────────────────────────────── the reads */

interface SupplierPerformance {
  /** Committed purchase orders approved this calendar year (UTC), and their
   *  VAT-inclusive total — the server's `bySupplier`. */
  orders: number
  totalHalalas: number
  /** Ordered → received, on orders received this year; null with no sample. */
  avgLeadMinutes: number | null
  leadSamples: number
}

interface SupplierInsights {
  /** The procurement summary, when this build and this role can read it. */
  performance: {
    readable: boolean
    isLoading: boolean
    isError: boolean
    avgLeadMinutes: number | null
    bySupplier: ReadonlyMap<string, SupplierPerformance>
  }
  /** Accounts-payable figures, for a role that holds `accounting:v`. */
  payables: { readable: boolean; isLoading: boolean; isError: boolean; data: PayablesSummary | undefined }
  /** `Supplier purchase price` is a redacted field for some roles. */
  spendHidden: boolean
}

/** Everything the board's figures and scorecard can honestly hold, read from
 *  the server's own aggregates — never a sum of the page on screen:
 *
 *  - `GET /procurement/reports/summary?from=<1 Jan>`: committed orders and
 *    spend per supplier this year, and ordered → received lead time per
 *    supplier and overall. Staff only (the server refuses a supplier or
 *    customer session outright), `procurement:v`, live only.
 *  - `GET /accounting/payables/summary`: open bills, their balance and the
 *    overdue part. `accounting:v`, live only.
 *
 *  Year to date rather than the board's "last 6 months": the report filters
 *  on a date range and this is the window the scorecard's «this year» column
 *  names, so one range serves both. */
export function useSupplierInsights(): SupplierInsights {
  const { role, can, fieldHidden } = useSession()
  const scope = ROLE_META[role]?.scope
  const staff = scope !== undefined && scope !== 'external' && scope !== 'self'
  const performanceReadable = procurementInsights !== null && staff && can('procurement', 'v')
  const payablesReadable = payablesApi !== null && can('accounting', 'v')
  const from = `${new Date().getUTCFullYear()}-01-01`

  const summary = useQuery<ProcurementSummary>({
    queryKey: ['procurement', 'summary', from, ''],
    queryFn: () => procurementInsights!.summary({ from }),
    enabled: performanceReadable,
  })
  const payables = useQuery<PayablesSummary>({
    /* Shared with Accounts Payable, so a bill paid there refreshes here. */
    queryKey: ['payables-summary'],
    queryFn: () => payablesApi!.summary(),
    enabled: payablesReadable,
  })

  const bySupplier = performanceBySupplier(summary.data)

  return {
    performance: {
      readable: performanceReadable,
      isLoading: summary.isLoading,
      isError: summary.isError,
      avgLeadMinutes: summary.data?.leadTime.avgMinutes ?? null,
      bySupplier,
    },
    payables: { readable: payablesReadable, isLoading: payables.isLoading, isError: payables.isError, data: payables.data },
    spendHidden: fieldHidden('Supplier purchase price'),
  }
}

/** The report's rows folded onto one entry per supplier id. The server groups
 *  on `(supplier_id, supplier_name)`, so a supplier renamed during the year
 *  arrives as several rows with one id: their orders and spend are summed and
 *  their lead times averaged by sample count. */
export function performanceBySupplier(
  summary: Pick<ProcurementSummary, 'bySupplier' | 'leadTime'> | undefined,
): Map<string, SupplierPerformance> {
  const bySupplier = new Map<string, SupplierPerformance>()
  const entry = (id: string) => {
    const found = bySupplier.get(id)
    if (found) return found
    const fresh: SupplierPerformance = { orders: 0, totalHalalas: 0, avgLeadMinutes: null, leadSamples: 0 }
    bySupplier.set(id, fresh)
    return fresh
  }
  for (const row of summary?.bySupplier ?? []) {
    if (!row.supplierId) continue
    const into = entry(row.supplierId)
    into.orders += row.orders
    into.totalHalalas += row.totalHalalas
  }
  const leadWeighted = new Map<string, number>()
  for (const row of summary?.leadTime.bySupplier ?? []) {
    if (!row.supplierId || row.samples <= 0) continue
    const into = entry(row.supplierId)
    into.leadSamples += row.samples
    leadWeighted.set(row.supplierId, (leadWeighted.get(row.supplierId) ?? 0) + row.avgMinutes * row.samples)
  }
  for (const [id, weighted] of leadWeighted) {
    const into = bySupplier.get(id)!
    into.avgLeadMinutes = Math.round(weighted / into.leadSamples)
  }
  return bySupplier
}

/** Minutes as days to one decimal, the board's «1.4 days». */
function leadDays(minutes: number | null): string | null {
  return minutes === null ? null : (minutes / 1440).toFixed(1)
}

/* ─────────────────────────────────────────────────────── a new supplier */

/** The board's orange «New supplier»: the purchase order screen's own
 *  supplier form (`SupplierModal`, `POST /procurement/suppliers`). Live only,
 *  and only for `procurement:c` — on a fixture build there is no server to
 *  write to, so no button is offered rather than one that cannot save.
 *  `button` is null when the action is not available. */
export function useNewSupplier(onCreated: (supplierId: string) => void): {
  button: (size: 'md' | 'lg') => ReactNode
  modal: ReactNode
} {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const api = procurementApi()
  const may = can('procurement', 'c') && api !== null
  return {
    button: (size) =>
      may ? (
        <Button size={size} className={size === 'lg' ? 'w-full' : undefined} onClick={() => setOpen(true)}>
          <Icon name="Plus" size={14} />
          {t('New supplier')}
        </Button>
      ) : null,
    modal:
      open && api ? (
        <SupplierModal
          api={api}
          onClose={() => setOpen(false)}
          onCreated={(created) => {
            setOpen(false)
            onCreated(created)
            void client.invalidateQueries({ queryKey: queryKeys.all('suppliers') })
          }}
        />
      ) : null,
  }
}

/* ─────────────────────────────────────────────────────────── the figures */

/** The board's four figures, each shown only where its source is readable:
 *  active suppliers (with the inactive count), payables (open bills), average
 *  lead time (ordered → received) and overdue bills, the orange tile. A
 *  figure nothing can serve is left out rather than drawn as zero. */
export function SupplierFigures({
  active,
  inactive,
  insights,
  className,
}: {
  active: string
  inactive: string
  insights: SupplierInsights
  className?: string
}) {
  const { t } = usePreferences()
  const { payables, performance } = insights
  const pending = (q: { isLoading: boolean; isError: boolean }) => (q.isError ? '—' : '…')
  const overdueCount = payables.data
    ? payables.data.buckets.filter((b) => b.bucket !== 'current').reduce((sum, b) => sum + b.count, 0)
    : null
  const days = leadDays(performance.avgLeadMinutes)

  return (
    <KpiGrid label="Key figures" className={className}>
      <KpiCard
        label={t('Active Suppliers')}
        labelEn="Active Suppliers"
        icon="Building2"
        value={active}
        context={
          <>
            <span dir="ltr" className="font-mono">
              {inactive}
            </span>{' '}
            {t('Inactive')}
          </>
        }
      />
      {payables.readable ? (
        <KpiCard
          label={t('Payables')}
          labelEn="Payables"
          icon="Wallet"
          value={payables.data ? formatSar(payables.data.outstandingHalalas / 100, { bare: true }) : pending(payables)}
          context={
            payables.isError ? (
              t('Payables could not be loaded')
            ) : payables.data ? (
              <>
                <span dir="ltr" className="font-mono">
                  {NUMBER.format(payables.data.openCount)}
                </span>{' '}
                {t('open bills')}
              </>
            ) : null
          }
        />
      ) : null}
      {performance.readable ? (
        <KpiCard
          label={t('Avg Lead Time')}
          labelEn="Avg Lead Time"
          icon="Timer"
          value={performance.isLoading || performance.isError ? pending(performance) : days === null ? '—' : `${days} ${t('days')}`}
          context={performance.isError ? t('Supplier performance could not be loaded') : t('From purchase order to receipt, this year')}
        />
      ) : null}
      {payables.readable ? (
        <KpiCard
          label={t('Overdue bills')}
          labelEn="Overdue bills"
          icon="AlertTriangle"
          tone="attention"
          value={payables.data ? formatSar(payables.data.overdueHalalas / 100, { bare: true }) : pending(payables)}
          context={
            overdueCount === null ? null : (
              <>
                <span dir="ltr" className="font-mono">
                  {NUMBER.format(overdueCount)}
                </span>{' '}
                {t('bills past due')}
              </>
            )
          }
        />
      ) : null}
    </KpiGrid>
  )
}

/* ─────────────────────────────────────────────────────────── the scorecard */

function SupplierStatusChip({ supplier }: { supplier: Supplier }) {
  const { t } = usePreferences()
  return (
    <StatusChip tone={supplier.status === 'active' ? 'progress' : 'neutral'}>
      {t(supplier.status === 'active' ? 'Active' : 'Inactive')}
    </StatusChip>
  )
}

/** The name in the reader's language, with the other one beside it when the
 *  directory holds both. */
function supplierNames(supplier: Supplier, rtl: boolean): { primary: string; secondary: string | null } {
  const ar = supplier.nameAr?.trim() || null
  if (!ar || ar === supplier.name) return { primary: supplier.name, secondary: null }
  return rtl ? { primary: ar, secondary: supplier.name } : { primary: supplier.name, secondary: ar }
}

/** One figure of the scorecard, or what stands in for it: «…» while the
 *  report loads, «—» when it failed or the supplier has no sample. */
function perfCell(insights: SupplierInsights, value: string | null): string {
  if (insights.performance.isLoading) return '…'
  return value ?? '—'
}

function performanceOf(insights: SupplierInsights, supplier: Supplier): SupplierPerformance | undefined {
  return insights.performance.bySupplier.get(supplierKey(supplier))
}

const ROW_GRID_DESKTOP = 'grid-cols-[minmax(200px,2fr)_0.8fr_0.6fr_1fr_auto]'
const ROW_GRID_DESKTOP_NO_PERF = 'grid-cols-[minmax(200px,1fr)_auto]'

/** The scorecard's column heads. Without the report, only the name and status
 *  columns are drawn. */
export function ScorecardHead({ insights }: { insights: SupplierInsights }) {
  const { t } = usePreferences()
  const perf = insights.performance.readable
  return (
    <div
      aria-hidden
      className={cn('grid gap-2.5 px-2.5 text-xs font-semibold text-muted', perf ? ROW_GRID_DESKTOP : ROW_GRID_DESKTOP_NO_PERF)}
    >
      <span>{t('Supplier')}</span>
      {perf ? (
        <>
          <span className="text-end">{t('Avg Lead Time')}</span>
          <span className="text-end">{t('Orders')}</span>
          <span className="text-end">{insights.spendHidden ? null : t('Purchases this year')}</span>
        </>
      ) : null}
      <span>{t('Status')}</span>
    </div>
  )
}

/** One scorecard row: a button that selects the supplier into the detail
 *  panel (`aria-pressed`). The phone row is the name and the status only, as
 *  the phone board draws it. */
export function ScorecardRow({
  supplier,
  insights,
  selected,
  onSelect,
  phone = false,
}: {
  supplier: Supplier
  insights: SupplierInsights
  selected: boolean
  onSelect: () => void
  phone?: boolean
}) {
  const { t, rtl } = usePreferences()
  const names = supplierNames(supplier, rtl)
  const perf = !phone && insights.performance.readable
  const row = performanceOf(insights, supplier)
  const days = leadDays(row?.avgLeadMinutes ?? null)
  const mono = 'text-end font-mono font-semibold text-heading'
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'grid min-h-[60px] w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-start text-[13px] text-body',
        'transition-[background-color,border-color] duration-200 hover:bg-row-hover',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        phone ? 'grid-cols-[minmax(0,1fr)_auto]' : perf ? ROW_GRID_DESKTOP : ROW_GRID_DESKTOP_NO_PERF,
        selected ? 'border-blue-tint-border bg-blue-tint' : 'border-transparent bg-transparent',
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-heading">{names.primary}</span>
        <span dir="ltr" className="truncate text-start font-mono text-xs text-muted">
          {supplier.code}
        </span>
      </span>
      {perf ? (
        <>
          <span dir="ltr" className={mono}>
            {perfCell(insights, days === null ? null : `${days} ${t('days')}`)}
          </span>
          <span dir="ltr" className={mono}>
            {perfCell(insights, row ? NUMBER.format(row.orders) : null)}
          </span>
          <span dir="ltr" className={mono}>
            {insights.spendHidden ? null : perfCell(insights, row ? formatSar(row.totalHalalas / 100, { bare: true }) : null)}
          </span>
        </>
      ) : null}
      <span>
        <SupplierStatusChip supplier={supplier} />
      </span>
    </button>
  )
}

/* ─────────────────────────────────────────────────────────── the detail */

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col rounded-lg bg-page px-3 py-2.5">
      <span className="text-xs text-muted">{label}</span>
      <span dir="ltr" className="text-start font-mono text-lg font-semibold text-heading">
        {value}
      </span>
    </span>
  )
}

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:text-salis-blue hover:no-underline'

/** The selected supplier: names, code (to its partner form), contact and the
 *  partner's VAT number, address and terms, the performance tiles the report
 *  can fill, and the board's «New PO» and «Bills», plus «Accounting» (the
 *  partner card in a drawer, kept from the screen before the port). */
export function SupplierDetail({
  supplier,
  insights,
  onAccounting,
}: {
  supplier: Supplier
  insights: SupplierInsights
  onAccounting: () => void
}) {
  const { t, rtl } = usePreferences()
  const { can, canScreen } = useSession()
  const names = supplierNames(supplier, rtl)
  const row = performanceOf(insights, supplier)
  const days = leadDays(row?.avgLeadMinutes ?? null)
  const perf = insights.performance
  /* «—» when the report failed: a missing row then means «unknown», not zero. */
  const show = (value: string | null) => (perf.isLoading ? '…' : perf.isError ? '—' : value ?? '—')

  return (
    <section
      aria-labelledby="supplier-detail-title"
      className="flex flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4"
    >
      <h2 id="supplier-detail-title" className="m-0 text-base font-bold text-heading">
        {names.primary}
        {names.secondary ? <span className="ms-1.5 text-xs font-normal text-muted">{names.secondary}</span> : null}
      </h2>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
        <MonoId id={supplier.code} to={`${LIST_ROUTE}?supplier=${encodeURIComponent(supplier.code)}`} className="text-xs" />
        <SupplierStatusChip supplier={supplier} />
      </div>
      <SupplierFacts supplier={supplier} />
      {perf.readable ? (
        <div className="grid grid-cols-2 gap-2">
          <Tile label={t('Avg Lead Time')} value={show(days === null ? null : `${days} ${t('days')}`)} />
          <Tile label={t('Orders this year')} value={show(row ? NUMBER.format(row.orders) : '0')} />
          {insights.spendHidden ? null : (
            <Tile label={t('Purchases this year')} value={show(formatSar((row?.totalHalalas ?? 0) / 100, { bare: true }))} />
          )}
          <Tile label={t('Received this year')} value={show(NUMBER.format(row?.leadSamples ?? 0))} />
        </div>
      ) : null}
      {perf.readable && perf.isError ? (
        <p className="m-0 text-xs text-muted">{t('Supplier performance could not be loaded')}</p>
      ) : null}
      <span className="flex flex-wrap gap-2">
        {can('procurement', 'c') && canScreen('PurchaseOrder') ? (
          <Link to={`/purchase-order?supplier=${encodeURIComponent(supplierKey(supplier))}`} className={LINK_BUTTON}>
            {t('New PO')}
          </Link>
        ) : null}
        {canScreen('Accounts-Payable') ? (
          <Link to="/accounts-payable" className={LINK_BUTTON}>
            {t('Supplier bills')}
          </Link>
        ) : null}
        <Button variant="outline" onClick={onAccounting}>
          <Icon name="Landmark" size={14} />
          {t('Accounting')}
        </Button>
      </span>
    </section>
  )
}
