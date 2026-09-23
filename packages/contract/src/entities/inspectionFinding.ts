/** Inspection findings — the recorded verdicts of a job card's multi-point
 *  inspection (`MASTER_BUSINESS_RULES.md` §Workshop).
 *
 *  One row per checklist item: a system (`Engine & Transmission`), an item
 *  (`Brake Pads`) and the verdict the technician recorded. The estimate is
 *  priced from these rows (`POST /jobs/:id/estimate` derives each line's
 *  description from the finding it prices), so an inspection that records
 *  nothing has nothing to bill — which is the rule, not a gap.
 *
 *  Submitting is a *replacement*, not an append: re-submitting the checklist
 *  (a job sent back to inspection) replaces the earlier verdicts in one
 *  transaction, so the record can never hold two verdicts for the same
 *  system and item. */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'

/** The three verdicts the inspection screen records. `na` is "not applicable" —
 *  a check that did not apply to this vehicle, which is neither pass nor
 *  failure. */
export const findingVerdict = z.enum(['pass', 'fail', 'na'])
export type FindingVerdict = z.infer<typeof findingVerdict>

/** One checklist verdict as the client submits it. */
export const inspectionFindingInput = z.object({
  /** The vehicle system the checklist groups the item under. */
  system: nonEmpty.max(120),
  /** The checklist item itself. */
  item: nonEmpty.max(120),
  verdict: findingVerdict,
  /** What the technician saw, in their own words. */
  note: z.string().max(1000).optional(),
})

export type InspectionFindingInput = z.infer<typeof inspectionFindingInput>

/** The whole checklist in one request. The route replaces the job card's
 *  earlier findings, so the array is the complete record, not a delta.
 *
 *  Completeness — every item carrying a verdict — is the screen's rule: the
 *  server does not know the checklist vocabulary and cannot check it, so it
 *  enforces what it can: at least one finding, and no two findings for the
 *  same system and item. */
export const inspectionFindingsBody = z
  .object({
    findings: z.array(inspectionFindingInput).min(1).max(200),
  })
  .refine((body) => {
    const keys = new Set(body.findings.map((finding) => `${finding.system}\u0000${finding.item}`))
    return keys.size === body.findings.length
  }, 'Each checklist item may carry only one verdict.')

/** One line of the estimate raised from findings. `findingId` names the
 *  recorded finding the line prices; the server derives the description from
 *  it, so a line cannot claim work the inspection never found. Money is
 *  integer halalas, as everywhere on the wire. */
export const estimateFromFindingsLine = z.object({
  findingId: ulid,
  kind: z.enum(['part', 'labour']).default('labour'),
  qty: z.number().min(0.01).max(100_000),
  unitPriceHalalas: z
    .number()
    .int('money must be an integer count of halalas')
    .min(0, 'money cannot be negative')
    .max(Number.MAX_SAFE_INTEGER),
  partSku: z.string().max(64).optional(),
})

export type EstimateFromFindingsLine = z.infer<typeof estimateFromFindingsLine>

/** `POST /jobs/:id/estimate` — raise the job card's estimate from the findings
 *  its inspection recorded. The customer, the vehicle and the lines'
 *  descriptions all come from records the server reads itself; the caller
 *  supplies only the pricing. */
export const estimateFromFindingsBody = z.object({
  lines: z.array(estimateFromFindingsLine).min(1).max(200),
  validUntil: z.string().datetime({ offset: true }).optional(),
  notes: z.string().max(2000).optional(),
})

export type EstimateFromFindingsBody = z.infer<typeof estimateFromFindingsBody>
