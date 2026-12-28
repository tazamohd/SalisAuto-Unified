/** The staff customer list (`GET /customer-register`, BOARD-011): one page of
 *  customers with what the list says about each, and the figures above it.
 *
 *  Separate from the `customers` collection because every picker in the app
 *  reads that one, and none of them needs a balance or a reminder per row. */
import { z } from 'zod'
import { customerRow } from './customer'
import { ulid } from '../primitives'

/** A customer counts as active when a job card was opened for them in this
 *  many days. */
export const ACTIVE_CUSTOMER_DAYS = 90

export const customerRegisterView = z.enum(['all', 'individual', 'fleet', 'due', 'balance'])
export type CustomerRegisterView = z.infer<typeof customerRegisterView>

export const customerRegisterQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
    /** A name, mobile number, email or plate. */
    q: z.string().trim().max(200).optional(),
    view: customerRegisterView.default('all'),
  })
  .strict()
export type CustomerRegisterQuery = z.infer<typeof customerRegisterQuery>

/** What the list adds to a customer row. A value the caller may not read, or
 *  cannot see in full, is null: never a zero that would read as a fact. */
export const customerRegisterFacts = z.object({
  /** The customer's live vehicles. */
  vehicleCount: z.number().int().min(0).nullable(),
  /** The vehicle added first, named on the row. */
  firstVehicle: z.object({ plate: z.string(), makeModel: z.string() }).nullable(),
  /** When their latest job card was opened. */
  lastVisitAt: z.string().nullable(),
  /** Whether the caller can see every job card: when false, `lastVisitAt` and
   *  `inShop` are unknown rather than empty. */
  visitsKnown: z.boolean(),
  /** A job card not yet delivered or cancelled. */
  inShop: z.boolean().nullable(),
  /** One of their vehicles has a service reminder that is due. */
  serviceDue: z.boolean().nullable(),
  /** What they owe on issued invoices. */
  balanceHalalas: z.number().int().nullable(),
  /** The loyalty tier they hold. */
  loyaltyTier: z.string().nullable(),
})
export type CustomerRegisterFacts = z.infer<typeof customerRegisterFacts>

export const customerRegisterRow = customerRow.extend({
  fleetId: ulid.nullable().optional(),
  facts: customerRegisterFacts,
})
export type CustomerRegisterRow = z.infer<typeof customerRegisterRow>

export interface CustomerRegisterPage {
  rows: CustomerRegisterRow[]
  page: {
    page: number
    pageSize: number
    total: number
    totalPages: number
    totalIsLowerBound?: boolean
  }
}

/** The figures over every customer in scope, whatever the list is showing. */
export interface CustomerRegisterFigures {
  customers: number
  individuals: number
  corporate: number
  /** Added since the first of the month on the workshop's own calendar. */
  addedThisMonth: number
  corporateVehicles: number | null
  activeCustomers: number | null
  serviceDue: number | null
  withBalance: number | null
}
