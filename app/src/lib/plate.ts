import type { z } from 'zod'
import { PLATE_FORMAT_REFUSAL, plateAccepted } from '@contract/rules/plates'

/** The shared plate rule on a form's schema: the box named `field` holds a Saudi
 *  plate, or "Other plate" (`plateOther`) is ticked, or the plate is one the
 *  form already had from the workshop's records (`known`), which is not new.
 *
 *  An empty box is left to the form's own rule. `when` makes the check run even
 *  while other fields are wrong, so every message arrives at once. */
export function checkPlate<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  field: string,
  known: readonly (string | null | undefined)[] = [],
): TSchema {
  return schema.refine(
    (raw) => {
      const values = raw as Record<string, unknown>
      const plate = typeof values[field] === 'string' ? values[field].trim() : ''
      if (!plate) return true
      const other = values.plateOther === true
      return plateAccepted(plate, { other }) || known.some((saved) => plateAccepted(plate, { saved }))
    },
    { path: [field], message: PLATE_FORMAT_REFUSAL, when: () => true },
  ) as TSchema
}
