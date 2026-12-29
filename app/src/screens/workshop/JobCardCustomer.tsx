import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { Field, useFormContext, type FieldOption } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { useServerSearch } from '@/data/useServerSearch'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { customerSearchTerm } from './BookingCustomer'

/** A customer the form has offered, by id. */
export type KnownCustomers = MutableRefObject<Map<string, { name: string; phone?: string }>>

/** Who the job card is for (audit C7): a customer picked from the register,
 *  searched on the server like the vehicle, or a name typed for somebody who
 *  is not in it.
 *
 *  Picking fills the name box, and the id goes with that name: a name typed
 *  over it is somebody else, so the pick is dropped. A typed name is never
 *  matched to a customer. */
export function JobCardCustomer({ known, pickable }: { known: KnownCustomers; pickable: boolean }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const form = useFormContext()
  const [term, setTerm] = useState('')
  const offered = pickable && can('customers', 'v')
  const { rows, searching } = useServerSearch('customers', customerSearchTerm(term), { enabled: offered })
  const options: FieldOption[] = []
  for (const row of rows as readonly { _id?: string; name: string; phone?: string }[]) {
    if (!row._id) continue
    known.current.set(row._id, { name: row.name, phone: row.phone })
    options.push({ value: row._id, label: row.name, hint: row.phone })
  }

  const id = String(form.values.customerId ?? '')
  const name = String(form.values.customerName ?? '')
  const picked = id ? known.current.get(id) : undefined
  if (picked && !options.some((option) => option.value === id)) {
    options.unshift({ value: id, label: picked.name, hint: picked.phone })
  }

  const { setValue } = form
  const filledFor = useRef('')
  useEffect(() => {
    if (!id || !picked) {
      filledFor.current = ''
    } else if (filledFor.current !== id) {
      filledFor.current = id
      if (name !== picked.name) setValue('customerName', picked.name)
    } else if (name.trim() !== picked.name.trim()) {
      setValue('customerId', '')
    }
  }, [id, name, picked, setValue])

  return (
    <>
      {offered ? (
        <Field
          name="customerId"
          label="Registered customer"
          kind="searchselect"
          options={[{ value: '', label: 'Not on file: type the name' }, ...options]}
          onSearch={setTerm}
          searching={searching}
          hint="Search by name or phone, or type a new name below."
        />
      ) : null}
      <Field name="customerName" label="Customer" required placeholder={t('Ahmed Al-Rashid')} />
    </>
  )
}

/** The registered vehicle chosen on the form, as far as its owner goes. */
export interface ChosenVehicle {
  customerId?: string | null
  owner?: string
}

/** What saving the card does, or does not do, to the car's owner. Said before
 *  the save, because the card itself never shows it: a car keeps the owner it
 *  has, and one without an owner gets one only from a picked customer. */
export function VehicleOwnerNote({
  vehicle,
  plate,
  customer,
  opening,
}: {
  /** The register's vehicle, when one is picked. */
  vehicle?: ChosenVehicle
  /** The plate typed in place of picking one. */
  plate: string
  /** The customer picked from the register, or the one the card is linked to. */
  customer?: { id: string; name: string }
  /** A new card. The server opens one for the car's payer when no customer is
   *  picked; an edit leaves the card's customer as it is. */
  opening: boolean
}) {
  const { t } = usePreferences()
  const named = (text: string, name: string) => t(text).replace('{name}', `\u2068${name}\u2069`)
  let note = ''
  if (vehicle?.customerId) {
    if (customer?.id === vehicle.customerId) return null
    note = named(
      customer || !opening
        ? 'This vehicle belongs to {name}. Its owner does not change.'
        : 'This vehicle belongs to {name}. Its owner does not change, and the card opens for the owner or payer on record unless you pick another customer from the register.',
      vehicle.owner ?? '',
    )
  } else if (vehicle) {
    note = customer
      ? named('This vehicle has no owner. It will be registered to {name}.', customer.name)
      : t('This vehicle still needs an owner. Pick the customer from the register to make them its owner.')
  } else if (plate.trim() && !customer) {
    note = t('If this plate is new, the vehicle will still need an owner. Pick the customer from the register to make them its owner.')
  }
  if (!note) return null
  return (
    <p role="status" className="m-0 flex items-start gap-2 rounded bg-orange-tint px-3 py-2 text-[13px] text-orange-ink">
      <Icon name="Info" size={15} className="mt-0.5 flex-shrink-0" />
      <span>{note}</span>
    </p>
  )
}
