/** Branches — a garage's locations.
 *
 *  Writable from the tenant's own settings since the public directory: a
 *  branch that wants customers to find it on the map gives its address and a
 *  pin. `isMain` is not here — which branch is the main one is decided at
 *  registration and by the platform, never by a PATCH. Coordinates are
 *  integer micro-degrees like the tow requests' (`DATA_MODEL.md`): exact,
 *  sortable, and never a float that rounds Riyadh into the Gulf. */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import { appRow } from './common'

/** ±90° / ±180° in micro-degrees. */
const pinLat = z.number().int().min(-90_000_000).max(90_000_000)
const pinLng = z.number().int().min(-180_000_000).max(180_000_000)

export const branchCreate = z
  .object({
    name: nonEmpty.max(200),
    nameAr: z.string().trim().max(200).optional(),
    city: z.string().trim().max(120).optional(),
    address: z.string().trim().max(300).optional(),
    phone: z.string().trim().max(32).optional(),
    latMicro: pinLat.optional(),
    lngMicro: pinLng.optional(),
  })
  .refine((value) => (value.latMicro === undefined) === (value.lngMicro === undefined), {
    message: 'A pin needs both a latitude and a longitude.',
    path: ['lngMicro'],
  })

export const branchUpdate = z
  .object({
    name: nonEmpty.max(200).optional(),
    nameAr: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    address: z.string().trim().max(300).nullable().optional(),
    phone: z.string().trim().max(32).nullable().optional(),
    latMicro: pinLat.nullable().optional(),
    lngMicro: pinLng.nullable().optional(),
  })
  .refine(
    (value) =>
      (value.latMicro === undefined && value.lngMicro === undefined) ||
      (value.latMicro === null) === (value.lngMicro === null),
    { message: 'A pin needs both a latitude and a longitude.', path: ['lngMicro'] },
  )

export type BranchCreate = z.infer<typeof branchCreate>
export type BranchUpdate = z.infer<typeof branchUpdate>

export const branchRow = appRow({
  name: z.string(),
  nameAr: z.string(),
  city: z.string(),
  isMain: z.boolean(),
  address: z.string(),
  phone: z.string(),
  latMicro: z.number().int().nullable(),
  lngMicro: z.number().int().nullable(),
})

export type BranchRow = z.infer<typeof branchRow>
