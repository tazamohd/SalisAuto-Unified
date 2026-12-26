/** Appointments: bookings, recurring series and their exceptions, and
 *  reminders. */
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  foreignKey,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { customers } from './customers-vehicles'
import { services } from './jobs'
import { serviceBays } from './workshop-floor'

export const appointments = pgTable(
  'appointments',
  {
    ...tenant,
    scheduledDate: date('scheduled_date').notNull(),
    timeLabel: varchar('time_label', { length: 16 }).notNull(),
    /** Minutes past midnight — the machine value the bay-overlap check uses. */
    startMinute: integer('start_minute').notNull(),
    durationMins: integer('duration_mins').notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** `vehicle_label`'s parts (0052), copied onto the job card the
     *  appointment opens — see `jobCards.vehicleBrand`. */
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    /** Taken at booking when the customer has it; not unique here — the
     *  vehicle record is where a VIN is one per tenant. */
    vin: varchar('vin', { length: 17 }),
    plate: varchar('plate', { length: 16 }).notNull(),
    serviceLabel: varchar('service_label', { length: 240 }).notNull(),
    bay: varchar('bay', { length: 120 }).notNull(),
    /** The organization's service bay this booking names (0196). Nullable: a
     *  booking keeps its bay text when no bay of that name existed, and the
     *  overlap rule keeps comparing `bay`. */
    bayId: varchar('bay_id', { length: ULID_LENGTH }),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }),
    technicianName: varchar('technician_name', { length: 200 }),
    status: varchar('status', { length: 16 }).notNull().default('awaiting'),
    /** The series this booking is one date of, or null for a one-off (0088). */
    seriesId: varchar('series_id', { length: ULID_LENGTH }),
    /** `APT-26-00001`, from `next_appointment_number()` (0204). Null on a
     *  booking made before bookings were numbered. */
    number: varchar('number', { length: 24 }),
    /** The workshop's own note; a customer is never sent it. */
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `series_id`. */
    series: foreignKey({
      name: 'appointments_series_fk',
      columns: [t.orgId, t.seriesId],
      foreignColumns: [appointmentSeries.orgId, appointmentSeries.id],
    }).onDelete('restrict'),
    /** The bay must be one of the booking's own organization (`drizzle/0196`). */
    linkedBay: foreignKey({
      name: 'appointments_bay_fk',
      columns: [t.orgId, t.bayId],
      foreignColumns: [serviceBays.orgId, serviceBays.id],
    }).onDelete('restrict'),
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('appointments_org_id_key').on(t.orgId, t.id),
    byNumber: uniqueIndex('appointments_org_number_idx').on(t.orgId, t.number),
    notesLength: check('appointments_notes_length', sql`char_length(${t.notes}) <= 1000`),
    byDate: index('appointments_date_idx').on(t.orgId, t.branchId, t.scheduledDate),
    byBay: index('appointments_bay_idx').on(t.orgId, t.scheduledDate, t.bay),
    byBayId: index('appointments_bay_id_idx').on(t.orgId, t.bayId),
    /** The series' own bookings, for a series detail and for "this date of the
     *  series" lookups. */
    bySeries: index('appointments_series_idx').on(t.orgId, t.seriesId),
  }),
)

/** The services on a booking, in the order they were picked (0204), each with
 *  its name, time and price as they stood then: repricing a service later does
 *  not change what a customer was told. `appointments.service_label` stays the
 *  one line the calendar, the reminders and the job card read. */
export const appointmentServices = pgTable(
  'appointment_services',
  {
    ...tenant,
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }).notNull(),
    serviceId: varchar('service_id', { length: ULID_LENGTH }).notNull(),
    position: integer('position').notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    labelAr: varchar('label_ar', { length: 120 }),
    durationMins: integer('duration_mins'),
    priceHalalas: money('price_halalas'),
  },
  (t) => ({
    appointment: foreignKey({
      name: 'appointment_services_appointment_fk',
      columns: [t.orgId, t.appointmentId],
      foreignColumns: [appointments.orgId, appointments.id],
    }).onDelete('restrict'),
    service: foreignKey({
      name: 'appointment_services_service_fk',
      columns: [t.orgId, t.serviceId],
      foreignColumns: [services.orgId, services.id],
    }).onDelete('restrict'),
    once: uniqueIndex('appointment_services_once_idx').on(t.orgId, t.appointmentId, t.serviceId),
    byService: index('appointment_services_service_idx').on(t.orgId, t.serviceId),
    durationRange: check('appointment_services_duration_range', sql`${t.durationMins} between 5 and 1440`),
    priceNonNegative: check('appointment_services_price_non_negative', sql`${t.priceHalalas} >= 0`),
  }),
)

