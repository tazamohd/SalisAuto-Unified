/** Towing: tow providers, trucks and requests. */
import { sql } from 'drizzle-orm'
import { index, integer, pgTable, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { money, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'

/** Towing — partner tow operators. */
export const towProviders = pgTable(
  'tow_providers',
  {
    ...tenant,
    name: varchar('name', { length: 200 }).notNull(),
    phone: varchar('phone', { length: 24 }),
    /** `active` · `inactive` (CHECK). */
    status: varchar('status', { length: 16 }).notNull().default('active'),
    notes: text('notes'),
  },
  (t) => ({ byOrg: index('tow_providers_org_idx').on(t.orgId, t.branchId, t.status) }),
)

/** Towing — a provider's trucks. Plate unique per tenant among live rows. */
export const towTrucks = pgTable(
  'tow_trucks',
  {
    ...tenant,
    providerId: varchar('provider_id', { length: ULID_LENGTH }).notNull(),
    plate: varchar('plate', { length: 16 }).notNull(),
    /** `flatbed` · `wheel_lift` · `heavy_duty` (CHECK). */
    kind: varchar('kind', { length: 16 }).notNull().default('flatbed'),
    /** `available` · `busy` · `out_of_service` (CHECK). */
    status: varchar('status', { length: 16 }).notNull().default('available'),
    driverName: varchar('driver_name', { length: 200 }),
  },
  (t) => ({
    byProvider: index('tow_trucks_provider_idx').on(t.orgId, t.providerId),
    platePerOrg: uniqueIndex('tow_trucks_org_plate_idx')
      .on(t.orgId, t.plate)
      .where(sql`${t.deletedAt} is null`),
  }),
)

/** Towing — a recovery job from a pickup to a drop location. Coordinates are
 *  integer micro-degrees, paired or absent (CHECK). The status timestamps are
 *  stamped by `WRITERS.towRequests` on the transition that sets them. */
export const towRequests = pgTable(
  'tow_requests',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    contactName: varchar('contact_name', { length: 200 }),
    contactPhone: varchar('contact_phone', { length: 24 }),
    pickupLocation: varchar('pickup_location', { length: 300 }).notNull(),
    pickupLatMicro: integer('pickup_lat_micro'),
    pickupLngMicro: integer('pickup_lng_micro'),
    dropLocation: varchar('drop_location', { length: 300 }).notNull(),
    dropLatMicro: integer('drop_lat_micro'),
    dropLngMicro: integer('drop_lng_micro'),
    /** `requested` → `dispatched` → `en_route` → `arrived` → `towing` →
     *  `delivered`, or `cancelled` before towing starts (CHECK). */
    status: varchar('status', { length: 16 }).notNull().default('requested'),
    providerId: varchar('provider_id', { length: ULID_LENGTH }),
    truckId: varchar('truck_id', { length: ULID_LENGTH }),
    feeHalalas: money('fee_halalas'),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    etaAt: timestamp('eta_at', { withTimezone: true }),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
    arrivedAt: timestamp('arrived_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('tow_requests_org_code_idx').on(t.orgId, t.code),
    byOrg: index('tow_requests_org_idx').on(t.orgId, t.branchId, t.status),
  }),
)
