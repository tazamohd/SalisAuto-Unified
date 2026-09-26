import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { TIRE_TRANSITIONS } from '@contract'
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
import type { TirePosition, TireRecordRow, TireStatus, TireStatusRow, TireTreadReadingRow, TreadState } from '@/data/mobility-types'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import {
  DecisionNote,
  IsoDate,
  MOBILITY_REPORT,
  MobilityTotalsNote,
  Mm,
  NotTrackedNote,
  NumberSettingForm,
  Pill,
  StatusMoves,
  mmInputToTenths,
  todayIso,
  useRefreshMobility,
  type Tone,
} from './shared'

/** Tire Management (BLK-013 wave 2, pack AD).
 *
 *  Was an empty feature-kit page. It is now the tire register
 *  (`tireRecords`, `/tires/records`) and the tread readings taken on each tire
 *  (`tireTreadReadings`, `/tires/readings`): position, brand and size, the DOT
 *  week-year it was made, when it was fitted, and depth readings over time in
 *  tenths of a millimetre, as read off a gauge.
 *
 *  **Tread is judged only against thresholds the organization has set.** The
 *  legal minimum (D-122) and the replace-soon depth (D-123) are organization
 *  settings with no default — the applicable legal figure was not confirmed
 *  when this was built, so it is configured rather than assumed. Until they
 *  are set, `GET /tires/status` reports each tire's latest depth and flags
 *  none. A tire's age comes from its DOT week-year. Rotation is not tracked:
 *  no interval is recorded, so "due for rotation" is not shown. */

export const POSITION_OPTIONS: readonly { value: TirePosition; label: string }[] = [
  { value: 'front_left', label: 'Front Left' },
  { value: 'front_right', label: 'Front Right' },
  { value: 'rear_left', label: 'Rear Left' },
  { value: 'rear_right', label: 'Rear Right' },
  { value: 'spare', label: 'Spare' },
  { value: 'other', label: 'Other' },
]
const POSITION_LABEL = Object.fromEntries(POSITION_OPTIONS.map((o) => [o.value, o.label])) as Record<TirePosition, string>
const STATE_TONE: Record<TreadState, Tone> = {
  below_legal: 'orange',
  replace_soon: 'bright',
  ok: 'blue',
  no_reading: 'neutral',
  not_configured: 'neutral',
}
const STATE_LABEL: Record<TreadState, string> = {
  below_legal: 'Below Legal Tread',
  replace_soon: 'Replace Soon',
  ok: 'Within Limits',
  no_reading: 'No Reading',
  not_configured: 'Not Judged',
}
const STATUS_LABEL: Record<TireStatus, string> = { fitted: 'Fitted', stored: 'In Storage', removed: 'Removed' }
const MOVES: Partial<Record<TireStatus, string>> = { stored: 'Move to Storage', fitted: 'Refit', removed: 'Remove' }

type Line = TireRecordRow & { derived?: TireStatusRow }

