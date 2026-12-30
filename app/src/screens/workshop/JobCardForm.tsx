import { useRef, useState } from 'react'
import { z } from 'zod'
import { rules } from '@contract'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import {
  Field,
  Form,
  FormErrorSummary,
  PlateField,
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { checkPlate } from '@/lib/plate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCreate, useEntity, useUpdate, useDelete, type RowOf } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { RepositoryError, isLive } from '@/data/repository'
import type { JobRow } from './stages'
import { jobDeletable } from './job-delete'
import { isOdometerRollback } from './odometer-rollback'
import {
  VehicleFields,
  vehicleFormFields,
  vehicleFormFieldsLenient,
  vehicleInitialValues,
  vehicleIsLegacy,
  vehicleSave,
} from './VehicleFields'
import { VehicleReference } from './VehicleReference'
import { JobCardCustomer, VehicleOwnerNote, type ChosenVehicle } from './JobCardCustomer'

/** Opening a job card, for real.
 *
 *  "New Job Card" was one of the 23 inert CTAs — it routed to the check-in
 *  screen, which then held everything in component state and forgot it. This
 *  posts to `POST /jobs` and lands on the record it created.
 *
 *  The schema mirrors `jobCardCreate` in `packages/contract`, which is what the
 *  endpoint validates against. `status` and `stage` are deliberately absent: the
 *  server defaults them to `pending`/`checkin`, and a client that sent its own
 *  guess would be the client deciding a lifecycle the server owns.
 *
 *  The vehicle is four fields — brand, series, model, year (`VehicleFields`) —
 *  and the one-line `vehicleLabel` the API also takes is composed from them on
 *  submit. Under them, `VehicleReference` reads back what the reference
 *  catalogue knows about the car named — its generation, regional trims,
 *  badge twin and factory manual — without writing to the form. The odometer is the reading at check-in and is required: a card
 *  without it cannot say what the car had done when it arrived, which every
 *  warranty and service-interval question later turns on.
 */
/** Built once over each vehicle fragment: strict for a new card or one that
 *  has its parts, lenient for a card opened before the parts existed, whose
 *  label-only vehicle may not read back to a catalogue brand and a year (see
 *  `vehicleFormFieldsLenient`). */
const jobCardSchema = <TVehicle extends z.ZodRawShape>(vehicle: TVehicle) =>
  z.object({
    customerName: z.string().trim().min(1, 'Enter the customer name.').max(160),
    /** The customer picked from the register; empty for a typed name. */
    customerId: z.string().optional(),
    ...vehicle,
    odometerKm: z
      .string()
      .trim()
      .min(1, 'Enter the odometer reading.')
      .regex(/^\d{1,7}$/, 'Enter the odometer reading in whole kilometres.')
      .transform(Number),
    service: z.enum([
      'maintenance',
      'repair',
      'diagnostic',
      'inspection',
      'tire_service',
      'body_paint',
      'ac_service',
      'oil_change',
    ]),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    complaint: z.string().trim().max(4000).optional(),
    authorization: z.string().optional(),
    /** The registered vehicle this card is for, when there is one. It is what
     *  ties the check-in odometer reading to the vehicle's history (CC-04). */
    vehicleId: z.string().optional(),
    /** The plate, for a car not picked from the register. The server finds the
     *  registered car on its plate key, or registers it, and links the card
     *  (drizzle/0185) — so a card is never left tied to a label alone. */
    vehiclePlate: z.string().trim().max(16).optional(),
    plateOther: z.boolean(),
    /** Asked for only after the server refused a reading lower than the
     *  vehicle's highest; sent as the supervisor override. */
    odometerOverrideReason: z.string().trim().max(500).optional(),
  })

const jobCardForm = checkPlate(jobCardSchema(vehicleFormFields), 'vehiclePlate')
/** A new card says which vehicle it is for: one from the register, or a plate
 *  (audit W11). An old card with neither can still have its other fields
 *  corrected. */
const newJobCardForm = jobCardForm.refine((values) => rules.jobNamesVehicle(values), {
  path: ['vehiclePlate'],
  /* The server's own words (`JOB_VEHICLE_REQUIRED`). */
  message: 'Pick the vehicle from the register, or enter its plate.',
  when: () => true,
})
const jobCardFormLenient = checkPlate(jobCardSchema(vehicleFormFieldsLenient), 'vehiclePlate')

type JobCardFormValues = z.input<typeof jobCardFormLenient>
type JobCardFormOutput = z.output<typeof jobCardFormLenient>

const SERVICE_OPTIONS = [
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'repair', label: 'Repair' },
  { value: 'diagnostic', label: 'Diagnostics' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'tire_service', label: 'Tire Service' },
  { value: 'body_paint', label: 'Body & Paint' },
  { value: 'ac_service', label: 'AC Service' },
  { value: 'oil_change', label: 'Oil Change' },
] as const

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium' },
  { value: 'high', label: 'high' },
  { value: 'urgent', label: 'urgent' },
] as const

