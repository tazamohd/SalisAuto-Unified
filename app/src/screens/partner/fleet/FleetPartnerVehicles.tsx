import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import type { FltVehicleDraft, FltVehicles } from '@/data/repository/rows-fleet-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrPanel, CrStatRow, useUndoToast } from '@/screens/control-room/parts'
import { useFltActions, useFltVehicles } from './data'
import { FltBoundary, FltLines, useFltRun, type FltLine } from './parts'
import { fill, useFltText } from './text-fleet'

type VehicleFilter = 'all' | 'ws' | 'doc'

/** «المركبات والسائقون» — every vehicle with its odometer, next service,
 *  driver and papers (FLTVehicles.Web). The cards filter the list; a vehicle
 *  whose papers are expiring carries the action that renews them. */
export function FleetPartnerVehicles() {
  const { t } = usePreferences()
  const vehicles = useFltVehicles()
  return (
    <FltBoundary query={vehicles} header={<PageHeader title={t('Vehicles & drivers')} titleEn="Vehicles & drivers" />}>
      {(data) => <VehiclesBody data={data} />}
    </FltBoundary>
  )
}

function VehiclesBody({ data }: { data: FltVehicles }) {
  const { t } = usePreferences()
  const text = useFltText()
  const say = useUndoToast()
  const { addVehicle } = useFltActions()
  const { busy, run } = useFltRun()
  const [filter, setFilter] = useState<VehicleFilter>('all')
  const [open, setOpen] = useState(false)

  const cards = [
    { key: 'all' as const, label: t('Vehicles'), value: data.counts.all },
    { key: 'ws' as const, label: t('In workshops'), value: data.counts.inWorkshops },
    { key: 'doc' as const, label: t('Documents expiring'), value: data.counts.documentsExpiring, attention: true },
  ]

  const lines: FltLine[] = data.rows
    .filter((v) => filter === 'all' || v.filter === filter)
    .map((v) => ({
      id: v.id,
      title: `${text.model(v.model)} ${v.year} · ${v.plate}`,
      subtitle: [text.vehicleCaption(v.caption), v.caption === 'added' && v.driver ? text.name(v.driver) : null].filter(Boolean).join(' · '),
      chip: v.chip ? { label: text.chip(v.chip), tone: v.tone } : undefined,
      value: v.odometerKm.toLocaleString('en-US'),
      action: v.action && v.outcome ? { label: text.action(v.action), outcome: text.outcome(v.outcome) } : undefined,
      done: Boolean(data.outcomes[v.id]),
    }))

  const submit = async (draft: FltVehicleDraft) => {
    try {
      const done = await addVehicle.mutateAsync(draft)
      setOpen(false)
      say(t('Vehicle added · we fetch its details from the VIN'), done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <>
      <PageHeader
        title={t('Vehicles & drivers')}
        titleEn="Vehicles & drivers"
        subtitle={t('Odometer, upcoming service, driver and documents for every vehicle')}
        primaryAction={
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Icon name="Plus" size={18} />
            {t('Add vehicle')}
          </Button>
        }
      />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Vehicles & drivers')}>
            <FltLines lines={lines} onRun={(line) => void run(line)} busy={busy} />
          </CrPanel>
        </div>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Fleet')}>
            <CrStatRow label={t('Average age')} value={fill(t('{years} years'), { years: data.stats.avgAgeYears })} />
            <CrStatRow label={t('Cost per kilometre')} value={data.stats.costPerKm} mono />
            <CrStatRow label={t('Vehicles without a driver')} value={data.stats.withoutDriver} mono />
          </CrPanel>
          <CrPanel title={t('Odometer')}>
            <p className="m-0 text-sm leading-relaxed text-body">
              {t('Updated from the last workshop visit or by the driver through a monthly WhatsApp link.')}
            </p>
          </CrPanel>
        </div>
      </div>

      <AddVehicleDrawer open={open} onClose={() => setOpen(false)} onSubmit={(draft) => void submit(draft)} busy={addVehicle.isPending} />
    </>
  )
}

function AddVehicleDrawer({
  open,
  onClose,
  onSubmit,
  busy,
}: {
  open: boolean
  onClose: () => void
  onSubmit: (draft: FltVehicleDraft) => void
  busy: boolean
}) {
  const { t } = usePreferences()
  const [draft, setDraft] = useState<FltVehicleDraft>(() => ({ plate: 'RUH 5530', vin: 'JTDBR32E...', driver: t('Salman Al-Qahtani'), odometer: '12,400' }))
  const set = (key: keyof FltVehicleDraft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }))

  return (
    <Drawer open={open} onClose={onClose} title={t('Add vehicle')} width="w-[440px] max-w-full">
      <div className="flex flex-col gap-3.5">
        <Field label={t('Plate')} value={draft.plate} onChange={set('plate')} />
        <Field label={t('VIN')} value={draft.vin} onChange={set('vin')} ltr />
        <Field label={t('Driver')} value={draft.driver} onChange={set('driver')} />
        <Field label={t('Odometer')} value={draft.odometer} onChange={set('odometer')} ltr />
        <Button variant="primary" size="lg" loading={busy} onClick={() => onSubmit(draft)}>
          {t('Add')}
        </Button>
      </div>
    </Drawer>
  )
}

function Field({ label, value, onChange, ltr }: { label: string; value: string; onChange: (value: string) => void; ltr?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-heading">{label}</span>
      <Input size="lg" value={value} dir={ltr ? 'ltr' : undefined} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
