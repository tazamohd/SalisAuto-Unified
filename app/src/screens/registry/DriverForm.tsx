import { useMemo, useRef, useState } from 'react'
import { z } from 'zod'
import { driverCreate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import {
  Field,
  Form,
  FormErrorSummary,
  useUnsavedChangesGuard,
  useZodForm,
  type FieldOption,
} from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import {
  RepositoryError,
  useCreate,
  useUpdate,
  useDelete,
  type RowOf,
} from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from './writes'
import { refusalText } from '@/lib/refusal-text'

/** Add / Edit Driver.
 *
 *  The record is the roster entry: who drives, under which licence, and until
 *  when. Everything here is validated by `driverCreate` from
 *  `packages/contract`, so the shape the server accepts and the shape this
 *  form accepts are one definition.
 *
 *  **Nothing on this form is a credential.** A driver's name and licence number
 *  identify a person on the roster; they do not let anyone sign in. There is
 *  no password field here and there is no account behind this record — a
 *  member of staff who also drives has a row in `users` and a row in
 *  `drivers`, and the two are deliberately separate.
 *
 *  The licence expiry is required. A driver whose expiry nobody recorded is a
 *  driver nobody can warn, and the warning is the point of keeping a roster.
 *
 *  The assigned vehicle is picked from the vehicle register rather than typed,
 *  because the row carries a copy of the vehicle's label and plate that only
 *  the server may fill — the form sends the vehicle's id and nothing else. The
 *  picker searches the server (DEF-008), so a vehicle past the first page can
 *  still be chosen. */
type Driver = RowOf<'drivers'>
type Vehicle = RowOf<'vehicles'>

/** One choice in the vehicle picker. */
interface Choice {
  value: string
  label: string
  id?: string
  hint?: string
}

const STATUS_OPTIONS: readonly FieldOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'on_leave', label: 'On Leave' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'inactive', label: 'Inactive' },
]

/** The picker's "no vehicle" choice.
 *
 *  The picker cannot be cleared by leaving it alone — an empty picker means
 *  "unchanged" on an edit, and the server would keep the vehicle the record
 *  already had. So the choice to unassign is a real entry in the list, and it
 *  is this sentinel rather than an empty value, because an empty value is the
 *  picker's own "nothing chosen yet". */
const UNASSIGNED = '__unassigned__'

/** Built over the picker's resolver so one choice becomes the id the row
 *  stores. A factory rather than a constant for that reason alone. */
function driverForm(vehicleOf: (ref: string) => Choice | undefined) {
  return z
    .object({
      name: z.string(),
      licenceNumber: z.string(),
      licenceExpiresOn: z.string(),
      iqamaNumber: z.string(),
      iqamaExpiresOn: z.string(),
      vehicleRef: z.string(),
      phone: z.string(),
      status: z.string(),
      notes: z.string(),
    })
    .transform((values) => {
      const vehicle = values.vehicleRef ? vehicleOf(values.vehicleRef) : undefined
      /* An explicit "no vehicle" clears the link; an untouched picker leaves it
       * alone, which is what an edit that changes nothing should do. */
      const unassigned = values.vehicleRef === UNASSIGNED
      return {
        name: values.name.trim(),
        licenceNumber: values.licenceNumber.trim(),
        licenceExpiresOn: values.licenceExpiresOn,
        ...(values.iqamaNumber.trim() ? { iqamaNumber: values.iqamaNumber.trim() } : {}),
        ...(values.iqamaExpiresOn ? { iqamaExpiresOn: values.iqamaExpiresOn } : {}),
        ...(unassigned ? { vehicleId: null } : {}),
        ...(vehicle?.id ? { vehicleId: vehicle.id } : {}),
        ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
        status: values.status || 'active',
        ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
      }
    })
    .pipe(driverCreate as unknown as z.ZodType<z.output<typeof driverCreate>, any>)
}

type DriverFormValues = z.input<ReturnType<typeof driverForm>>

