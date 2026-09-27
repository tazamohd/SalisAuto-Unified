/** Sales playbook entries (BLK-013, Sales Guide) — the organization's own
 *  guidance for its service advisors: how to open a conversation, what to ask,
 *  how to answer "that's too expensive", when to suggest the next service.
 *
 *  Authored by the org, in Arabic or English, ordered by `position`, and
 *  visible to advisors once published. What is **not** here, on purpose: win
 *  rates, conversion figures or "success scores" per entry. Nothing records
 *  which advice an advisor followed on which sale, so any such number would be
 *  invented.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'

export const playbookCategory = z.enum([
  'prospecting',
  'discovery',
  'objection',
  'closing',
  'upsell',
  'follow-up',
  'other',
])
export type PlaybookCategory = z.infer<typeof playbookCategory>

export const playbookLocale = z.enum(['ar', 'en'])
export type PlaybookLocale = z.infer<typeof playbookLocale>

export const PLAYBOOK_BODY_MAX = 10_000

export const playbookEntryCreate = z.object({
  title: nonEmpty.max(200),
  category: playbookCategory.optional(),
  body: nonEmpty.max(PLAYBOOK_BODY_MAX),
  locale: playbookLocale,
  position: z.number().int().min(0).max(100_000).optional(),
  published: z.boolean().optional(),
}).strict()
export type PlaybookEntryCreate = z.infer<typeof playbookEntryCreate>

export const playbookEntryUpdate = playbookEntryCreate.partial()
export type PlaybookEntryUpdate = z.infer<typeof playbookEntryUpdate>
