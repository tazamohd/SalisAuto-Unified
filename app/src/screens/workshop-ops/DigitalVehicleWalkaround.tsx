import { useState } from 'react'
import { StatusChip } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import type { DamageMarkRow } from '@/data/repository'
import { useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AbsentNote, JobSelect, KpiGrid, Labeled, OpsPage, Section, ServerTotalsNote, VehicleSelect, useOpsAction, when } from './OpsKit'
import { PhotoGrid } from './PhotoGrid'
import { fuelLabel, liveOnly, opsApi } from './ops-api'
import { useWalkaroundSummary } from './useWorkshopOps'

/** Digital Vehicle Walkaround (BLK-013 wave 2 · pack AC). Was a zero-stat kit.
 *
 *  A walkaround records a car's condition at handover — odometer, fuel in
 *  eighths of a tank, and damage marks on named zones — with the photos that
 *  evidence it, stored in the media store and fetched through their
 *  authenticated route. Totals come from `GET /workshop/walkarounds/summary`.
 *
 *  Honestly absent: the design's "shared with customer" and "awaiting review"
 *  counts. Nothing sends a walkaround to a customer and nothing reviews one, so
 *  neither is shown as a zero. */
type Walkaround = RowOf<'vehicleWalkarounds'>

const ZONES = ['front', 'rear', 'left', 'right', 'roof', 'bonnet', 'boot', 'windscreen', 'wheels', 'interior'] as const
const ZONE_LABEL: Record<string, string> = {
  front: 'Front',
  rear: 'Rear',
  left: 'Left side',
  right: 'Right side',
  roof: 'Roof',
  bonnet: 'Bonnet',
  boot: 'Boot',
  windscreen: 'Windscreen',
  wheels: 'Wheels',
  interior: 'Interior',
}
const DAMAGE = ['scratch', 'dent', 'crack', 'chip', 'scuff', 'missing', 'other'] as const
const DAMAGE_LABEL: Record<string, string> = {
  scratch: 'Scratch',
  dent: 'Dent',
  crack: 'Crack',
  chip: 'Chip',
  scuff: 'Scuff',
  missing: 'Missing part',
  other: 'Other',
}
const KIND_LABEL: Record<string, string> = { checkin: 'Check-In', checkout: 'Check-Out' }

interface Draft {
  subject: 'vehicle' | 'job'
  vehicleId: string
  jobCardId: string
  kind: 'checkin' | 'checkout'
  odometer: string
  fuel: string
  damage: DamageMarkRow[]
  zone: string
  damageKind: string
  note: string
  notes: string
  /* The reason a supervisor gave for recording a reading below the vehicle's
   * highest earlier one (CC-04). Empty until someone writes one: the server
   * refuses the reading without it. */
  overrideReason: string
}

const BLANK: Draft = {
  subject: 'vehicle',
  vehicleId: '',
  jobCardId: '',
  kind: 'checkin',
  odometer: '',
  fuel: '',
  damage: [],
  zone: 'front',
  damageKind: 'scratch',
  note: '',
  notes: '',
  overrideReason: '',
}

