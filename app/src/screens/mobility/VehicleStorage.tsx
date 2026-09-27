import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { STORAGE_TRANSITIONS } from '@contract'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { mobilityReports } from '@/data/repository'
import { RepositoryError, useCollection, useCreate } from '@/data/useCollection'
import type { StorageReason, StorageStatus, StorageSummaryRow, VehicleStorageRow } from '@/data/mobility-types'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import {
  DecisionNote,
  IsoDate,
  MOBILITY_REPORT,
  MobilityTotalsNote,
  NumberSettingForm,
  Pill,
  StatusMoves,
  formatHalalas,
  halalasToSarInput,
  sarInputToHalalas,
  todayIso,
  useRefreshMobility,
  useSetOrgDecision,
} from './shared'

/** Vehicle Storage (BLK-013 wave 2, pack AD).
 *
 *  Was an empty feature-kit page. It is now the register of vehicles held on
 *  site (`vehicleStorage`, `/vehicle-storage/records`): the day each went in
 *  (recorded, never in the future), the slot it is parked in, why it is held,
 *  and the day it was released — that date is the release's own.
 *
 *  **Days are derived; the fee is configured, never guessed.** Days stored are
 *  calendar days from the storage date to release (or today). Whether a stay
 *  is chargeable depends on the organization's free period (D-121), and what
 *  it has accrued on its daily rate (D-120); both come from `GET
 *  /vehicle-storage/summary`, and until each is set the screen says which
 *  decision is missing instead of assuming one. The accrued fee is not an
 *  invoice — nothing here bills anyone. */

export const REASON_OPTIONS: readonly { value: StorageReason; label: string }[] = [
  { value: 'awaiting_parts', label: 'Awaiting Parts' },
  { value: 'awaiting_approval', label: 'Awaiting Approval' },
  { value: 'awaiting_collection', label: 'Awaiting Collection' },
  { value: 'insurance_hold', label: 'Insurance Hold' },
  { value: 'customer_request', label: 'Customer Request' },
  { value: 'other', label: 'Other' },
]
const REASON_LABEL = Object.fromEntries(REASON_OPTIONS.map((o) => [o.value, o.label])) as Record<StorageReason, string>
const MOVES: Partial<Record<StorageStatus, string>> = { released: 'Release' }

type Line = VehicleStorageRow & { derived?: StorageSummaryRow }

