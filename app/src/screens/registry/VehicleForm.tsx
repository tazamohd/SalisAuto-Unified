import { useMemo, useRef, useState } from 'react'
import { z } from 'zod'
import { vehicleCreate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import {
  Field,
  Form,
  FormErrorSummary,
  PlateField,
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
  VIN_CHECK_DIGIT_MESSAGE,
  type FieldOption,
} from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { useCreate, useUpdate, useDelete, type RowOf } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { isLive } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { customerSearchTerm } from '@/screens/workshop/BookingCustomer'
import { checkPlate } from '@/lib/plate'
import { normalizeVin, vinAcceptable } from '@/lib/vin'
import { CustomerFormModal } from './CustomerForm'
import { NoWritesNotice, asPatch, refuseDemoWrite, repositoryMessage, rowId, serverFieldError } from './writes'

/** Add / Edit Vehicle.
 *
 *  The design bundle has no vehicle modal, so the field set is taken from the
 *  two places that do describe a vehicle: the registry's own columns (Plate,
 *  Make & Model, Owner, Mileage, Status) and `VehicleDetail`, which shows the
 *  VIN. Everything is validated by `vehicleCreate` from `packages/contract` —
 *  including the VIN's 17 characters and its excluded letters, which is exactly
 *  the kind of rule that gets typed differently the second time it is written.
 *
 *  Owner is a picker over existing customers rather than free text, because the
 *  vehicle carries both a `customerId` and a denormalised `ownerName` and the
 *  two must agree. Picking resolves both. An owner is required (audit C7), on a
 *  new vehicle and when an old one without an owner is edited, and a customer
 *  who is not on file yet is added from here. A name alone is not an owner: it
 *  is shown, and nobody is picked from it.
 *
 *  The picker searches the server (DEF-008): what is typed goes out as `q`
 *  against `/customers`, which searches name, phone and email across every
 *  customer. It used to list the newest 200 customers and filter those in the
 *  browser, so in a shop with more, an older customer could not be chosen as
 *  an owner at all. */
/** `vin`/`mileageKm`/`customerId` are typed on `Repository` itself now
 *  (F-020), so `RowOf<'vehicles'>` already carries them. */
type Vehicle = RowOf<'vehicles'>
type Customer = RowOf<'customers'>
/** One choice in the owner picker. */
interface Owner {
  value: string
  name: string
  id?: string
  phone?: string
}

const STATUS_OPTIONS: readonly FieldOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'service', label: 'In Service' },
  { value: 'inactive', label: 'Inactive' },
]

/** What the workshop may note about the car, each optional. Typed by staff:
 *  the VIN does not say any of it reliably, so nothing fills them in. */
const SPEC_FIELDS = [
  { name: 'engine', label: 'Engine', placeholder: '2.5L 4-cyl' },
  { name: 'gearbox', label: 'Gearbox', placeholder: 'Automatic, 8-speed' },
  { name: 'colour', label: 'Colour', placeholder: 'Pearl white' },
  { name: 'fuel', label: 'Fuel', placeholder: 'Petrol 91' },
  { name: 'engineOil', label: 'Engine oil', placeholder: '0W-20 · 4.5 L' },
  { name: 'tyreSize', label: 'Tyre size', placeholder: '235/45R18' },
] as const
const specShape = {
  engine: z.string(),
  gearbox: z.string(),
  colour: z.string(),
  fuel: z.string(),
  engineOil: z.string(),
  tyreSize: z.string(),
}

/** Kilometres as typed — `42,180` or `42180`, never a decimal. */
const KILOMETRES = /^\d{1,3}(,\d{3})*$|^\d+$/

/** Built over the owner picker's resolver so one choice becomes the two
 *  columns the vehicle stores. A factory rather than a constant for that reason
 *  alone. */
