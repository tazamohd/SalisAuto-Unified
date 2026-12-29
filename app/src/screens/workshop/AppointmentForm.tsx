import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { BOOKING_SERVICE_LABEL_MAX, MAX_BOOKING_SERVICES } from '@contract'
import { Modal, DESTRUCTIVE_BUTTON, useModal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Bilingual } from '@/components/ui/Bilingual'
import { Loading } from '@/components/ui/States'
import { MonoId } from '@/components/ui/MonoId'
import {
  Field,
  Form,
  FormErrorSummary,
  PlateField,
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
import { appointmentsApi, isLive, remindersApi, RepositoryError, type AppointmentRow, type ServiceBayRow, type ServiceCatalogRow } from '@/data/repository'
import { checkPlate } from '@/lib/plate'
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
import { BookingCustomer, customerSearchTerm, type PickedVehicle } from './BookingCustomer'
import { BOOKING_REMINDERS, BookingReminders, reminderAhead, type ReminderChoice } from './BookingReminders'
import { BookingPageLayout } from './BookingPageLayout'
import { BookingSlots } from './BookingSlots'
import { ServiceTiles } from './ServiceTiles'
import { bookableServices, serviceTotals } from './booking-services'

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
 *  Nothing here is typed that the garage already knows. The services are one
 *  or more of the garage's own list (`serviceCatalog`), the technician one of its roster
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
      plateOther: z.boolean(),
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
      /* One line for whatever was picked; typed only where the garage has no
       * list yet, and then `serviceIds` is empty. */
      serviceLabel: z.string().trim().min(1, 'Select the service.').max(BOOKING_SERVICE_LABEL_MAX),
      serviceIds: z.array(z.string()).max(MAX_BOOKING_SERVICES),
      notes: z.string().trim().max(1000, 'Keep the note under 1000 characters.'),
      scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date.'),
      timeLabel: z.string().trim().refine(isValidTimeLabel, 'Pick a time.'),
      durationMins: z
        .string()
        .trim()
        .regex(/^\d{1,4}$/, 'Enter a duration of at least 5 minutes.')
        .transform(Number)
        .pipe(z.number().int().min(5, 'Enter a duration of at least 5 minutes.').max(24 * 60)),
      bay: z.string().trim().min(1, 'Pick a bay.').max(120),
      bayId: z.string().optional(),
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
  /** The booking's own id. Absent for a repeating booking. */
  id?: string
  customerName: string
  scheduledDate: string
  timeLabel: string
  /** The bay's name as this reader sees it. */
  bay: string
  /** `APT-26-00001`. Absent for a repeating booking, whose every date has its
   *  own number. */
  number?: string | null
  /** A repeating booking: how many dates were booked, and the ones that
   *  clashed and were not. */
  series?: { booked: number; clashed: readonly string[] }
  /** How many of the ticked reminders the server took, and how many it did
   *  not. The booking stands either way. */
  reminders: { added: number; failed: number }
}