export function JobCardForm({
  open,
  onClose,
  /** Present for an edit; absent opens a new card. */
  job,
  prefill,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  job?: JobRow
  /** What the counter already knows about a new card — a reception ticket's
   *  customer, vehicle, plate and reason for the visit. Ignored on an edit.
   *  The id goes with the name it came with: a name typed over it is somebody
   *  else. The plate is for a car with no `vehicleId`; the label is read into
   *  the brand, model and year it names. */
  prefill?: {
    customerName?: string
    customerId?: string
    vehicleId?: string
    vehiclePlate?: string
    vehicleLabel?: string
    complaint?: string
  }
  /** Runs once a new card is saved, before the screen opens it. A failure here
   *  is reported and does not undo the card. */
  onCreated?: (saved: RowOf<'jobs'>) => Promise<void> | void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const navigate = useNavigate()
  const create = useCreate('jobs')
  const update = useUpdate('jobs')
  const remove = useDelete('jobs')
  const editing = Boolean(job)
  /* The vehicle is chosen on a new card and on an old one that has none; a card
   * that has its vehicle keeps it. */
  const choosesVehicle = !job || job.vehicleId === null
  /* The register can hold far more vehicles than one page, so the picker asks
   * the server for what is typed (newest first while the box is empty) rather
   * than listing a fixed page. */
  const [vehicleTerm, setVehicleTerm] = useState('')
  const registered = useServerSearch('vehicles', vehicleTerm, { enabled: open && choosesVehicle })
  /* A vehicle the counter already chose (the reception hand-off) may not be
   * among the newest matches; fetch it so the picker can name it. */
  const prefilled = useEntity('vehicles', open && !job ? prefill?.vehicleId : undefined)
  /* Every option this form has offered, so the chosen vehicle keeps its label
   * after the search that found it has been replaced by another. */
  const knownVehicles = useRef(new Map<string, ChosenVehicle & { label: string }>())
  /* The customers it has offered, by id, for the same reason. */
  const knownCustomers = useRef(new Map<string, { name: string; phone?: string }>())
  if (!job && prefill?.customerId && prefill.customerName && !knownCustomers.current.has(prefill.customerId)) {
    knownCustomers.current.set(prefill.customerId, { name: prefill.customerName.trim() })
  }
  /* Set when the server refused a check-in reading lower than the vehicle's
   * highest recorded one. */
  const [rollback, setRollback] = useState(false)
  for (const row of [...registered.rows, ...(prefilled.data ? [prefilled.data] : [])]) {
    if (row._id) knownVehicles.current.set(row._id, { label: `${row.plate} · ${row.make}`, customerId: row.customerId, owner: row.owner })
  }

  const legacyVehicle = vehicleIsLegacy(job)

  const form = useZodForm<JobCardFormValues, JobCardFormOutput>({
    schema: !job ? newJobCardForm : legacyVehicle ? jobCardFormLenient : jobCardForm,
    initial: {
      customerName: job?.cust ?? prefill?.customerName ?? '',
      customerId: job ? '' : (prefill?.customerId ?? ''),
      ...vehicleInitialValues(job ?? (prefill?.vehicleLabel ? { veh: prefill.vehicleLabel } : undefined)),
      odometerKm: job?.odometerKm === null || job?.odometerKm === undefined ? '' : String(job.odometerKm),
      service: (job?.svc ?? 'maintenance') as JobCardFormValues['service'],
      priority: (job?.pr ?? 'medium') as JobCardFormValues['priority'],
      complaint: job ? '' : (prefill?.complaint ?? ''),
      authorization: '',
      vehicleId: job ? '' : (prefill?.vehicleId ?? ''),
      /* The plate box is only shown for a car not picked from the register. */
      vehiclePlate: job || prefill?.vehicleId ? '' : (prefill?.vehiclePlate ?? ''),
      plateOther: false,
      odometerOverrideReason: '',
    } satisfies JobCardFormValues,
    async onSubmit(values) {
      const { customerId, vehicleBrand, vehicleSeries, vehicleModel, vehicleYear, vehicleId, vehiclePlate, plateOther, odometerOverrideReason, ...rest } =
        values
      const input = {
        ...rest,
        ...(customerId && rest.customerName === knownCustomers.current.get(customerId)?.name.trim() ? { customerId } : {}),
        ...(vehicleId && choosesVehicle ? { vehicleId } : {}),
        ...(!vehicleId && vehiclePlate && choosesVehicle ? { vehiclePlate, ...(plateOther ? { plateOther } : {}) } : {}),
        ...(odometerOverrideReason ? { odometerOverride: { reason: odometerOverrideReason } } : {}),
        ...vehicleSave(
          { vehicleBrand, vehicleSeries, vehicleModel, vehicleYear },
          { legacy: legacyVehicle, dirtyFields: form.dirtyFields }
        ),
      } as unknown as Partial<RowOf<'jobs'>>
      let saved: RowOf<'jobs'>
      try {
        saved = job
          ? await update.mutateAsync({
              id: job._id ?? job.id,
              patch: input,
              // The version the form was opened against, so a second editor
              // gets a 409 rather than silently overwriting the first.
              options: job._version === undefined ? undefined : { version: job._version },
            })
          : await create.mutateAsync({ input })
      } catch (cause) {
        /* A rejection the server attributed to a field belongs on that field.
         * Everything else — a permission refusal, a rule violation, the fixture
         * repository refusing writes — becomes the form-level message, because
         * a failure with nowhere to attach still has to be visible. */
        if (isOdometerRollback(cause)) setRollback(true)
        if (cause instanceof RepositoryError) {
          if (cause.field) throw new ServerValidationError({ [cause.field]: cause.message })
          throw new Error(cause.message)
        }
        throw cause
      }
      toast.show({
        title: t(editing ? 'Job card updated' : 'New Job Card'),
        description: saved.id,
      })
      if (!editing && onCreated) {
        try {
          await onCreated(saved)
        } catch (cause) {
          toast.show({
            title: t('The job card was saved'),
            description: cause instanceof Error ? cause.message : String(cause),
            error: true,
          })
        }
      }
      onClose()
      form.reset()
      if (!editing) navigate(`/job-card-detail?id=${encodeURIComponent(saved.id)}`)
    },
  })

  const chosenVehicle = typeof form.values.vehicleId === 'string' ? form.values.vehicleId : ''
  const vehicleOptions = [
    { value: '', label: 'Not in the vehicle register' },
    ...registered.rows.flatMap((row) =>
      row._id ? [{ value: row._id, label: `${row.plate} · ${row.make}` }] : []
    ),
    ...(chosenVehicle && !registered.rows.some((row) => row._id === chosenVehicle) && knownVehicles.current.has(chosenVehicle)
      ? [{ value: chosenVehicle, label: knownVehicles.current.get(chosenVehicle)?.label ?? chosenVehicle }]
      : []),
  ]

  const pickedCustomerId = typeof form.values.customerId === 'string' ? form.values.customerId : ''
  const pickedCustomer = pickedCustomerId
    ? { id: pickedCustomerId, name: knownCustomers.current.get(pickedCustomerId)?.name ?? '' }
    : undefined

  /* The customer the card already has. Whether they become the owner of a car
   * without one is the server's to say (never from a booking), so the form
   * says nothing about it. */
  const onCard = job?.customerId ? { id: job.customerId, name: job.cust } : undefined
  const known = chosenVehicle ? knownVehicles.current.get(chosenVehicle) : undefined

  const { confirmDiscard } = useUnsavedChangesGuard(open && form.dirty)

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    form.reset()
    onClose()
  }

  const handleDelete = async () => {
    if (!job) return
    const id = job._id ?? job.id
    const agreed = await confirm({
      title: t('Delete Job Card?'),
      description: `${job.id} — ${job.cust}`,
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
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return
    }
    toast.show({ title: t('Job card deleted'), description: job.id })
    onClose()
    navigate('/job-cards')
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'ClipboardList'}
      title={t(editing ? 'Edit Job Card' : 'New Job Card')}
      description={
        editing
          ? t('Stage and status are not editable here — they move through the workflow.')
          : t('Opens the card at Check-In. The stage moves as the work does.')
      }
      dismissible={!busy}
      footer={
        <>
          {editing && job && jobDeletable(job) ? (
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
          <Button size="lg" onClick={() => form.submit()} disabled={busy || !isLive}>
            {form.pending ? (
              t('Saving...')
            ) : (
              <>
                <Icon name={editing ? 'Check' : 'Plus'} size={16} />
                {t(editing ? 'Save Changes' : 'New Job Card')}
              </>
            )}
          </Button>
        </>
      }
    >
      {isLive ? null : (
        <ReadOnlyNotice
          message={t("This build shows demo data. Saving needs the workshop's server, which this build is not connected to.")}
        />
      )}
      <Form form={form}>
        <FormErrorSummary />
        {/* A card already linked to a customer keeps the link; its name is
            edited as before. */}
        <JobCardCustomer known={knownCustomers} pickable={open && (!job || job.customerId === null)} />
        <VehicleFields />
        <VehicleReference />
        <Field
          name="odometerKm"
          label="Odometer"
          kind="number"
          unit="km"
          required
          hint="The reading on the dash at check-in, in kilometres."
        />
        {rollback ? (
          <Field
            name="odometerOverrideReason"
            label="Supervisor override reason"
            hint="A supervisor must record why this reading is lower, then save again."
          />
        ) : null}
        {!choosesVehicle ? null : (
          <Field
            name="vehicleId"
            label="Registered vehicle"
            kind="searchselect"
            options={vehicleOptions}
            onSearch={setVehicleTerm}
            searching={registered.searching}
            hint="Pick the vehicle on file so its odometer history is kept."
          />
        )}
        {!choosesVehicle || chosenVehicle ? null : (
          <PlateField
            name="vehiclePlate"
            hint="A plate already on file is linked to its vehicle; a new one is added to the register."
          />
        )}
        {choosesVehicle && (!onCard || known?.customerId) ? (
          <VehicleOwnerNote
            vehicle={known}
            plate={String(form.values.vehiclePlate ?? '')}
            customer={pickedCustomer ?? onCard}
            opening={!job}
          />
        ) : null}
        <Field name="service" label="Service" kind="select" options={SERVICE_OPTIONS} required />
        <Field name="priority" label="Priority" kind="select" options={PRIORITY_OPTIONS} required />
        <Field
          name="complaint"
          label="Reported Issues"
          kind="textarea"
          placeholder={t('Describe reported issues...')}
        />
        <Field
          name="authorization"
          label="Customer Authorization"
          kind="signature"
          hint="Customer signature authorizing the work."
        />
        {/* The footer carries the visible buttons; this keeps Enter working
            from any field, which is what a keyboard user expects. */}
        <button type="submit" className="sr-only" tabIndex={-1}>
          {t(editing ? 'Save Changes' : 'New Job Card')}
        </button>
      </Form>
    </Modal>
  )
}
