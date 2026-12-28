/** Notes staff write about a customer (0220). For the workshop only: the
 *  customer never sees them. Add-only, there is no edit and no delete; erasing
 *  the customer's personal data overwrites them. */
import { z } from 'zod'
import { ulid } from '../primitives'

export const CUSTOMER_NOTE_MAX_LENGTH = 2000

/** How many of a customer's notes one read returns, newest first. */
export const CUSTOMER_NOTES_LIMIT = 100

/** `POST /customer-register/:id/notes`. */
export const customerNoteCreate = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Write a note first.')
      .max(CUSTOMER_NOTE_MAX_LENGTH, 'The note is too long. Shorten it and try again.'),
  })
  .strict()
export type CustomerNoteCreate = z.infer<typeof customerNoteCreate>

export const customerNote = z.object({
  id: ulid,
  body: z.string(),
  /** Null when the reader may not see the author's account (another branch's). */
  authorName: z.string().nullable(),
  createdAt: z.string(),
})
export type CustomerNote = z.infer<typeof customerNote>

/** `GET /customer-register/:id/notes`: the newest notes, and how many there are. */
export const customerNotes = z.object({
  customerId: ulid,
  total: z.number().int().nonnegative(),
  rows: z.array(customerNote),
})
export type CustomerNotes = z.infer<typeof customerNotes>
