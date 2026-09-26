/** Franchise units (BLK-013) — which of the organization's branches is run
 *  under a franchise agreement, by whom, from when to when, and on what
 *  terms: a royalty rate on the unit's revenue and a fixed fee.
 *
 *  A unit **is** a branch. The franchisee operates one of this tenant's
 *  existing branches, so the unit carries that branch's id rather than a
 *  free-text location, and the royalty due is computed from the invoices that
 *  branch actually issued — never from a revenue figure typed in here.
 *
 *  The rate is an integer of **basis points** (`500` = 5.00%), so a royalty is
 *  integer arithmetic on halalas end to end; the fee is halalas.
 */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'

export const franchiseStatus = z.enum(['prospect', 'active', 'suspended', 'terminated'])
export type FranchiseStatus = z.infer<typeof franchiseStatus>

/** 0–10000 bps: 0% to 100%. */
export const royaltyRateBps = z.number().int('a rate is a whole number of basis points').min(0).max(10_000)

const franchiseFields = {
  /** The branch this unit operates. Sent as `unitBranchId`, not `branchId`:
   *  `branchId` is a server-owned tenancy key every write refuses. */
  unitBranchId: ulid,
  franchiseeName: nonEmpty.max(200),
  franchiseeContact: z.string().max(200).optional(),
  agreementStart: isoDate,
  agreementEnd: isoDate.optional(),
  royaltyRateBps,
  feeHalalas: halalas.optional(),
  status: franchiseStatus.optional(),
  notes: z.string().max(2000).optional(),
}

export const franchiseUnitCreate = z
  .object(franchiseFields)
  .strict()
  .refine((value) => !value.agreementEnd || value.agreementEnd >= value.agreementStart, {
    message: 'An agreement cannot end before it starts.',
    path: ['agreementEnd'],
  })
export type FranchiseUnitCreate = z.infer<typeof franchiseUnitCreate>

/** The branch a unit operates is fixed once recorded — moving an agreement to
 *  another branch is a new agreement. The date order is re-checked against the
 *  merged row by the writer and by a CHECK constraint. */
export const franchiseUnitUpdate = z.object({
  franchiseeName: franchiseFields.franchiseeName.optional(),
  franchiseeContact: z.string().max(200).nullable().optional(),
  agreementStart: isoDate.optional(),
  agreementEnd: isoDate.nullable().optional(),
  royaltyRateBps: royaltyRateBps.optional(),
  feeHalalas: halalas.optional(),
  status: franchiseStatus.optional(),
  notes: z.string().max(2000).nullable().optional(),
}).strict()
export type FranchiseUnitUpdate = z.infer<typeof franchiseUnitUpdate>

/** Royalty on `revenueHalalas` at `rateBps`, rounded **down** to the halala:
 *  a franchisor is never owed a fraction of a halala the revenue did not
 *  produce. Integer arithmetic only. */
export function royaltyDueHalalas(revenueHalalas: number, rateBps: number): number {
  if (revenueHalalas <= 0 || rateBps <= 0) return 0
  return Math.floor((revenueHalalas * rateBps) / 10_000)
}
