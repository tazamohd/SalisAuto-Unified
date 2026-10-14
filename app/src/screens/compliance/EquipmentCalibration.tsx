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
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { complianceReports } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import {
  EQUIPMENT_TRANSITIONS,
  type CalibrationEquipmentRow,
  type CalibrationState,
  type CalibrationStatusRow,
  type EquipmentStatus,
} from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { CATEGORY_OPTIONS, CalibrationRecordModal, EquipmentFormModal } from './CalibrationForms'
import {
  DecisionNote,
  IsoDate,
  NumberSettingForm,
  Pill,
  ServerTotalsNote,
  TransitionActions,
  type Tone,
} from './shared'

/** Equipment Calibration (BLK-013 wave 2, pack AF).
 *
 *  Was an honest `GapCard`. It is now the register of equipment that must be
 *  calibrated, `calibrationEquipment`, and each tool's calibration history,
 *  `calibrationRecords` (`/quality/calibration/equipment`, `/records`).
 *
 *  **Next due is derived, never stored or assumed.** A tool's next calibration
 *  date is its latest calibration plus *its own* recorded interval, computed by
 *  `GET /quality/calibration/status` over every tool. A tool with no recorded
 *  interval shows "interval not recorded" rather than a guessed date; one whose
 *  last calibration failed shows "failed", because no next date follows from a
 *  failure. "Due soon" exists only once the organization has said how many days
 *  ahead counts (D-070) — until then the screen says so and shows valid and
 *  overdue only. The window can be set here by anyone holding `quality:e`.
 *
 *  A tool moves `active ↔ out_of_service → retired`, by the buttons below,
 *  which offer only the moves `CALIBRATION_EQUIPMENT_TRANSITIONS` allows. */

const STATE_TONE: Record<CalibrationState, Tone> = {
  valid: 'blue',
  due_soon: 'bright',
  overdue: 'orange',
  failed: 'orange',
  never_calibrated: 'orange',
  no_interval: 'neutral',
  out_of_service: 'navy',
  retired: 'neutral',
}
const STATE_LABEL: Record<CalibrationState, string> = {
  valid: 'Valid',
  due_soon: 'Due Soon',
  overdue: 'Overdue',
  failed: 'Failed',
  never_calibrated: 'Never Calibrated',
  no_interval: 'Interval Not Recorded',
  out_of_service: 'Out of Service',
  retired: 'Retired',
}
const MOVE_LABEL: Partial<Record<EquipmentStatus, string>> = {
  out_of_service: 'Take Out of Service',
  active: 'Return to Service',
  retired: 'Retire',
}
const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(CATEGORY_OPTIONS.map((o) => [o.value, o.label]))

type Line = CalibrationEquipmentRow & { derived?: CalibrationStatusRow }