export function VehicleStorage() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [view, setView] = useState<StorageStatus>('stored')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const records = useCollection('vehicleStorage', { pageSize: 200, filter: { status: view } })
  const summary = useQuery({
    queryKey: [MOBILITY_REPORT, 'storage'],
    queryFn: () => mobilityReports!.storageSummary(),
    enabled: mobilityReports !== null,
  })
  const mayCreate = can('vehicles', 'c')
  const mayEdit = can('vehicles', 'e')
  const maySetConfig = can('settings', 'e')

  const lines: Line[] = useMemo(() => {
    const byId = new Map((summary.data?.rows ?? []).map((r) => [r.storageId, r]))
    const needle = query.trim().toLowerCase()
    return (records.data ?? [])
      .map((row) => ({ ...row, derived: byId.get(rowId(row) ?? '') }))
      .filter((r) =>
        !needle ? true : [r.code, r.plate, r.vehicleLabel, r.ownerName, r.slotCode].some((v) => (v ?? '').toLowerCase().includes(needle)),
      )
  }, [records.data, summary.data, query])

  const data = summary.data
  const stats: Stat[] | null = data
    ? [
        { label: 'In Storage', value: data.counts.stored, caption: 'Vehicles', highlight: true },
        {
          label: 'Chargeable',
          value: data.counts.chargeable ?? '—',
          caption: data.counts.chargeable === null ? 'Not configured' : 'Past free period',
          tone: 'info',
        },
        { label: 'Released', value: data.counts.releasedThisMonth, caption: 'This month' },
        {
          label: 'Accrued Storage Fees',
          value: data.accruedFeeHalalas === null ? '—' : formatHalalas(data.accruedFeeHalalas),
          caption: data.accruedFeeHalalas === null ? 'Not configured' : 'Vehicles stored now, not invoiced',
          tone: 'warning',
        },
      ]
    : null

  const columns: Column<Line>[] = [
    { header: 'Plate', cell: (r) => r.plate, code: true },
    { header: 'Vehicle', cell: (r) => r.vehicleLabel },
    { header: 'Owner', cell: (r) => r.ownerName || <span className="text-muted">—</span> },
    { header: 'Slot', cell: (r) => r.slotCode ?? <span className="text-muted">—</span>, code: true },
    { header: 'Reason', cell: (r) => t(REASON_LABEL[r.reason] ?? r.reason) },
    { header: 'Since', cell: (r) => <IsoDate value={r.storedOn} /> },
    ...(view === 'released' ? [{ header: 'Released', cell: (r: Line) => <IsoDate value={r.releasedOn} /> }] : []),
    {
      header: 'Days',
      cell: (r) =>
        r.daysStored != null ? (
          <span dir="ltr" className="font-mono">
            {r.daysStored}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    ...(view === 'stored'
      ? [
          {
            header: 'Accrued',
            cell: (r: Line) =>
              r.derived?.accruedFeeHalalas != null ? (
                <span className="flex flex-col">
                  <span dir="ltr">{formatHalalas(r.derived.accruedFeeHalalas)}</span>
                  <span className="text-[12px] text-muted">
                    {r.derived.chargeableDays} {t('chargeable days')}
                  </span>
                </span>
              ) : (
                <span className="text-muted">—</span>
              ),
          },
        ]
      : []),
    ...(mayEdit && view === 'stored'
      ? [
          {
            header: 'Actions',
            cell: (r: Line) => (
              <StatusMoves
                collection="vehicleStorage"
                row={r}
                status={r.status}
                table={STORAGE_TRANSITIONS}
                labels={MOVES}
                rowLabel={r.plate}
              />
            ),
          },
        ]
      : []),
  ]

  if (records.isError) {
    return (
      <Card className="p-6">
        <ErrorState description={records.error?.message} onRetry={() => void records.refetch()} />
      </Card>
    )
  }

  const figures =
    mobilityReports === null ? (
      <MobilityTotalsNote endpoint="vehicle-storage/summary" />
    ) : summary.isError ? (
      <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
    ) : data && stats ? (
      <>
        <StatRow stats={stats} />
        {data.config.freeDays === null ? (
          <DecisionNote decision={data.config.decisions.freeDays}>
            {t('How many days a vehicle may be held free of charge has not been decided, so no stay is counted as chargeable.')}
          </DecisionNote>
        ) : null}
        {data.config.dailyFeeHalalas === null ? (
          <DecisionNote decision={data.config.decisions.dailyFee}>
            {t('The daily storage rate has not been decided, so no fee is shown.')}
          </DecisionNote>
        ) : null}
        {maySetConfig ? (
          <div className="flex flex-wrap items-end gap-6">
            <NumberSettingForm
              settingKey="storage.freeDays"
              label="Free storage days"
              current={data.config.freeDays}
              min={0}
              max={3650}
              refresh={[[MOBILITY_REPORT]]}
            />
            <SarSettingForm settingKey="storage.dailyFeeHalalas" label="Daily storage fee (SAR)" current={data.config.dailyFeeHalalas} />
          </div>
        ) : null}
      </>
    ) : null

  const viewToggle = (
    <div className="flex items-center gap-2" role="group" aria-label={t('Storage records')}>
      {(['stored', 'released'] as const).map((v) => (
        <Button key={v} size="sm" variant={view === v ? 'primary' : 'subtle'} aria-pressed={view === v} onClick={() => setView(v)}>
          {t(v === 'stored' ? 'In Storage' : 'Released')}
        </Button>
      ))}
    </div>
  )

  const table = (
    <DataTable
      caption="Stored vehicles"
      columns={columns}
      rows={lines}
      rowKey={(r, index) => rowId(r) ?? `${r.code}-${index}`}
      loading={records.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.vehicleLabel} trailing={<Pill tone={r.status === 'stored' ? 'navy' : 'neutral'}>{r.plate}</Pill>} />
          <MobileCardRow label={t('Since')}>
            <IsoDate value={r.storedOn} />
          </MobileCardRow>
          <MobileCardRow label={t('Days')} value={r.daysStored != null ? String(r.daysStored) : '—'} />
          <MobileCardRow label={t('Slot')} value={r.slotCode ?? '—'} />
        </>
      )}
      empty={<EmptyState icon="Warehouse" title={t(view === 'stored' ? 'No vehicles in storage' : 'No released vehicles')} />}
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Store Vehicle')}
    </Button>
  ) : null
  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Plate, vehicle, owner or slot')}
      aria-label={t('Search stored vehicles')}
      inputSize="sm"
    />
  )
  const modal = creating ? <StoreVehicleModal open onClose={() => setCreating(false)} /> : null

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Warehouse" title={t('Vehicle Storage')} subtitle={t('Vehicles held on site beyond their service window')} />
        {newButton}
        {modal}
        {figures}
        {viewToggle}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="Warehouse" title={t('Vehicle Storage')} subtitle={t('Vehicles held on site beyond their service window')} />
        {newButton}
      </div>
      {modal}
      {figures}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {viewToggle}
        <div className="w-full max-w-sm">{search}</div>
      </div>
      {table}
    </div>
  )
}

