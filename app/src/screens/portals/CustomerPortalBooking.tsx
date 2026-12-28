// Design: project/workshop-flow/CustomerBooking.dc.html
import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, formatHalalas } from '@/components/ui/Money'
import { Form, FormErrorSummary, ServerValidationError, useZodForm } from '@/components/ui/Form'
import { fieldId } from '@/components/ui/form/useZodForm'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice, SuccessState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import { RepositoryError } from '@/data/repository'
import type { CustomerBookingMade, CustomerBookingOptions } from '@/data/repository/apis-customer-booking'
import { answerLost, canBook, useBookingOptions, useBookingSlots, useBookVisit } from '@/data/useCustomerBooking'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { useRadioKeys } from '@/lib/useRadioKeys'
import { Bilingual } from '@/components/ui/Bilingual'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DurationText } from '../workshop/BookingPageLayout'
import type { VehicleRow } from './portal-data'

/** Book a service — the `CustomerBooking{,.Dark}` board: the customer's own
 *  cars two up, the workshop's services with their times and prices, the days
 *  and times still open, a note, and a foot bar with what is chosen.
 *
 *  What is offered is the server's answer (`/customer-app/booking*`): the days
 *  follow the opening hours, a time is full when the reception bay is held for
 *  any part of the visit, and a visit is as long as its services take. A
 *  customer sees that a time is full and nothing about who has it.
 *
 *  Prices include VAT, which is what a customer pays. A service nobody has
 *  priced says so, and the total stays a "from".
 *
 *  Confirming sends a request: the row is `awaiting` until the workshop
 *  confirms it, so the last panel says "request sent" and promises no reply
 *  time. A build with no API says so first and disables the confirm. */

/* The contract's own bounds (`customerBookingCreate`), which the server checks
 * again; restated because a value import brings the whole contract into this
 * screen's chunk. */
const MAX_SERVICES = 10
const NOTE_MAX = 500

const bookingSchema = z.object({
  vehicle: z.string().min(1, 'Choose a vehicle'),
  services: z.array(z.string()).min(1, 'Choose a service'),
  /** Empty until the customer picks one: the first open day stands in. */
  date: z.string(),
  time: z.string().min(1, 'Choose a time'),
  notes: z.string().max(NOTE_MAX, 'Notes are limited to 500 characters'),
})

type BookingValues = z.infer<typeof bookingSchema>

const EMPTY: BookingValues = { vehicle: '', services: [], date: '', time: '', notes: '' }

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
const CHOICE = cn('cursor-pointer rounded-md border font-ui transition-colors motion-reduce:transition-none', FOCUS)
const PICKED = 'border-salis-blue bg-blue-tint text-blue-ink'
const UNPICKED = 'border-border bg-card text-body hover:border-salis-blue'

/** Noon UTC on that day, which every formatter reads as the day. */
const middayOf = (day: string) => new Date(`${day}T12:00:00Z`)

const DAY_AND_MONTH: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }

type Service = CustomerBookingOptions['services'][number]

/** A name in the reader's language: the workshop's own Arabic where it gave
 *  one, the app's dictionary where it did not. */
function useServiceName() {
  const { t, rtl } = usePreferences()
  return (service: { label: string; labelAr: string | null }) =>
    rtl ? (service.labelAr ?? t(service.label)) : service.label
}

export function CustomerPortalBooking() {
  return (
    <CustomerOwnPortal>
      <CustomerPortalBookingRecords />
    </CustomerOwnPortal>
  )
}

