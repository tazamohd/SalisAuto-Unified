/** The staff page of one fleet (workshop-flow board `FleetAccount`,
 *  BOARD-057): what was agreed with it, who belongs to it, where its cars
 *  stand and what it owes.
 *
 *  The agreed terms are a record, not a rule: nothing prices an estimate or
 *  refuses a job from them. Staff read them while they price the work. */
import { z } from 'zod'
import { formatSar, halalas, ulid } from '../primitives'
import type { FleetPortalBudget, FleetVehicleState } from './fleet-portal'

/** The longest a fleet may be given to pay. */
export const FLEET_PAYMENT_DAYS_MAX = 365

/** Null is "not agreed", which is not the same as zero. */
export const fleetTerms = z
  .object({
    /** What an hour of labour costs this fleet, before VAT. */
    labourRateHalalas: halalas.nullable(),
    /** Off the list price of parts, in basis points: 800 is 8%. */
    partsDiscountBps: z.number().int().min(0).max(10_000).nullable(),
    paymentDays: z.number().int().min(0).max(FLEET_PAYMENT_DAYS_MAX).nullable(),
    creditLimitHalalas: halalas.nullable(),
  })
  .strict()
export type FleetTerms = z.infer<typeof fleetTerms>

export const fleetMemberAdd = z.object({ customerId: ulid }).strict()
export type FleetMemberAdd = z.infer<typeof fleetMemberAdd>

export interface FleetAccountMember {
  customerId: string
  name: string
  /** Null for a role that may not see customers' contact details. */
  phone: string | null
  /** Manages the fleet in the customer app. */
  manager: boolean
  /** Has a login, without which a manager cannot open the fleet portal. */
  hasLogin: boolean
  /** The language they chose in the app. */
  language: 'ar' | 'en' | null
}

export interface FleetAccountVehicle {
  vehicleId: string
  plate: string
  makeModel: string
  year: number | null
  ownerName: string | null
  mileageKm: number | null
  /** The city of the branch the vehicle is registered at. */
  city: string | null
  /** Where its live job stands. Null: no live job the caller can read. */
  state: FleetVehicleState | null
  serviceDue: boolean
}

export interface FleetAccountStatement {
  totalHalalas: number
  overdueHalalas: number
  /** How late the oldest unpaid invoice is; 0 when none is. */
  overdueDays: number
  invoices: number
  /** What is owed as a share of the credit limit, in basis points. Null when
   *  no limit, or a limit of zero, was agreed. Above 10,000 is over it. */
  creditUsedBps: number | null
  /** When a statement was last sent to the fleet's managers from here. */
  sentAt: string | null
}

/** `GET /fleets/:id/account`. A part the caller's role may not read is null,
 *  never an empty one that would read as a fact. */
export interface FleetAccount {
  fleetId: string
  terms: FleetTerms
  members: FleetAccountMember[]
  /** Managers registered at a branch the caller does not work at. They stay
   *  managers whatever the caller saves. */
  managersElsewhere: number
  /** The caller sees the customers and vehicles of their own branch only. What
   *  is owed and what was spent always cover the whole fleet. */
  branchOnly: boolean
  vehicles: {
    total: number
    /** Null when the caller may not read every job card. */
    inShop: number | null
    /** Of those, the ones waiting for the fleet's approval or an answer. */
    awaitingFleet: number | null
    cities: Array<{ city: string; vehicles: number }>
    /** Those that need something first; at most `FLEET_ACCOUNT_VEHICLES`. */
    rows: FleetAccountVehicle[]
  } | null
  budget: FleetPortalBudget | null
  statement: FleetAccountStatement | null
}

export const FLEET_ACCOUNT_VEHICLES = 200

export interface FleetStatementSent {
  sentAt: string
  /** How many managers got it in their app. */
  managers: number
}

/** What a fleet's manager is told about what the fleet owes: the notice in
 *  their app, and the text staff send on WhatsApp. */
export function fleetStatementMessage(
  language: 'en' | 'ar',
  input: { fleetName: string; totalHalalas: number; overdueHalalas: number; overdueDays: number; invoices: number },
): { title: string; body: string } {
  const total = formatSar(input.totalHalalas)
  const overdue = formatSar(input.overdueHalalas)
  if (language === 'ar') {
    const late = input.overdueHalalas > 0 ? ` منها ${overdue} متأخرة، وأقدمها متأخر ${input.overdueDays} يومًا.` : ''
    return {
      title: 'كشف حساب الأسطول',
      body: `المستحق على ${input.fleetName}: ${total}، وعدد الفواتير غير المسددة ${input.invoices}.${late} التفاصيل في بوابة الأسطول.`,
    }
  }
  const late = input.overdueHalalas > 0 ? ` ${overdue} of it is overdue, the oldest by ${input.overdueDays} days.` : ''
  return {
    title: 'Your fleet’s statement',
    body: `${input.fleetName} owes ${total}. Unpaid invoices: ${input.invoices}.${late} The details are in the fleet portal.`,
  }
}
