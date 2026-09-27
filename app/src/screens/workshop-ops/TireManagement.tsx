import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AbsentNote, KpiGrid, Labeled, OpsPage, Section, ServerTotalsNote, VehicleSelect, useOpsAction, when } from './OpsKit'
import { liveOnly, opsApi, treadMm } from './ops-api'
import { useTyreSummary } from './useWorkshopOps'

/** Tire Management (BLK-013 wave 2 · pack AC). Was a zero-stat kit.
 *
 *  Tyre sets belong to a vehicle; each tyre has a position, brand, size and
 *  DOT date code; tread depth is recorded in an append-only ledger in tenths
 *  of a millimetre — an integer, so `7.2 mm` is `72` and never a float. The
 *  latest reading is the tyre's current one. Totals, including tyres below the
 *  1.6 mm legal minimum, come from `GET /vehicles/tyres/summary`.
 *
 *  Honestly absent: rotation schedules. Nothing records a rotation plan or a
 *  due date, so the design's "due for rotation" count is not shown. */
type TyreSet = RowOf<'tyreSets'>
type Tyre = RowOf<'tyres'>

const POSITIONS = ['fl', 'fr', 'rl', 'rr', 'spare'] as const
const POSITION_LABEL: Record<string, string> = {
  fl: 'Front left',
  fr: 'Front right',
  rl: 'Rear left',
  rr: 'Rear right',
  spare: 'Spare',
}
const SEASON_LABEL: Record<string, string> = { summer: 'Summer', winter: 'Winter', all_season: 'All season' }
const STATUS_LABEL: Record<string, string> = { fitted: 'Fitted', stored: 'In storage', disposed: 'Disposed' }
const LEGAL_MIN_TENTHS = 16

/** `"7.2"` → `72`, parsed as text so no float is ever involved. Null when it is
 *  not a depth with at most one decimal place. */
export function tenthsFrom(text: string): number | null {
  const match = /^(\d{1,2})(?:[.,](\d))?$/.exec(text.trim())
  if (!match) return null
  return Number(match[1]) * 10 + Number(match[2] ?? '0')
}

/** `"2523"` → week 25 of 2023, or null. Mirrors the contract's `decodeDotDate`. */
function dotLabel(code: string | null, t: (s: string) => string): string {
  if (!code || !/^\d{4}$/.test(code)) return '—'
  const week = Number(code.slice(0, 2))
  if (week < 1 || week > 53) return code
  return `${t('Week')} ${week} · ${2000 + Number(code.slice(2))}`
}

