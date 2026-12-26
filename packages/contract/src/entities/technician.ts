/** A technician on the workshop's list, as the desk writes one.
 *
 *    POST   /technicians       technicians:c   someone without a login
 *    PATCH  /technicians/:id   technicians:e
 *    DELETE /technicians/:id   technicians:d   refused while they have live work
 *
 *  Someone who signs in is added by `POST /admin/staff`, which makes the
 *  account and this row together. The branch comes from the caller; the skills
 *  have their own route (`technicianSkillsWrite`); the rating, the open jobs
 *  and the account behind the row are the server's. A body naming any of them
 *  is refused. */
import { z } from 'zod'
import { nonEmpty } from '../primitives'

export const technicianCreate = z
  .object({
    name: nonEmpty.max(200),
    /** Empty clears it. */
    specialty: z.string().trim().max(160).optional(),
  })
  .strict()

export const technicianUpdate = technicianCreate.partial()

export type TechnicianCreate = z.infer<typeof technicianCreate>
export type TechnicianUpdate = z.infer<typeof technicianUpdate>
