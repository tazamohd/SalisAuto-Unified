/** The registered-vehicle picker's data half, shared by the job-card and
 *  appointment forms (audit H5, then B3): the register can hold far more
 *  vehicles than one page, so the picker asks the server for what is typed
 *  (newest first while the box is empty) rather than listing a fixed page,
 *  and a picked customer narrows it to *their* vehicles server-side
 *  (`filter[customerId]`, the same predicate the kiosk check-in uses).
 *
 *  Every vehicle the picker has been offered is remembered by id, so the
 *  chosen vehicle keeps its label — and its record stays readable for the
 *  form's autofill — after the search that found it has been replaced by
 *  another. What each form fills from the record (odometer, plate, VIN…)
 *  stays in that form; this hook only finds and remembers the rows. */
import { useMemo, useRef, useState } from 'react'
import { useEntity } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import type { VehicleRow } from '@/data/repository'

export function useRegisteredVehiclePicker({
  enabled,
  customerId,
  chosenVehicleId,
  prefillVehicleId,
}: {
  /** Hold the reads until the picker is on screen for a new record. */
  enabled: boolean
  /** A picked customer's id: the picker then lists their vehicles only. */
  customerId?: string
  /** The form's current `vehicleId` value, so its option keeps its label. */
  chosenVehicleId: string
  /** A vehicle another screen already chose (the reception hand-off) may not
   *  be among the newest matches; it is fetched so the picker can name it. */
  prefillVehicleId?: string
}) {
  const [term, setTerm] = useState('')
  const filter = useMemo(() => (customerId ? { customerId } : undefined), [customerId])
  const registered = useServerSearch('vehicles', term, { enabled, filter })
  const prefilled = useEntity('vehicles', enabled ? prefillVehicleId : undefined)
  const known = useRef(new Map<string, VehicleRow>())
  for (const row of [...registered.rows, ...(prefilled.data ? [prefilled.data] : [])]) {
    if (row._id) known.current.set(row._id, row)
  }

  const labelOf = (row: VehicleRow) => `${row.plate} · ${row.make}`
  const options = [
    { value: '', label: 'Not in the vehicle register' },
    ...registered.rows.flatMap((row) => (row._id ? [{ value: row._id, label: labelOf(row) }] : [])),
    ...(() => {
      if (!chosenVehicleId || registered.rows.some((row) => row._id === chosenVehicleId)) return []
      const kept = known.current.get(chosenVehicleId)
      return [{ value: chosenVehicleId, label: kept ? labelOf(kept) : chosenVehicleId }]
    })(),
  ]

  return {
    options,
    onSearch: setTerm,
    searching: registered.searching,
    /** The remembered record behind an offered or chosen option. */
    rowOf: (id: string): VehicleRow | undefined => known.current.get(id),
  }
}
