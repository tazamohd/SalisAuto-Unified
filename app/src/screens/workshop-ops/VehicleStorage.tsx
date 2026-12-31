import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money, formatSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { fromHalalas, typedHalalas } from '@/screens/finance/money'
import { AmountError, isUnreadableAmount } from '@/screens/finance/AmountError'
import { AbsentNote, KpiGrid, Labeled, OpsPage, Section, ServerTotalsNote, VehicleSelect, useOpsAction, when } from './OpsKit'
import { liveOnly, opsApi } from './ops-api'
import { useStorageSummary } from './useWorkshopOps'

/** Vehicle Storage (BLK-013 wave 2 · pack AC). Was a zero-stat kit.
 *
 *  Storage slots (a yard space, a tyre rack) carry a daily rate in halalas.
 *  Checking an item in copies the rate onto the stay, so a later rate change
 *  never re-prices a car already stored; releasing it records the fee — every
 *  started day, in whole halalas, computed by the server. One item per slot and
 *  one slot per item are enforced by the database. Totals come from
 *  `GET /vehicle-storage/summary`.
 *
 *  Honestly stated: a storage fee is a recorded charge on the stay. Nothing
 *  raises an invoice for it yet, so it is not presented as revenue. */
type Slot = RowOf<'storageSlots'>
type Stay = RowOf<'storedItems'>

const KIND_LABEL: Record<string, string> = { vehicle: 'Vehicle bay', tyre: 'Tyre rack', mixed: 'Vehicles or tyres' }