function vehicleForm(
  ownerOf: (ref: string) => Owner | undefined,
  /** The VIN already on the record. It is not re-checked on an unrelated edit —
   *  the check digit is enforced on a VIN being entered or changed, which is
   *  when a misread or a typo can still be caught at the source. */
  savedVin = '',
  /** The plate already on the record, left alone for the same reason. */
  savedPlate = '',
  /** The record being edited, so a spec somebody empties is cleared. */
  saved?: Vehicle,
) {
  const fields = z
    .object({
      plate: z.string(),
      plateOther: z.boolean(),
      makeModel: z.string(),
      ownerRef: z.string().refine(
        (ref) => {
          const owner = ref ? ownerOf(ref) : undefined
          /* The demo customers have no ids to link to. */
          return Boolean(owner && (owner.id || !isLive))
        },
        /* The server's own words (`VEHICLE_OWNER_REQUIRED`). */
        { message: 'Choose who owns this vehicle. If they are new, add them as a customer first.' },
      ),
      mileage: z.string().refine((v) => v.trim() === '' || KILOMETRES.test(v.trim()), {
        message: 'not a whole number of kilometres',
      }),
      vin: z
        .string()
        .refine((v) => normalizeVin(v) === normalizeVin(savedVin) || vinAcceptable(v), {
          message: VIN_CHECK_DIGIT_MESSAGE,
        }),
      status: z.string(),
      ...specShape,
    })
  return checkPlate(fields, 'plate', [savedPlate])
    .transform((values) => {
      const owner = values.ownerRef ? ownerOf(values.ownerRef) : undefined
      const mileage = values.mileage.replace(/,/g, '').trim()
      const vin = normalizeVin(values.vin)
      return {
        plate: values.plate.trim(),
        ...(values.plateOther ? { plateOther: true } : {}),
        makeModel: values.makeModel.trim(),
        mileageKm: mileage ? Number(mileage) : 0,
        status: values.status || 'active',
        ...(owner?.name ? { ownerName: owner.name } : {}),
        ...(owner?.id ? { customerId: owner.id } : {}),
        ...(vin ? { vin } : {}),
        ...Object.fromEntries(
          SPEC_FIELDS.flatMap(({ name }): [string, string | null][] => {
            const typed = values[name].trim()
            return typed ? [[name, typed]] : saved?.[name] ? [[name, null]] : []
          }),
        ),
      }
    })
    .pipe(vehicleCreate as unknown as z.ZodType<z.output<typeof vehicleCreate>, any>)
}

type VehicleFormValues = z.input<ReturnType<typeof vehicleForm>>

