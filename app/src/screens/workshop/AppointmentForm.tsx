import { useId, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { Modal, DESTRUCTIVE_BUTTON, useModal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { MobileActionBar } from '@/components/shell/MobileShell'
import {
  Field,
  Form,
  FormErrorSummary,
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
  type FieldOption,
} from '@/components/ui/Form'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useToast } from '@/components/ui/Toast'
import { MAX_PAGE_SIZE, useCollection, useCreate, useUpdate, useDelete, type RowOf } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { appointmentsApi, isLive, RepositoryError, type AppointmentRow, type ServiceBayRow } from '@/data/repository'
import { normalizeVin, vinAcceptable } from '@/lib/vin'
import { rowId } from '../registry/writes'
import { isValidTimeLabel, labelOfMinute, parseTimeLabel } from './schedule'
import {
  VehicleFields,
  vehicleFormFields,
  vehicleFormFieldsLenient,
  vehicleInitialValues,
  vehicleIsLegacy,
  vehicleSave,
  type VehiclePayload,
} from './VehicleFields'
import { VinAutofill } from './VinAutofill'
import { AppointmentSeriesPanel } from './AppointmentSeriesPanel'
import { BookingSlots } from './BookingSlots'

type Appointment = AppointmentRow

/** Books or edits an appointment — the front door of a job card.
 *
 *  The write goes through the ordinary collection create/update, so the server
 *  runs the bay double-booking rule (`rules/appointment.ts`) and answers with a
 *  `rule_violated` this form surfaces rather than swallows. `startMinute` is
 *  derived from the time label with the same `minuteOfDay` the server uses, so
 *  the overlap the form sends and the overlap the server checks are the same
 *  arithmetic.
 *
 *  Nothing here is typed that the garage already knows. The service is one of
 *  the garage's own list (`services`), the technician one of its roster
 *  (`technicians`, by id so the booking survives a rename), the bay one of its
 *  bays (`serviceBays`, with typing allowed for a garage that has not set them
 *  up), and the customer is looked up as the name is typed. The vehicle is
 *  brand / series / model / year (`VehicleFields`), and a VIN fills the brand
 *  and the year from its own characters (`VinAutofill`).
 *
 *  **Open Job Card** on a kept booking calls `POST /appointments/:id/job-card`,
 *  which copies the customer, the vehicle and the technician across and marks
 *  the booking completed — the one route that opens a job card from a booking,
 *  so a car never has to be typed twice. */
/** The schema, built once over each of the two vehicle fragments: the strict
 *  one for a new booking or one saved with its parts, the lenient one for a
 *  booking saved before the parts existed (see `vehicleFormFieldsLenient`). */
const appointmentSchema = <TVehicle extends z.ZodRawShape>(vehicle: TVehicle) =>
  z
    .object({
      customerName: z.string().trim().min(1, 'Enter the customer name.').max(160),
      plate: z.string().trim().min(3, 'Enter the plate.').max(16),
      vin: z
        .string()
        .optional()
        .refine((value) => !value || normalizeVin(value).length === 0 || normalizeVin(value).length === 17, {
          message: 'A VIN is 17 characters.',
        })
        .refine((value) => !value || vinAcceptable(value), {
          message: "The VIN's check digit does not match. One character is misread or mistyped.",
        }),
      ...vehicle,
      serviceLabel: z.string().trim().min(1, 'Select the service.').max(80),
      scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date.'),
      timeLabel: z.string().trim().refine(isValidTimeLabel, 'Pick a time.'),
      durationMins: z
        .string()
        .trim()
        .regex(/^\d{1,4}$/, 'Enter a duration of at least 5 minutes.')
        .transform(Number)
        .pipe(z.number().int().min(5, 'Enter a duration of at least 5 minutes.').max(24 * 60)),
      bay: z.string().trim().min(1, 'Pick a bay.').max(32),
      technicianId: z.string().optional(),
      /* The series the booking repeats (MM-10). `none` books one date, the
       * way a garage always has; the other two make it repeat until the last
       * date, and the server books every date it can and reports the ones
       * whose bay is taken. */
      repeat: z.enum(['none', 'weekly', 'monthly']),
      repeatUntil: z.string(),
      onConflict: z.enum(['skip', 'fail']),
    })
    // zod 4 cannot name the output of an object spread over a generic shape,
    // so the three fields this check reads are typed here.
    .superRefine((raw, ctx) => {
      const values = raw as { repeat: string; repeatUntil?: string; scheduledDate?: string }
      if (values.repeat === 'none') return
      const lastDate = values.repeatUntil ?? ''
      const firstDate = values.scheduledDate ?? ''
      if (!/^\d{4}-\d{2}-\d{2}$/.test(lastDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['repeatUntil' as string],
          message: 'Pick the last date of the series.',
        })
        return
      }
      if (lastDate < firstDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['repeatUntil' as string],
          message: 'The last date of the series cannot be before its first date.',
        })
      }
    })

