/** OEM Software Subscriptions (BLK-013) — the subscription terms of the
 *  manufacturer diagnostic tools a workshop is licensed for.
 *
 *  Not a second table. `oem_tools` already holds each tool (brand, product,
 *  connection status, protocol, a licence label and an expiry date) and backs
 *  the OEM Integrations screen; a subscription is that same tool's commercial
 *  terms. `drizzle/0030` adds them to it as nullable columns — seats, seats in
 *  use, annual cost in halalas, a subscription status and a renewal date. A
 *  column left null is **not recorded**, and the summary counts only what is
 *  recorded rather than treating null as zero.
 */
import { z } from 'zod'
import { halalas, nonEmpty } from '../primitives'

export const oemSubscriptionStatus = z.enum(['active', 'trial', 'expired', 'cancelled'])
export type OemSubscriptionStatus = z.infer<typeof oemSubscriptionStatus>

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD')
const seatCount = z.number().int().min(0).max(10_000)

const seatsFit = (v: { seats?: number | null; seatsInUse?: number | null }) =>
  v.seats == null || v.seatsInUse == null || v.seatsInUse <= v.seats

/** `PATCH /integrations/oem-tools/:id/subscription`. `null` clears a term back
 *  to "not recorded". */
export const oemSubscriptionUpdate = z
  .object({
    seats: seatCount.nullable().optional(),
    seatsInUse: seatCount.nullable().optional(),
    annualCostHalalas: halalas.nullable().optional(),
    subscriptionStatus: oemSubscriptionStatus.nullable().optional(),
    renewsOn: isoDate.nullable().optional(),
  })
  .refine(seatsFit, { message: 'Seats in use cannot exceed the seats licensed.', path: ['seatsInUse'] })
export type OemSubscriptionUpdate = z.infer<typeof oemSubscriptionUpdate>

/** `POST /integrations/oem-tools` — a tool the workshop subscribes to that is
 *  not in its list yet. Connection status starts `available`: nothing has
 *  connected it. */
export const oemToolCreate = z
  .object({
    brand: nonEmpty.max(120),
    tool: nonEmpty.max(120),
    protocol: z.string().max(120).optional(),
    seats: seatCount.optional(),
    seatsInUse: seatCount.optional(),
    annualCostHalalas: halalas.optional(),
    subscriptionStatus: oemSubscriptionStatus.optional(),
    renewsOn: isoDate.optional(),
  })
  .refine(seatsFit, { message: 'Seats in use cannot exceed the seats licensed.', path: ['seatsInUse'] })
export type OemToolCreate = z.infer<typeof oemToolCreate>