export function EquipmentCalibration() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: equipment = [], isLoading, isError, error, refetch } = useCollection('calibrationEquipment')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<CalibrationEquipmentRow | null>(null)
  const [recording, setRecording] = useState<{ id: string; code: string; name: string } | null>(null)

  const mayCreate = can('quality', 'c')
  const mayEdit = can('quality', 'e')
  const status = useQuery({
    queryKey: ['compliance-report', 'calibration'],
    queryFn: () => complianceReports!.calibrationStatus(),
    enabled: complianceReports !== null,
  })

  const lines: Line[] = useMemo(() => {
    const byId = new Map((status.data?.rows ?? []).map((row) => [row.equipmentId, row]))
    return equipment.map((row) => ({ ...row, derived: byId.get(rowId(row) ?? '') }))
  }, [equipment, status.data])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return lines
    return lines.filter((r) =>
      [r.code, r.name, r.serialNumber, r.location].some((v) => (v ?? '').toLowerCase().includes(needle)),
    )
  }, [lines, query])

  const counts = status.data?.counts
  const dueSoon = status.data?.dueSoon
  const stats: Stat[] | null =
    counts && dueSoon
      ? [
          { label: 'Total Equipment', value: counts.inUse, caption: 'In service', highlight: true },
          { label: 'Valid', value: counts.valid, caption: 'Calibration current', tone: 'info' },
          {
            label: 'Due Soon',
            value: dueSoon.configured ? counts.due_soon : '—',
            caption: dueSoon.configured ? `${dueSoon.days} ${t('days ahead')}` : 'Not configured',
          },
          {
            label: 'Overdue',
            value: counts.overdue + counts.failed + counts.never_calibrated,
            caption: 'Overdue, failed or never calibrated',
            tone: 'warning',
          },
        ]
      : null

  const stateOf = (r: Line): CalibrationState | null => r.derived?.state ?? null

  const columns: Column<Line>[] = [
    { header: 'Asset Tag', cell: (r) => r.code ?? '—', code: true },
    { header: 'Equipment', cell: (r) => r.name },
    { header: 'Category', cell: (r) => t(CATEGORY_LABEL[r.category] ?? r.category) },
    {
      header: 'Interval',
      cell: (r) =>
        r.intervalDays != null ? (
          <span>
            <span dir="ltr" className="font-mono">{r.intervalDays}</span> {t('days')}
          </span>
        ) : (
          <span className="text-muted">{t('Not recorded')}</span>
        ),
    },
    { header: 'Last Calibrated', cell: (r) => <IsoDate value={r.derived?.lastCalibratedOn} /> },
    { header: 'Next Due', cell: (r) => <IsoDate value={r.derived?.nextDueOn} /> },
    {
      header: 'Status',
      cell: (r) => {
        const state = stateOf(r)
        return state ? <Pill tone={STATE_TONE[state]}>{t(STATE_LABEL[state])}</Pill> : <span className="text-muted">—</span>
      },
    },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: Line) => (
              <div className="flex flex-wrap items-center gap-2">
                {r.status !== 'retired' ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => setRecording({ id: rowId(r) ?? '', code: r.code, name: r.name })}
                    aria-label={`${t('Record Calibration')}: ${r.name}`}
                  >
                    <Icon name="ClipboardCheck" size={13} />
                    {t('Record Calibration')}
                  </Button>
                ) : null}
                <TransitionActions
                  collection="calibrationEquipment"
                  row={r}
                  status={r.status}
                  table={EQUIPMENT_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.name}
                />
                {r.status !== 'retired' ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.name}`}>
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
      <ServerTotalsNote endpoint="quality/calibration/status" />
    ) : stats && dueSoon ? (
      <>
        <StatRow stats={stats} />
        {!dueSoon.configured ? (
          <DecisionNote decision={dueSoon.decision}>
            {t('How many days ahead a calibration counts as due soon has not been decided, so tools show valid or overdue only.')}
          </DecisionNote>
        ) : null}
        {mayEdit ? (
          <NumberSettingForm
            settingKey="quality.calibrationDueSoonDays"
            label="Due-soon window (days)"
            current={dueSoon.days}
            min={1}
            max={365}
            refresh={[['compliance-report']]}
          />
        ) : null}
      </>
    ) : null

  const table = (
    <DataTable
      caption="Calibration records"
      columns={columns}
      rows={filtered}
      rowKey={(r, index) => rowId(r) ?? `${r.code}-${index}`}
      loading={isLoading}
      mobileCard={(r) => {
        const state = stateOf(r)
        return (
          <>
            <MobileCardHeader
              title={r.name}
              trailing={state ? <Pill tone={STATE_TONE[state]}>{t(STATE_LABEL[state])}</Pill> : undefined}
            />
            <MobileCardRow label={t('Asset Tag')} value={r.code} />
            <MobileCardRow label={t('Next Due')}>
              <IsoDate value={r.derived?.nextDueOn} />
            </MobileCardRow>
          </>
        )
      }}
      empty={
        <EmptyState
          icon="Wrench"
          title={t(equipment.length === 0 ? 'No calibration records available' : 'No equipment matches the search')}
          description={equipment.length === 0 ? t('Add each torque wrench, gauge and tester that must be calibrated, with its interval.') : undefined}
        />
      }
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Equipment')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Asset tag, name, serial or location')}
      aria-label={t('Search equipment')}
      inputSize="sm"
    />
  )

  const modals = (
    <>
      {creating ? <EquipmentFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <EquipmentFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
      {recording ? <CalibrationRecordModal open onClose={() => setRecording(null)} equipment={recording} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Ruler" title={t('Equipment Calibration')} subtitle={t('Track tool calibration and certifications')} />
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
        <PageHeader icon="Ruler" title={t('Equipment Calibration')} subtitle={t('Track tool calibration and certifications')} />
        {newButton}
      </div>
      {modals}
      {figures}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}