/** A booking that repeats — the monthly service contract, the weekly courtesy
 *  check. The row is the plan, not the bookings: every occurrence is a real
 *  `appointments` row carrying `seriesId`, so the bay rule, the board, the
 *  reminders and the job-card hand-off apply to a recurring booking exactly as
 *  they do to a one-off. Materialising is what makes that true — a series that
 *  only computed its dates on demand would be a second kind of booking with its
 *  own rules and its own holes.
 *
 *  `endDate` is the last date the series may book, inclusive, and is always
 *  present: a series that ran "until it is stopped" is one whose bookings pile
 *  up unseen. `status` is `active` or `ended` — `ended` after its end date
 *  passes or when a counter stops it early, and never reopened, because the
 *  bookings a series already made are history either way. */
export const appointmentSeries = pgTable(
  'appointment_series',
  {
    ...tenant,
    /** `weekly` · `monthly` — see `recurrenceDates` in the contract. */
    frequency: varchar('frequency', { length: 16 }).notNull(),
    /** The booking the plan repeats: the same fields an appointment carries,
     *  copied here so a skipped or rebooked date can be recreated from the
     *  plan rather than from whichever occurrence was last edited. */
    scheduledDate: date('scheduled_date').notNull(),
    timeLabel: varchar('time_label', { length: 16 }).notNull(),
    startMinute: integer('start_minute').notNull(),
    durationMins: integer('duration_mins').notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    vehicleBrand: varchar('vehicle_brand', { length: 60 }),
    vehicleSeries: varchar('vehicle_series', { length: 80 }),
    vehicleModel: varchar('vehicle_model', { length: 60 }),
    vehicleYear: integer('vehicle_year'),
    vin: varchar('vin', { length: 17 }),
    plate: varchar('plate', { length: 16 }).notNull(),
    serviceLabel: varchar('service_label', { length: 240 }).notNull(),
    bay: varchar('bay', { length: 120 }).notNull(),
    technicianId: varchar('technician_id', { length: ULID_LENGTH }),
    technicianName: varchar('technician_name', { length: 200 }),
    /** The last date the series may book, inclusive (0088). */
    endDate: date('end_date').notNull(),
    /** `active` · `ended`. */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    /** The booking every other occurrence was made from, so a counter can open
     *  the plan itself. */
    firstAppointmentId: varchar('first_appointment_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('appointment_series_org_id_key').on(t.orgId, t.id),
    byOrg: index('appointment_series_org_idx').on(t.orgId, t.status, t.startMinute),
    byEnd: index('appointment_series_end_idx').on(t.orgId, t.endDate),
  }),
)

/** One date of a series that was not booked, and why.
 *
 *  Read by the board to explain a gap, and read by the materialiser so a date
 *  that was skipped is not booked again if the series is ever extended. A
 *  booking that was called off is an `appointments` row in `cancelled` *and* a
 *  row here: the row is what keeps the date out of a re-materialisation, the
 *  appointment is what the counter reads on the board. */
export const appointmentSeriesExceptions = pgTable(
  'appointment_series_exceptions',
  {
    ...tenant,
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    seriesId: varchar('series_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /** The date passed, inclusive of both ends of the series' range. */
    occurrenceDate: date('occurrence_date').notNull(),
    /** `skipped` · `cancelled` — see `recurrenceException`. */
    status: varchar('status', { length: 16 }).notNull(),
    /** The booking that was called off, for a `cancelled` row. */
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }),
    reason: text('reason'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `series_id`. */
    series: foreignKey({
      name: 'appointment_series_exceptions_series_fk',
      columns: [t.orgId, t.seriesId],
      foreignColumns: [appointmentSeries.orgId, appointmentSeries.id],
    }).onDelete('restrict'),
    /** One row per date per series: a date cannot be both skipped and
     *  cancelled, and re-marking it updates rather than accumulates. */
    datePerSeries: uniqueIndex('appointment_series_exceptions_idx').on(
      t.orgId,
      t.seriesId,
      t.occurrenceDate,
    ),
    bySeries: index('appointment_series_exceptions_series_idx').on(t.orgId, t.seriesId),
  }),
)

/** A reminder for one real appointment. `sendAt` is when it falls due; no
 *  scheduler exists, so staff send it and `status` is what the transport
 *  answered — never `delivered`. */
export const appointmentReminders = pgTable(
  'appointment_reminders',
  {
    ...tenant,
    appointmentId: varchar('appointment_id', { length: ULID_LENGTH }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    channel: varchar('channel', { length: 16 }).notNull(),
    offsetMinutes: integer('offset_minutes').notNull(),
    sendAt: timestamp('send_at', { withTimezone: true }).notNull(),
    /** `queued` · `sent_mock` · `accepted` · `refused_unconfigured` · `failed`. */
    status: varchar('status', { length: 24 }).notNull().default('queued'),
    attempts: integer('attempts').notNull().default(0),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
    mock: boolean('mock'),
    detail: text('detail'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `appointment_id`. */
    appointment: foreignKey({
      name: 'appointment_reminders_appointment_fk',
      columns: [t.orgId, t.appointmentId],
      foreignColumns: [appointments.orgId, appointments.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose appointment is being reminded.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'appointment_reminders_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'), byStatus: index('appointment_reminders_org_status_idx').on(t.orgId, t.status, t.sendAt) }),
)