export function VehicleFormModal({
  open,
  onClose,
  /** Absent to create, present to edit. */
  vehicle,
  owner,
}: {
  open: boolean
  onClose: () => void
  vehicle?: Vehicle
  /** Whose vehicle a new one is, when it is added from their profile. */
  owner?: { id?: string; name: string }
}) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('vehicles')
  const update = useUpdate('vehicles')
  const remove = useDelete('vehicles')
  /* The server's matches for what is typed in the picker's search box — the
   * newest customers while it is empty. */
  const [ownerTerm, setOwnerTerm] = useState('')
  const { rows: customers, searching } = useServerSearch('customers', customerSearchTerm(ownerTerm))
  const [addingOwner, setAddingOwner] = useState(false)
  const editing = Boolean(vehicle)

  /** A customer is addressed by its ULID when the API issued one, and by name
   *  against the fixtures, which have no ids at all. */
  const results = useMemo(
    () =>
      customers.map((customer: Customer): Owner => {
        const id = rowId(customer)
        return { value: id ?? customer.name, name: customer.name, id, phone: customer.phone }
      }),
    [customers],
  )

  /** Every owner this form has offered, keyed by the picker's value. A choice
   *  must still resolve to its id and name at submit, after the search that
   *  found it has been replaced by another (or cleared by the pick itself), so
   *  choices are remembered rather than looked up in the current results.
   *
   *  The vehicle's current owner is in it from the start. Without that the
   *  picker would open empty on an edit, and saving would have quietly removed
   *  the owner the record already had. */
  const known = useRef(new Map<string, Owner>())
  /* With a server, a name with no customer behind it is not an owner. */
  const nameOnly = isLive && vehicle && !vehicle.customerId ? vehicle.owner : ''
  const current = vehicle?.customerId ?? (isLive ? undefined : vehicle?.owner)
  if (current && vehicle && !known.current.has(current)) {
    known.current.set(current, { value: current, name: vehicle.owner, id: vehicle.customerId ?? undefined })
  }
  const givenOwner = !vehicle && owner ? (owner.id ?? owner.name) : ''
  if (owner && givenOwner && !known.current.has(givenOwner)) {
    known.current.set(givenOwner, { value: givenOwner, name: owner.name, id: owner.id })
  }
  for (const owner of results) known.current.set(owner.value, owner)

  const schema = useMemo(
    () => vehicleForm((ref) => known.current.get(ref), vehicle?.vin ?? '', vehicle?.plate ?? '', vehicle),
    [vehicle],
  )

  // Read from the record, not from the list — the list is asynchronous and the
  // form's initial values are captured once, at mount.
  const initialOwner = current || givenOwner

  const form = useZodForm({
    schema,
    initial: {
      plate: vehicle?.plate ?? '',
      plateOther: false,
      makeModel: vehicle?.make ?? '',
      ownerRef: initialOwner,
      mileage: vehicle?.mileageKm !== undefined ? String(vehicle.mileageKm) : (vehicle?.mileage ?? '').replace(/[^\d]/g, ''),
      vin: vehicle?.vin ?? '',
      status: vehicle?.status ?? 'active',
      engine: vehicle?.engine ?? '',
      gearbox: vehicle?.gearbox ?? '',
      colour: vehicle?.colour ?? '',
      fuel: vehicle?.fuel ?? '',
      engineOil: vehicle?.engineOil ?? '',
      tyreSize: vehicle?.tyreSize ?? '',
    } satisfies VehicleFormValues,
    async onSubmit(values) {
      try {
        if (vehicle) {
          /* The demo build cannot save, and a seeded row has no id for the
           * guard below to name — refuse in the user's vocabulary first
           * (SAL-05), keeping the id guard as the live-mode defence. */
          refuseDemoWrite(t)
          const id = rowId(vehicle)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Vehicle>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<Vehicle>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed?.fields.customerId) throw new ServerValidationError({ ownerRef: attributed.fields.customerId })
        if (attributed) throw attributed
        const localized = repositoryMessage(cause, t, rtl)
        if (localized) throw new Error(localized)
        throw cause
      }
      toast.show({
        title: t(editing ? 'Vehicle updated' : 'Vehicle added'),
        description: values.plate,
      })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)

  /* The search's matches, with the chosen owner kept at the top so the picker
   * can always show whose name is selected. */
  const ownerRef = typeof form.values.ownerRef === 'string' ? form.values.ownerRef : ''
  const chosen = ownerRef ? known.current.get(ownerRef) : undefined
  const owners = chosen && !results.some((o) => o.value === chosen.value) ? [chosen, ...results] : results

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const handleDelete = async () => {
    const id = rowId(vehicle)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete Vehicle?'),
      description: `${vehicle?.plate ?? ''}`,
      icon: 'Trash2',
      confirmLabel: t('Delete'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
    } catch (cause) {
      toast.show({
        title: t('Delete failed'),
        description: repositoryMessage(cause, t, rtl) ?? String(cause),
        error: true,
      })
      return
    }
    toast.show({ title: t('Vehicle deleted'), description: vehicle?.plate ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Car'}
      title={t(editing ? 'Edit Vehicle' : 'Add New Vehicle')}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(vehicle) ? (
            <Button
              variant="subtle"
              size="lg"
              onClick={() => void handleDelete()}
              disabled={busy}
              className={DESTRUCTIVE_BUTTON}
            >
              <Icon name="Trash2" size={14} />
              {t('Delete')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Vehicle')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <PlateField required />
        <Field name="makeModel" label="Make & Model" required placeholder={t('Toyota Camry 2022')} />
        <Field
          name="ownerRef"
          label="Owner"
          kind="searchselect"
          options={owners.map((owner) => ({ value: owner.value, label: owner.name, hint: owner.phone }))}
          onSearch={setOwnerTerm}
          searching={searching}
          placeholder={t('No owner on record')}
          required
          hint={nameOnly ? `${t('Name typed on this vehicle:')} ${nameOnly}` : undefined}
        />
        {can('customers', 'c') ? (
          <Button variant="secondary" size="md" className="self-start" onClick={() => setAddingOwner(true)} disabled={busy}>
            <Icon name="UserPlus" size={16} />
            {t('Add New Customer')}
          </Button>
        ) : null}
        <Field name="mileage" label="Mileage" placeholder="42180" hint="Kilometres on the odometer." />
        <Field name="vin" label="VIN" kind="vin" hint="Optional. 17 characters." />
        <Field name="status" label="Status" kind="select" options={STATUS_OPTIONS} required />
        <fieldset className="m-0 flex flex-col gap-3 border-none p-0">
          <legend className="mb-1 p-0 text-[12.5px] font-bold text-heading">{t('Specs (optional)')}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {SPEC_FIELDS.map((spec) => (
              <Field key={spec.name} name={spec.name} label={spec.label} placeholder={t(spec.placeholder)} />
            ))}
          </div>
        </fieldset>
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Vehicle')}
        </button>
      </Form>
      {/* Outside the form: a submit in this dialog would bubble into it. */}
      {addingOwner ? (
        <CustomerFormModal
          open
          onClose={() => setAddingOwner(false)}
          onCreated={(customer) => {
            const id = rowId(customer)
            const value = id ?? customer.name
            known.current.set(value, { value, name: customer.name, id, phone: customer.phone })
            form.setValue('ownerRef', value)
          }}
        />
      ) : null}
    </Modal>
  )
}