const appointmentForm = appointmentSchema(vehicleFormFields)
const appointmentFormLenient = appointmentSchema(vehicleFormFieldsLenient)

/* Typed against the lenient shape, which the strict one narrows: the year is
 * a number there and a number-or-undefined here, and `vehicleSave` is what
 * tells the two apart at submit. */
type AppointmentFormValues = z.input<typeof appointmentFormLenient>
type AppointmentFormOutput = z.output<typeof appointmentFormLenient>

/** Half-hour slots across the working day. A select, not a free-text time:
 *  the grid is drawn in these steps and the server's overlap check is exact
 *  arithmetic, so a typed "9.05" would only ever be refused. */
const SLOT_OPTIONS: readonly FieldOption[] = (() => {
  const out: FieldOption[] = []
  for (let minute = 7 * 60; minute <= 21 * 60; minute += 30) {
    const label = labelOfMinute(minute)
    out.push({ value: label, label })
  }
  return out
})()

/** The slots, plus the time a booking already has when it is not one of them
 *  — "11:45 AM" from before the grid, or outside 07:00–21:00. A select with no
 *  option for the stored value would show it empty and refuse every other
 *  edit until the booking was rescheduled. */
function timeOptionsFor(current: string | undefined): readonly FieldOption[] {
  if (!current || SLOT_OPTIONS.some((option) => option.value === current)) return SLOT_OPTIONS
  const minute = parseTimeLabel(current)
  const out = [...SLOT_OPTIONS]
  const after = minute === null ? -1 : out.findIndex((option) => (parseTimeLabel(option.value) ?? 0) > minute)
  out.splice(after === -1 ? out.length : after, 0, { value: current, label: current })
  return out
}

/** The job-card service enum, for the hand-off. Mirrors `jobService` in the
 *  contract (the same list `JobCardForm` offers). */
const JOB_SERVICE_OPTIONS: readonly FieldOption[] = [
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'repair', label: 'Repair' },
  { value: 'diagnostic', label: 'Diagnostics' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'tire_service', label: 'Tire Service' },
  { value: 'body_paint', label: 'Body & Paint' },
  { value: 'ac_service', label: 'AC Service' },
  { value: 'oil_change', label: 'Oil Change' },
]

const PRIORITY_OPTIONS: readonly FieldOption[] = [
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium' },
  { value: 'high', label: 'high' },
  { value: 'urgent', label: 'urgent' },
]

/** How often a booking repeats (MM-10). Two cadences and no more: a garage
 *  states its service interval in weeks or months, and an interval of every
 *  three weeks is a conversation, not a form field. */
const REPEAT_OPTIONS: readonly FieldOption[] = [
  { value: 'none', label: 'Does Not Repeat' },
  { value: 'weekly', label: 'Every Week' },
  { value: 'monthly', label: 'Every Month' },
]

/** What to do about a date whose bay is already taken. Neither books over an
 *  existing booking — that is the server's bay rule and it does not bend. */
