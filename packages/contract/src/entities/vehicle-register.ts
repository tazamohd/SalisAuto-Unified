/** The staff vehicle list (`GET /vehicle-register`, BOARD-013): one page of
 *  vehicles with what the list says about each, and the figures above it.
 *
 *  Separate from the `vehicles` collection because every picker in the app
 *  reads that one, and none of them needs a visit or a reminder per row. */
import { z } from 'zod'
import { ulid } from '../primitives'
import { vehicleRow } from './vehicle'

/** A vehicle's paper is running out when it ends within this many days. One
 *  that has already lapsed counts too. */
export const PAPER_EXPIRY_DAYS = 30

export const vehicleRegisterView = z.enum(['all', 'shop', 'due', 'papers', 'fleet', 'inactive', 'ownerless'])
export type VehicleRegisterView = z.infer<typeof vehicleRegisterView>

export const vehicleRegisterQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
    /** A plate, make and model, owner or VIN. */
    q: z.string().trim().max(200).optional(),
    view: vehicleRegisterView.default('all'),
  })
  .strict()
export type VehicleRegisterQuery = z.infer<typeof vehicleRegisterQuery>

/** What the list adds to a vehicle row. A value the caller may not read, or
 *  cannot see in full, is null: never a "no" that would read as a fact. */
export const vehicleRegisterFacts = z.object({
  /** It belongs to a corporate customer. */
  fleet: z.boolean().nullable(),
  /** A job card on it is not yet delivered or cancelled. */
  inShop: z.boolean().nullable(),
  /** One of those cards is held for parts. */
  waitingForParts: z.boolean().nullable(),
  /** When its latest job card was opened; null too when `inShop` is. */
  lastVisitAt: z.string().nullable(),
  /** When an open booking for it starts today, in minutes past midnight. */
  bookedTodayMinute: z.number().int().nullable(),
  /** The reminder that is due, or else the soonest one ahead. */
  nextService: z
    .object({
      serviceType: z.string(),
      dueKm: z.number().int().nullable(),
      dueDate: z.string().nullable(),
      /** Due, or close to it by either measure. */
      state: z.enum(['due', 'near', 'later']),
    })
    .nullable(),
  /** The paper that runs out first, when that is inside the window. */
  paper: z.object({ kind: z.string(), expiryDate: z.string(), expired: z.boolean() }).nullable(),
})
export type VehicleRegisterFacts = z.infer<typeof vehicleRegisterFacts>

export const vehicleRegisterRow = vehicleRow.extend({ customerId: ulid.nullable(), facts: vehicleRegisterFacts })
export type VehicleRegisterRow = z.infer<typeof vehicleRegisterRow>

export interface VehicleRegisterPage {
  rows: VehicleRegisterRow[]
  page: {
    page: number
    pageSize: number
    total: number
    totalPages: number
    totalIsLowerBound?: boolean
  }
}

/** The figures over every vehicle in scope, whatever the list is showing. */
export interface VehicleRegisterFigures {
  vehicles: number
  inactive: number
  /** Vehicles of corporate customers, and of everybody else. */
  fleet: number | null
  individuals: number | null
  /** Vehicles with no customer recorded as their owner. */
  ownerless: number | null
  inShop: number | null
  /** Of those in the shop, the ones standing in a service bay. */
  inBay: number | null
  serviceDue: number
  papersExpiring: number
}
