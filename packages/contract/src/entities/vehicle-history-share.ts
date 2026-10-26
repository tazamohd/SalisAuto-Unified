/** Shareable vehicle service history (Brief 4): a read-only, tokenized,
 *  expiring link an owner hands to a buyer.
 *
 *  Three decisions shape every schema here:
 *
 *  1. **The plaintext token crosses this boundary exactly once.** The create
 *     response carries it; the list response never does. The server stores
 *     only its SHA-256 hash, so a leaked database cannot share the links and a
 *     leaked list response cannot either.
 *  2. **Scope is the owner's choice, made explicit.** `includePrices` and
 *     `includeGarageIdentity` are separate switches; the public view is built
 *     from them server-side, so the browser never holds data the share chose
 *     to withhold.
 *  3. **The public view is a fixed shape, not a row dump.** It carries the
 *     vehicle's own facts and its service events only — no tenant ids, no
 *     customer names or contacts, no free text another party wrote, and none
 *     of the sealed identifier fields. What is not in the shape cannot leak.
 */
import { z } from 'zod'
import { nonEmpty, ulid as ulidSchema } from '../primitives'

/** How long a share may live: one day at the shortest (hand a buyer the link
 *  at the desk, done by tonight), one year at the longest (a records booklet
 *  the car carries between owners). */
export const SHARE_EXPIRY_MIN_DAYS = 1
export const SHARE_EXPIRY_MAX_DAYS = 365

/** How many service events and invoice totals one public view may carry.
 *  A fifteen-year-old car with a card every month still fits; a runaway
 *  `SELECT *` with no ceiling does not. */
export const SHARE_MAX_RECORDS = 200

export const vehicleHistoryShareCreate = z
  .object({
    vehicleId: ulidSchema,
    includePrices: z.boolean(),
    includeGarageIdentity: z.boolean(),
    expiresInDays: z
      .number()
      .int()
      .min(SHARE_EXPIRY_MIN_DAYS)
      .max(SHARE_EXPIRY_MAX_DAYS),
  })
  .strict()
export type VehicleHistoryShareCreate = z.infer<typeof vehicleHistoryShareCreate>

export const vehicleHistoryShareRevoke = z
  .object({ reason: nonEmpty.max(2_000) })
  .strict()
export type VehicleHistoryShareRevoke = z.infer<typeof vehicleHistoryShareRevoke>

/** One row of the owner's share list. There is deliberately no `token` field:
 *  the token is minted once, shown once, and every later read sees only its
 *  hash. A list that echoed tokens would turn any `vehicles:v` login into a
 *  history-leak. */
export interface VehicleHistoryShareView {
  id: string
  vehicleId: string
  includePrices: boolean
  includeGarageIdentity: boolean
  createdAt: string
  expiresAt: string
  revokedAt: string | null
  revokedReason: string | null
  createdBy: string | null
  /** How many times the public link was opened — visible to the owner, so a
   *  forwarded link that keeps being opened is visible too. */
  accessCount: number
  version: number
}

/** The create response: the list row plus the one-time plaintext token and a
 *  ready-to-copy URL. */
export interface VehicleHistoryShareCreated extends VehicleHistoryShareView {
  token: string
  url: string
}

/** One service event on the public history: what was done, when, at what
 *  odometer, and where the car stood. The customer's complaint text is
 *  deliberately absent — it is free prose that can name third parties, and a
 *  buyer needs the work, not the argument. */
export interface VehicleHistoryRecord {
  /** The job card's human code (`A3F8B2C1`), so the buyer can reference a
   *  visit without the workshop naming any internal id. */
  code: string
  /** ISO date the card was opened. */
  date: string
  /** The service key as the workshop records it (`oil_change`, …); the public
   *  page renders it through the same vocabulary the staff screens use. */
  service: string
  status: string
  odometerKm: number | null
}

/** One invoice against this vehicle, when the owner chose to show prices.
 *  The total only — line items name parts and suppliers, which is more than a
 *  sale needs and more than the owner was promised the link would withhold. */
export interface VehicleHistoryPriceEntry {
  date: string
  totalHalalas: number
}

/** The garage as the public page names it — only when the owner chose to
 *  include it. The organization's id is never sent; the name is what a
 *  service booklet prints. */
export interface VehicleHistoryGarage {
  nameEn: string
  nameAr: string | null
}

/** The full public payload of `GET /public/vehicle-history/:token`. Every
 *  field is derived from the share's scope switches server-side. */
export interface VehicleHistoryPublicView {
  vehicle: {
    /** Plate and identity as the buyer checks them against the car in front
     *  of them. No VIN: the plate identifies the car and the VIN is a
     *  registration-grade identifier a public page does not need. */
    plate: string
    make: string
    series: string | null
    model: string | null
    year: number | null
    odometerKm: number
  }
  garage: VehicleHistoryGarage | null
  records: VehicleHistoryRecord[]
  /** Present only when the share includes prices. */
  prices: VehicleHistoryPriceEntry[] | null
  /** The share's own window, so the page can say when the link dies. */
  expiresAt: string
  generatedAt: string
}

/** The token parameter every public route accepts. Bounded at the same 256
 *  characters the approval links accept: long enough for the base64url of 32
 *  bytes (43), short enough that an absurd URL is refused before the lookup. */
export const shareTokenParam = z.string().min(16).max(256)
export type ShareTokenParam = z.infer<typeof shareTokenParam>
