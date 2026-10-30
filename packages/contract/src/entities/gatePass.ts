/** A gate pass — the one-time permission for a vehicle to leave the yard.
 *
 *  The hand-off record (`deliverySignoff`) says a customer took the keys; it
 *  says nothing about the moment the car actually crossed the gate. This is
 *  that moment: the advisor issues a pass at the delivery desk, the customer
 *  shows the code on their phone, and the guard scans it at the barrier. The
 *  scan marks the vehicle out of the yard and the pass is spent.
 *
 *  **A pass is single-use by construction, not by convention.** There is no
 *  generic `PATCH` here: `gatePassUpdate` is `z.never()`, so the only route
 *  that can move a pass from `issued` to `used` is the scan route, and that
 *  route does it with one conditional `UPDATE ... WHERE status = 'issued'`.
 *  Two guards scanning the same code at the same moment produce one exit and
 *  one conflict, not two exits.
 */
import { z } from 'zod'
import { ulid } from '../primitives'
import { appRow } from './common'

/** `issued` — printed, not yet spent. `used` — the vehicle has left. */
export const gatePassStatus = z.enum(['issued', 'used'])
export type GatePassStatus = z.infer<typeof gatePassStatus>

/** No generic create: a pass is born from
 *  `POST /job-cards/:id/gate-pass`, which derives the job card from the URL
 *  and the vehicle from the job card rather than trusting either in a body. */
export const gatePassCreate = z.never()

/** No generic update either. The scan route owns the one legal move
 *  (`issued → used`); a `PATCH` that could set `status` would let anyone with
 *  edit rights on `jobcards` mint a second exit for a pass that was already
 *  spent. */
export const gatePassUpdate = z.never()

/** `POST /gate-passes/scan` — what the guard's scanner hands us. */
export const gatePassScanBody = z.object({
  /** The code printed in the pass, as the scanner read it. */
  code: z.string().trim().min(1, 'A gate pass code is required.').max(64),
})
export type GatePassScanBody = z.infer<typeof gatePassScanBody>

/** How long a pass stays spendable. A pass for a car that is still on the ramp
 *  at closing time should not still work the next morning. */
export const GATE_PASS_VALIDITY_HOURS = 24

export const gatePassRow = appRow({
  jobCardId: ulid,
  /** The code the customer shows and the guard scans. */
  code: z.string(),
  status: gatePassStatus,
  /** When the pass stops being spendable. */
  expiresAt: z.string(),
  /** Denormalised from the job card at issue time, so the guard's list names
   *  the vehicle and its customer without a join per row. */
  vehicleLabel: z.string().nullable(),
  customerName: z.string().nullable(),
  jobCardCode: z.string().nullable(),
  /** When the vehicle left the yard — null until the pass is spent. */
  usedAt: z.string().nullable(),
})
export type GatePassRow = z.infer<typeof gatePassRow>

/** `GET /portal/customer/job-cards/:id/gate-pass` — the pass a customer
 *  shows at the barrier, as their own portal reads it.
 *
 *  Which job card is "theirs" is the database's answer: `gate_passes.r_self`
 *  narrows to a pass on a job card the customer's `job_cards.r_self` already
 *  shows them, so another customer's card 404s exactly like a missing one.
 *  The latest pass on the card is returned, spent or not, so the customer
 *  sees "released" after the guard's scan rather than an empty state; a pass
 *  past its expiry says so with `expired` (the barrier refuses it, and the
 *  desk issues a fresh one). `pass` is null while none has been issued — the
 *  normal answer until the invoice is paid (D-221). */
export const customerGatePass = z.object({
  id: ulid,
  jobCardId: ulid,
  jobCardCode: z.string().nullable(),
  vehicleLabel: z.string().nullable(),
  /** The code the customer shows and the guard scans. */
  code: z.string(),
  status: gatePassStatus,
  /** ISO instant the pass stops being spendable. */
  expiresAt: z.string(),
  /** True once `expiresAt` has passed and the pass was never spent. */
  expired: z.boolean(),
  /** ISO instant the vehicle left the yard — null until the scan. */
  usedAt: z.string().nullable(),
})
export type CustomerGatePass = z.infer<typeof customerGatePass>

export const customerGatePassResponse = z.object({
  pass: customerGatePass.nullable(),
})
export type CustomerGatePassResponse = z.infer<typeof customerGatePassResponse>
