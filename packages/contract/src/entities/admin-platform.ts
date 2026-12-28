/** Administration (BLK-013 wave 2, pack AH): the shapes behind the `[D]`
 *  decisions editor and the organization profile.
 */
import { z } from 'zod'
import { crNumber, nonEmpty, vatNumber } from '../primitives'

/* ------------------------------------------------------ settings editor */

/** How the settings editor should render a key's input. Derived from the key's
 *  own Zod schema (and, for the unit, from the key-name suffix every catalog
 *  key already follows), so a key added to `ORG_DECISIONS` by any pack gets a
 *  typed input with no second declaration to keep in step. */
export type OrgDecisionInput =
  | {
      kind: 'integer'
      min: number | null
      max: number | null
      /** What one unit of the stored integer is. `halalas` and `bps` are shown
       *  converted (SAR, percent) and stored exact; the rest are shown as-is. */
      unit: 'halalas' | 'bps' | 'tenths' | 'days' | 'minutes' | 'month' | 'count'
    }
  | { kind: 'text'; format: 'timeZone' | 'plain'; maxLength: number | null }
  /** A reference to one of the organization's payment terms (`paymentTerms`
   *  rows): the editor offers a picker over those terms instead of a free
   *  text box, and the stored value is the term's id. */
  | { kind: 'paymentTerm' }
  /** An on/off setting: the editor offers On and Off, and stores a boolean. */
  | { kind: 'boolean' }
  | { kind: 'json' }

function unitOf(key: string): Extract<OrgDecisionInput, { kind: 'integer' }>['unit'] {
  if (/Halalas$/.test(key)) return 'halalas'
  if (/Bps$/.test(key)) return 'bps'
  if (/Tenths$/.test(key)) return 'tenths'
  if (/Days$/.test(key)) return 'days'
  if (/Minutes$/.test(key)) return 'minutes'
  if (/Month$/.test(key)) return 'month'
  return 'count'
}

/** The editor input for `key`, read off its schema. Anything that is not a
 *  plain integer, string or boolean — an array of limits, an object — is edited as JSON
 *  and still validated against the full schema by `PUT /org-decisions/:key`.
 *
 *  Read through zod 4's public getters (`isInt`, `minValue`/`maxValue`,
 *  `maxLength`), not `_def`: the internals moved in the 4 major, and a
 *  `.refine()` no longer wraps the class, so `instanceof` stays true. `int()`
 *  alone pins the safe-integer range; that implementation detail is not a
 *  bound anyone chose, so it reads back as "no bound". */
/** Keys whose value is a payment term id, edited with a picker over the
 *  organization's payment terms. The one catalog entry (`finance.defaultPaymentTermId`,
 *  D-002) names the id of the term it points at, so its input kind is named
 *  here beside the other key-derived units. */
const PAYMENT_TERM_KEYS: ReadonlySet<string> = new Set(['finance.defaultPaymentTermId'])

export function describeOrgDecisionInput(key: string, schema: z.ZodTypeAny): OrgDecisionInput {
  if (PAYMENT_TERM_KEYS.has(key)) return { kind: 'paymentTerm' }
  let s: z.ZodTypeAny = schema
  while (s instanceof z.ZodOptional) s = s.unwrap() as z.ZodTypeAny
  const chosen = (value: number | null) =>
    value === null || Math.abs(value) >= Number.MAX_SAFE_INTEGER ? null : value
  if (s instanceof z.ZodBoolean) return { kind: 'boolean' }
  if (s instanceof z.ZodNumber) {
    if (!s.isInt) return { kind: 'json' }
    return { kind: 'integer', min: chosen(s.minValue), max: chosen(s.maxValue), unit: unitOf(key) }
  }
  if (s instanceof z.ZodString) {
    return {
      kind: 'text',
      format: /timeZone$/i.test(key) ? 'timeZone' : 'plain',
      maxLength: s.maxLength,
    }
  }
  return { kind: 'json' }
}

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