/** A money setting entered in SAR and stored as integer halalas, converted by
 *  string so no amount picks up a floating-point error. */
function SarSettingForm({ settingKey, label, current }: { settingKey: string; label: string; current: number | null }) {
  const { t } = usePreferences()
  const toast = useToast()
  const set = useSetOrgDecision(settingKey, [[MOBILITY_REPORT]])
  const [value, setValue] = useState(halalasToSarInput(current))
  const halalas = sarInputToHalalas(value)

  const save = async () => {
    if (halalas === null) return
    try {
      await set.mutateAsync(halalas)
      toast.show({ title: t('Setting saved'), description: t(label) })
    } catch (cause) {
      toast.show({
        title: t('Could not save the setting'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t(label)}</span>
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          inputMode="decimal"
          dir="ltr"
          inputSize="sm"
          aria-label={t(label)}
          className="w-28 font-mono"
        />
      </label>
      <Button size="sm" onClick={() => void save()} disabled={halalas === null || set.isPending}>
        {set.isPending ? t('Saving...') : t('Save Setting')}
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------ store form */

const storeForm = z
  .object({ vehicleId: z.string(), slotCode: z.string(), reason: z.string(), storedOn: z.string(), notes: z.string() })
  .superRefine((v, ctx) => {
    if (!v.vehicleId) ctx.addIssue({ code: 'custom', path: ['vehicleId'], message: 'Choose the vehicle' })
    if (!v.reason) ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Choose why it is held' })
    const day = v.storedOn.trim()
    if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) ctx.addIssue({ code: 'custom', path: ['storedOn'], message: 'Enter a date' })
    else if (day && day > todayIso()) {
      ctx.addIssue({ code: 'custom', path: ['storedOn'], message: 'A storage date cannot be in the future' })
    }
  })

function StoreVehicleModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const create = useCreate('vehicleStorage')
  const vehicles = useCollection('vehicles', { pageSize: 200 })
  const vehicleOptions = (vehicles.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: `${r.plate} · ${r.make}` }))
    .filter((o) => o.value)

  const form = useZodForm({
    schema: storeForm,
    initial: { vehicleId: '', slotCode: '', reason: '', storedOn: '', notes: '' },
    async onSubmit(v) {
      const body: Record<string, unknown> = { vehicleId: v.vehicleId, reason: v.reason }
      if (v.slotCode.trim()) body.slotCode = v.slotCode.trim()
      if (v.storedOn.trim()) body.storedOn = v.storedOn.trim()
      if (v.notes.trim()) body.notes = v.notes.trim()
      /* Plate, label and owner ride along for a demo build's session-local
       * row; the server reads all three from the vehicle. */
      const vehicle = (vehicles.data ?? []).find((r) => rowId(r) === v.vehicleId)
      const display = { plate: vehicle?.plate ?? '', vehicleLabel: vehicle?.make ?? '', ownerName: vehicle?.owner ?? null }
      try {
        await create.mutateAsync({
          input: asPatch<VehicleStorageRow>({ ...body, ...display, storedOn: body.storedOn ?? todayIso(), status: 'stored' }),
        })
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      await refresh()
      toast.show({ title: t('Vehicle stored') })
      onClose()
    },
  })
  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon="Warehouse"
      title={t('Store Vehicle')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Store Vehicle')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="vehicleId" label="Vehicle" kind="select" required options={vehicleOptions} />
        <Field name="slotCode" label="Slot" placeholder="B-12" hint={t('The bay, row or slot it is parked in. One vehicle per slot.')} />
        <Field name="reason" label="Reason" kind="select" required options={REASON_OPTIONS} />
        <Field name="storedOn" label="Stored Since" kind="date" hint={t('Leave empty for today.')} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Store Vehicle')}
        </button>
      </Form>
    </Modal>
  )
}
