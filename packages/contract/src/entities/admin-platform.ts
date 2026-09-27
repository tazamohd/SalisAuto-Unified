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
  | { kind: 'json' }

interface ZodDefLike {
  typeName?: string
  checks?: { kind: string; value?: number }[]
  schema?: { _def: ZodDefLike }
  innerType?: { _def: ZodDefLike }
}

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
 *  plain integer or string — an array of limits, an object — is edited as JSON
 *  and still validated against the full schema by `PUT /org-decisions/:key`. */
export function describeOrgDecisionInput(key: string, schema: z.ZodTypeAny): OrgDecisionInput {
  let def = schema._def as ZodDefLike
  /* `.refine()` wraps the base type in ZodEffects; unwrap to read its checks. */
  while ((def.typeName === 'ZodEffects' && def.schema) || (def.typeName === 'ZodOptional' && def.innerType)) {
    def = (def.schema ?? def.innerType)!._def
  }
  if (def.typeName === 'ZodNumber') {
    const checks = def.checks ?? []
    const isInt = checks.some((c) => c.kind === 'int')
    if (isInt) {
      const min = checks.find((c) => c.kind === 'min')?.value ?? null
      const max = checks.find((c) => c.kind === 'max')?.value ?? null
      return { kind: 'integer', min, max, unit: unitOf(key) }
    }
    return { kind: 'json' }
  }
  if (def.typeName === 'ZodString') {
    const max = (def.checks ?? []).find((c) => c.kind === 'max')?.value ?? null
    return { kind: 'text', format: /timeZone$/i.test(key) ? 'timeZone' : 'plain', maxLength: max }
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
