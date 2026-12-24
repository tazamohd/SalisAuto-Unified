/** Notes on a job card (0200): what the workshop writes to itself about a car,
 *  at any stage. Staff only — a customer reads their card through the portal,
 *  and never these. Add-only: there is no edit and no delete. */
import { z } from 'zod'
import { ulid } from '../primitives'

export const JOB_CARD_NOTE_MAX_LENGTH = 2000

/** How many of a card's notes one read returns, newest first. */
export const JOB_CARD_NOTES_LIMIT = 100

/** `POST /jobs/:id/notes`. */
export const jobCardNoteCreate = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Write a note first.')
      .max(JOB_CARD_NOTE_MAX_LENGTH, 'The note is too long. Shorten it and try again.'),
  })
  .strict()
export type JobCardNoteCreate = z.infer<typeof jobCardNoteCreate>

export const jobCardNote = z.object({
  id: ulid,
  body: z.string(),
  /** Null when the reader may not see the author's account (another branch's). */
  authorName: z.string().nullable(),
  createdAt: z.string(),
})
export type JobCardNote = z.infer<typeof jobCardNote>

/** `GET /jobs/:id/notes`: the newest notes, and how many the card holds. */
export const jobCardNotes = z.object({
  jobCardId: ulid,
  total: z.number().int().nonnegative(),
  rows: z.array(jobCardNote),
})
export type JobCardNotes = z.infer<typeof jobCardNotes>
