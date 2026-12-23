/** The customer's signature on arrival: "this is the condition I left the car
 *  in", signed at the counter as check-in is completed (0191).
 *
 *  It travels inside the check-in intake (`jobCheckInIntake.signature`) rather
 *  than through an upload of its own, so the signature and the condition it
 *  covers are stored in one transaction: there is never a signature for a
 *  check-in that was refused, nor a completed check-in whose signature was
 *  lost on the way.
 *
 *  The drawing is the SVG path the shared pad emits, the same artefact
 *  `approval_evidence` keeps for an estimate. */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** Room for a slow, detailed signature: about 2,800 sampled points. */
export const ARRIVAL_SIGNATURE_MAX_LENGTH = 40_000

const COORDINATE = String.raw`\d{1,5}(?:\.\d{1,2})?`
/** Absolute moves and lines only, which is all the pad draws. */
const SIGNATURE_PATH = new RegExp(`^M ${COORDINATE} ${COORDINATE}(?: [ML] ${COORDINATE} ${COORDINATE})*$`)

/** Whether a path is a signature somebody drew: the pad's own commands, with
 *  at least one line. A stray tap is a point and signs nothing. */
export function isDrawnSignature(path: string): boolean {
  return path.length <= ARRIVAL_SIGNATURE_MAX_LENGTH && path.includes('L') && SIGNATURE_PATH.test(path)
}

export const arrivalSignature = z.object({
  svgPath: z
    .string()
    .max(ARRIVAL_SIGNATURE_MAX_LENGTH, 'The signature is too long. Clear it and sign again.')
    .refine(isDrawnSignature, 'The signature is incomplete. Clear it and sign again.'),
  /** Who signed. The person at the counter is often not the customer on the
   *  card (a driver, a relative), so the name is asked for, not assumed. */
  signedByName: nonEmpty.max(200),
})
export type ArrivalSignature = z.infer<typeof arrivalSignature>

/** What the signature covers, copied from the card as it was signed. The card
 *  can be corrected later; what the customer agreed to cannot. Null or empty
 *  where nothing was recorded. */
export const arrivalCondition = z.object({
  odometerKm: z.number().int().nullable(),
  fuelEighths: z.number().int().nullable(),
  belongings: z.array(z.string()),
  reportedIssues: z.string().nullable(),
  /** Every damage mark on the card's check-in walkarounds. */
  damage: z.array(z.object({ zone: z.string(), kind: z.string(), note: z.string().optional() })),
  /** How many arrival photos the card held. */
  photoCount: z.number().int().nonnegative(),
  /** How many damage marks were drawn on those photos. */
  photoMarks: z.number().int().nonnegative(),
})
export type ArrivalCondition = z.infer<typeof arrivalCondition>

/** One row of `GET /arrival-signoffs`. `svgPath` is null once the customer's
 *  personal data has been erased. */
export const arrivalSignoffRow = appRow({
  jobCardId: ulid,
  signedByName: z.string(),
  svgPath: z.string().nullable(),
  agreedAt: z.string(),
  condition: arrivalCondition,
})
export type ArrivalSignoffRow = z.infer<typeof arrivalSignoffRow>
