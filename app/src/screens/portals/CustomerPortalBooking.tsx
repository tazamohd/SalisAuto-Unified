// Design: project/workshop-flow/CustomerBooking.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { dateLocale } from '@/lib/format'
import { Link } from 'react-router'
import { z } from 'zod'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Form, FormErrorSummary, ServerValidationError, useZodForm } from '@/components/ui/Form'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice, SuccessState } from '@/components/ui/States'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { isLive, RepositoryError } from '@/data/repository'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { ACTION_BAR_CLEARANCE, BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCard, MobileCardHeader, MobileList, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { minuteOf, todayIso, type AppointmentRow, type VehicleRow } from './portal-data'

/** Book an appointment — ported onto the workshop-flow `CustomerBooking{,.Dark}`
 *  board: the vehicle as a two-up choice, the service as a list, the day strip
 *  and the slot grid, a note for the workshop, and a foot bar that says what
 *  is chosen (or what is still missing) above the confirm.
 *
 *  Not drawn, because nothing holds them: a price per service (a service
 *  catalogue row is an icon and a label, no amount), choosing several
 *  services in one booking (the appointment carries one `serviceLabel`), the
 *  branch name, and the board's `APT-…` booking number — an appointment has
 *  no human-readable code, only its id. The success panel says "request
 *  sent", not "confirmed", because the row is created `awaiting` and the
 *  workshop confirms it.
 *
 *  Pick a vehicle, a service, a day and a slot, and confirm. The confirmation is a real
 *  `POST /appointments`; the success panel shows the row **as the server
 *  created it**, and nothing on this screen claims a booking the server did
 *  not persist. A build with no API says so up front and disables the confirm,
 *  the same stance every workshop stage screen takes.
 *
 *  The server re-validates everything (schema, bay overlap, tenancy). A slot
 *  that was free while the form was open and taken by the time it is submitted
 *  comes back as a rule violation, and lands on the time field as "pick
 *  another slot" — the double-booking rule doing its job, not an error case to
 *  hide.
 *
 *  Phone: the same four steps as a stack of cards — the title in each card's
 *  header, one vehicle per row, the slots two-up — under the compact title
 *  block, with the confirm still in the fixed action bar. */

const WALK_IN_BAY = 'Bay 1'
const DEFAULT_DURATION_MINS = 60
const DAYS_OFFERED = 7

const SLOT_TIMES = [
  '8:00 AM',
  '9:00 AM',
  '10:00 AM',
  '11:00 AM',
  '1:00 PM',
  '2:00 PM',
  '3:00 PM',
  '4:00 PM',
  '5:00 PM',
] as const

const bookingSchema = z.object({
  vehicle: z.string().min(1, 'Choose a vehicle'),
  service: z.string().min(1, 'Choose a service'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a day'),
  time: z.string().min(1, 'Choose a time'),
  notes: z.string().max(500, 'Notes are limited to 500 characters'),
})

type BookingValues = z.infer<typeof bookingSchema>

export function CustomerPortalBooking() {
  const { t, rtl, language } = usePreferences()
  const { user, userName } = useSession()
  const isMobile = useIsMobile()

  const vehicles = useCollection('vehicles')
  const services = useCollection('services')
  const appointments = useCollection('appointments')
  const create = useCreate('appointments')

  const [confirmed, setConfirmed] = useState<AppointmentRow | null>(null)

  const days = useMemo(() => upcomingDays(DAYS_OFFERED, language), [language])

  const form = useZodForm<BookingValues, BookingValues>({
    schema: bookingSchema,
    initial: { vehicle: '', service: '', date: days[0]?.iso ?? todayIso(), time: '', notes: '' },
    async onSubmit(values) {
      const vehicle = vehicleRows.find((row) => row.plate === values.vehicle)
      try {
        const created = await create.mutateAsync({
          /* The **create schema's** keys, not the row's display keys — the
           * server presents the row back in display shape. */
          input: {
            scheduledDate: values.date,
            timeLabel: values.time,
            startMinute: minuteOf(values.time),
            durationMins: DEFAULT_DURATION_MINS,
            customerName: user?.name ?? userName,
            vehicleLabel: vehicle?.make ?? values.vehicle,
            plate: vehicle?.plate ?? values.vehicle,
            serviceLabel: values.service,
            /* Walk-in bookings land in the reception bay; dispatch reassigns
             * the bay when the day is planned. The server's overlap check runs
             * against this value, so a taken slot is refused, not overwritten. */
            bay: WALK_IN_BAY,
            status: 'awaiting',
            /* The note the form asks for. Kept on the booking and carried into
             * the job card's complaint, where the technician reads it. */
            customerNote: values.notes.trim() || null,
          } as unknown as Partial<RowOf<'appointments'>>,
        })
        setConfirmed(created as AppointmentRow)
      } catch (cause) {
        throw asFormError(cause, t, rtl)
      }
    },
  })

  const vehicleRows = (vehicles.data ?? []) as readonly VehicleRow[]
  const serviceRows = (services.data ?? []) as readonly RowOf<'services'>[]

  /* Slots already taken in the reception bay on the chosen day — a hint; the
   * server's transaction is the authority. Fixture rows carry no date and are
   * treated as today's board, which is exactly what the fixtures are. */
  const taken = useMemo(() => {
    const rows = (appointments.data ?? []) as readonly AppointmentRow[]
    return new Set(
      rows
        .filter(
          (row) =>
            row.bay === WALK_IN_BAY &&
            row.status !== 'cancelled' &&
            (!row.scheduledDate || row.scheduledDate === form.values.date)
        )
        .map((row) => row.time)
    )
  }, [appointments.data, form.values.date])

  if (confirmed) {
    return (
      <BookingConfirmed
        row={confirmed}
        onAgain={() => {
          setConfirmed(null)
          form.reset({ vehicle: '', service: '', date: days[0]?.iso ?? todayIso(), time: '', notes: '' })
        }}
      />
    )
  }

  const chosenDay = days.find((day) => day.iso === form.values.date)
  const complete = form.values.vehicle !== '' && form.values.service !== '' && form.values.time !== ''

  /* The note field, shared by the wide panel and the phone card so the two
   * compositions cannot drift apart. */
  const notesField = (
    <>
      <Textarea
        id={`${form.id}-notes`}
        rows={2}
        value={form.values.notes}
        placeholder={t('Any additional notes...')}
        onChange={(event) => form.setValue('notes', event.target.value)}
        onBlur={() => form.markTouched('notes')}
        className="resize-none text-[13px]"
      />
      <FieldMessage form={form} name="notes" />
    </>
  )

  return (
    <div className="flex max-w-[720px] animate-fade-up motion-reduce:animate-none flex-col gap-4">
      <div className="flex items-center gap-2.5">
        <Link
          to="/customer-portal"
          aria-label={t('Back to Home')}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
        >
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={20} />
        </Link>
        {isMobile ? (
          <div className="min-w-0 flex-1">
            <MobilePageHeader icon="CalendarCheck" title="Book Appointment" />
          </div>
        ) : (
          <Bilingual en="Book Appointment" as="h1" className="flex-1 font-display text-[17px] font-bold" />
        )}
      </div>

      {!isLive ? (
        <ReadOnlyNotice
          message={t("This build is not connected to the workshop's server, so a booking cannot be saved here.")}
        />
      ) : null}

      <Form form={form}>
        <FormErrorSummary />

        <Steps isMobile={isMobile}>

        {/* Vehicle. */}
        <Panel icon="Car" title={t('Select Vehicle')} isMobile={isMobile}>
          {vehicles.isLoading ? (
            <Loading inline label="Loading vehicles..." />
          ) : vehicles.isError ? (
            <ErrorState
              description={vehicles.error?.message}
              onRetry={() => void vehicles.refetch()}
            />
          ) : vehicleRows.length === 0 ? (
            <EmptyState
              icon="Car"
              title={t('No vehicles on file')}
              description={t('Add your car once, and every booking starts from it.')}
              action={
                <Link to="/customer-portal/vehicles" className="font-action text-[13px] font-medium">
                  {t('Add Vehicle')}
                </Link>
              }
            />
          ) : (
            <div
              role="radiogroup"
              aria-label={t('Select Vehicle')}
              className={isMobile ? 'flex flex-col gap-2' : 'grid grid-cols-2 gap-2'}
            >
              {vehicleRows.map((vehicle, index) => {
                const picked = form.values.vehicle === vehicle.plate
                return (
                  <button
                    key={vehicle._id ?? `${vehicle.plate}-${index}`}
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    onClick={() => {
                      form.setValue('vehicle', vehicle.plate)
                      form.markTouched('vehicle')
                    }}
                    className={cn(
                      'flex min-h-[64px] w-full cursor-pointer items-center gap-2 rounded-lg border p-3 text-start font-action transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:outline-none',
                      picked
                        ? 'border-salis-blue bg-blue-tint text-blue-ink'
                        : 'border-border bg-card text-body hover:bg-row-hover'
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      {/* Through t() like every other make in the app: the demo
                          fleet has Arabic names, and a make a customer typed
                          has no key, so it renders exactly as entered. */}
                      <span className="block truncate text-[13px] font-semibold">
                        {t(vehicle.make)}
                      </span>
                      <span className="block font-mono text-xs opacity-70" dir="ltr">
                        {vehicle.plate}
                      </span>
                    </span>
                    {picked ? <Icon name="CheckCircle" size={16} aria-label={t('Selected')} /> : null}
                  </button>
                )
              })}
            </div>
          )}
          <FieldMessage form={form} name="vehicle" />
        </Panel>

        {/* Service. */}
        <Panel icon="Wrench" title={t('Select Service')} isMobile={isMobile}>
          {services.isLoading ? (
            <Loading inline label="Loading services..." />
          ) : services.isError ? (
            <ErrorState
              description={services.error?.message}
              onRetry={() => void services.refetch()}
            />
          ) : serviceRows.length === 0 ? (
            /* No bookable service: say so, rather than an empty row of
             * choices that looks like it failed to render (BLK-013 pack U). */
            <EmptyState
              icon="Wrench"
              title={t('No services to book')}
              description={t('The workshop has not listed any bookable services yet. Call the front desk to book.')}
            />
          ) : (
            <div role="radiogroup" aria-label={t('Select Service')} className="flex flex-wrap gap-2">
              {serviceRows.map(([icon, label]) => {
                const picked = form.values.service === label
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    onClick={() => {
                      form.setValue('service', label)
                      form.markTouched('service')
                    }}
                    className={cn(
                      'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-4 font-action text-sm transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:outline-none',
                      picked
                        ? 'border-salis-blue bg-salis-blue font-semibold text-white'
                        : 'border-border bg-card text-heading hover:bg-row-hover'
                    )}
                  >
                    <Icon name={picked ? 'Check' : icon} size={16} strokeWidth={picked ? 3 : 2} className="flex-shrink-0" />
                    <span>{t(label)}</span>
                  </button>
                )
              })}
            </div>
          )}
          <FieldMessage form={form} name="service" />
        </Panel>

        {/* Day and time. */}
        <Panel icon="Calendar" title={t('Date & Time')} isMobile={isMobile} className="gap-3">
          <div
            role="radiogroup"
            aria-label={t('Date & Time')}
            className="grid grid-cols-7 gap-1.5"
          >
            {days.map((day) => {
              const picked = form.values.date === day.iso
              return (
                <button
                  key={day.iso}
                  type="button"
                  role="radio"
                  aria-checked={picked}
                  onClick={() => {
                    form.setValue('date', day.iso)
                    /* A new day means the taken-slot hints change under the
                     * chosen time, so the choice is asked again. */
                    form.setValue('time', '')
                  }}
                  className={cn(
                    'flex min-h-[60px] min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1.5 font-action transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:outline-none',
                    picked
                      ? 'border-salis-navy bg-salis-navy text-on-navy'
                      : 'border-border bg-card text-heading hover:bg-row-hover'
                  )}
                >
                  <span className="max-w-full truncate text-[11px]">{day.weekday}</span>
                  <span className="text-base font-bold" dir="ltr">
                    {day.dayOfMonth}
                  </span>
                </button>
              )
            })}
          </div>
          <div
            role="radiogroup"
            aria-label={t('Select Time')}
            className="grid grid-cols-3 gap-2"
          >
            {SLOT_TIMES.map((slot) => {
              const busy = taken.has(slot)
              const picked = form.values.time === slot
              return (
                <button
                  key={slot}
                  type="button"
                  role="radio"
                  aria-checked={picked}
                  disabled={busy}
                  onClick={() => {
                    form.setValue('time', slot)
                    form.markTouched('time')
                  }}
                  dir="ltr"
                  className={cn(
                    'min-h-[44px] rounded-lg border font-mono text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:outline-none',
                    busy
                      ? 'cursor-not-allowed border-dashed border-border bg-inset text-muted line-through'
                      : picked
                        ? 'cursor-pointer border-salis-blue bg-salis-blue text-white'
                        : 'cursor-pointer border-border bg-card text-heading hover:bg-row-hover'
                  )}
                >
                  {slot}
                </button>
              )
            })}
          </div>
          <FieldMessage form={form} name="time" />
        </Panel>

        {/* Notes. */}
        {isMobile ? (
          <MobileCard>
            <MobileCardHeader
              leading={
                <label
                  htmlFor={`${form.id}-notes`}
                  className="font-action text-xs font-medium text-heading"
                >
                  {t('Note for the workshop (optional)')}
                </label>
              }
            />
            {notesField}
          </MobileCard>
        ) : (
          <Card className="flex flex-col gap-1.5 p-4">
            <label
              htmlFor={`${form.id}-notes`}
              className="font-action text-xs font-medium text-heading"
            >
              {t('Note for the workshop (optional)')}
            </label>
            {notesField}
          </Card>
        )}

        </Steps>

        {/* The screen's one orange primary, 52px in the fixed bottom bar
          * (MASTER §10). The spacer keeps the last card clear of it — on the
          * phone, where the bar is fixed to the viewport. */}
        {isMobile ? <div aria-hidden style={{ height: ACTION_BAR_CLEARANCE }} /> : null}
        <BottomActionBar>
          <div className="flex flex-1 flex-col gap-1.5">
          <p className="m-0 flex items-center justify-between gap-2 text-[13px]" aria-live="polite">
            {complete ? (
              <span className="min-w-0 truncate font-semibold text-heading">
                {chosenDay ? `${chosenDay.weekday} ${chosenDay.dayOfMonth} · ` : ''}
                <span dir="ltr">{form.values.time}</span>
              </span>
            ) : (
              <span className="text-orange-ink">{t('Pick a vehicle, a service and a time to confirm.')}</span>
            )}
          </p>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="flex-1"
            loading={form.pending}
            disabled={!isLive || form.pending}
          >
            <Icon name="CalendarCheck" size={18} />
            {t(form.pending ? 'Saving...' : 'Confirm Booking')}
          </Button>
          </div>
        </BottomActionBar>
      </Form>
    </div>
  )
}

/** The genuine success state: the appointment as the server persisted it
 *  (`C04-Booked` in the customer-flow canvas — the blue tick, the booking's
 *  details card, and the way back).
 *
 *  The board's arrival QR, branch line, WhatsApp note and calendar / map /
 *  share tiles are left out: a booking carries no arrival code or branch the
 *  customer can read, and nothing sends a WhatsApp message on booking. The
 *  heading says "request sent" because the workshop still confirms it. */
function BookingConfirmed({ row, onAgain }: { row: AppointmentRow; onAgain: () => void }) {
  const { t } = usePreferences()
  return (
    <div className="flex max-w-[720px] animate-fade-up motion-reduce:animate-none flex-col gap-4">
      <SuccessState className="flex flex-col items-center gap-2 px-4 pt-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-salis-blue text-white">
          <Icon name="Check" size={30} strokeWidth={3} />
        </span>
        <h1 className="m-0 font-display text-xl font-bold text-heading">{t('Booking request sent')}</h1>
        <p className="m-0 text-[13px] text-muted">{t('The workshop will confirm your booking.')}</p>
      </SuccessState>
      <dl className="m-0 flex flex-col rounded-xl border border-border bg-card px-4 py-1">
        <ConfirmRow label={t('Service')} value={t(row.svc)} />
        <ConfirmRow
          label={t('Date & Time')}
          value={<span dir="ltr">{row.scheduledDate ? `${row.scheduledDate} · ${t(row.time)}` : row.time}</span>}
        />
        <ConfirmRow label={t('Vehicle')} value={t(row.veh)} />
        <ConfirmRow label={t('Status')} value={t(row.status.replace(/_/g, ' '))} />
      </dl>
      <div className="flex flex-col gap-2.5">
        <Link
          to="/customer-portal"
          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-salis-orange px-4 font-action text-base font-bold text-on-orange no-underline hover:bg-salis-orange-hover hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
        >
          {t('Back to Home')}
        </Link>
        <Button variant="outline" size="lg" onClick={onAgain}>
          {t('Book another')}
        </Button>
      </div>
    </div>
  )
}

function ConfirmRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border py-3 last:border-b-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="m-0 text-end text-sm font-semibold text-heading">{value}</dd>
    </div>
  )
}

/** One step of the booking form.
 *
 *  On a phone the step is a card in the stack and its title sits in the card
 *  header; on a wide screen it is the panel card the page has always drawn.
 *  The title is the same string in both, so the two cannot drift apart. */
function Panel({
  icon,
  title,
  isMobile,
  className,
  children,
}: {
  icon: string
  title: string
  isMobile: boolean
  className?: string
  children: ReactNode
}) {
  if (isMobile) {
    return (
      <MobileCard>
        <MobileCardHeader
          leading={
            <div className="flex items-center gap-1.5">
              <Icon name={icon} size={14} className="text-salis-blue" />
              <span className="text-[13px] font-bold text-heading">{title}</span>
            </div>
          }
        />
        {children}
      </MobileCard>
    )
  }
  return (
    <Card className={cn('flex flex-col gap-2.5 p-4', className)}>
      <div className="flex items-center gap-1.5">
        <Icon name={icon} size={14} className="text-salis-blue" />
        <h2 className="text-[13px] font-bold text-heading">{title}</h2>
      </div>
      {children}
    </Card>
  )
}

/** The steps of the booking: a stack of cards on a phone, and the wide page's
 *  own panels on a desktop — `contents` there, so the gap between them stays
 *  the form's own. */
function Steps({ isMobile, children }: { isMobile: boolean; children: ReactNode }) {
  return isMobile ? <MobileList>{children}</MobileList> : <div className="contents">{children}</div>
}

/** Inline validation message for the picker groups, which have no `Field`. */
function FieldMessage({
  form,
  name,
}: {
  form: { errors: Record<string, string>; touched: Record<string, boolean>; submitted: boolean }
  name: string
}) {
  const { t } = usePreferences()
  const error = form.errors[name]
  if (!error || (!form.touched[name] && !form.submitted)) return null
  return (
    <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-orange-ink">
      <Icon name="AlertTriangle" size={12} />
      {t(error)}
    </p>
  )
}

/** Maps a server refusal onto the field that can fix it. A bay conflict is the
 *  time slot's problem; everything else is the form's. The field-level lines
 *  keep the server's own sentence — it names the bay and the hour, and
 *  portal-booking-live.test.tsx pins "in the server's words" — preferring the
 *  bilingual `messages` half when the server sent one; the formless fallback
 *  goes through `refusalText` so it never shows raw English (live-audit M1). */
function asFormError(cause: unknown, t: (source: string) => string, rtl: boolean): Error {
  if (cause instanceof RepositoryError) {
    const said = (rtl ? cause.messages?.ar : cause.messages?.en) ?? cause.message
    if (cause.code === 'rule_violated') {
      return new ServerValidationError(
        { time: said || t('That slot was just taken — pick another time.') },
        cause.message
      )
    }
    if ((cause.code === 'bad_request' || cause.code === 'validation_failed') && cause.field) {
      return new ServerValidationError({ [mapField(cause.field)]: said })
    }
    return new Error(refusalText(cause, t, rtl))
  }
  return cause instanceof Error ? cause : new Error(refusalText(cause, t, rtl))
}

/** Server schema field → this form's field. */
function mapField(field: string): string {
  if (field === 'timeLabel' || field === 'startMinute') return 'time'
  if (field === 'scheduledDate') return 'date'
  if (field === 'serviceLabel') return 'service'
  if (field === 'vehicleLabel' || field === 'plate') return 'vehicle'
  return 'notes'
}

interface DayOption {
  iso: string
  weekday: string
  dayOfMonth: string
}

/** The next `count` calendar days, named in the interface language. */
function upcomingDays(count: number, language: string): DayOption[] {
  const formatter = new Intl.DateTimeFormat(dateLocale(language === 'ar' ? 'ar' : 'en'), {
    weekday: 'short',
  })
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    return {
      iso: todayIso(date),
      weekday: formatter.format(date),
      dayOfMonth: String(date.getDate()),
    }
  })
}