export function VehicleStorage() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const summary = useStorageSummary()
  const slots = useCollection('storageSlots')
  const stays = useCollection('storedItems')
  const tyreSets = useCollection('tyreSets')
  const createSlot = useCreate('storageSlots')
  const action = useOpsAction(['storageSlots', 'storedItems'])
  const mayCreate = can('vehicles', 'c')
  const mayRelease = can('vehicles', 'e')

  const [slotDraft, setSlotDraft] = useState<{ open: boolean; name: string; code: string; kind: string; rate: string }>({
    open: false,
    name: '',
    code: '',
    kind: 'mixed',
    rate: '',
  })
  const [checkIn, setCheckIn] = useState<{ open: boolean; slotId: string; kind: 'vehicle' | 'tyre_set'; vehicleId: string; tyreSetId: string }>({
    open: false,
    slotId: '',
    kind: 'vehicle',
    vehicleId: '',
    tyreSetId: '',
  })

  const slotRows = (slots.data ?? []) as readonly Slot[]
  const stayRows = (stays.data ?? []) as readonly Stay[]
  const slotName = (id: string) => slotRows.find((s) => s._id === id)?.code ?? '—'

  const s = summary.data
  const kpis = s
    ? [
        { label: t('In Storage'), value: String(s.stored), icon: 'Warehouse' },
        { label: t('Free Slots'), value: String(s.freeSlots), icon: 'CheckCircle' },
        { label: t('Occupied Slots'), value: String(s.occupiedSlots), icon: 'Car' },
        { label: t('Accrued Fees'), value: formatSar(fromHalalas(s.accruedHalalas)), icon: 'Coins', attention: s.accruedHalalas > 0 },
      ]
    : []

  const rate = typedHalalas(slotDraft.rate || '0')
  const saveSlot = async () => {
    if (rate === null || rate < 0) return
    await action.run(
      () =>
        createSlot.mutateAsync({
          input: { name: slotDraft.name.trim(), code: slotDraft.code.trim() || undefined, kind: slotDraft.kind as Slot['kind'], dailyRateHalalas: rate },
        }),
      'Storage slot added',
    )
    setSlotDraft({ open: false, name: '', code: '', kind: 'mixed', rate: '' })
  }

  const store = async () => {
    await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.checkIn({
        slotId: checkIn.slotId,
        kind: checkIn.kind,
        ...(checkIn.kind === 'vehicle' ? { vehicleId: checkIn.vehicleId } : { tyreSetId: checkIn.tyreSetId }),
      })
    }, 'Checked into storage')
    setCheckIn({ open: false, slotId: '', kind: 'vehicle', vehicleId: '', tyreSetId: '' })
  }

  const release = (stay: Stay) =>
    void action.run(async () => {
      if (!opsApi || !stay._id) throw liveOnly()
      return opsApi.release(stay._id)
    }, 'Released from storage')

  const statusBadge = (row: Stay) =>
    row.status === 'stored' ? (
      <Badge background="var(--salis-blue)" color="white">{t('Stored')}</Badge>
    ) : (
      <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Released')}</Badge>
    )

  const columns: Column<Stay>[] = [
    { header: 'Item', cell: (row) => <span className="font-medium text-heading">{row.label}</span> },
    { header: 'Slot', cell: (row) => slotName(row.slotId), code: true },
    { header: 'Checked In', cell: (row) => when(row.checkedInAt, language) },
    { header: 'Checked Out', cell: (row) => when(row.checkedOutAt, language) },
    { header: 'Daily Rate', cell: (row) => <Money sar={fromHalalas(row.dailyRateHalalas)} /> },
    { header: 'Fee', cell: (row) => (row.feeHalalas === null ? <span className="text-muted">{t('On release')}</span> : <Money sar={fromHalalas(row.feeHalalas)} />) },
    { header: 'Status', cell: statusBadge },
    ...(mayRelease
      ? [
          {
            header: 'Actions',
            cell: (row: Stay) =>
              row.status === 'stored' ? (
                <Button size="sm" variant="subtle" onClick={() => release(row)} disabled={!opsApi || action.busy}>
                  <Icon name="LogOut" size={13} />
                  {t('Release')}
                </Button>
              ) : null,
          },
        ]
      : []),
  ]

  const eligibleSlots = slotRows.filter(
    (slot) => slot.status === 'active' && (slot.kind === 'mixed' || (checkIn.kind === 'vehicle' ? slot.kind === 'vehicle' : slot.kind === 'tyre')),
  )

  return (
    <OpsPage
      icon="Warehouse"
      title={t('Vehicle Storage')}
      subtitle={t('Vehicles and tyre sets held on site, with their storage fees')}
      action={
        mayCreate ? (
          <>
            <Button size="sm" variant="outline" onClick={() => setSlotDraft({ ...slotDraft, open: true })}>
              <Icon name="Plus" size={14} />
              {t('Add Slot')}
            </Button>
            <Button size="sm" onClick={() => setCheckIn({ ...checkIn, open: true })} disabled={!opsApi}>
              <Icon name="LogIn" size={14} />
              {t('Check In')}
            </Button>
          </>
        ) : null
      }
    >
      {opsApi === null ? <ServerTotalsNote endpoint="vehicle-storage/summary" /> : null}
      <KpiGrid kpis={kpis} />
      {s ? (
        <AbsentNote>
          {`${t('Accrued fees are what the items in storage would cost if released now; recorded fees on released items')}: `}
          <Money sar={fromHalalas(s.recordedFeesHalalas)} />
          {`. ${t('Storage fees are recorded on the stay and are not invoiced yet.')}`}
        </AbsentNote>
      ) : null}

      <Section title={t('Stored Items')}>
        {stays.isError ? (
          <ErrorState description={stays.error?.message} onRetry={() => void stays.refetch()} />
        ) : (
          <DataTable
            caption="Stored items"
            columns={columns}
            rows={stayRows}
            loading={stays.isLoading}
            rowKey={(row, index) => row._id ?? `${row.label}-${index}`}
            empty={<EmptyState icon="Warehouse" title={t('Nothing in storage')} description={t('Check a vehicle or tyre set into a slot to start its stay.')} />}
            mobileCard={(row) => (
              <>
                <MobileCardHeader title={row.label} trailing={statusBadge(row)} />
                <MobileCardRow label={t('Slot')} value={slotName(row.slotId)} />
                <MobileCardRow label={t('Checked In')} value={when(row.checkedInAt, language)} />
                <MobileCardRow label={t('Fee')} value={row.feeHalalas === null ? t('On release') : <Money sar={fromHalalas(row.feeHalalas)} />} />
                {mayRelease && row.status === 'stored' ? (
                  <div className="pt-2">
                    <Button size="sm" variant="subtle" onClick={() => release(row)} disabled={!opsApi || action.busy}>
                      {t('Release')}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          />
        )}
      </Section>

      <Section title={t('Storage Slots')}>
        {slots.isError ? (
          <ErrorState description={slots.error?.message} onRetry={() => void slots.refetch()} />
        ) : slotRows.length === 0 ? (
          <EmptyState icon="LayoutGrid" title={t('No storage slots yet')} description={t('Add the yard spaces and tyre racks items are stored in.')} />
        ) : (
          <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {slotRows.map((slot) => (
              <li key={slot._id ?? slot.code} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-[13px]">
                <span className="min-w-0">
                  <span className="font-mono text-xs text-muted" dir="ltr">{slot.code}</span>{' '}
                  <span className="font-medium text-heading">{slot.name}</span>
                  <span className="block text-[12px] text-muted">{t(KIND_LABEL[slot.kind] ?? slot.kind)}</span>
                </span>
                <Money sar={fromHalalas(slot.dailyRateHalalas)} className="text-xs" />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Modal
        open={slotDraft.open}
        onClose={() => setSlotDraft({ ...slotDraft, open: false })}
        title="Add Slot"
        icon="LayoutGrid"
        footer={
          <Button onClick={() => void saveSlot()} disabled={action.busy || !slotDraft.name.trim() || rate === null || rate < 0}>
            {t('Save')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Name')}>
            <Input value={slotDraft.name} onChange={(e) => setSlotDraft({ ...slotDraft, name: e.target.value })} aria-label={t('Name')} />
          </Labeled>
          <Labeled label={t('Code')}>
            <Input value={slotDraft.code} dir="ltr" onChange={(e) => setSlotDraft({ ...slotDraft, code: e.target.value })} aria-label={t('Code')} />
          </Labeled>
          <Labeled label={t('Kind')}>
            <Select value={slotDraft.kind} onChange={(e) => setSlotDraft({ ...slotDraft, kind: e.target.value })} aria-label={t('Kind')}>
              {Object.entries(KIND_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </Select>
          </Labeled>
          <Labeled label={t('Daily rate (SAR)')}>
            <Input value={slotDraft.rate} invalid={isUnreadableAmount(slotDraft.rate)} aria-describedby={isUnreadableAmount(slotDraft.rate) ? 'storage-slot-rate-error' : undefined} dir="ltr" inputMode="decimal" onChange={(e) => setSlotDraft({ ...slotDraft, rate: e.target.value })} aria-label={t('Daily rate (SAR)')} />
            <AmountError id="storage-slot-rate-error" text={slotDraft.rate} />
          </Labeled>
        </div>
      </Modal>

      <Modal
        open={checkIn.open}
        onClose={() => setCheckIn({ ...checkIn, open: false })}
        title="Check In"
        icon="LogIn"
        footer={
          <Button
            onClick={() => void store()}
            disabled={action.busy || !checkIn.slotId || (checkIn.kind === 'vehicle' ? !checkIn.vehicleId : !checkIn.tyreSetId)}
          >
            {t('Check In')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Item')}>
            <Select value={checkIn.kind} onChange={(e) => setCheckIn({ ...checkIn, kind: e.target.value as 'vehicle' | 'tyre_set', slotId: '' })} aria-label={t('Item')}>
              <option value="vehicle">{t('Vehicle')}</option>
              <option value="tyre_set">{t('Tyre set')}</option>
            </Select>
          </Labeled>
          {checkIn.kind === 'vehicle' ? (
            <Labeled label={t('Vehicle')}>
              <VehicleSelect value={checkIn.vehicleId} onChange={(vehicleId) => setCheckIn({ ...checkIn, vehicleId })} />
            </Labeled>
          ) : (
            <Labeled label={t('Tyre set')}>
              <Select value={checkIn.tyreSetId} onChange={(e) => setCheckIn({ ...checkIn, tyreSetId: e.target.value })} aria-label={t('Tyre set')}>
                <option value="">{t('Choose a tyre set')}</option>
                {(tyreSets.data ?? []).map((set) =>
                  set._id ? (
                    <option key={set._id} value={set._id}>
                      {`${set.label} · ${set.vehicleLabel}`}
                    </option>
                  ) : null,
                )}
              </Select>
            </Labeled>
          )}
          <Labeled label={t('Slot')}>
            <Select value={checkIn.slotId} onChange={(e) => setCheckIn({ ...checkIn, slotId: e.target.value })} aria-label={t('Slot')}>
              <option value="">{t('Choose a slot')}</option>
              {eligibleSlots.map((slot) =>
                slot._id ? (
                  <option key={slot._id} value={slot._id}>
                    {`${slot.code} · ${slot.name}`}
                  </option>
                ) : null,
              )}
            </Select>
          </Labeled>
        </div>
      </Modal>
    </OpsPage>
  )
}