/** What a repeating booking came to, in one line. */
export function seriesOutcome(series: NonNullable<BookedSummary['series']>, t: (source: string) => string): string {
  const booked = t('Dates booked: {n}.').replace('{n}', String(series.booked))
  return series.clashed.length === 0
    ? booked
    : `${booked} ${t('Dates not booked because the bay is taken: {n}.').replace('{n}', String(series.clashed.length))}`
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
  bayPicker,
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
  /** A bay picker to use in place of the built-in Bay field (audit task
   *  6.1.4): the listing screen passes its own component for this form. */
  bayPicker?: ReactNode
}) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const navigate = useNavigate()
  const create = useCreate('appointments')
  const update = useUpdate('appointments')
  const remove = useDelete('appointments')
  const editing = Boolean(existingRecord)

  // ── The garage's own lists ────────────────────────────────────────────────
  const services = useCollection('serviceCatalog', { pageSize: MAX_PAGE_SIZE })
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })
  const bays = useCollection('serviceBays', { pageSize: MAX_PAGE_SIZE })

  const pickable = useMemo(
    () => bookableServices((services.data ?? []) as readonly ServiceCatalogRow[], existingRecord?.services),
    [services.data, existingRecord?.services],
  )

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

  /* What the page's time grid and bay suggestion choose from. */
  const bookableBays = useMemo(
    () =>
      ((bays.data ?? []) as readonly ServiceBayRow[])
        .filter((bay) => bay.status === 'active')
        .map((bay) => ({ name: bay.name, label: language === 'ar' && bay.nameAr ? bay.nameAr : bay.name })),
    [bays.data, language],
  )
  const roster = useMemo(
    () =>
      ((technicians.data ?? []) as readonly (RowOf<'technicians'> & { _id?: string; active?: boolean })[])
        .filter((tech) => rowId(tech) && tech.active !== false)
        .map((tech) => ({ id: rowId(tech)!, name: tech.name })),
    [technicians.data],
  )

  // ── Customer lookup as the name is typed ──────────────────────────────────
  const [customerTerm, setCustomerTerm] = useState('')
  const { rows: customers, searching: customersSearching } = useServerSearch('customers', customerSearchTerm(customerTerm))
  const [pickedCustomer, setPickedCustomer] = useState<{ name: string; id: string } | null>(() =>
    existingRecord?.customerId && existingRecord.cust
      ? { name: existingRecord.cust, id: existingRecord.customerId }
      : !existingRecord && prefill?.customerId && prefill.customerName
        ? { name: prefill.customerName, id: prefill.customerId }
        : null
  )

  const [pickedVehicle, setPickedVehicle] = useState<PickedVehicle | null>(null)
  /* Ticked as the board draws them; the server is only asked once the booking
   * is made, and only for the ones that can still be sent. */
  const [reminders, setReminders] = useState<ReminderChoice>({ whatsapp: true, sms: true })

  const legacyVehicle = vehicleIsLegacy(existingRecord)
  const timeOptions = useMemo(() => timeOptionsFor(existingRecord?.time), [existingRecord?.time])

  /* The booking's own plate and a registered car's are not new here. */
  const schema = useMemo(
    () =>
      checkPlate(legacyVehicle ? appointmentFormLenient : appointmentForm, 'plate', [
        existingRecord?.plate ?? prefill?.plate,
        pickedVehicle?.plate,
      ]),
    [legacyVehicle, existingRecord?.plate, prefill?.plate, pickedVehicle?.plate],
  )

  const form = useZodForm<AppointmentFormValues, AppointmentFormOutput>({
    schema,
    initial: {
      customerName: existingRecord?.cust ?? prefill?.customerName ?? '',
      plate: existingRecord?.plate ?? prefill?.plate ?? '',
      plateOther: false,
      vin: existingRecord?.vin ?? '',
      ...vehicleInitialValues(existingRecord),
      serviceLabel: existingRecord?.svc ?? '',
      serviceIds: (existingRecord?.services ?? []).map((service) => service.serviceId),
      notes: existingRecord?.notes ?? '',
      scheduledDate: existingRecord?.scheduledDate ?? defaultDate ?? '',
      timeLabel: existingRecord?.time ?? '',
      durationMins: existingRecord?.mins != null ? String(existingRecord.mins) : '60',
      bay: existingRecord?.bay ?? '',
      bayId: '',
      technicianId: existingRecord?.technicianId ?? '',
      repeat: 'none',
      repeatUntil: '',
      onConflict: 'skip',
    } satisfies AppointmentFormValues,
    async onSubmit(values) {
      const startMinute = parseTimeLabel(values.timeLabel)
      if (startMinute === null) throw new ServerValidationError({ timeLabel: 'Pick a time.' })
      const {
        vehicleBrand,
        vehicleSeries,
        vehicleModel,
        vehicleYear,
        vin,
        bayId,
        technicianId,
        repeat,
        repeatUntil,
        onConflict,
        serviceIds,
        notes,
        plateOther,
        ...rest
      } = values
      const technician = technicianOptions.find((option) => option.value === technicianId)
      const customerId = pickedCustomer && pickedCustomer.name === values.customerName ? pickedCustomer.id : null
      /* The saved vehicle, only while the plate is still its own. */
      const vehicleId =
        pickedVehicle && pickedVehicle.customerId === customerId && pickedVehicle.plate === values.plate.toUpperCase()
          ? pickedVehicle.id
          : null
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
        ...(plateOther ? { plateOther } : {}),
        startMinute,
        notes: notes || null,
        /* Only when they were picked here: an edit that leaves the services
         * alone keeps each at the price it was booked. */
        ...(serviceIds.length > 0 && (!editing || form.dirtyFields.serviceIds) ? { serviceIds } : {}),
        ...vehicle,
        vin: normalisedVin || null,
        customerId,
        ...(vehicleId ? { vehicleId } : {}),
        /* The linked service bay travels only when the picker actually chose
         * one: an edit that leaves the bay alone keeps the link the row has. */
        ...(form.dirtyFields.bayId ? { bayId: bayId || null } : {}),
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

      let bookedId: string | undefined
      let bookedNumber: string | null | undefined
      let seriesResult: BookedSummary['series']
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
            ...(plateOther ? { plateOther } : {}),
            serviceLabel: values.serviceLabel,
            ...(serviceIds.length > 0 ? { serviceIds } : {}),
            notes: notes || null,
            bay: values.bay,
            timeLabel: values.timeLabel,
            durationMins: values.durationMins,
            scheduledDate: values.scheduledDate,
            frequency: repeat,
            endDate: repeatUntil,
            onConflict,
            status: 'awaiting',
            customerId,
            vehicleId,
            vehicleBrand: vehicle.vehicleBrand ?? null,
            vehicleSeries: vehicle.vehicleSeries ?? null,
            vehicleModel: vehicle.vehicleModel ?? null,
            vehicleYear: vehicle.vehicleYear ?? null,
            vin: normalisedVin || null,
            technicianId: technician ? technician.value : null,
            technicianName: technician ? technician.label : null,
          })
          /* "Skip" may leave nothing to book. That is not a booking. */
          if (series.booked === 0) {
            throw new Error(t('Nothing was booked: this bay is taken at this time on every date. Pick another time or bay.'))
          }
          seriesResult = { booked: series.booked, clashed: series.conflicts.map((conflict) => conflict.date) }
          toast.show({ title: t('Recurring booking made'), description: seriesOutcome(seriesResult, t) })
        } else {
          const made = await create.mutateAsync({ input })
          bookedId = rowId(made)
          bookedNumber = made.number
        }
      } catch (cause) {
        if (cause instanceof RepositoryError) {
          /* A refused service is shown where the services are picked. */
          if (cause.field) {
            const field = cause.field === 'serviceIds' ? 'serviceLabel' : cause.field
            throw new ServerValidationError({ [field]: cause.message })
          }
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
      const kept =
        layout === 'page' && remindersApi && bookedId && customerId
          ? await Promise.allSettled(
              BOOKING_REMINDERS.filter(
                ({ channel, offsetMinutes }) =>
                  reminders[channel] && reminderAhead(values.scheduledDate, startMinute, offsetMinutes),
              ).map(({ channel, offsetMinutes }) => remindersApi!.schedule(bookedId!, { channel, offsetMinutes })),
            )
          : []
      form.reset()
      if (layout === 'page') {
        onBooked?.({
          id: bookedId,
          customerName: values.customerName,
          scheduledDate: values.scheduledDate,
          timeLabel: values.timeLabel,
          bay: bookableBays.find((bay) => bay.name === values.bay)?.label ?? values.bay,
          number: bookedNumber,
          series: seriesResult,
          reminders: {
            added: kept.filter((result) => result.status === 'fulfilled').length,
            failed: kept.filter((result) => result.status === 'rejected').length,
          },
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

  /* The customer the booking is linked to, for as long as the name is theirs. */
  const linkedCustomer = pickedCustomer && pickedCustomer.name === form.values.customerName ? pickedCustomer : null
  const linkedId = linkedCustomer?.id
  const { setValue } = form
  useEffect(() => {
    /* Another customer must not keep the last one's car. */
    if (!pickedVehicle || pickedVehicle.customerId === linkedId) return
    setPickedVehicle(null)
    for (const name of ['plate', 'vin', 'vehicleBrand', 'vehicleSeries', 'vehicleModel', 'vehicleYear'] as const) {
      setValue(name, '')
    }
  }, [linkedId, pickedVehicle, setValue])
  const onPage = layout === 'page'

  // ── The field groups, shared by the modal and the booking page ─────────────
  const customerFields = (
    <>
      <Field
        name="customerName"
        label="Customer"
        kind="combobox"
        required
        placeholder={t('Ahmed Al-Rashid')}
        hint={onPage ? 'Search by name or mobile number.' : undefined}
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

      {onPage && linkedCustomer ? (
        <BookingCustomer customer={linkedCustomer} picked={pickedVehicle} onPick={setPickedVehicle} />
      ) : null}

      {onPage && linkedCustomer && pickedVehicle?.complete ? null : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PlateField required />
            <VinAutofill />
          </div>
          <VehicleFields />
        </>
      )}
    </>
  )

  /* The garage's own list when it has one. Where it has none the field takes
   * typing, the way the bay does, rather than being a required choice of
   * nothing. */
  const serviceField =
    services.isLoading ? (
      <Loading label={t('Loading services…')} />
    ) : pickable.length > 0 ? (
      <ServiceTiles services={pickable} />
    ) : (
      <Field
        name="serviceLabel"
        label="Service"
        kind="combobox"
        required
        options={[]}
        placeholder="Type the service"
        hint={services.isError ? undefined : 'This garage has no services listed yet — type the service.'}
      />
    )
  const notesField = (
    <Field name="notes" label="Notes" kind="textarea" rows={3} placeholder="Example: a noise from the front" />
  )

  const bayField = bayPicker ?? (
    <Field
      name="bay"
      label="Bay"
      kind="combobox"
      required
      options={bayOptions}
      placeholder={bayOptions[0]?.label ?? 'Bay 1'}
      hint={bayOptions.length === 0 && !bays.isLoading ? 'No bays set up yet — type the bay name.' : undefined}
    />
  )
  const durationField = <Field name="durationMins" label="Duration" kind="number" unit="min" min={5} required />

  const technicianField = (
    <Field
      name="technicianId"
      label="Technician"
      kind="select"
      options={technicianOptions}
      placeholder="Unassigned"
      hint={technicians.isError ? 'The technician list is not available to you. The workshop can assign one later.' : technicianOptions.length === 0 && !technicians.isLoading ? 'No technicians on the roster yet.' : undefined}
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
        bayLabel={bookableBays.find((bay) => bay.name === form.values.bay)?.label ?? form.values.bay}
        technicianLabel={technicianOptions.find((option) => option.value === form.values.technicianId)?.label}
        sections={[
          { title: 'Customer & vehicle', body: customerFields },
          { title: 'Services (pick one or more)', body: <>{serviceField}{durationField}</> },
          {
            title: 'Day & time',
            needs: Number(form.values.durationMins),
            body: (
              <>
                <BookingSlots bays={bookableBays} roster={roster} compact={compact} />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {bayField}
                  {technicianField}
                </div>
              </>
            ),
          },
        ]}
        reminders={
          remindersApi && form.values.repeat === 'none' ? (
            <BookingReminders
              value={reminders}
              onChange={setReminders}
              date={form.values.scheduledDate}
              startMinute={parseTimeLabel(form.values.timeLabel)}
              linked={Boolean(linkedCustomer)}
            />
          ) : null
        }
        extra={repeatSection}
        estimateHalalas={serviceTotals(pickable, form.values.serviceIds).estimateHalalas}
        notes={notesField}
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

        {existingRecord?.number ? (
          <p className="m-0 text-sm text-muted">
            {t('Booking number')}: <MonoId id={existingRecord.number} />
          </p>
        ) : null}
        {customerFields}
        <div className="flex flex-col gap-2">
          {pickable.length > 0 ? <Bilingual en="Services" className="text-sm" /> : null}
          {serviceField}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field name="scheduledDate" label="Date" kind="date" required />
          <Field name="timeLabel" label="Time" kind="select" required options={timeOptions} placeholder="Select time" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {bayField}
          {durationField}
        </div>
        {technicianField}
        {notesField}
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
