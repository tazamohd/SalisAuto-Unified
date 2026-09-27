import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { complianceReports } from '@/data/repository'
import { RepositoryError, useCollection } from '@/data/useCollection'
import {
  WASTE_TRANSITIONS,
  type ComplianceSummary,
  type WasteDisposalRow,
  type WasteStatus,
  type WasteType,
  type WasteUnit,
} from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { UNIT_OPTIONS, WASTE_TYPE_OPTIONS, WasteDisposalFormModal } from './WasteDisposalFormModal'
import {
  DecisionNote,
  IsoDate,
  NotTrackedNote,
  Pill,
  ServerTotalsNote,
  TransitionActions,
  formatHalalas,
  useOrgDecision,
  useSetOrgDecision,
  type Tone,
} from './shared'

/** Environmental Compliance (BLK-013 wave 2, pack AF).
 *
 *  Was an honest `GapCard`. It is now the waste-disposal register,
 *  `wasteDisposals` (`GET/POST/PATCH /environment/waste-disposals`): each
 *  consignment of used oil, filters, batteries, tyres and the rest, its
 *  quantity in a named unit, the licensed carrier and the manifest. A
 *  consignment moves `pending_collection → collected → confirmed` (or is
 *  cancelled before collection); the server needs a collection date to accept
 *  "collected" and a manifest reference to accept "confirmed".
 *
 *  The month's figures come from `GET /compliance/summary`, over every record.
 *  Quantities are totalled per waste type **and unit** — litres and kilograms
 *  never add up — and compared with the permit's monthly limits only when the
 *  organization has recorded them (D-071); until then the screen says so and
 *  shows no limit. The design's single "compliance rate" is not shown: there is
 *  no one number that means compliant across units and waste types, and the
 *  per-type comparison against the permit is the honest version of it. */

const STATUS_TONE: Record<WasteStatus, Tone> = {
  pending_collection: 'orange',
  collected: 'blue',
  confirmed: 'navy',
  cancelled: 'neutral',
}
const STATUS_LABEL: Record<WasteStatus, string> = {
  pending_collection: 'Pending Collection',
  collected: 'Collected',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
}
const MOVE_LABEL: Partial<Record<WasteStatus, string>> = {
  collected: 'Mark Collected',
  confirmed: 'Confirm Disposal',
  cancelled: 'Cancel',
}
const TYPE_LABEL: Record<string, string> = Object.fromEntries(WASTE_TYPE_OPTIONS.map((o) => [o.value, o.label]))
const UNIT_LABEL: Record<string, string> = Object.fromEntries(UNIT_OPTIONS.map((o) => [o.value, o.label]))

type Limit = { wasteType: WasteType; unit: WasteUnit; maxQuantity: number }

