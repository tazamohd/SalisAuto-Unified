import { useEffect, useMemo, useRef, useState } from 'react'
import { z } from 'zod'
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
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCreate, useEntity, useUpdate, useDelete, type RowOf } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { RepositoryError, isLive, type VehicleRow } from '@/data/repository'
import { rowId } from '../registry/writes'
import type { JobRow } from './stages'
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
 *  The customer is a lookup, not a spelling (audit H5): a combobox over the
 *  customer register, searched server-side as the name is typed, with a
 *  walk-in still typed free. A picked customer narrows the registered-vehicle
 *  picker to their vehicles, and picking one fills the vehicle fields and the
 *  odometer from its record; the ids ride along so the card links `customers`
 *  and `vehicles` rows (the `job_cards` FKs from 0138) instead of text alone.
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
    /** Asked for only after the server refused a reading lower than the
     *  vehicle's highest; sent as the supervisor override. */
    odometerOverrideReason: z.string().trim().max(500).optional(),
  })

const jobCardForm = jobCardSchema(vehicleFormFields)
const jobCardFormLenient = jobCardSchema(vehicleFormFieldsLenient)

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
   *  customer, registered vehicle and reason for the visit. Ignored on an edit. */
  prefill?: { customerName?: string; vehicleId?: string; complaint?: string }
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
  /* The customer is looked up as the name is typed (the AppointmentForm
   * pattern): a registered customer picked from the list carries their id, so
   * the card links to the record and not just to a spelling of the name. A
   * walk-in is still typed free — the id is sent only while the typed name is
   * exactly the picked customer's. */
  const [customerTerm, setCustomerTerm] = useState('')
  const customers = useServerSearch('customers', customerTerm, { enabled: open })
  const [pickedCustomer, setPickedCustomer] = useState<{ name: string; id: string } | null>(() =>
    job?.customerId && job.cust ? { name: job.cust, id: job.customerId } : null
  )
  /* The owner's name a vehicle pick brought along, kept apart from
   * `pickedCustomer` on purpose: an auto-derived owner is shown, never sent
   * as `customerId`. The server's writer resolves who PAYS for a card that
   * names a vehicle but no customer (`resolvePayerForBilling`: the
   * `responsible_payer` party, then `legal_owner`, then the owner of record)
   * — a fleet or insurance arrangement can make that someone other than the
   * owner, so submitting the owner's id as if the advisor chose them would
   * open the card against the wrong account and skip that resolution. An
   * explicit pick in the combobox still sends the id, as it always has. */
  const [derivedOwner, setDerivedOwner] = useState('')
  /* The register can hold far more vehicles than one page, so the picker asks
   * the server for what is typed (newest first while the box is empty) rather
   * than listing a fixed page. */
  const [vehicleTerm, setVehicleTerm] = useState('')
  /* Set when the server refused a check-in reading lower than the vehicle's
   * highest recorded one. */
  const [rollback, setRollback] = useState(false)
  /* Every vehicle this form has been offered, by id, so the chosen vehicle
   * keeps its label — and its record stays readable for autofill — after the
   * search that found it has been replaced by another. */
  const knownVehicles = useRef(new Map<string, VehicleRow>())

  const legacyVehicle = vehicleIsLegacy(job)

  const form = useZodForm<JobCardFormValues, JobCardFormOutput>({
    schema: legacyVehicle ? jobCardFormLenient : jobCardForm,
    initial: {
      customerName: job?.cust ?? prefill?.customerName ?? '',
      ...vehicleInitialValues(job),
      odometerKm: job?.odometerKm === null || job?.odometerKm === undefined ? '' : String(job.odometerKm),
      service: (job?.svc ?? 'maintenance') as JobCardFormValues['service'],
      priority: (job?.pr ?? 'medium') as JobCardFormValues['priority'],
      complaint: job ? '' : (prefill?.complaint ?? ''),
      authorization: '',
      vehicleId: job ? '' : (prefill?.vehicleId ?? ''),
      odometerOverrideReason: '',
    } satisfies JobCardFormValues,
    async onSubmit(values) {
      const { vehicleBrand, vehicleSeries, vehicleModel, vehicleYear, vehicleId, odometerOverrideReason, ...rest } =
        values
      const input = {
        ...rest,
        /* The picked customer's id rides along only while the typed name is
         * still theirs — a name retyped over the pick is a different (walk-in)
         * customer, and sending the stale id would bill the wrong record. */
        ...(pickedCustomer && pickedCustomer.name === values.customerName
          ? { customerId: pickedCustomer.id }
          : {}),
        ...(vehicleId && !job ? { vehicleId } : {}),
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

  const typedCustomerName = typeof form.values.customerName === 'string' ? form.values.customerName : ''
  /* The pick holds only while the box still says that customer's name. */
  const pickedCustomerId =
    pickedCustomer && pickedCustomer.name === typedCustomerName ? pickedCustomer.id : ''

  /* With a registered customer picked, the vehicle picker lists *their*
   * vehicles (H5): the server narrows by `filter[customerId]`, the same
   * predicate the kiosk check-in uses, and the typed term searches within
   * them. With no pick it searches the whole register as before. */
  const vehicleFilter = useMemo(
    () => (pickedCustomerId ? { customerId: pickedCustomerId } : undefined),
    [pickedCustomerId]
  )
  const registered = useServerSearch('vehicles', vehicleTerm, {
    enabled: open && !job,
    filter: vehicleFilter,
  })
  /* A vehicle the counter already chose (the reception hand-off) may not be
   * among the newest matches; fetch it so the picker can name it. */
  const prefilled = useEntity('vehicles', open && !job ? prefill?.vehicleId : undefined)
  for (const row of [...registered.rows, ...(prefilled.data ? [prefilled.data] : [])]) {
    if (row._id) knownVehicles.current.set(row._id, row)
  }

  const chosenVehicle = typeof form.values.vehicleId === 'string' ? form.values.vehicleId : ''

  /* Picking a registered vehicle fills the card from its record (H5): the
   * brand, series, model and year come from the vehicle's recorded parts (or
   * a reading of its one-line label for a vehicle saved before the parts
   * existed), and an empty odometer box starts from the vehicle's latest
   * known reading — a starting point the advisor corrects to the dash, not a
   * fact. Filled once per distinct pick, so a value then edited by hand is
   * not fought over; clearing the pick leaves the typed fields alone. */
  const autofilledFor = useRef('')
  useEffect(() => {
    if (job) return
    if (!chosenVehicle) {
      autofilledFor.current = ''
      /* Clearing the vehicle leaves the typed fields alone, but a name that
       * only ever came from the vehicle is no longer "the owner on record". */
      setDerivedOwner('')
      return
    }
    if (autofilledFor.current === chosenVehicle) return
    const row = knownVehicles.current.get(chosenVehicle)
    if (!row) return
    autofilledFor.current = chosenVehicle
    const parts = vehicleInitialValues({
      veh: row.make,
      vehicleBrand: row.vehicleBrand,
      vehicleSeries: row.vehicleSeries,
      vehicleModel: row.vehicleModel,
      vehicleYear: row.vehicleYear,
    })
    form.setValue('vehicleBrand', parts.vehicleBrand)
    form.setValue('vehicleSeries', parts.vehicleSeries ?? '')
    form.setValue('vehicleModel', parts.vehicleModel ?? '')
    form.setValue('vehicleYear', parts.vehicleYear)
    if (!form.values.odometerKm && typeof row.mileageKm === 'number' && row.mileageKm > 0) {
      form.setValue('odometerKm', String(row.mileageKm))
    }
    /* A vehicle picked before any customer was named shows its owner's name —
     * but only as a hint, NOT as a pick. See `derivedOwner` above: the card is
     * sent with `vehicleId` and no `customerId`, so the server resolves the
     * responsible payer, who for a fleet or insured vehicle is not the owner.
     * A name already in the box is never overwritten. */
    if (!form.values.customerName && row.customerId && row.owner) {
      setDerivedOwner(row.owner)
      form.setValue('customerName', row.owner)
    }
  }, [chosenVehicle, job, form])

  /* Switching to another registered customer drops a chosen vehicle that is
   * not theirs — the filtered list no longer offers it, and keeping it would
   * save a card naming one customer and another customer's car. A vehicle
   * with no owner on record stays. */
  useEffect(() => {
    if (job || !pickedCustomerId || !chosenVehicle) return
    const row = knownVehicles.current.get(chosenVehicle)
    if (row?.customerId && row.customerId !== pickedCustomerId) form.setValue('vehicleId', '')
  }, [pickedCustomerId, chosenVehicle, job, form])

  const vehicleLabelOf = (row: VehicleRow) => `${row.plate} · ${row.make}`
  const vehicleOptions = [
    { value: '', label: 'Not in the vehicle register' },
    ...registered.rows.flatMap((row) =>
      row._id ? [{ value: row._id, label: vehicleLabelOf(row) }] : []
    ),
    ...(() => {
      if (!chosenVehicle || registered.rows.some((row) => row._id === chosenVehicle)) return []
      const known = knownVehicles.current.get(chosenVehicle)
      return [{ value: chosenVehicle, label: known ? vehicleLabelOf(known) : chosenVehicle }]
    })(),
  ]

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
          {editing && job ? (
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
        <Field
          name="customerName"
          label="Customer"
          kind="combobox"
          required
          placeholder={t('Ahmed Al-Rashid')}
          options={customers.rows.map((customer) => ({
            value: rowId(customer) ?? customer.name,
            label: customer.name,
            hint: customer.phone,
          }))}
          onSearch={setCustomerTerm}
          searching={customers.searching}
          onPick={(option) => {
            setPickedCustomer(option.value !== option.label ? { name: option.label, id: option.value } : null)
            /* An explicit pick supersedes a vehicle-derived name: from here on
             * the id is sent and the owner hint no longer applies. */
            setDerivedOwner('')
          }}
          hint={
            derivedOwner && !pickedCustomerId && typedCustomerName === derivedOwner
              ? "The vehicle's owner on record. The card is billed to the vehicle's responsible payer — pick the customer here to bill them explicitly."
              : "Pick a registered customer to list their vehicles, or type a walk-in's name."
          }
        />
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
        {editing ? null : (
          <Field
            name="vehicleId"
            label="Registered vehicle"
            kind="searchselect"
            options={vehicleOptions}
            onSearch={setVehicleTerm}
            searching={registered.searching}
            hint={
              pickedCustomerId
                ? "Showing this customer's registered vehicles. Picking one fills the fields below."
                : 'Pick the vehicle on file so its odometer history is kept.'
            }
          />
        )}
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