export function DriverFormModal({
  open,
  onClose,
  /** Absent to create, present to edit. */
  driver,
}: {
  open: boolean
  onClose: () => void
  driver?: Driver
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('drivers')
  const update = useUpdate('drivers')
  const remove = useDelete('drivers')
  /* The server's matches for what is typed in the picker's search box — the
   * newest vehicles while it is empty. */
  const [vehicleTerm, setVehicleTerm] = useState('')
  const { rows: vehicles, searching } = useServerSearch('vehicles', vehicleTerm)
  const editing = Boolean(driver)

  const results = useMemo(
    () =>
      vehicles.map((vehicle: Vehicle): Choice => {
        const id = rowId(vehicle)
        const plate = vehicle.plate ?? ''
        return {
          value: id ?? plate,
          label: plate ? `${vehicle.make ?? ''} · ${plate}` : (vehicle.make ?? ''),
          id,
          hint: vehicle.owner,
        }
      }),
    [vehicles],
  )

  /** Every vehicle this form has offered, keyed by the picker's value. A choice
   *  must still resolve to its id at submit, after the search that found it has
   *  been replaced by another (or cleared by the pick itself), so choices are
   *  remembered rather than looked up in the current results.
   *
   *  The driver's current vehicle is in it from the start. Without that the
   *  picker would open empty on an edit, and saving would have quietly removed
   *  the vehicle the record already had. */
  const known = useRef(new Map<string, Choice>())
  const current = driver?.vehicleId ?? driver?.vehiclePlate ?? ''
  if (current && driver?.vehicleLabel && !known.current.has(current)) {
    known.current.set(current, {
      value: current,
      label: driver.vehicleLabel,
      id: driver.vehicleId ?? undefined,
      hint: driver.vehiclePlate ?? undefined,
    })
  }
  for (const vehicle of results) known.current.set(vehicle.value, vehicle)

  const schema = useMemo(() => driverForm((ref) => known.current.get(ref)), [])

  // Read from the record, not from the list — the list is asynchronous and the
  // form's initial values are captured once, at mount.
  const initialVehicle = driver?.vehicleId ?? driver?.vehiclePlate ?? ''

  const form = useZodForm({
    schema,
    initial: {
      name: driver?.name ?? '',
      licenceNumber: driver?.licenceNumber ?? '',
      licenceExpiresOn: driver?.licenceExpiresOn ?? '',
      iqamaNumber: driver?.iqamaNumber ?? '',
      iqamaExpiresOn: driver?.iqamaExpiresOn ?? '',
      vehicleRef: initialVehicle,
      phone: driver?.phone ?? '',
      status: driver?.status ?? 'active',
      notes: driver?.notes ?? '',
    } satisfies DriverFormValues,
    async onSubmit(values) {
      try {
        if (driver) {
          const id = rowId(driver)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<Driver>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<Driver>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      toast.show({
        title: t(editing ? 'Driver updated' : 'Driver added'),
        description: values.name,
      })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)

  /* The search's matches, with the chosen vehicle kept at the top so the
   * picker can always show which one is selected. */
  const vehicleRef = typeof form.values.vehicleRef === 'string' ? form.values.vehicleRef : ''
  const chosen = vehicleRef ? known.current.get(vehicleRef) : undefined
  const choices = chosen && !results.some((v) => v.value === chosen.value) ? [chosen, ...results] : results

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const handleDelete = async () => {
    const id = rowId(driver)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete Driver?'),
      description: `${driver?.name ?? ''}`,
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
        description: refusalText(cause, t, rtl),
        error: true,
      })
      return
    }
    toast.show({ title: t('Driver deleted'), description: driver?.name ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'IdCard'}
      title={t(editing ? 'Edit Driver' : 'Add New Driver')}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(driver) ? (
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
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Driver')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Name" required placeholder="Ahmed Al-Rashid" />
        <Field
          name="licenceNumber"
          label="Licence Number"
          required
          placeholder="D-1234567"
          hint="The number as printed on the licence."
        />
        <Field
          name="licenceExpiresOn"
          label="Licence Expiry"
          kind="date"
          required
          hint="The last day the licence is inside its term."
        />
        <Field name="iqamaNumber" label="Iqama Number" placeholder="2401234567" />
        <Field name="iqamaExpiresOn" label="Iqama Expiry" kind="date" />
        <Field
          name="vehicleRef"
          label="Vehicle"
          kind="searchselect"
          options={[
            ...choices.map((vehicle) => ({ value: vehicle.value, label: vehicle.label, hint: vehicle.hint })),
            { value: UNASSIGNED, label: 'No vehicle assigned' },
          ]}
          onSearch={setVehicleTerm}
          searching={searching}
          placeholder={t('No vehicle assigned')}
        />
        <Field name="phone" label="Phone" kind="phone" placeholder="+966 5X XXX XXXX" />
        <Field name="status" label="Status" kind="select" options={STATUS_OPTIONS} required />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add Driver')}
        </button>
      </Form>
    </Modal>
  )
}
