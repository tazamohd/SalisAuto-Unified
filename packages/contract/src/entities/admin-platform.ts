/** Administration (BLK-013 wave 2, pack AH): the organization's own
 *  registration identity, written through `PATCH /organization`.
 */
import { z } from 'zod'
import { crNumber, nonEmpty, vatNumber } from '../primitives'

/* ------------------------------------------------- organization profile */

/** `PATCH /organization` — the organization's own registration identity. The
 *  VAT number is stamped on every invoice and into its ZATCA QR, so it is
 *  checked against the same format the invoice schema uses; `null` clears a
 *  number (and blocks issuing again, which the invoice route already does). */
export const organizationProfileUpdate = z
  .object({
    name: nonEmpty.max(200),
    nameAr: z.string().trim().max(200).nullable(),
    vatNumber: vatNumber.nullable(),
    crNumber: crNumber.nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change.')
export type OrganizationProfileUpdate = z.infer<typeof organizationProfileUpdate>