function SetDetail({ set }: { set: TyreSet }) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const tyres = useCollection('tyres', { filter: { tyreSetId: set._id ?? '' } })
  const history = useCollection('tyreMeasurements', { filter: { tyreSetId: set._id ?? '' } })
  const create = useCreate('tyres')
  const action = useOpsAction(['tyres', 'tyreMeasurements'])
  const mayAdd = can('vehicles', 'c')
  const mayMeasure = can('vehicles', 'e') || can('jobcards', 'e')
  const [draft, setDraft] = useState({ position: 'fl', brand: '', size: '', dotCode: '' })
  const [readings, setReadings] = useState<Record<string, string>>({})

  const rows = (tyres.data ?? []) as readonly Tyre[]
  const addTyre = async () => {
    await action.run(
      () =>
        create.mutateAsync({
          input: {
            tyreSetId: set._id,
            position: draft.position as Tyre['position'],
            brand: draft.brand.trim(),
            size: draft.size.trim(),
            ...(draft.dotCode.trim() ? { dotCode: draft.dotCode.trim() } : {}),
          },
        }),
      'Tyre added',
    )
    setDraft({ position: 'fl', brand: '', size: '', dotCode: '' })
  }
  const measure = async (tyre: Tyre) => {
    const tenths = tenthsFrom(readings[tyre._id ?? ''] ?? '')
    if (tenths === null || !tyre._id) return
    const id = tyre._id
    await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.measureTyre(id, tenths)
    }, 'Tread recorded')
    setReadings({ ...readings, [id]: '' })
  }

  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <p className="m-0 text-muted">{`${set.vehicleLabel} · ${t(SEASON_LABEL[set.season] ?? set.season)}`}</p>
      {tyres.isError ? (
        <ErrorState description={tyres.error?.message} onRetry={() => void tyres.refetch()} />
      ) : rows.length === 0 ? (
        <p className="m-0 text-muted">{t('No tyres recorded on this set')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((tyre) => {
            const low = tyre.latestTreadTenthsMm !== null && tyre.latestTreadTenthsMm < LEGAL_MIN_TENTHS
            return (
              <li key={tyre._id ?? tyre.position} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-heading">{`${t(POSITION_LABEL[tyre.position] ?? tyre.position)} · ${tyre.brand}`}</span>
                  <Badge
                    background={low ? 'var(--tint-orange)' : 'var(--tint-blue)'}
                    color={low ? 'var(--salis-orange)' : 'var(--salis-blue)'}
                  >
                    {tyre.latestTreadTenthsMm === null ? t('Not measured') : treadMm(tyre.latestTreadTenthsMm)}
                  </Badge>
                </div>
                <p className="m-0 text-muted">
                  <span dir="ltr">{tyre.size}</span> · {`${t('DOT')}: ${dotLabel(tyre.dotCode, t)}`}
                  {tyre.lastMeasuredAt ? ` · ${when(tyre.lastMeasuredAt, language)}` : ''}
                </p>
                {mayMeasure ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      inputSize="sm"
                      dir="ltr"
                      inputMode="decimal"
                      value={readings[tyre._id ?? ''] ?? ''}
                      onChange={(e) => setReadings({ ...readings, [tyre._id ?? '']: e.target.value })}
                      placeholder="7.2"
                      aria-label={`${t('Tread depth (mm)')}: ${t(POSITION_LABEL[tyre.position] ?? tyre.position)}`}
                      className="w-24"
                    />
                    <Button
                      size="sm"
                      variant="subtle"
                      onClick={() => void measure(tyre)}
                      disabled={!opsApi || action.busy || tenthsFrom(readings[tyre._id ?? ''] ?? '') === null}
                    >
                      <Icon name="Ruler" size={13} />
                      {t('Record Tread')}
                    </Button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
      {mayAdd ? (
        <div className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">
          <Select value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })} aria-label={t('Position')}>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {t(POSITION_LABEL[p] ?? p)}
              </option>
            ))}
          </Select>
          <Input value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} placeholder={t('Brand')} aria-label={t('Brand')} />
          <Input value={draft.size} dir="ltr" onChange={(e) => setDraft({ ...draft, size: e.target.value })} placeholder="235/45 R18" aria-label={t('Size')} />
          <Input value={draft.dotCode} dir="ltr" inputMode="numeric" onChange={(e) => setDraft({ ...draft, dotCode: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="2523" aria-label={t('DOT date code')} />
          <div className="sm:col-span-2">
            <Button size="sm" onClick={() => void addTyre()} disabled={action.busy || !draft.brand.trim() || !draft.size.trim()}>
              <Icon name="Plus" size={13} />
              {t('Add Tyre')}
            </Button>
          </div>
        </div>
      ) : null}
      <div>
        <p className="m-0 mb-1 text-[12.5px] font-semibold text-heading">{t('Measurement History')}</p>
        {(history.data ?? []).length === 0 ? (
          <p className="m-0 text-muted">{t('No measurements recorded yet')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {(history.data ?? []).map((m) => {
              const tyre = rows.find((r) => r._id === m.tyreId)
              return (
                <li key={m._id ?? `${m.tyreId}-${m.measuredAt}`} className="flex justify-between gap-2 text-muted">
                  <span>{tyre ? t(POSITION_LABEL[tyre.position] ?? tyre.position) : '—'}</span>
                  <span dir="ltr" className="font-mono">{treadMm(m.treadTenthsMm)}</span>
                  <span>{when(m.measuredAt, language)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

export function TireManagement() {
  const { t } = usePreferences()
  const { can } = useSession()
  const summary = useTyreSummary()
  const sets = useCollection('tyreSets')
  const create = useCreate('tyreSets')
  const action = useOpsAction(['tyreSets'])
  const mayAdd = can('vehicles', 'c')
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ vehicleId: '', label: '', season: 'all_season' })
  const [viewing, setViewing] = useState<TyreSet | null>(null)

  const rows = (sets.data ?? []) as readonly TyreSet[]
  const kpis = summary.data
    ? [
        { label: t('Tire Sets'), value: String(summary.data.sets), icon: 'CircleDot' },
        { label: t('Tyres'), value: String(summary.data.tyres), icon: 'Disc' },
        { label: t('Below 1.6 mm'), value: String(summary.data.belowLegalMinimum), icon: 'AlertTriangle', attention: summary.data.belowLegalMinimum > 0 },
        { label: t('Never Measured'), value: String(summary.data.neverMeasured), icon: 'Ruler' },
      ]
    : []

  const addSet = async () => {
    await action.run(
      () => create.mutateAsync({ input: { vehicleId: draft.vehicleId, label: draft.label.trim(), season: draft.season as TyreSet['season'] } }),
      'Tyre set added',
    )
    setAdding(false)
    setDraft({ vehicleId: '', label: '', season: 'all_season' })
  }

  const statusBadge = (row: TyreSet) => (
    <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t(STATUS_LABEL[row.status] ?? row.status)}</Badge>
  )
  const columns: Column<TyreSet>[] = [
    { header: 'Vehicle', cell: (row) => row.vehicleLabel },
    { header: 'Set', cell: (row) => <span className="font-medium text-heading">{row.label}</span> },
    { header: 'Season', cell: (row) => t(SEASON_LABEL[row.season] ?? row.season) },
    { header: 'Status', cell: statusBadge },
  ]

  return (
    <OpsPage
      icon="CircleDot"
      title={t('Tire Management')}
      subtitle={t('Tyre sets, DOT dates and tread depth per vehicle')}
      action={
        mayAdd ? (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Icon name="Plus" size={14} />
            {t('Add Tire Set')}
          </Button>
        ) : null
      }
    >
      {opsApi === null ? <ServerTotalsNote endpoint="vehicles/tyres/summary" /> : null}
      <KpiGrid kpis={kpis} />
      <AbsentNote>{t('Rotation schedules are not recorded, so nothing is shown as due for rotation.')}</AbsentNote>

      <Section title={t('Tire Sets')}>
        {sets.isError ? (
          <ErrorState description={sets.error?.message} onRetry={() => void sets.refetch()} />
        ) : (
          <DataTable
            caption="Tire sets"
            columns={columns}
            rows={rows}
            loading={sets.isLoading}
            rowKey={(row, index) => row._id ?? `${row.label}-${index}`}
            onRowClick={setViewing}
            empty={<EmptyState icon="CircleDot" title={t('No tyre sets recorded yet')} description={t('Add a vehicle’s tyre set to track its tread.')} />}
            mobileCard={(row) => (
              <>
                <MobileCardHeader title={row.label} trailing={statusBadge(row)} />
                <MobileCardRow label={t('Vehicle')} value={row.vehicleLabel} />
                <MobileCardRow label={t('Season')} value={t(SEASON_LABEL[row.season] ?? row.season)} />
              </>
            )}
          />
        )}
      </Section>

      <Modal open={viewing !== null} onClose={() => setViewing(null)} title="Tire Set" icon="CircleDot" variant="data">
        {viewing ? <SetDetail set={viewing} /> : null}
      </Modal>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add Tire Set"
        icon="CircleDot"
        footer={
          <Button onClick={() => void addSet()} disabled={action.busy || !draft.vehicleId || !draft.label.trim()}>
            {t('Save')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Vehicle')}>
            <VehicleSelect value={draft.vehicleId} onChange={(vehicleId) => setDraft({ ...draft, vehicleId })} />
          </Labeled>
          <Labeled label={t('Label')}>
            <Input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} aria-label={t('Label')} />
          </Labeled>
          <Labeled label={t('Season')}>
            <Select value={draft.season} onChange={(e) => setDraft({ ...draft, season: e.target.value })} aria-label={t('Season')}>
              {Object.entries(SEASON_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </Select>
          </Labeled>
        </div>
      </Modal>
    </OpsPage>
  )
}