/** The permit limits (D-071), set by someone holding `compliance:e`. */
function LimitsEditor({ current }: { current: readonly Limit[] }) {
  const { t } = usePreferences()
  const toast = useToast()
  const set = useSetOrgDecision('environment.monthlyWasteLimits', [['compliance-report']])
  const [wasteType, setWasteType] = useState<WasteType>('used_oil')
  const [unit, setUnit] = useState<WasteUnit>('litre')
  const [max, setMax] = useState('')
  const valid = /^\d+$/.test(max.trim()) && Number(max) >= 1

  const save = async (next: Limit[]) => {
    try {
      await set.mutateAsync(next)
      toast.show({ title: t('Setting saved'), description: t('Permit limits') })
    } catch (cause) {
      toast.show({
        title: t('Could not save the setting'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  const add = () => {
    if (!valid) return
    const next = current.filter((l) => !(l.wasteType === wasteType && l.unit === unit))
    void save([...next, { wasteType, unit, maxQuantity: Number(max) }])
    setMax('')
  }

  return (
    <div className="flex flex-col gap-2">
      {current.length > 0 ? (
        <ul className="flex flex-col gap-1 text-[13px]">
          {current.map((l) => (
            <li key={`${l.wasteType}-${l.unit}`} className="flex items-center justify-between gap-3">
              <span className="text-body">
                {t(TYPE_LABEL[l.wasteType] ?? l.wasteType)} · <span dir="ltr" className="font-mono">{l.maxQuantity}</span>{' '}
                {t(UNIT_LABEL[l.unit] ?? l.unit)}
              </span>
              <Button
                size="sm"
                variant="subtle"
                onClick={() => void save(current.filter((x) => x !== l))}
                aria-label={`${t('Remove limit')}: ${t(TYPE_LABEL[l.wasteType] ?? l.wasteType)}`}
              >
                {t('Remove')}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Waste Type')}</span>
          <Select
            value={wasteType}
            onChange={(e) => setWasteType(e.target.value as WasteType)}
            aria-label={t('Waste Type')}
          >
            {WASTE_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Unit')}</span>
          <Select
            value={unit}
            onChange={(e) => setUnit(e.target.value as WasteUnit)}
            aria-label={t('Unit')}
          >
            {UNIT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Monthly limit')}</span>
          <Input
            value={max}
            onChange={(e) => setMax(e.target.value)}
            inputMode="numeric"
            dir="ltr"
            inputSize="sm"
            aria-label={t('Monthly limit')}
            className="w-28 font-mono"
          />
        </label>
        <Button size="sm" onClick={add} disabled={!valid || set.isPending}>
          {set.isPending ? t('Saving...') : t('Set Limit')}
        </Button>
      </div>
    </div>
  )
}

function ThisMonth({ waste }: { waste: ComplianceSummary['waste'] }) {
  const { t } = usePreferences()
  if (waste.thisMonth.length === 0) {
    return <p className="m-0 text-[13px] text-muted">{t('Nothing collected this month yet.')}</p>
  }
  return (
    <ul className="flex flex-col gap-1.5 text-[13px]">
      {waste.thisMonth.map((row) => (
        <li key={`${row.wasteType}-${row.unit}`} className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-body">{t(TYPE_LABEL[row.wasteType] ?? row.wasteType)}</span>
          <span className="flex items-center gap-2">
            <span dir="ltr" className="font-mono text-heading">
              {row.quantity}
              {row.limit !== null ? ` / ${row.limit}` : ''}
            </span>
            <span className="text-muted">{t(UNIT_LABEL[row.unit] ?? row.unit)}</span>
            <span className="text-muted">
              · {t('recycled or recovered')} <span dir="ltr" className="font-mono">{row.recycledQuantity}</span>
            </span>
            {row.overLimit ? <Pill tone="orange">{t('Over permit limit')}</Pill> : null}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function EnvironmentalCompliance() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: rows = [], isLoading, isError, error, refetch } = useCollection('wasteDisposals')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<WasteDisposalRow | null>(null)

  const mayCreate = can('compliance', 'c')
  const mayEdit = can('compliance', 'e')
  const summary = useQuery({
    queryKey: ['compliance-report', 'compliance'],
    queryFn: () => complianceReports!.complianceSummary(),
    enabled: complianceReports !== null,
  })
  const limitsSetting = useOrgDecision('environment.monthlyWasteLimits')
  const limits = (limitsSetting.row?.configured ? (limitsSetting.row.value as Limit[]) : []) ?? []

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) =>
      [r.code, r.carrierName, r.manifestRef, TYPE_LABEL[r.wasteType]].some((v) => (v ?? '').toLowerCase().includes(needle)),
    )
  }, [rows, query])

  const waste = summary.data?.waste
  const stats: Stat[] | null = waste
    ? [
        { label: 'Collected This Month', value: waste.collectedThisMonth, caption: 'Consignments collected', highlight: true },
        { label: 'Awaiting Manifest', value: waste.awaitingManifest, caption: 'Collected, not yet confirmed', tone: 'warning' },
        { label: 'Pending Collection', value: waste.pendingCollection, caption: 'Arranged, not yet collected', tone: 'info' },
        { label: 'Disposal Costs', value: formatHalalas(waste.costThisMonthHalalas), caption: 'This month' },
      ]
    : null

  const columns: Column<WasteDisposalRow>[] = [
    { header: 'Code', cell: (r) => r.code ?? '—', code: true },
    { header: 'Waste Type', cell: (r) => t(TYPE_LABEL[r.wasteType] ?? r.wasteType) },
    {
      header: 'Quantity',
      cell: (r) => (
        <span>
          <span dir="ltr" className="font-mono">{r.quantity}</span> {t(UNIT_LABEL[r.unit] ?? r.unit)}
        </span>
      ),
    },
    { header: 'Carrier', cell: (r) => r.carrierName },
    { header: 'Manifest', cell: (r) => r.manifestRef ?? '—', code: true },
    { header: 'Collected On', cell: (r) => <IsoDate value={r.collectedOn} /> },
    { header: 'Status', cell: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: WasteDisposalRow) => (
              <div className="flex flex-wrap items-center gap-2">
                <TransitionActions
                  collection="wasteDisposals"
                  row={r}
                  status={r.status}
                  table={WASTE_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.code ?? r.carrierName}
                />
                {r.status !== 'confirmed' && r.status !== 'cancelled' ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.code ?? r.carrierName}`}>
                    <Icon name="Pencil" size={13} />
                    {t('Edit')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const figures =
    complianceReports === null ? (
      <ServerTotalsNote endpoint="compliance/summary" />
    ) : waste && stats ? (
      <>
        <StatRow stats={stats} />
        <Card className="flex flex-col gap-3 p-4">
          <p className="m-0 text-[13px] font-semibold text-heading">
            {t('This month by waste type')} <span dir="ltr" className="font-mono text-[12px] text-muted">{waste.month}</span>
          </p>
          <ThisMonth waste={waste} />
          {!waste.limits.configured ? (
            <DecisionNote decision={waste.limits.decision}>
              {t('The permit’s monthly limits are not recorded, so no quantity is compared against a limit.')}
            </DecisionNote>
          ) : null}
          {mayEdit && limitsSetting.data ? <LimitsEditor current={limits} /> : null}
          <NotTrackedNote>
            {t('No single compliance rate is shown: quantities in different units do not add up to one figure.')}
          </NotTrackedNote>
        </Card>
      </>
    ) : null

  const table = (
    <DataTable
      caption="Waste disposal records"
      columns={columns}
      rows={filtered}
      rowKey={(r, index) => rowId(r) ?? `${r.carrierName}-${index}`}
      loading={isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={t(TYPE_LABEL[r.wasteType] ?? r.wasteType)}
            trailing={<Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill>}
          />
          <MobileCardRow label={t('Quantity')}>
            <span dir="ltr" className="font-mono">{r.quantity}</span> {t(UNIT_LABEL[r.unit] ?? r.unit)}
          </MobileCardRow>
          <MobileCardRow label={t('Carrier')} value={r.carrierName} />
          {mayEdit ? (
            <MobileCardRow>
              <div className="flex flex-wrap gap-2">
                <TransitionActions
                  collection="wasteDisposals"
                  row={r}
                  status={r.status}
                  table={WASTE_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.code ?? r.carrierName}
                />
              </div>
            </MobileCardRow>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="Leaf"
          title={t(rows.length === 0 ? 'No disposal records found' : 'No disposal records match the search')}
          description={rows.length === 0 ? t('Add each consignment of used oil, filters, batteries or tyres as it is arranged with a licensed carrier.') : undefined}
        />
      }
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Disposal Record')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Code, carrier or manifest')}
      aria-label={t('Search disposal records')}
      inputSize="sm"
    />
  )

  const modals = (
    <>
      {creating ? <WasteDisposalFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <WasteDisposalFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Leaf" title={t('Environmental Compliance')} subtitle={t('Track waste disposal and environmental compliance')} />
        {newButton}
        {modals}
        {figures}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="Leaf" title={t('Environmental Compliance')} subtitle={t('Track waste disposal and environmental compliance')} />
        {newButton}
      </div>
      {modals}
      {figures}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}
