import { useMemo, useState, type FormEvent } from 'react'
import { decodeVin, FLEET_DOCUMENT_LABEL, type FleetVehicleCreate } from '@contract'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { PartnerField } from '@/components/partner/PartnerField'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { FilterChips } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { partnerApi } from '@/data/repository/apis-partner'
import type { FleetDriver, FleetVehicle } from '@/data/repository/apis-partner-fleet'
import { RepositoryError } from '@/data/repository/types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { errorText, FleetBoundary, useFleetGrants, useFleetLoad } from './shared'

/** The fleet's vehicles (`FLTVehicles`).
 *
 *  A member confined to some vehicles (a driver) sees only those, and cannot add
 *  one: the server filters the list and refuses the add, and the screen merely
 *  does not offer what would be refused. The odometer can only go forward; the
 *  server says so in a message the form shows under the field. */

type Filter = 'all' | 'service' | 'documents' | 'workshop' | 'retired'

interface Loaded {
  vehicles: FleetVehicle[]
  drivers: FleetDriver[]
}

interface Draft {
  plate: string
  vin: string
  makeModel: string
  year: string
  odometerKm: string
  driverId: string
  costCenter: string
  serviceIntervalKm: string
  lastServiceKm: string
  registrationExpiresOn: string
  insuranceExpiresOn: string
  inspectionExpiresOn: string
}

const EMPTY: Draft = {
  plate: '',
  vin: '',
  makeModel: '',
  year: '',
  odometerKm: '0',
  driverId: '',
  costCenter: '',
  serviceIntervalKm: '',
  lastServiceKm: '',
  registrationExpiresOn: '',
  insuranceExpiresOn: '',
  inspectionExpiresOn: '',
}

const draftOf = (v: FleetVehicle): Draft => ({
  plate: v.plate,
  vin: v.vin ?? '',
  makeModel: v.makeModel,
  year: v.year === null ? '' : String(v.year),
  odometerKm: String(v.odometerKm),
  driverId: v.driverId ?? '',
  costCenter: v.costCenter ?? '',
  serviceIntervalKm: v.serviceIntervalKm === null ? '' : String(v.serviceIntervalKm),
  lastServiceKm: v.lastServiceKm === null ? '' : String(v.lastServiceKm),
  registrationExpiresOn: v.registrationExpiresOn ?? '',
  insuranceExpiresOn: v.insuranceExpiresOn ?? '',
  inspectionExpiresOn: v.inspectionExpiresOn ?? '',
})

const whole = (text: string): number | null => (text.trim() === '' || !/^\d+$/.test(text.trim()) ? null : Number(text.trim()))

