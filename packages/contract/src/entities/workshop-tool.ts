/** Workshop tools & equipment (BLK-013) — the shop's own register of what it
 *  owns: a torque wrench, a scan tool, a two-post lift, a tyre machine; where
 *  it lives, who it is issued to, when it next needs calibrating, and who has
 *  it right now.
 *
 *  Two things this deliberately does **not** duplicate:
 *
 *  - **Warranty cover** lives in `equipment_warranties`. A tool links to its
 *    warranty row by id (`warrantyId`) rather than restating the provider and
 *    dates, so a claim recorded there is the claim.
 *  - **Who has it** is not a column anyone types. A checkout and a return are
 *    rows in an append-only log, written by `POST /workshop-tools/:id/checkout`
 *    and `/return`, and the tool's `checked_out` status moves only through
 *    those two routes. A generic edit that tried to set it would be the
 *    ledger and the register disagreeing, so it is refused.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'

export const toolCategory = z.enum(['hand', 'power', 'diagnostic', 'lifting', 'measuring', 'specialty', 'other'])
export type ToolCategory = z.infer<typeof toolCategory>

export const toolStatus = z.enum(['available', 'checked_out', 'maintenance', 'retired'])
export type ToolStatus = z.infer<typeof toolStatus>

/** The statuses a generic write may set. `checked_out` is reachable only
 *  through the checkout route, which also writes the log row. */
export const toolWritableStatus = z.enum(['available', 'maintenance', 'retired'])

const toolFields = {
  code: z.string().max(16).optional(),
  name: nonEmpty.max(200),
  category: toolCategory.optional(),
  serialNumber: z.string().max(80).optional(),
  location: z.string().max(80).optional(),
  assignedTechnicianId: ulid.optional(),
  calibrationDue: isoDate.optional(),
  warrantyId: ulid.optional(),
  status: toolWritableStatus.optional(),
  notes: z.string().max(2000).optional(),
}

/** Strict: a body naming `holderTechnicianId` or any other column this
 *  schema does not list is refused, not silently stripped. */
export const workshopToolCreate = z.object(toolFields).strict()
export type WorkshopToolCreate = z.infer<typeof workshopToolCreate>

export const workshopToolUpdate = z.object({
  name: toolFields.name.optional(),
  category: toolCategory.optional(),
  serialNumber: z.string().max(80).nullable().optional(),
  location: z.string().max(80).nullable().optional(),
  assignedTechnicianId: ulid.nullable().optional(),
  calibrationDue: isoDate.nullable().optional(),
  warrantyId: ulid.nullable().optional(),
  status: toolWritableStatus.optional(),
  notes: z.string().max(2000).nullable().optional(),
}).strict()
export type WorkshopToolUpdate = z.infer<typeof workshopToolUpdate>

export const toolCheckoutBody = z.object({
  technicianId: ulid,
  note: z.string().max(500).optional(),
})
export type ToolCheckoutBody = z.infer<typeof toolCheckoutBody>

export const toolReturnBody = z.object({
  note: z.string().max(500).optional(),
})
export type ToolReturnBody = z.infer<typeof toolReturnBody>

export const toolCheckoutAction = z.enum(['checkout', 'return'])
export type ToolCheckoutAction = z.infer<typeof toolCheckoutAction>

/** How many days ahead counts as "calibration due soon". */
export const TOOL_CALIBRATION_WINDOW_DAYS = 30