export function TireManagement() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [measuring, setMeasuring] = useState<Line | null>(null)
  const tires = useCollection('tireRecords', { pageSize: 200 })
  const status = useQuery({
    queryKey: [MOBILITY_REPORT, 'tires'],
    queryFn: () => mobilityReports!.tireStatus(),
    enabled: mobilityReports !== null,
  })
  const mayCreate = can('vehicles', 'c')
  const mayEdit = can('vehicles', 'e')
  const maySetConfig = can('settings', 'e')

  const lines: Line[] = useMemo(() => {
    const byId = new Map((status.data?.rows ?? []).map((r) => [r.tireId, r]))
    const needle = query.trim().toLowerCase()
    return (tires.data ?? [])
      .filter((r) => r.status !== 'removed')
      .map((row) => ({ ...row, derived: byId.get(rowId(row) ?? '') }))
      .filter((r) => (!needle ? true : [r.plate, r.brand, r.size, r.dotCode].some((v) => (v ?? '').toLowerCase().includes(needle))))
  }, [tires.data, status.data, query])

  const data = status.data
  const stats: Stat[] | null = data
    ? [
        { label: 'Tires Tracked', value: data.counts.tracked, caption: `${data.counts.fitted} ${t('fitted')}`, highlight: true },
        {
          label: 'Below Legal Tread',
          value: data.counts.belowLegal ?? '—',
          caption: data.counts.belowLegal === null ? 'Not configured' : 'Replace now',
          tone: 'warning',
        },
        {
          label: 'Replace Soon',
          value: data.counts.replaceSoon ?? '—',
          caption: data.counts.replaceSoon === null ? 'Not configured' : 'At or below the replace-soon depth',
          tone: 'info',
        },
        { label: 'In Storage', value: data.counts.stored, caption: 'Seasonal sets' },
      ]
    : null

  const columns: Column<Line>[] = [
    { header: 'Plate', cell: (r) => r.plate, code: true },
    { header: 'Position', cell: (r) => t(POSITION_LABEL[r.position] ?? r.position) },
    {
      header: 'Tire',
      cell: (r) => (
        <span className="flex flex-col">
          <span>{r.brand}</span>
          <span dir="ltr" className="font-mono text-[12px] text-muted">
            {r.size}
          </span>
        </span>
      ),
    },
    {
      header: 'DOT',
      cell: (r) =>
        r.dotWeekYear ? (
          <span className="flex flex-col">
            <span dir="ltr" className="font-mono">
              {r.dotWeekYear}
            </span>
            {r.derived?.ageMonths != null ? (
              <span className="text-[12px] text-muted">
                {r.derived.ageMonths} {t('months old')}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    { header: 'Fitted', cell: (r) => <IsoDate value={r.fittedOn} /> },
    {
      header: 'Tread',
      cell: (r) => (
        <span className="flex flex-col">
          <Mm tenths={r.derived?.latestDepthTenthsMm} />
          {r.derived?.latestMeasuredOn ? (
            <span className="text-[12px] text-muted">
              <IsoDate value={r.derived.latestMeasuredOn} />
            </span>
          ) : null}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (r) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <Pill tone={r.status === 'fitted' ? 'navy' : 'neutral'}>{t(STATUS_LABEL[r.status])}</Pill>
          {r.derived ? <Pill tone={STATE_TONE[r.derived.treadState]}>{t(STATE_LABEL[r.derived.treadState])}</Pill> : null}
        </span>
      ),
    },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: Line) => (
              <div className="flex flex-wrap items-center gap-2">
                {mayCreate ? (
                  <Button size="sm" variant="subtle" onClick={() => setMeasuring(r)} aria-label={`${t('Record Reading')}: ${r.plate}`}>
                    <Icon name="Gauge" size={13} />
                    {t('Record Reading')}
                  </Button>
                ) : null}
                <StatusMoves
                  collection="tireRecords"
                  row={r}
                  status={r.status}
                  table={TIRE_TRANSITIONS}
                  labels={MOVES}
                  rowLabel={`${r.plate} ${t(POSITION_LABEL[r.position] ?? r.position)}`}
                />
              </div>
            ),
          },
        ]
      : []),
  ]

  if (tires.isError) {
    return (
      <Card className="p-6">
        <ErrorState description={tires.error?.message} onRetry={() => void tires.refetch()} />
      </Card>
    )
  }

  const figures =
    mobilityReports === null ? (
      <MobilityTotalsNote endpoint="tires/status" />
    ) : status.isError ? (
      <ErrorState description={status.error?.message} onRetry={() => void status.refetch()} />
    ) : data && stats ? (
      <>
        <StatRow stats={stats} />
        {data.config.legalMinTenthsMm === null ? (
          <DecisionNote decision={data.config.decisions.legalMin}>
            {t('The legal minimum tread depth has not been set, so recorded depths are shown and no tire is flagged as illegal.')}
          </DecisionNote>
        ) : null}
        {data.config.replaceSoonTenthsMm === null ? (
          <DecisionNote decision={data.config.decisions.replaceSoon}>
            {t('The depth at which a tire should be replaced soon has not been set, so none is flagged.')}
          </DecisionNote>
        ) : null}
        {maySetConfig ? (
          <div className="flex flex-wrap items-end gap-6">
            <NumberSettingForm
              settingKey="tires.legalMinTreadTenthsMm"
              label="Legal minimum tread (tenths of a mm)"
              current={data.config.legalMinTenthsMm}
              min={1}
              max={100}
              refresh={[[MOBILITY_REPORT]]}
            />
            <NumberSettingForm
              settingKey="tires.replaceSoonTreadTenthsMm"
              label="Replace-soon tread (tenths of a mm)"
              current={data.config.replaceSoonTenthsMm}
              min={1}
              max={100}
              refresh={[[MOBILITY_REPORT]]}
            />
          </div>
        ) : null}
        <NotTrackedNote>{t('Rotation is not tracked: no rotation interval is recorded, so no tire is shown as due for rotation.')}</NotTrackedNote>
      </>
    ) : null

  const table = (
    <DataTable
      caption="Tires"
      columns={columns}
      rows={lines}
      rowKey={(r, index) => rowId(r) ?? `${r.plate}-${r.position}-${index}`}
      loading={tires.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={`${r.plate} · ${t(POSITION_LABEL[r.position] ?? r.position)}`}
            trailing={r.derived ? <Pill tone={STATE_TONE[r.derived.treadState]}>{t(STATE_LABEL[r.derived.treadState])}</Pill> : undefined}
          />
          <MobileCardRow label={t('Tire')} value={`${r.brand} ${r.size}`} />
          <MobileCardRow label={t('Tread')}>
            <Mm tenths={r.derived?.latestDepthTenthsMm} />
          </MobileCardRow>
        </>
      )}
      empty={<EmptyState icon="CircleDot" title={t('No tire sets tracked yet')} description={t('Record the tires fitted to a vehicle to start tracking tread.')} />}
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Tire')}
    </Button>
  ) : null
  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Plate, brand, size or DOT')}
      aria-label={t('Search tires')}
      inputSize="sm"
    />
  )
  const modals = (
    <>
      {creating ? <TireFormModal open onClose={() => setCreating(false)} /> : null}
      {measuring ? <ReadingModal open onClose={() => setMeasuring(null)} tire={measuring} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="CircleDot" title={t('Tire Management')} subtitle={t('Tread depth, rotation schedules and seasonal storage')} />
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
        <PageHeader icon="CircleDot" title={t('Tire Management')} subtitle={t('Tread depth, rotation schedules and seasonal storage')} />
        {newButton}
      </div>
      {modals}
      {figures}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}

function rethrow(cause: unknown): never {
  const attributed = serverFieldError(cause)
  if (attributed) throw attributed
  throw cause instanceof RepositoryError ? new Error(cause.message) : cause
}

/* ---------------------------------------------------------------- tire form */

const tireForm = z
  .object({
    vehicleId: z.string(),
    position: z.string(),
    brand: z.string(),
    size: z.string(),
    dotCode: z.string(),
    dotWeekYear: z.string(),
    fittedOn: z.string(),
    fittedOdometerKm: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.vehicleId) ctx.addIssue({ code: 'custom', path: ['vehicleId'], message: 'Choose the vehicle' })
    if (!v.position) ctx.addIssue({ code: 'custom', path: ['position'], message: 'Choose the position' })
    if (!v.brand.trim()) ctx.addIssue({ code: 'custom', path: ['brand'], message: 'Enter the brand' })
    if (!v.size.trim()) ctx.addIssue({ code: 'custom', path: ['size'], message: 'Enter the size as moulded on the sidewall' })
    if (v.dotWeekYear.trim() && !/^(0[1-9]|[1-4][0-9]|5[0-3])[0-9]{2}$/.test(v.dotWeekYear.trim())) {
      ctx.addIssue({ code: 'custom', path: ['dotWeekYear'], message: 'Four digits: week then year, e.g. 2423' })
    }
    const day = v.fittedOn.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) ctx.addIssue({ code: 'custom', path: ['fittedOn'], message: 'Enter the fitting date' })
    else if (day > todayIso()) ctx.addIssue({ code: 'custom', path: ['fittedOn'], message: 'A fitting date cannot be in the future' })
    if (v.fittedOdometerKm.trim() && !/^\d{1,8}$/.test(v.fittedOdometerKm.trim())) {
      ctx.addIssue({ code: 'custom', path: ['fittedOdometerKm'], message: 'Enter whole kilometres' })
    }
  })

function TireFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const create = useCreate('tireRecords')
  const vehicles = useCollection('vehicles', { pageSize: 200 })
  const vehicleOptions = (vehicles.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: `${r.plate} · ${r.make}` }))
    .filter((o) => o.value)

  const form = useZodForm({
    schema: tireForm,
    initial: {
      vehicleId: '',
      position: '',
      brand: '',
      size: '',
      dotCode: '',
      dotWeekYear: '',
      fittedOn: todayIso(),
      fittedOdometerKm: '',
    },
    async onSubmit(v) {
      const body: Record<string, unknown> = {
        vehicleId: v.vehicleId,
        position: v.position,
        brand: v.brand.trim(),
        size: v.size.trim(),
        fittedOn: v.fittedOn.trim(),
      }
      if (v.dotCode.trim()) body.dotCode = v.dotCode.trim()
      if (v.dotWeekYear.trim()) body.dotWeekYear = v.dotWeekYear.trim()
      if (v.fittedOdometerKm.trim()) body.fittedOdometerKm = Number(v.fittedOdometerKm.trim())
      /* The plate rides along for a demo build's session-local row; the
       * server reads it from the vehicle. */
      const plate = (vehicles.data ?? []).find((r) => rowId(r) === v.vehicleId)?.plate ?? ''
      try {
        await create.mutateAsync({ input: asPatch<TireRecordRow>({ ...body, plate, status: 'fitted' }) })
      } catch (cause) {
        rethrow(cause)
      }
      await refresh()
      toast.show({ title: t('Tire recorded') })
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
      icon="CircleDot"
      title={t('Add Tire')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Add Tire')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="vehicleId" label="Vehicle" kind="select" required options={vehicleOptions} />
        <Field name="position" label="Position" kind="select" required options={POSITION_OPTIONS} hint={t('One fitted tire per wheel position.')} />
        <Field name="brand" label="Brand" required />
        <Field name="size" label="Size" required placeholder="225/45R17" />
        <Field name="dotWeekYear" label="DOT Week-Year" placeholder="2423" hint={t('The last four digits of the DOT code: week, then year.')} />
        <Field name="dotCode" label="Full DOT Code" />
        <Field name="fittedOn" label="Fitted On" kind="date" required />
        <Field name="fittedOdometerKm" label="Odometer at Fitting (km)" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Add Tire')}
        </button>
      </Form>
    </Modal>
  )
}

/* ------------------------------------------------------------- reading form */

const readingForm = z
  .object({ measuredOn: z.string(), depthMm: z.string(), odometerKm: z.string(), notes: z.string() })
  .superRefine((v, ctx) => {
    const day = v.measuredOn.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) ctx.addIssue({ code: 'custom', path: ['measuredOn'], message: 'Enter the measurement date' })
    else if (day > todayIso()) ctx.addIssue({ code: 'custom', path: ['measuredOn'], message: 'A measurement date cannot be in the future' })
    const tenths = mmInputToTenths(v.depthMm)
    if (tenths === null || tenths > 300) {
      ctx.addIssue({ code: 'custom', path: ['depthMm'], message: 'Enter the depth in millimetres, to one decimal (e.g. 4.5)' })
    }
    if (v.odometerKm.trim() && !/^\d{1,8}$/.test(v.odometerKm.trim())) {
      ctx.addIssue({ code: 'custom', path: ['odometerKm'], message: 'Enter whole kilometres' })
    }
  })

function ReadingModal({ open, onClose, tire }: { open: boolean; onClose: () => void; tire: Line }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const create = useCreate('tireTreadReadings')
  const label = `${tire.plate} · ${t(POSITION_LABEL[tire.position] ?? tire.position)}`

  const form = useZodForm({
    schema: readingForm,
    initial: { measuredOn: todayIso(), depthMm: '', odometerKm: '', notes: '' },
    async onSubmit(v) {
      const tireId = rowId(tire)
      if (!tireId) throw new Error(t('This record has no id, so it cannot be saved.'))
      const body: Record<string, unknown> = {
        tireId,
        measuredOn: v.measuredOn.trim(),
        depthTenthsMm: mmInputToTenths(v.depthMm),
      }
      if (v.odometerKm.trim()) body.odometerKm = Number(v.odometerKm.trim())
      if (v.notes.trim()) body.notes = v.notes.trim()
      try {
        await create.mutateAsync({ input: asPatch<TireTreadReadingRow>(body) })
      } catch (cause) {
        rethrow(cause)
      }
      await refresh()
      toast.show({ title: t('Reading recorded'), description: label })
      onClose()
    },
  })

  return (
    <Modal
      open={open}
      onClose={() => (form.pending ? undefined : onClose())}
      variant="crud"
      icon="Gauge"
      title={`${t('Record Reading')} · ${label}`}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Save Reading')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="measuredOn" label="Measured On" kind="date" required />
        <Field name="depthMm" label="Tread Depth (mm)" required placeholder="4.5" hint={t('The shallowest groove, as read off the gauge.')} />
        <Field name="odometerKm" label="Odometer (km)" />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Save Reading')}
        </button>
      </Form>
    </Modal>
  )
}