function WalkaroundDetail({ walkaround, mayRecord }: { walkaround: Walkaround; mayRecord: boolean }) {
  const { t } = usePreferences()
  const photos = useCollection('workshopPhotos', { filter: { walkaroundId: walkaround._id ?? '' } })
  const action = useOpsAction(['workshopPhotos'])
  const [file, setFile] = useState<File | null>(null)

  const upload = async () => {
    await action.run(async () => {
      if (!opsApi || !file || !walkaround._id) throw liveOnly()
      return opsApi.uploadWalkaroundPhoto(walkaround._id, file)
    }, 'Photo saved')
    setFile(null)
  }

  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <p className="m-0 text-muted">
        {`${t(KIND_LABEL[walkaround.kind] ?? walkaround.kind)} · ${t('Odometer')}: ${walkaround.odometerKm ?? '—'} · ${t('Fuel')}: ${fuelLabel(walkaround.fuelEighths)}`}
      </p>
      {walkaround.damage.length === 0 ? (
        <p className="m-0 text-muted">{t('No damage marked')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {walkaround.damage.map((mark, index) => (
            <li key={`${mark.zone}-${index}`} className="text-heading">
              {`${t(ZONE_LABEL[mark.zone] ?? mark.zone)} — ${t(DAMAGE_LABEL[mark.kind] ?? mark.kind)}`}
              {mark.note ? <span className="text-muted">{` · ${mark.note}`}</span> : null}
            </li>
          ))}
        </ul>
      )}
      {walkaround.notes ? <p className="m-0 text-body">{walkaround.notes}</p> : null}
      {photos.isError ? (
        <ErrorState description={photos.error?.message} onRetry={() => void photos.refetch()} />
      ) : (photos.data ?? []).length === 0 ? (
        <p className="m-0 text-muted">{t('No photos yet')}</p>
      ) : (
        <PhotoGrid photos={photos.data ?? []} />
      )}
      {mayRecord ? (
        <div className="flex flex-wrap items-end gap-2">
          <Labeled label={t('Photo')}>
            <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-label={t('Photo')} />
          </Labeled>
          <Button size="sm" onClick={() => void upload()} disabled={!opsApi || !file || action.busy}>
            <Icon name="Upload" size={13} />
            {t('Upload')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function DigitalVehicleWalkaround() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const summary = useWalkaroundSummary()
  const walkarounds = useCollection('vehicleWalkarounds')
  const action = useOpsAction(['vehicleWalkarounds'])
  const mayRecord = can('jobcards', 'c') || can('jobcards', 'e')

  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(BLANK)
  const [viewing, setViewing] = useState<Walkaround | null>(null)

  const rows = (walkarounds.data ?? []) as readonly Walkaround[]
  const kpis = summary.data
    ? [
        { label: t('Walkarounds'), value: String(summary.data.walkarounds), icon: 'Camera' },
        { label: t('With Damage'), value: String(summary.data.withDamage), icon: 'AlertTriangle', attention: summary.data.withDamage > 0 },
        { label: t('Damage Marks'), value: String(summary.data.damageMarks), icon: 'Crosshair' },
        { label: t('Photos'), value: String(summary.data.photos), icon: 'Image' },
      ]
    : []

  const addMark = () =>
    setDraft({
      ...draft,
      damage: [...draft.damage, { zone: draft.zone, kind: draft.damageKind, ...(draft.note.trim() ? { note: draft.note.trim() } : {}) }],
      note: '',
    })

  const record = async () => {
    const odometer = draft.odometer.trim() === '' ? undefined : Number.parseInt(draft.odometer, 10)
    const fuel = draft.fuel === '' ? undefined : Number(draft.fuel)
    const created = await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.recordWalkaround({
        ...(draft.subject === 'vehicle' ? { vehicleId: draft.vehicleId } : { jobCardId: draft.jobCardId }),
        kind: draft.kind,
        ...(odometer !== undefined && Number.isFinite(odometer) ? { odometerKm: odometer } : {}),
        ...(fuel !== undefined ? { fuelEighths: fuel } : {}),
        damage: draft.damage,
        ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {}),
        /* Only sent when a supervisor has written a reason: the server refuses
         * a reading below the vehicle's highest earlier one without it. */
        ...(draft.overrideReason.trim() ? { odometerOverride: { reason: draft.overrideReason.trim() } } : {}),
      })
    }, 'Walkaround recorded')
    if (created) {
      setOpen(false)
      setDraft(BLANK)
      setViewing(created)
    }
  }

  const columns: Column<Walkaround>[] = [
    { header: 'Vehicle', cell: (row) => row.vehicleLabel },
    { header: 'Type', cell: (row) => t(KIND_LABEL[row.kind] ?? row.kind) },
    { header: 'Odometer', cell: (row) => (row.odometerKm === null ? '—' : `${row.odometerKm} km`), code: true },
    { header: 'Fuel', cell: (row) => fuelLabel(row.fuelEighths), code: true },
    {
      header: 'Damage',
      cell: (row) =>
        row.damageCount > 0 ? (
          <StatusChip tone="attention">
            <span dir="ltr" className="font-mono">{String(row.damageCount)}</span>
          </StatusChip>
        ) : (
          <span className="text-muted">{t('None')}</span>
        ),
    },
    { header: 'When', cell: (row) => when(row._createdAt, language) },
  ]

  const subjectReady = draft.subject === 'vehicle' ? draft.vehicleId !== '' : draft.jobCardId !== ''

  return (
    <OpsPage
      icon="Camera"
      title={t('Digital Vehicle Walkaround')}
      subtitle={t('Photo record of vehicle condition at handover')}
      action={
        mayRecord ? (
          <Button size="sm" onClick={() => setOpen(true)} disabled={!opsApi}>
            <Icon name="Camera" size={14} />
            {t('Start Walkaround')}
          </Button>
        ) : null
      }
    >
      {opsApi === null ? <ServerTotalsNote endpoint="workshop/walkarounds/summary" /> : null}
      <KpiGrid kpis={kpis} />
      <AbsentNote>{t('Sharing a walkaround with the customer and reviewing it are not tracked, so neither is counted.')}</AbsentNote>

      <Section title={t('Recent Walkarounds')}>
        {walkarounds.isError ? (
          <ErrorState description={walkarounds.error?.message} onRetry={() => void walkarounds.refetch()} />
        ) : (
          <DataTable
            caption="Recent walkarounds"
            columns={columns}
            rows={rows}
            loading={walkarounds.isLoading}
            rowKey={(row, index) => row._id ?? `${row.vehicleLabel}-${index}`}
            onRowClick={setViewing}
            empty={<EmptyState icon="Camera" title={t('No walkarounds recorded yet')} description={t('Walkarounds appear here as vehicles are received.')} />}
            mobileCard={(row) => (
              <>
                <MobileCardHeader title={row.vehicleLabel} trailing={<span className="text-xs text-muted">{t(KIND_LABEL[row.kind] ?? row.kind)}</span>} />
                <MobileCardRow label={t('Damage')} value={String(row.damageCount)} />
                <MobileCardRow label={t('Fuel')} value={fuelLabel(row.fuelEighths)} />
                <MobileCardRow label={t('When')} value={when(row._createdAt, language)} />
              </>
            )}
          />
        )}
      </Section>

      <Modal open={viewing !== null} onClose={() => setViewing(null)} title="Walkaround" icon="Camera" variant="data">
        {viewing ? <WalkaroundDetail walkaround={viewing} mayRecord={mayRecord} /> : null}
      </Modal>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Start Walkaround"
        icon="Camera"
        variant="data"
        footer={
          <Button onClick={() => void record()} disabled={action.busy || !subjectReady}>
            {t('Save')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Of')}>
            <Select value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value as Draft['subject'] })} aria-label={t('Of')}>
              <option value="vehicle">{t('Vehicle')}</option>
              <option value="job">{t('Job Card')}</option>
            </Select>
          </Labeled>
          {draft.subject === 'vehicle' ? (
            <Labeled label={t('Vehicle')}>
              <VehicleSelect value={draft.vehicleId} onChange={(vehicleId) => setDraft({ ...draft, vehicleId })} />
            </Labeled>
          ) : (
            <Labeled label={t('Job Card')}>
              <JobSelect value={draft.jobCardId} onChange={(jobCardId) => setDraft({ ...draft, jobCardId })} />
            </Labeled>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Labeled label={t('Type')}>
              <Select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Draft['kind'] })} aria-label={t('Type')}>
                <option value="checkin">{t('Check-In')}</option>
                <option value="checkout">{t('Check-Out')}</option>
              </Select>
            </Labeled>
            <Labeled label={t('Odometer (km)')}>
              <Input inputMode="numeric" dir="ltr" value={draft.odometer} onChange={(e) => setDraft({ ...draft, odometer: e.target.value.replace(/\D/g, '') })} aria-label={t('Odometer (km)')} />
            </Labeled>
            <Labeled label={t('Fuel (eighths)')}>
              <Select value={draft.fuel} onChange={(e) => setDraft({ ...draft, fuel: e.target.value })} aria-label={t('Fuel (eighths)')}>
                <option value="">{t('Not recorded')}</option>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={String(n)}>
                    {`${n}/8`}
                  </option>
                ))}
              </Select>
            </Labeled>
          </div>
          {/* A reading below the vehicle's highest earlier one is a rollback:
           * the server refuses it unless a supervisor gives a reason. The
           * field sits under the reading it explains. */}
          <Labeled label={t('Supervisor override reason')}>
            <Input
              value={draft.overrideReason}
              onChange={(e) => setDraft({ ...draft, overrideReason: e.target.value })}
              maxLength={500}
              placeholder={t('Only if the reading is lower than the vehicle’s last one.')}
              aria-label={t('Supervisor override reason')}
            />
          </Labeled>
          <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
            <p className="m-0 text-[12.5px] font-semibold text-heading">{t('Damage Marks')}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Select value={draft.zone} onChange={(e) => setDraft({ ...draft, zone: e.target.value })} aria-label={t('Zone')}>
                {ZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {t(ZONE_LABEL[zone] ?? zone)}
                  </option>
                ))}
              </Select>
              <Select value={draft.damageKind} onChange={(e) => setDraft({ ...draft, damageKind: e.target.value })} aria-label={t('Damage')}>
                {DAMAGE.map((kind) => (
                  <option key={kind} value={kind}>
                    {t(DAMAGE_LABEL[kind] ?? kind)}
                  </option>
                ))}
              </Select>
              <Input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder={t('Note')} aria-label={t('Note')} />
            </div>
            <div>
              <Button size="sm" variant="subtle" onClick={addMark}>
                <Icon name="Plus" size={13} />
                {t('Add Mark')}
              </Button>
            </div>
            {draft.damage.length > 0 ? (
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[12.5px]">
                {draft.damage.map((mark, index) => (
                  <li key={`${mark.zone}-${index}`} className="flex items-center justify-between gap-2">
                    <span>{`${t(ZONE_LABEL[mark.zone] ?? mark.zone)} — ${t(DAMAGE_LABEL[mark.kind] ?? mark.kind)}${mark.note ? ` · ${mark.note}` : ''}`}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDraft({ ...draft, damage: draft.damage.filter((_, i) => i !== index) })}
                      aria-label={t('Remove mark')}
                    >
                      <Icon name="X" size={13} />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <Labeled label={t('Notes')}>
            <Input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} aria-label={t('Notes')} />
          </Labeled>
        </div>
      </Modal>
    </OpsPage>
  )
}