function VehicleForm({
  editing,
  drivers,
  canAdd,
  onClose,
  onSaved,
}: {
  editing: FleetVehicle | null
  drivers: FleetDriver[]
  canAdd: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft>(editing ? draftOf(editing) : EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({})
  const [busy, setBusy] = useState(false)
  const [registryNote, setRegistryNote] = useState<string | null>(null)
  const set = (key: keyof Draft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }))
  const decoded = useMemo(() => (draft.vin.trim().length === 17 ? decodeVin(draft.vin) : null), [draft.vin])

  async function lookUp() {
    if (!partnerApi) return
    setRegistryNote(null)
    try {
      await partnerApi.fleetRegistryLookup({ plate: draft.plate.trim(), vin: draft.vin.trim() || undefined })
    } catch (cause) {
      setRegistryNote(errorText(cause, language, t))
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!partnerApi) return
    const next: Partial<Record<keyof Draft, string>> = {}
    if (!draft.plate.trim()) next.plate = t('Enter the plate.')
    if (!draft.makeModel.trim()) next.makeModel = t('Enter the make and model.')
    const odometer = whole(draft.odometerKm)
    if (odometer === null) next.odometerKm = t('Enter the odometer reading in whole kilometres.')
    setErrors(next)
    if (Object.keys(next).length > 0 || odometer === null) return

    const body: FleetVehicleCreate = {
      plate: draft.plate.trim(),
      vin: draft.vin.trim() ? draft.vin.trim() : null,
      makeModel: draft.makeModel.trim(),
      year: whole(draft.year),
      odometerKm: odometer,
      driverId: draft.driverId || null,
      costCenter: draft.costCenter.trim() || null,
      serviceIntervalKm: whole(draft.serviceIntervalKm),
      lastServiceKm: whole(draft.lastServiceKm),
      registrationExpiresOn: draft.registrationExpiresOn || null,
      insuranceExpiresOn: draft.insuranceExpiresOn || null,
      inspectionExpiresOn: draft.inspectionExpiresOn || null,
    }
    setBusy(true)
    try {
      if (editing) await partnerApi.fleetUpdateVehicle(editing.id, body)
      else await partnerApi.fleetAddVehicle(body)
      toast.show({ title: editing ? t('Vehicle updated') : t('Vehicle added') })
      onSaved()
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.status !== 0 && cause.field && cause.field in draft) {
        setErrors({ [cause.field]: errorText(cause, language, t) })
      } else {
        toast.show({ title: t('Error'), description: errorText(cause, language, t), error: true })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? t('Edit vehicle') : t('Add a vehicle')}
      variant="data"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="fleet-vehicle-form" loading={busy} disabled={!editing && !canAdd}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <form id="fleet-vehicle-form" onSubmit={(e) => void save(e)} className="flex flex-col gap-4" noValidate>
        <PartnerField label={t('Plate')} error={errors.plate}>
          {(p) => <Input {...p} dir="ltr" value={draft.plate} onChange={(e) => set('plate')(e.target.value)} />}
        </PartnerField>
        <PartnerField
          label={t('VIN')}
          hint={decoded ? (decoded.valid ? [decoded.make, decoded.modelYear].filter(Boolean).join(' · ') || t('Valid VIN') : t('This VIN does not check out.')) : t('17 characters, without I, O or Q.')}
          error={errors.vin}
        >
          {(p) => <Input {...p} dir="ltr" value={draft.vin} onChange={(e) => set('vin')(e.target.value.toUpperCase())} />}
        </PartnerField>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => void lookUp()} disabled={!draft.plate.trim()}>
            {t('Look up in the national registry')}
          </Button>
        </div>
        {registryNote ? <Alert variant="warning">{registryNote}</Alert> : null}
        <PartnerField label={t('Make and model')} error={errors.makeModel}>
          {(p) => <Input {...p} value={draft.makeModel} onChange={(e) => set('makeModel')(e.target.value)} />}
        </PartnerField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PartnerField label={t('Model year')} error={errors.year}>
            {(p) => <Input {...p} dir="ltr" inputMode="numeric" value={draft.year} onChange={(e) => set('year')(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t('Odometer (km)')} error={errors.odometerKm}>
            {(p) => <Input {...p} dir="ltr" inputMode="numeric" value={draft.odometerKm} onChange={(e) => set('odometerKm')(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t('Service every (km)')} error={errors.serviceIntervalKm}>
            {(p) => <Input {...p} dir="ltr" inputMode="numeric" value={draft.serviceIntervalKm} onChange={(e) => set('serviceIntervalKm')(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t('Last service at (km)')} error={errors.lastServiceKm}>
            {(p) => <Input {...p} dir="ltr" inputMode="numeric" value={draft.lastServiceKm} onChange={(e) => set('lastServiceKm')(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t('Driver')} error={errors.driverId}>
            {(p) => (
              <Select {...p} value={draft.driverId} onChange={(e) => set('driverId')(e.target.value)}>
                <option value="">{t('No driver')}</option>
                {drivers
                  .filter((d) => d.status === 'active' || d.id === draft.driverId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </Select>
            )}
          </PartnerField>
          <PartnerField label={t('Cost centre')} error={errors.costCenter}>
            {(p) => <Input {...p} value={draft.costCenter} onChange={(e) => set('costCenter')(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t(FLEET_DOCUMENT_LABEL.registration)} error={errors.registrationExpiresOn}>
            {(p) => <Input {...p} dir="ltr" type="date" value={draft.registrationExpiresOn} onChange={(e) => set('registrationExpiresOn')(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t(FLEET_DOCUMENT_LABEL.insurance)} error={errors.insuranceExpiresOn}>
            {(p) => <Input {...p} dir="ltr" type="date" value={draft.insuranceExpiresOn} onChange={(e) => set('insuranceExpiresOn')(e.target.value)} />}
          </PartnerField>
          <PartnerField label={t(FLEET_DOCUMENT_LABEL.inspection)} error={errors.inspectionExpiresOn}>
            {(p) => <Input {...p} dir="ltr" type="date" value={draft.inspectionExpiresOn} onChange={(e) => set('inspectionExpiresOn')(e.target.value)} />}
          </PartnerField>
        </div>
      </form>
    </Modal>
  )
}

function Vehicles({ data, reload }: { data: Loaded; reload: () => Promise<void> }) {
  const { t } = usePreferences()
  const grants = useFleetGrants()
  const [filter, setFilter] = useState<Filter>('all')
  const [form, setForm] = useState<{ editing: FleetVehicle | null } | null>(null)

  const counts = useMemo(
    () => ({
      all: data.vehicles.filter((v) => v.status === 'active').length,
      service: data.vehicles.filter((v) => v.status === 'active' && v.serviceDue).length,
      documents: data.vehicles.filter((v) => v.status === 'active' && v.expiringDocuments.length > 0).length,
      workshop: data.vehicles.filter((v) => v.atWorkshop !== null).length,
      retired: data.vehicles.filter((v) => v.status === 'retired').length,
    }),
    [data.vehicles],
  )

  const rows = data.vehicles.filter((v) => {
    switch (filter) {
      case 'service':
        return v.status === 'active' && v.serviceDue
      case 'documents':
        return v.status === 'active' && v.expiringDocuments.length > 0
      case 'workshop':
        return v.atWorkshop !== null
      case 'retired':
        return v.status === 'retired'
      default:
        return v.status === 'active'
    }
  })

  const health = (v: FleetVehicle) => (
    <span className="flex flex-wrap gap-1">
      {v.atWorkshop ? <StatusChip tone="progress">{`${t('At')} ${v.atWorkshop.workshopName}`}</StatusChip> : null}
      {v.serviceDue ? <StatusChip tone="attention">{t('Service due')}</StatusChip> : null}
      {v.expiringDocuments.map((d) => (
        <StatusChip key={d.kind} tone="attention">
          {t(FLEET_DOCUMENT_LABEL[d.kind])}
        </StatusChip>
      ))}
      {v.status === 'retired' ? <StatusChip tone="neutral">{t('Retired')}</StatusChip> : null}
      {!v.atWorkshop && !v.serviceDue && v.expiringDocuments.length === 0 && v.status === 'active' ? <StatusChip tone="done">{t('Ready')}</StatusChip> : null}
    </span>
  )

  const columns: Column<FleetVehicle>[] = [
    { header: 'Plate', kind: 'plate', cell: (v) => v.plate, sortKey: 'plate', sortValue: (v) => v.plate },
    { header: 'Vehicle', cell: (v) => v.makeModel, sortKey: 'model', sortValue: (v) => v.makeModel },
    {
      header: 'Odometer',
      code: true,
      cell: (v) => `${v.odometerKm.toLocaleString('en-US')} km`,
      sortKey: 'odometer',
      sortValue: (v) => v.odometerKm,
      align: 'end',
    },
    { header: 'Driver', cell: (v) => v.driverName ?? '—' },
    { header: 'Cost centre', cell: (v) => v.costCenter ?? '—' },
    { header: 'Status', cell: health },
  ]

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Vehicles and drivers"
        titleEn="Vehicles and drivers"
        subtitle="Every vehicle the fleet owns and where it stands."
        primaryAction={
          grants.edit ? (
            <Button onClick={() => setForm({ editing: null })}>{t('Add a vehicle')}</Button>
          ) : undefined
        }
      />
      <FilterChips
        label="Vehicle filter"
        value={filter}
        onChange={(id) => setFilter(id as Filter)}
        options={[
          { id: 'all', label: 'Active', count: counts.all },
          { id: 'service', label: 'Service due', count: counts.service },
          { id: 'documents', label: 'Documents expiring', count: counts.documents },
          { id: 'workshop', label: 'In the workshop', count: counts.workshop },
          { id: 'retired', label: 'Retired', count: counts.retired },
        ]}
      />
      {data.vehicles.length === 0 ? (
        <PartnerEmpty
          icon="Car"
          title={t('No vehicles yet')}
          description={t('Add the fleet’s vehicles to book services and follow their documents.')}
          action={grants.edit ? { label: t('Add a vehicle'), onClick: () => setForm({ editing: null }) } : undefined}
        />
      ) : (
        <DataTable
          caption="Fleet vehicles"
          columns={columns}
          rows={rows}
          rowKey={(v) => v.id}
          onRowClick={grants.edit ? (v) => setForm({ editing: v }) : undefined}
          emptyState={{ title: 'No vehicles match this filter', onClearFilters: filter === 'all' ? undefined : () => setFilter('all') }}
          mobileCard={(v) => (
            <div className="flex flex-col gap-2">
              <span className="flex items-center justify-between gap-2">
                <span dir="ltr" className="font-mono font-semibold text-heading">{v.plate}</span>
                <span dir="ltr" className="font-mono text-sm text-muted">{v.odometerKm.toLocaleString('en-US')} km</span>
              </span>
              <span className="text-sm text-body" dir="auto">{v.makeModel}</span>
              {health(v)}
            </div>
          )}
        />
      )}
      {form ? (
        <VehicleForm
          editing={form.editing}
          drivers={data.drivers}
          canAdd={grants.edit}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            void reload()
          }}
        />
      ) : null}
    </div>
  )
}

export function FleetVehicles() {
  const load = useFleetLoad(async (api) => {
    const [{ vehicles }, drivers] = await Promise.all([api.fleetVehicles(), api.fleetDrivers()])
    return { vehicles, drivers }
  })
  return <FleetBoundary load={load}>{(data) => <Vehicles data={data} reload={load.reload} />}</FleetBoundary>
}