const CONFLICT_OPTIONS: readonly FieldOption[] = [
  { value: 'skip', label: 'Skip The Clashing Date' },
  { value: 'fail', label: 'Refuse The Whole Series' },
]

/** The garage's booking label that most plainly names a job-card service, so
 *  the hand-off opens pre-selected on the obvious choice. */
function guessJobService(serviceLabel: string): string {
  const needle = serviceLabel.toLowerCase()
  if (/tire|tyre|wheel|align/.test(needle)) return 'tire_service'
  if (/body|paint|dent/.test(needle)) return 'body_paint'
  if (/\ba\/?c\b|air ?con|cool/.test(needle)) return 'ac_service'
  if (/oil/.test(needle)) return 'oil_change'
  if (/inspect|check|mot/.test(needle)) return 'inspection'
  if (/diagnos|obd|scan|fault/.test(needle)) return 'diagnostic'
  if (/repair|fix|brake|engine|gearbox|transmission/.test(needle)) return 'repair'
  return 'maintenance'
}

/** What a booking made on the page reports back, for its confirmation. */
export interface BookedSummary {
  customerName: string
  scheduledDate: string
  timeLabel: string
  bay: string
}

export function AppointmentForm({
  open,
  onClose,
  defaultDate,
  existingRecord,
  prefill,
  layout = 'modal',
  compact = false,
  onBooked,
  notice,
}: {
  open: boolean
  onClose: () => void
  defaultDate?: string
  existingRecord?: Appointment
  /** A new booking started from a customer's or a vehicle's profile opens
   *  with who and which car already filled in. Ignored when editing. */
  prefill?: { customerName?: string; customerId?: string; plate?: string }
  /** `page` is the booking page (BookAppointment.dc.html): the same form,
   *  laid out as numbered sections beside a summary, with the day strip and
   *  the time grid in place of the date and time inputs. New bookings only —
   *  an edit stays the modal over the schedule. */
  layout?: 'modal' | 'page'
  /** `page` only: the phone composition — one scroller over an action bar. */
  compact?: boolean
  /** `page` only: called with what was booked, in place of `onClose`. */
  onBooked?: (booking: BookedSummary) => void
  /** `page` only: shown above the first section — the page's own notice. */
  notice?: ReactNode
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const navigate = useNavigate()
  const create = useCreate('appointments')
  const update = useUpdate('appointments')
  const remove = useDelete('appointments')
  const editing = Boolean(existingRecord)

  // ── The garage's own lists ────────────────────────────────────────────────
  const services = useCollection('services')
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })
  const bays = useCollection('serviceBays', { pageSize: MAX_PAGE_SIZE })

  const serviceOptions = useMemo<FieldOption[]>(() => {
    // `GET /services` presents each row as the design's `[icon, label]` pair.
    const rows = (services.data ?? []) as unknown as readonly (readonly [string, string])[]
    const options = rows.map(([, label]) => ({ value: label, label }))
    // An existing booking's label stays choosable even if the list changed.
    const current = existingRecord?.svc
    if (current && !options.some((option) => option.value === current)) options.unshift({ value: current, label: current })
    return options
  }, [services.data, existingRecord?.svc])

  const technicianOptions = useMemo<FieldOption[]>(() => {
    const rows = (technicians.data ?? []) as readonly (RowOf<'technicians'> & { _id?: string })[]
    return rows
      .map((tech) => ({ value: rowId(tech) ?? '', label: tech.name }))
      .filter((option) => option.value)
  }, [technicians.data])

  const bayOptions = useMemo<FieldOption[]>(() => {
    const rows = (bays.data ?? []) as readonly ServiceBayRow[]
    return rows.filter((bay) => bay.status === 'active').map((bay) => ({ value: bay.name, label: bay.name, hint: bay.code }))
  }, [bays.data])

  // ── Customer lookup as the name is typed ──────────────────────────────────
  const [customerTerm, setCustomerTerm] = useState('')
  const { rows: customers, searching: customersSearching } = useServerSearch('customers', customerTerm)
  const [pickedCustomer, setPickedCustomer] = useState<{ name: string; id: string } | null>(() =>
    existingRecord?.customerId && existingRecord.cust
      ? { name: existingRecord.cust, id: existingRecord.customerId }
      : !existingRecord && prefill?.customerId && prefill.customerName
        ? { name: prefill.customerName, id: prefill.customerId }
        : null
  )

  const legacyVehicle = vehicleIsLegacy(existingRecord)
  const timeOptions = useMemo(() => timeOptionsFor(existingRecord?.time), [existingRecord?.time])

  const form = useZodForm<AppointmentFormValues, AppointmentFormOutput>({
    schema: legacyVehicle ? appointmentFormLenient : appointmentForm,
    initial: {
      customerName: existingRecord?.cust ?? prefill?.customerName ?? '',
      plate: existingRecord?.plate ?? prefill?.plate ?? '',
      vin: existingRecord?.vin ?? '',
      ...vehicleInitialValues(existingRecord),
      serviceLabel: existingRecord?.svc ?? '',
      scheduledDate: existingRecord?.scheduledDate ?? defaultDate ?? '',
      timeLabel: existingRecord?.time ?? '',
      durationMins: existingRecord?.mins != null ? String(existingRecord.mins) : '60',
      bay: existingRecord?.bay ?? '',
      technicianId: existingRecord?.technicianId ?? '',
      repeat: 'none',
      repeatUntil: '',
      onConflict: 'skip',
    } satisfies AppointmentFormValues,
    async onSubmit(values) {
      const startMinute = parseTimeLabel(values.timeLabel)
      if (startMinute === null) throw new ServerValidationError({ timeLabel: 'Pick a time.' })
      /* Audit M2/B6: a booking cannot be made for a date already gone; the
       * server refuses it 422 (org-calendar "today", with a supervisor
       * override path), and this is the same message inline before the round
       * trip. Judged against the device's own calendar day — the courtesy
       * check; the org's time zone is the server's authority. Only when the
       * date is new or actually moved, so an old booking can still be edited. */
      const today = new Intl.DateTimeFormat('en-CA').format(new Date())
      const dateMoved = !existingRecord || values.scheduledDate !== existingRecord.scheduledDate
      if (dateMoved && values.scheduledDate < today) {
        throw new ServerValidationError({
          scheduledDate: 'This date has already passed. Pick today or a later date.',
        })
      }
      const {
        vehicleBrand,
        vehicleSeries,
        vehicleModel,
        vehicleYear,
        vin,
        technicianId,
        repeat,
        repeatUntil,
        onConflict,
        ...rest
      } = values
      const technician = technicianOptions.find((option) => option.value === technicianId)
      const customerId = pickedCustomer && pickedCustomer.name === values.customerName ? pickedCustomer.id : null
      const normalisedVin = vin ? normalizeVin(vin) : ''
      const vehicle = vehicleSave(
        { vehicleBrand, vehicleSeries, vehicleModel, vehicleYear },
        { legacy: legacyVehicle, dirtyFields: form.dirtyFields }
      ) as Partial<VehiclePayload>
      /* Cleared is sent as `null`, never left out: an edit is a PATCH, and a
       * key that is not there keeps what the row has — so "Unassigned" would
       * not unassign, and a VIN erased would stay. */
      const input = {
        ...rest,
        plate: values.plate.toUpperCase(),
        startMinute,
        ...vehicle,
        vin: normalisedVin || null,
        customerId,
        /* Both or neither: an id with no name would show "—" on the board, a
         * name with no id would not survive a rename. "Unassigned" chosen on
         * purpose clears both; left alone, a booking that carries only a
         * technician's name from before the roster was linked keeps it. */
        ...(technician
          ? { technicianId: technician.value, technicianName: technician.label }
          : form.dirtyFields.technicianId
            ? { technicianId: null, technicianName: null }
            : {}),
      } as unknown as Partial<RowOf<'appointments'>>

      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: input })
        } else if (repeat !== 'none') {
          /* A repeating booking is one write, not many: the server books every
           * date the plan names, checks the bay for each of them and answers
           * what it booked and what clashed. Booking them one by one from here
           * would put the bay rule in the client, and a client that is wrong
           * about the rule double-books a bay. */
          if (!appointmentsApi) {
            throw new ServerValidationError({ repeat: t('Recurring bookings need a live server.') })
          }
          const series = await appointmentsApi.createSeries({
            customerName: values.customerName,
            vehicleLabel: vehicle.vehicleLabel ?? '',
            plate: values.plate.toUpperCase(),
            serviceLabel: values.serviceLabel,
            bay: values.bay,
            timeLabel: values.timeLabel,
            durationMins: values.durationMins,
            scheduledDate: values.scheduledDate,
            frequency: repeat,
            endDate: repeatUntil,
            onConflict,
            status: 'awaiting',
            customerId,
            vehicleId: null,
            vehicleBrand: vehicle.vehicleBrand ?? null,
            vehicleSeries: vehicle.vehicleSeries ?? null,
            vehicleModel: vehicle.vehicleModel ?? null,
            vehicleYear: vehicle.vehicleYear ?? null,
            vin: normalisedVin || null,
            technicianId: technician ? technician.value : null,
            technicianName: technician ? technician.label : null,
          })
          toast.show({
            title: t('Recurring booking made'),
            description: series.conflicts.length
              ? t(`${series.booked} dates booked. ${series.conflicts.length} dates clash with an existing booking.`)
              : t(`${series.booked} dates booked.`),
          })
        } else {
          /* The create body (`timeLabel`/`customerName`/`serviceLabel`…) and
           * the listed row (`time`/`cust`/`svc`/`status`…) are different
           * shapes, and `useCreate` shows the input optimistically until the
           * refetch lands. Supplying the presented fields keeps the board and
           * the bookings list whole for that moment — a raw input rendered as
           * a row has no `status`, which crashed the list (live audit H1). */
          const optimistic = {
            time: values.timeLabel,
            cust: values.customerName,
            veh: vehicle.vehicleLabel ?? '',
            plate: values.plate.toUpperCase(),
            svc: values.serviceLabel,
            bay: values.bay,
            tech: technician?.label ?? '',
            mins: values.durationMins,
            status: 'awaiting',
            scheduledDate: values.scheduledDate,
          } as Partial<RowOf<'appointments'>>
          await create.mutateAsync({ input, optimistic })
        }
      } catch (cause) {
        if (cause instanceof RepositoryError) {
          if (cause.field) throw new ServerValidationError({ [cause.field]: cause.message })
          throw new Error(cause.message)
        }
        throw cause
      }
      if (existingRecord || repeat === 'none') {
        toast.show({
          title: t(editing ? 'Appointment updated' : 'Appointment booked'),
          description: values.customerName,
        })
      }
      form.reset()
      if (layout === 'page') {
        onBooked?.({
          customerName: values.customerName,
          scheduledDate: values.scheduledDate,
          timeLabel: values.timeLabel,
          bay: values.bay,
        })
      } else {
        onClose()
      }
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(open && form.dirty)

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    form.reset()
    onClose()
  }

  const handleDelete = async () => {
    const id = rowId(existingRecord)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete Appointment?'),
      description: `${existingRecord?.cust ?? ''}`,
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
    toast.show({ title: t('Appointment deleted'), description: existingRecord?.cust ?? '' })
    onClose()
  }

  // ── Open Job Card (DF-007) ────────────────────────────────────────────────
  const existingId = rowId(existingRecord)
  const canOpenJobCard =
    editing &&
    Boolean(existingId) &&
    isLive &&
    appointmentsApi !== null &&
    can('jobcards', 'c') &&
    can('appointments', 'e') &&
    existingRecord?.status !== 'cancelled' &&
    existingRecord?.status !== 'no-show' &&
    existingRecord?.status !== 'completed'
  const [jobService, setJobService] = useState(() => guessJobService(existingRecord?.svc ?? ''))
  const [jobPriority, setJobPriority] = useState('medium')
  const [opening, setOpening] = useState(false)

  const openJobCard = async () => {
    if (!existingId || !appointmentsApi) return
    setOpening(true)
    try {
      const job = await appointmentsApi.openJobCard(existingId, { service: jobService, priority: jobPriority })
      toast.show({ title: t('New Job Card'), description: job.id })
      onClose()
      navigate(`/job-card-detail?id=${encodeURIComponent(job.id)}`)
    } catch (cause) {
      toast.show({
        title: t('Could not open the job card'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setOpening(false)
    }
  }

  const busy = form.pending || remove.isPending || opening

  // ── The field groups, shared by the modal and the booking page ─────────────
  const customerFields = (
    <>
      <Field
        name="customerName"
        label="Customer"
        kind="combobox"
        required
        placeholder={t('Ahmed Al-Rashid')}
        options={customers.map((customer) => ({
          value: rowId(customer) ?? customer.name,
          label: customer.name,
          hint: customer.phone,
        }))}
        onSearch={setCustomerTerm}
        searching={customersSearching}
        onPick={(option) =>
          setPickedCustomer(option.value !== option.label ? { name: option.label, id: option.value } : null)
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field name="plate" label="Plate" required placeholder={t('RUH 4821')} />
        <VinAutofill />
      </div>
      <VehicleFields />
    </>
  )

  /* The garage's own list when it has one. A garage that has not set one up
   * yet — every newly registered one, since registration creates no services
   * and the collection is read-only — would face a required select with
   * nothing in it, so there the field takes typing, the way the bay does. */
  const serviceField = (
    <Field
      name="serviceLabel"
      label="Service"
      kind={serviceOptions.length > 0 || services.isLoading ? 'select' : 'combobox'}
      required
      options={serviceOptions}
      placeholder="Select service"
      hint={
        serviceOptions.length === 0 && !services.isLoading
          ? 'This garage has no services listed yet — type the service.'
          : undefined
      }
    />
  )

  const bayAndDuration = (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field
        name="bay"
        label="Bay"
        kind="combobox"
        required
        options={bayOptions}
        placeholder={bayOptions[0]?.label ?? 'Bay 1'}
        hint={bayOptions.length === 0 && !bays.isLoading ? 'No bays set up yet — type the bay name.' : undefined}
      />
      <Field name="durationMins" label="Duration" kind="number" unit="min" min={5} required />
    </div>
  )

  const technicianField = (
    <Field
      name="technicianId"
      label="Technician"
      kind="select"
      options={technicianOptions}
      placeholder="Unassigned"
      hint={technicianOptions.length === 0 && !technicians.isLoading ? 'No technicians on the roster yet.' : undefined}
    />
  )

  /* The booking that repeats (MM-10). Only offered where the server can
   * actually book a series: a fixture board has no series behind it, and a
   * repeat control that quietly did nothing would be worse than no repeat
   * control at all. */
  const repeatSection =
    !editing && isLive && appointmentsApi !== null ? (
      <section aria-labelledby="repeat-booking-heading" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Icon name="RefreshCw" size={16} className="text-salis-blue" />
          <h3 id="repeat-booking-heading" className="m-0 font-display text-sm font-bold text-heading">
            <Bilingual inline en="Repeat This Booking" />
          </h3>
        </div>
        <p className="text-xs text-muted">
          {t(
            'The same booking is made for every date the series names. A date whose bay is already taken is not booked over — it is reported back to you.',
          )}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field name="repeat" label="Repeat" kind="select" options={REPEAT_OPTIONS} />
          <Field name="repeatUntil" label="Repeat Until" kind="date" />
        </div>
        <Field
          name="onConflict"
          label="When A Date Clashes"
          kind="select"
          options={CONFLICT_OPTIONS}
          hint={t('Skipping books the dates it can and reports the rest. Refusing books none of them.')}
        />
      </section>
    ) : null

  if (layout === 'page') {
    return (
      <BookingPageLayout
        form={form}
        compact={compact}
        notice={notice}
        technicianLabel={technicianOptions.find((option) => option.value === form.values.technicianId)?.label}
        sections={[
          { title: 'Customer & vehicle', body: customerFields },
          { title: 'Service', body: <>{serviceField}{technicianField}</> },
          { title: 'Day & time', body: <>{bayAndDuration}<BookingSlots /></> },
        ]}
        extra={repeatSection}
      />
    )
  }


  return (
    <Modal
      open={open}
      onClose={() => void close()}
      title={t(editing ? 'Edit Appointment' : 'New Appointment')}
      description={
        editing
          ? 'A kept booking opens its job card from here, with the customer and the car carried across.'
          : 'The booking carries the customer and the car onto the job card opened at check-in.'
      }
      icon={editing ? 'Pencil' : 'CalendarPlus'}
      variant="crud"
      dismissible={!busy}
      footer={
        <>
          {editing && existingId ? (
            <Button
              variant="subtle"
              onClick={() => void handleDelete()}
              disabled={busy}
              className={DESTRUCTIVE_BUTTON}
            >
              <Icon name="Trash2" size={14} />
              {t('Delete')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => form.submit()} disabled={busy}>
            {form.pending ? (
              t('Saving...')
            ) : (
              <>
                <Icon name={editing ? 'Check' : 'CalendarPlus'} size={16} />
                <Bilingual inline en={editing ? 'Save Changes' : 'Book Appointment'} subClassName="text-current opacity-80" />
              </>
            )}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <FormErrorSummary />

        {customerFields}
        {serviceField}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field name="scheduledDate" label="Date" kind="date" required />
          <Field name="timeLabel" label="Time" kind="select" required options={timeOptions} placeholder="Select time" />
        </div>
        {bayAndDuration}
        {technicianField}
        {repeatSection}

        <button type="submit" className="sr-only" tabIndex={-1}>
          {t(editing ? 'Save Changes' : 'Book Appointment')}
        </button>
      </Form>

      {editing && existingRecord?.seriesId ? (
        <AppointmentSeriesPanel
          seriesId={existingRecord.seriesId}
          date={existingRecord.scheduledDate ?? ''}
        />
      ) : null}

      {canOpenJobCard ? (
        <section
          aria-labelledby="open-job-card-heading"
          className="mt-5 flex flex-col gap-3 rounded-lg border border-border bg-inset p-4"
        >
          <div className="flex items-center gap-2">
            <Icon name="ClipboardPlus" size={16} className="text-salis-blue" />
            <h3 id="open-job-card-heading" className="m-0 font-display text-sm font-bold text-heading">
              <Bilingual inline en="Open Job Card" />
            </h3>
          </div>
          <p className="text-xs text-muted">
            {t('The car is here. Opens the job card at Check-In with this booking’s customer, vehicle and technician, and marks the booking kept.')}
          </p>
          {/* The hand-off copies the booking as saved, not as shown: with
              edits pending it would open the card on the old customer or car
              and then close over the edits. So it waits for the save. */}
          {form.dirty ? (
            <p role="status" className="m-0 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
              <Icon name="AlertTriangle" size={14} />
              {t('Save your changes first. The job card is opened from the booking as it was saved.')}
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <Bilingual en="Service" className="text-sm" />
              <Select
                value={jobService}
                onChange={(event) => setJobService(event.target.value)}
                disabled={opening}
              >
                {JOB_SERVICE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1.5">
              <Bilingual en="Priority" className="text-sm" />
              <Select
                value={jobPriority}
                onChange={(event) => setJobPriority(event.target.value)}
                disabled={opening}
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <div className="flex justify-end">
            <Button variant="secondary" size="md" onClick={() => void openJobCard()} disabled={busy || form.dirty}>
              <Icon name="ClipboardPlus" size={16} />
              {opening ? t('Opening...') : t('Open Job Card')}
            </Button>
          </div>
        </section>
      ) : null}
    </Modal>
  )
}

/** The booking page's frame (BookAppointment.dc.html): numbered sections
 *  beside a summary with the one confirm action. On a phone the sections are
 *  one scroller and the summary line and confirm sit in the action bar under
 *  it, inside the same `<form>` so Enter and the button submit alike.
 *
 *  The confirm stays enabled: pressing it with something missing runs the
 *  same validation as the modal and focuses the first gap, and the line under
 *  it says what is still missing before then, as the board's does. */
function BookingPageLayout({
  form,
  compact,
  notice,
  technicianLabel,
  sections,
  extra,
}: {
  form: ReturnType<typeof useZodForm<AppointmentFormValues, AppointmentFormOutput>>
  compact: boolean
  notice?: ReactNode
  technicianLabel?: string
  sections: readonly { title: string; body: ReactNode }[]
  extra: ReactNode
}) {
  const { t, tPair, rtl } = usePreferences()
  const whyId = useId()
  const values = form.values
  const missing = !values.serviceLabel
    ? 'Pick a service'
    : !values.bay
      ? 'Pick a bay'
      : !values.scheduledDate || !values.timeLabel
        ? 'Pick a free time'
        : null
  const when =
    values.scheduledDate && values.timeLabel ? (
      <span dir="ltr" className="font-mono">
        {values.scheduledDate} · {values.timeLabel}
      </span>
    ) : (
      t('No time yet')
    )
  const confirm = (
    <Button
      type="submit"
      size="lg"
      className="w-full"
      loading={form.pending}
      aria-describedby={missing ? whyId : undefined}
    >
      <Icon name="CalendarCheck" size={18} />
      {t('Confirm booking')}
    </Button>
  )
  const why = missing ? (
    <span id={whyId} className="text-xs text-muted">
      {t(missing)}
    </span>
  ) : null

  const body = sections.map((section, index) => {
    const pair = tPair(section.title)
    return (
      <section key={section.title} className="flex flex-col gap-3.5 rounded-lg border border-border bg-card p-5">
        <h2 className="m-0 font-display text-base font-bold text-heading">
          <span dir="ltr">{index + 1}</span> · {pair.primary}
          {pair.secondary ? <span lang={rtl ? 'en' : 'ar'} className="font-ui text-sm font-normal text-muted"> · {pair.secondary}</span> : null}
        </h2>
        {section.body}
      </section>
    )
  })

  if (compact) {
    return (
      <Form form={form} className="flex min-h-0 flex-1 flex-col gap-0">
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          <FormErrorSummary />
          {notice}
          {body}
          {extra}
        </div>
        <MobileActionBar
          primary={
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-heading">{when}</span>
              {confirm}
              {why}
            </div>
          }
        />
      </Form>
    )
  }

  return (
    <Form form={form}>
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          {notice}
          {body}
          {extra}
        </div>
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4" aria-label={t('Summary')}>
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="m-0 font-display text-base font-bold text-heading">{t('Summary')}</h2>
            <SummaryRow label="When">{when}</SummaryRow>
            <SummaryRow label="Duration">
              {values.durationMins ? (
                <>
                  <span dir="ltr" className="font-mono">{values.durationMins}</span> {t('min')}
                </>
              ) : (
                '—'
              )}
            </SummaryRow>
            <SummaryRow label="Bay & technician">
              {[values.bay || null, technicianLabel ?? null].filter(Boolean).join(' · ') || '—'}
            </SummaryRow>
            <FormErrorSummary />
            {confirm}
            {why}
          </Card>
        </aside>
      </div>
    </Form>
  )
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-baseline justify-between gap-3 border-0 border-b border-solid border-border pb-2 text-[13px]">
      <span className="text-muted">{t(label)}</span>
      <span className="text-end font-semibold text-heading">{children}</span>
    </div>
  )
}