function CustomerPortalBookingRecords() {
  const { t, rtl, language } = usePreferences()
  const isMobile = useIsMobile()
  const nameOf = useServiceName()
  const onRadioKey = useRadioKeys()

  const vehicles = useCollection('vehicles')
  const options = useBookingOptions()
  const visit = useBookVisit()
  const [made, setMade] = useState<CustomerBookingMade | null>(null)
  /** A time that was picked and has since gone, to say so. */
  const [dropped, setDropped] = useState('')

  const vehicleRows = (vehicles.data ?? []) as readonly VehicleRow[]
  const services = options.data?.services ?? []
  const days = options.data?.days ?? []
  const firstOpenDay = days.find((day) => !day.closed)?.date ?? ''

  const form = useZodForm<BookingValues, BookingValues>({
    schema: bookingSchema,
    initial: EMPTY,
    async onSubmit(values) {
      try {
        const notes = values.notes.trim()
        setMade(
          await visit.mutateAsync({
            vehicleId: values.vehicle,
            serviceIds: values.services,
            scheduledDate: values.date || firstOpenDay,
            startMinute: Number(values.time),
            ...(notes ? { notes } : {}),
          }),
        )
      } catch (cause) {
        throw asFormError(cause)
      }
    },
  })
  const { registerField, setValue } = form
  useEffect(() => registerField('vehicle', 'Vehicle'), [registerField])
  useEffect(() => registerField('services', 'Service'), [registerField])
  useEffect(() => registerField('time', 'Time'), [registerField])

  const date = form.values.date || firstOpenDay
  const times = useBookingSlots(date, form.values.services)
  const slots = times.data?.slots ?? []
  const openSlots = slots.filter((slot) => slot.state === 'open')
  const chosen = slots.find((slot) => String(slot.startMinute) === form.values.time)

  /* A longer visit, or another customer, can take a time that was picked: it
   * is let go, and said, so the foot bar never names one that cannot be had. */
  const pickedTime = form.values.time
  /* Whether the pick may already be this customer's booking, its answer lost.
   * It is kept, although it may read as full, because sending it again answers
   * with that booking. */
  const unanswered =
    visit.isError &&
    answerLost(visit.error) &&
    visit.variables.scheduledDate === date &&
    String(visit.variables.startMinute) === pickedTime
  useEffect(() => {
    if (!pickedTime || unanswered || !times.data || times.isFetching) return
    const slot = times.data.slots.find((entry) => String(entry.startMinute) === pickedTime)
    if (slot?.state === 'open') return
    setDropped(labelOf(Number(pickedTime)))
    setValue('time', '')
  }, [pickedTime, unanswered, times.data, times.isFetching, setValue])

  if (made) {
    return (
      <BookingSent
        booking={made}
        onAgain={() => {
          setMade(null)
          setDropped('')
          form.reset(EMPTY)
        }}
      />
    )
  }

  const picked = form.values.services.flatMap((id) => services.find((service) => service.id === id) ?? [])
  const priced = picked.filter((service) => service.priceInclVatHalalas !== null)
  const estimate = priced.reduce((sum, service) => sum + service.priceInclVatHalalas!, 0)
  const missing = !form.values.vehicle
    ? 'Choose a vehicle'
    : picked.length === 0
      ? 'Choose a service'
      : !chosen
        ? 'Choose a time'
        : null

  const toggle = (id: string) => {
    const on = form.values.services.includes(id)
    form.setValue('services', on ? form.values.services.filter((other) => other !== id) : [...form.values.services, id])
    form.markTouched('services')
  }

  const branch = options.data?.branch
  const held = options.data?.openBookings
  const timesNote = dropped
    ? t('{time} is no longer free for this booking. Pick another time.').replace('{time}', `\u2068${t(dropped)}\u2069`)
    : times.data && openSlots.length === 0
      ? t('No time fits on this day. Pick another day or fewer services.')
      : options.data && !options.data.hoursKnown
        ? t('The workshop has not recorded its opening hours, so it will confirm whether this time suits.')
        : ''

  /* Said once, on the services card: the day and time card waits for the same
   * answer. */
  const optionsState = options.isLoading ? (
    <Loading inline label="Loading services..." />
  ) : options.isError ? (
    <ErrorState description={options.error.message} onRetry={() => void options.refetch()} />
  ) : null

  return (
    <div className="flex max-w-[720px] animate-fade-up flex-col gap-3 motion-reduce:animate-none md:gap-4">
      <div className="flex items-center gap-2.5">
        <Link
          to="/customer-portal"
          aria-label={t('Back to Home')}
          className={cn('flex h-11 w-11 items-center justify-center rounded-lg text-heading no-underline hover:no-underline', FOCUS)}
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

      {canBook ? null : (
        <ReadOnlyNotice
          message={t("This build is not connected to the workshop's server, so a booking cannot be saved here.")}
        />
      )}

      {held && held.held >= held.max ? (
        <Alert variant="warning">
          {t('One customer can hold at most {n} bookings to come. Once you have fewer, you can book again, or ask the workshop to change one.').replace('{n}', String(held.max))}
        </Alert>
      ) : null}

      <Form form={form} className="flex flex-col gap-3 md:gap-4">
        <FormErrorSummary />

        <Panel title={t('Vehicle')}>
          {vehicles.isLoading ? (
            <Loading inline label="Loading vehicles..." />
          ) : vehicles.isError ? (
            <ErrorState description={vehicles.error?.message} onRetry={() => void vehicles.refetch()} />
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
              aria-describedby={form.errors.vehicle ? `${form.id}-vehicle-error` : undefined}
              className="grid grid-cols-2 gap-2"
            >
              {vehicleRows.map((vehicle, index) => {
                const id = vehicle._id ?? vehicle.plate
                const on = form.values.vehicle === id
                return (
                  <button
                    key={id}
                    id={index === 0 ? fieldId(form.id, 'vehicle') : undefined}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on || (!form.values.vehicle && index === 0) ? 0 : -1}
                    onKeyDown={onRadioKey}
                    onClick={() => form.setValue('vehicle', id)}
                    className={cn(CHOICE, 'flex min-h-[56px] min-w-0 flex-col items-start gap-0.5 px-3 py-2 text-start', on ? cn(PICKED, 'ring-1 ring-inset ring-salis-blue') : UNPICKED)}
                  >
                    {/* The car's own label is data: the dictionary would rename
                        a typed name it happened to match. */}
                    <span className="max-w-full text-sm font-semibold [overflow-wrap:anywhere]">{vehicle.make}</span>
                    <span className="font-mono text-xs" dir="ltr">
                      {vehicle.plate}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
          <FieldMessage form={form} name="vehicle" />
        </Panel>

        <Panel title={t('Service')} aside={t('Estimated prices, VAT included')}>
          {optionsState ??
            (services.length === 0 ? (
              <EmptyState
                icon="Wrench"
                title={t('No services to book')}
                description={t('The workshop has not listed any bookable services yet. Call the front desk to book.')}
              />
            ) : (
              <div
                role="group"
                aria-label={t('Select Service')}
                aria-describedby={form.errors.services ? `${form.id}-services-error` : undefined}
                className="flex flex-col gap-2"
              >
                {services.map((service, index) => {
                  const on = form.values.services.includes(service.id)
                  return (
                    <button
                      key={service.id}
                      id={index === 0 ? fieldId(form.id, 'services') : undefined}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      disabled={!on && picked.length >= MAX_SERVICES}
                      onClick={() => toggle(service.id)}
                      className={cn(
                        CHOICE,
                        'flex min-h-[56px] items-center gap-3 px-3 py-2 text-start disabled:cursor-not-allowed disabled:opacity-60',
                        on ? PICKED : UNPICKED,
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-[6px]',
                          on ? 'bg-salis-blue text-white' : 'border-2 border-muted bg-card',
                        )}
                      >
                        {on ? <Icon name="Check" size={14} strokeWidth={3} /> : null}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-sm font-semibold">{nameOf(service)}</span>
                        <ServiceDetail service={service} />
                      </span>
                      {service.priceInclVatHalalas === null ? (
                        <span className="flex-shrink-0 text-xs">{t('No price set')}</span>
                      ) : (
                        <span className="flex-shrink-0 text-[13px] font-semibold">
                          {t('from')}{' '}
                          <span dir="ltr" className="font-mono">{formatHalalas(service.priceInclVatHalalas, { bare: true }).replace(/\.00$/, '')}</span>
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          <FieldMessage form={form} name="services" />
        </Panel>

        {options.data ? (
          <Panel title={t('Day and time')} aside={branch ? (rtl ? (branch.nameAr ?? branch.name) : branch.name) : undefined}>
            {/* The strip scrolls on a phone; the padding keeps focus rings whole. */}
            <div
              role="radiogroup"
              aria-label={t('Date')}
              className="-m-1 flex gap-1.5 overflow-x-auto p-1 md:grid md:grid-cols-7"
            >
              {days.map((day, index) => {
                const on = day.date === date && !day.closed
                return (
                  <button
                    key={day.date}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-disabled={day.closed}
                    tabIndex={on ? 0 : -1}
                    onKeyDown={onRadioKey}
                    onClick={() => {
                      if (day.closed || on) return
                      form.setValue('date', day.date)
                      form.setValue('time', '')
                      setDropped('')
                    }}
                    className={cn(
                      CHOICE,
                      'flex min-h-[56px] w-16 flex-shrink-0 flex-col items-center justify-center gap-px px-0.5 py-1.5 md:w-auto',
                      day.closed
                        ? 'cursor-not-allowed border-dashed border-border bg-page text-muted'
                        : on
                          ? 'border-salis-blue bg-salis-blue text-white'
                          : UNPICKED,
                    )}
                  >
                    <span className="text-xs font-semibold">
                      {index === 0 ? t('Today') : formatDate(middayOf(day.date), language, { weekday: 'short', timeZone: 'UTC' })}
                    </span>
                    <span className="whitespace-nowrap text-xs">
                      {day.closed ? t('Closed') : <DayAndMonth day={day.date} />}
                    </span>
                  </button>
                )
              })}
            </div>

            {times.isError ? (
              <ErrorState description={times.error.message} onRetry={() => void times.refetch()} />
            ) : times.isLoading ? (
              <Loading inline label="Loading times…" />
            ) : slots.length > 0 ? (
              <div
                role="radiogroup"
                aria-label={t('Select Time')}
                aria-describedby={form.errors.time ? `${form.id}-time-error` : undefined}
                className="grid grid-cols-3 gap-1.5 sm:grid-cols-4"
              >
                {slots.map((slot) => {
                  const value = String(slot.startMinute)
                  const on = form.values.time === value && (slot.state === 'open' || unanswered)
                  const off = slot.state !== 'open' && !on
                  const first = slot === (openSlots[0] ?? slots[0])
                  return (
                    <button
                      key={value}
                      id={first ? fieldId(form.id, 'time') : undefined}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-disabled={off}
                      aria-label={`${t(slot.timeLabel)} · ${t(SLOT_WORD[slot.state])}`}
                      tabIndex={on || (!chosen && first) ? 0 : -1}
                      onKeyDown={onRadioKey}
                      onClick={() => {
                        if (off) return
                        form.setValue('time', value)
                        setDropped('')
                      }}
                      className={cn(
                        CHOICE,
                        'min-h-[44px] text-[13px] font-semibold',
                        off
                          ? 'cursor-not-allowed border-transparent bg-page text-muted line-through'
                          : on
                            ? 'border-salis-blue bg-salis-blue text-white'
                            : UNPICKED,
                      )}
                    >
                      {t(slot.timeLabel)}
                    </button>
                  )
                })}
              </div>
            ) : null}
            <p
              role="status"
              className={cn('m-0 text-xs', dropped ? 'font-semibold text-orange-ink' : 'text-muted', timesNote ? '' : 'sr-only')}
            >
              {timesNote}
            </p>
            <FieldMessage form={form} name="time" />
          </Panel>
        ) : null}

        <Card className="flex flex-col gap-1.5 p-3.5">
          <label htmlFor={`${form.id}-notes`} className="text-sm font-semibold text-heading">
            {t('Note for the workshop')}{' '}
            <span className="text-xs font-normal text-muted">({t('optional')})</span>
          </label>
          <Textarea
            id={`${form.id}-notes`}
            rows={2}
            maxLength={NOTE_MAX}
            value={form.values.notes}
            placeholder={t('Example: a noise when braking')}
            onChange={(event) => form.setValue('notes', event.target.value)}
            className="resize-none bg-card px-3"
          />
          <FieldMessage form={form} name="notes" />
        </Card>

        <BottomActionBar
          note={
            <span className="flex flex-col gap-1.5">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-start text-[13px]">
                <span className="font-semibold text-heading">
                  {chosen ? `${formatDate(middayOf(date), language, DAY_AND_MONTH)} · ${t(chosen.timeLabel)}` : t('No time yet')}
                </span>
                <span className="text-muted">
                  {priced.length > 0 ? (
                    <>
                      {t('from')} <Money halalas={estimate} />
                    </>
                  ) : (
                    '—'
                  )}
                </span>
              </span>
              {missing ? (
                <span id={`${form.id}-missing`} className="text-center text-xs text-orange-ink">
                  {t(missing)}
                </span>
              ) : null}
            </span>
          }
        >
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="flex-1"
            loading={form.pending}
            disabled={!canBook || form.pending}
            aria-describedby={missing ? `${form.id}-missing` : undefined}
          >
            {t(form.pending ? 'Saving...' : 'Confirm Booking')}
          </Button>
        </BottomActionBar>
      </Form>
    </div>
  )
}

/** "Dec 26" in mono. In Arabic only the number is: a mono month name is wider
 *  than the chip. */
function DayAndMonth({ day }: { day: string }) {
  const { rtl, language } = usePreferences()
  const part = (options: Intl.DateTimeFormatOptions) => formatDate(middayOf(day), language, { ...options, timeZone: 'UTC' })
  if (!rtl) return <span className="font-mono">{part({ day: 'numeric', month: 'short' })}</span>
  return (
    <>
      <span className="font-mono">{part({ day: 'numeric' })}</span> {part({ month: 'short' })}
    </>
  )
}

const SLOT_WORD = { open: 'Free', full: 'Fully booked', past: 'Time passed' } as const

/** `570` → `"9:30 AM"`, the label the server sends for the same minute. */
function labelOf(minute: number): string {
  const hour = Math.floor(minute / 60)
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`
}

/** The service's name in the other language, and how long it takes. */
function ServiceDetail({ service }: { service: Service }) {
  const { tPair, rtl } = usePreferences()
  const other = service.labelAr ? (rtl ? service.label : service.labelAr) : tPair(service.label).secondary
  if (!other && service.durationMins === null) return null
  return (
    <span className="text-xs">
      {other ? <span lang={rtl ? 'en' : 'ar'}>{other}</span> : null}
      {other && service.durationMins !== null ? ' · ' : null}
      {service.durationMins !== null ? <DurationText minutes={service.durationMins} /> : null}
    </span>
  )
}

/** The booking as the server saved it: its number, and that the workshop still
 *  has to confirm it. */
function BookingSent({ booking, onAgain }: { booking: CustomerBookingMade; onAgain: () => void }) {
  const { t, language } = usePreferences()
  const nameOf = useServiceName()
  const heading = useRef<HTMLHeadingElement>(null)
  /* The form has gone, and focus with it. */
  useEffect(() => heading.current?.focus(), [])
  return (
    <div className="flex max-w-[720px] animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      <SuccessState className="flex flex-col items-center gap-2 px-4 pt-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-salis-blue text-white">
          <Icon name="Check" size={32} strokeWidth={2.5} />
        </span>
        <h1 ref={heading} tabIndex={-1} className="m-0 font-display text-xl font-bold text-heading outline-none">
          {t('Booking request sent')}
        </h1>
        {booking.number ? (
          <span dir="ltr" className="font-mono text-[15px] font-semibold text-link">
            {booking.number}
          </span>
        ) : null}
        <p className="m-0 text-sm text-muted">{t('The workshop will confirm your booking.')}</p>
      </SuccessState>
      <dl className="m-0 flex flex-col rounded-xl border border-border bg-card px-4 py-1">
        <SentRow label={t('Date & Time')}>
          {formatDate(middayOf(booking.scheduledDate), language, DAY_AND_MONTH)} · {t(booking.timeLabel)}
        </SentRow>
        <SentRow label={t('Service')}>{booking.services.map(nameOf).join(language === 'ar' ? '، ' : ', ')}</SentRow>
        <SentRow label={t('Vehicle')}>
          {booking.vehicleLabel} <span dir="ltr" className="font-mono text-xs">{booking.plate}</span>
        </SentRow>
      </dl>
      <div className="flex flex-col gap-2.5">
        <Link
          to="/customer-portal"
          className={cn(
            'inline-flex min-h-[48px] items-center justify-center rounded-md border border-salis-blue bg-card px-4 text-[15px] font-semibold text-link no-underline hover:no-underline',
            FOCUS,
          )}
        >
          {t('Home')}
        </Link>
        <Button variant="subtle" size="lg" onClick={onAgain}>
          {t('Book another')}
        </Button>
      </div>
    </div>
  )
}

function SentRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border py-3 last:border-b-0">
      <dt className="flex-shrink-0 text-[13px] text-muted">{label}</dt>
      <dd className="m-0 text-end text-sm font-semibold text-heading">{children}</dd>
    </div>
  )
}

/** One step of the booking: a titled card, with an aside after the title. */
function Panel({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <Card className="flex min-w-0 flex-col gap-2.5 p-3.5">
      <h2 className="m-0 flex flex-wrap items-baseline gap-x-1.5 text-[15px] font-bold text-heading">
        {title}
        {aside ? <span className="text-xs font-normal text-muted">{aside}</span> : null}
      </h2>
      {children}
    </Card>
  )
}

/** Inline validation message for the picker groups, which have no `Field`. */
function FieldMessage({
  form,
  name,
}: {
  form: { id: string; errors: Record<string, string>; touched: Record<string, boolean>; submitted: boolean }
  name: string
}) {
  const { t } = usePreferences()
  const error = form.errors[name]
  if (!error || (!form.touched[name] && !form.submitted)) return null
  return (
    <p id={`${form.id}-${name}-error`} role="alert" className="m-0 flex items-center gap-1.5 text-[13px] font-medium text-orange-ink">
      <Icon name="AlertTriangle" size={13} />
      {t(error)}
    </p>
  )
}

/** The server's field → the step that can put it right. */
const STEP_OF: Record<string, string> = {
  startMinute: 'time',
  scheduledDate: 'time',
  vehicleId: 'vehicle',
  serviceIds: 'services',
  notes: 'notes',
}

function asFormError(cause: unknown): Error {
  if (cause instanceof RepositoryError) {
    const step = cause.code === 'not_found' ? 'vehicle' : STEP_OF[cause.field?.split('.')[0] ?? '']
    return step ? new ServerValidationError({ [step]: cause.message }, cause.message) : new Error(cause.message)
  }
  return cause instanceof Error ? cause : new Error(String(cause))
}
