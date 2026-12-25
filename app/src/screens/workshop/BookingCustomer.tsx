// Design: project/workshop-flow/BookAppointment.dc.html
import { useEffect, useMemo, useRef } from 'react'
import { normalizeVin, vinAcceptable } from '@/lib/vin'
import { Button } from '@/components/ui/Button'
import { useFormContext } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { fieldId } from '@/components/ui/form/useZodForm'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { vehicleInitialValues } from './VehicleFields'
import { Pair } from './BookingPageLayout'

/** A saved vehicle this booking is for. */
export interface PickedVehicle {
  id: string
  plate: string
  customerId: string
  /** Every part the booking needs is on the record, so the vehicle fields
   *  have nothing left to ask. */
  complete: boolean
}

type VehicleRow = RowOf<'vehicles'> & {
  _id?: string
  vin?: string | null
  vehicleBrand?: string | null
  vehicleSeries?: string | null
  vehicleModel?: string | null
  vehicleYear?: number | null
}

/** What a customer search asks the server for. A mobile number is stored as
 *  `+9665…` and typed as `055 913 4470`, `+966 55…` or `00966 55…`, so one that
 *  looks like a number is cut to the digits every spelling shares. */
export function customerSearchTerm(typed: string): string {
  const term = typed.trim()
  if (!/^[+\d][\d\s()-]{3,}$/.test(term)) return term
  return term.replace(/\D/g, '').replace(/^00/, '').replace(/^966/, '').replace(/^0+/, '')
}

const NO_VEHICLE = { plate: '', vin: '', vehicleBrand: '', vehicleSeries: '', vehicleModel: '', vehicleYear: '' }

/** The customer the booking is linked to, and their cars
 *  (BookAppointment.dc.html, section 1).
 *
 *  Picking a car the workshop already knows fills the vehicle fields from its
 *  record, so nobody types a plate twice. A customer with one car has it
 *  picked for them while the vehicle fields are still empty; with several, the
 *  person at the counter picks. «Other vehicle» goes back to typing. */
export function BookingCustomer({
  customer,
  picked,
  onPick,
}: {
  customer: { id: string; name: string }
  picked: PickedVehicle | null
  onPick: (vehicle: PickedVehicle | null) => void
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const form = useFormContext()
  const people = useCollection('customers', { filter: { id: customer.id }, pageSize: 1 })
  const phone = (people.data ?? []).find((row) => (row as { _id?: string })._id === customer.id)?.phone
  const canRead = can('vehicles', 'v')
  const read = useCollection(
    'vehicles',
    { filter: { customerId: customer.id }, pageSize: MAX_PAGE_SIZE },
    { enabled: canRead },
  )
  const vehicles = useMemo(
    () =>
      ((read.data ?? []) as readonly VehicleRow[]).filter(
        (row) => row._id && (row as { customerId?: string | null }).customerId === customer.id,
      ),
    [read.data, customer.id],
  )

  const choose = (row: VehicleRow) => {
    const parts = vehicleInitialValues({ ...row, veh: row.make })
    const vin = row.vin && vinAcceptable(row.vin) && normalizeVin(row.vin).length === 17 ? row.vin : ''
    const values = { plate: row.plate, vin, ...parts }
    for (const [name, value] of Object.entries(values)) form.setValue(name, value ?? '')
    onPick({
      id: row._id!,
      plate: row.plate.toUpperCase(),
      customerId: customer.id,
      complete: Boolean(parts.vehicleBrand && parts.vehicleYear && row.plate.trim().length >= 3),
    })
  }

  /* Once per customer: after «Other vehicle» the only car is not picked again. */
  const offered = useRef<string | null>(null)
  const { plate, vehicleBrand } = form.values as { plate?: string; vehicleBrand?: string }
  useEffect(() => {
    if (read.isLoading || !read.data || offered.current === customer.id) return
    offered.current = customer.id
    if (picked || vehicleBrand) return
    const wanted = plate?.trim().toUpperCase()
    const match = wanted ? vehicles.find((row) => row.plate.toUpperCase() === wanted) : vehicles.length === 1 ? vehicles[0] : undefined
    if (match) choose(match)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per customer, when their cars arrive
  }, [read.isLoading, read.data, customer.id])

  const chosen = vehicles.find((row) => row._id === picked?.id)
  const describe = (row: VehicleRow) => (
    <>
      <span>{row.make}</span> ·{' '}
      <span dir="ltr" className="whitespace-nowrap font-mono">
        {row.plate}
      </span>
      {row.mileage ? (
        <>
          {' '}
          · {t('last reading')} <span dir="ltr">{row.mileage}</span>
        </>
      ) : null}
    </>
  )

  return (
    <div className="flex flex-col gap-3 rounded-md bg-blue-tint px-4 py-3 text-blue-ink">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
          <span className="text-[15px] font-semibold">
            {customer.name}
            {phone ? (
              <>
                {' '}
                ·{' '}
                <span dir="ltr" className="whitespace-nowrap font-mono text-[13px]">
                  {phone}
                </span>
              </>
            ) : null}
          </span>
          <span className="text-xs">
            {chosen
              ? describe(chosen)
              : read.isLoading && canRead
                ? t('Loading their vehicles…')
                : read.isError
                  ? t('Could not load their vehicles. Type the vehicle below.')
                  : vehicles.length === 0
                    ? t('No saved vehicle. Type it below.')
                    : t('Pick one of their vehicles, or type another below.')}
          </span>
        </span>
        {chosen ? (
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              for (const [name, value] of Object.entries(NO_VEHICLE)) form.setValue(name, value)
              onPick(null)
              /* The button leaves with the choice; the plate field comes back. */
              requestAnimationFrame(() => document.getElementById(fieldId(form.id, 'plate'))?.focus())
            }}
          >
            <Pair source="Other vehicle" />
          </Button>
        ) : null}
      </div>
      {!chosen && vehicles.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label={t('Their vehicles')}>
          {vehicles.map((row) => (
            <li key={row._id}>
              <button
                type="button"
                onClick={() => choose(row)}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg border border-blue-tint-border bg-card px-3 py-2 text-start font-ui text-[13px] text-body hover:border-salis-blue"
              >
                <Icon name="Car" size={16} className="flex-shrink-0 text-salis-blue" />
                <span className="min-w-0">{describe(row)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
