/** Promotions and discount codes (MM-11 · N32): the code an advisor types at
 *  the counter, and the redemption it leaves behind.
 *
 *  A code is **one row per organization, normalized on the way in** — trimmed,
 *  upper-cased, spaces and dashes stripped — so `save 10`, `SAVE-10` and
 *  `Save10` are one code rather than three that a customer discovers depend on
 *  how carefully they typed.
 *
 *  **The value means different things per kind, and the schema says which.**
 *  `percent` carries basis points (1500 = 15 %, the same units as
 *  `VAT_RATE_BPS`), `fixed` carries halalas. Both are integers on the wire and
 *  in the column; a float percentage is a rounding bug waiting for a large
 *  subtotal.
 *
 *  **Caps, not adjectives.** Three of them, all optional, and each one says
 *  what it counts: `maxRedemptions` across the whole organization,
 *  `maxPerCustomer` for one customer, and `maxDiscountHalalas` as a ceiling on
 *  what a single document may give away. Null means unlimited, which is a
 *  different thing from zero and is stored as NULL rather than as a very large
 *  number that one day becomes a real limit by accident.
 *
 *  Dates are instants, not calendar days: a code that ends at 23:59 local on a
 *  day is still running for the last customer of that evening. `startsAt` and
 *  `endsAt` are both optional — a code with no window never stops for being old.
 */
import { z } from 'zod'
import { halalas, isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import { normalizeDiscountCode } from '../rules/promotions'

export const discountCodeStatus = z.enum(['active', 'paused'])
export type DiscountCodeStatus = z.infer<typeof discountCodeStatus>

/** A code is paused and resumed at will. Running out of time or redemptions is
 *  worked out from its dates and caps, never stored as a status. */
export const DISCOUNT_CODE_STATUS_TRANSITIONS: Readonly<Record<DiscountCodeStatus, readonly DiscountCodeStatus[]>> = {
  active: ['paused'],
  paused: ['active'],
}

export const discountCodeKind = z.enum(['percent', 'fixed'])
export type DiscountCodeKind = z.infer<typeof discountCodeKind>

/** What a code is typed as. Letters and digits only after normalization, so a
 *  code can never contain a character that looks like another on a phone
 *  keypad, and never a quote that would need escaping in a printed poster's
 *  caption. */
export const discountCodeText = z
  .string()
  .transform((raw) => normalizeDiscountCode(raw))
  .pipe(z.string().min(4, 'a discount code needs at least four characters').max(24))
  .refine((value) => /^[A-Z0-9]+$/.test(value), 'a discount code is letters and digits only')

/** A redemption count. Bounded well inside a Postgres `integer` so an
 *  over-eager counter cannot overflow the column that holds the cap. */
const redemptions = z.number().int('a redemption count is whole numbers').min(1).max(1_000_000)

/** 100 % in basis points; the value of a `percent` code is capped by it. */
const PERCENT_MAX_BPS = 10_000

const discountCodeFields = {
  /** 4–24 characters, normalized: trimmed, upper-cased, no spaces or dashes. */
  code: discountCodeText,
  label: nonEmpty.max(200),
  labelAr: z.string().trim().min(1).max(200).optional(),
  kind: discountCodeKind,
  /** Basis points when `kind` is `percent` (1500 = 15 %), halalas when it is
   *  `fixed`. The server decides which, from `kind` — a client cannot set a
   *  halala figure on a percentage code. */
  value: z.number().int('a discount must be a whole number of basis points or halalas').min(1),
  /** The most this code may take off one document, whatever the value works
   *  out to. Omitted = no ceiling. */
  maxDiscountHalalas: halalas.nullable().optional(),
  /** A floor the document's subtotal must clear. Omitted = no floor. */
  minSubtotalHalalas: halalas.nullable().optional(),
  startsAt: isoDateTime.nullable().optional(),
  endsAt: isoDateTime.nullable().optional(),
  /** Total redemptions across the organization. Omitted = unlimited. */
  maxRedemptions: redemptions.nullable().optional(),
  /** Redemptions one customer may hold. Omitted = unlimited. */
  maxPerCustomer: redemptions.nullable().optional(),
  notes: z.string().max(1000).optional(),
}

function checkWindow(
  value: { startsAt?: string | null; endsAt?: string | null },
  ctx: z.RefinementCtx,
): void {
  if (value.startsAt && value.endsAt && Date.parse(value.endsAt) <= Date.parse(value.startsAt)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A discount code cannot end before it starts.',
      path: ['endsAt'],
    })
  }
}

function checkPercent(
  value: { kind?: string; value?: number },
  ctx: z.RefinementCtx,
): void {
  if (value.kind === 'percent' && typeof value.value === 'number' && value.value > PERCENT_MAX_BPS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A percentage discount cannot be more than 100 %.',
      path: ['value'],
    })
  }
}

/** `POST /discount-codes`. */
export const discountCodeCreate = z.object(discountCodeFields).superRefine((value, ctx) => {
  checkPercent(value, ctx)
  checkWindow(value, ctx)
})
export type DiscountCodeCreate = z.infer<typeof discountCodeCreate>

/** `PATCH /discount-codes/:id`. The **code itself is not editable**: it is on a
 *  poster, in a customer's screenshot, and in the redemption history. Changing
 *  the characters turns every one of those into a lie, so an edit may change
 *  what the code is worth and how long it runs, never what it is. Editing a
 *  value while redemptions exist is allowed — the cap has been consumed and the
 *  money already agreed — but the redeemed counter is not writable here. */
export const discountCodeUpdate = z
  .object({
    label: nonEmpty.max(200).optional(),
    labelAr: z.string().trim().min(1).max(200).nullable().optional(),
    kind: discountCodeKind.optional(),
    value: z.number().int().min(1).optional(),
    maxDiscountHalalas: halalas.nullable().optional(),
    minSubtotalHalalas: halalas.nullable().optional(),
    startsAt: isoDateTime.nullable().optional(),
    endsAt: isoDateTime.nullable().optional(),
    maxRedemptions: redemptions.nullable().optional(),
    maxPerCustomer: redemptions.nullable().optional(),
    /** Pausing stops new redemptions without touching what the code has already
     *  done to documents. */
    status: discountCodeStatus.optional(),
    notes: z.string().max(1000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change.')
  .superRefine((value, ctx) => {
    checkPercent(value, ctx)
    checkWindow(value, ctx)
  })
export type DiscountCodeUpdate = z.infer<typeof discountCodeUpdate>

/** `POST /discount-codes/validate` — what would this code do to a document
 *  worth this much? It answers without consuming anything: a cap is only spent
 *  when a code is actually applied. */
export const discountCodeValidateBody = z.object({
  code: discountCodeText,
  /** The document's subtotal before any discount — the same figure the totals
   *  were computed from, so the answer is the discount that will be stored. */
  subtotalHalalas: halalas,
  /** The customer the document belongs to, for the per-customer cap. Omitted
   *  for a walk-in, which no per-customer cap can count. */
  customerId: ulid.optional(),
})
export type DiscountCodeValidateBody = z.infer<typeof discountCodeValidateBody>

/** `POST /estimates/:id/apply-discount-code`, `POST /invoices/:id/apply-discount-code`.
 *  The customer is read from the document, never sent: a client that could name
 *  a different customer would be choosing which per-customer cap to spend. */
export const discountCodeApplyBody = z.object({ code: discountCodeText })
export type DiscountCodeApplyBody = z.infer<typeof discountCodeApplyBody>

/** A code as the catalogue screen and the estimate/invoice screens read it. */
export const discountCodeRow = appRow({
  id: z.string(),
  /** The code as it is typed, normalized. */
  code: z.string(),
  label: z.string(),
  labelAr: z.string().nullable(),
  kind: discountCodeKind,
  /** Basis points for `percent`, halalas for `fixed`. */
  value: z.number().int(),
  /** `value` rendered the way this kind is meant to be read: `"15 %"` or
   *  `"SAR 50"`, so a screen never has to know which unit a number is in. */
  valueLabel: z.string(),
  status: discountCodeStatus,
  maxDiscountHalalas: z.number().int().nullable(),
  minSubtotalHalalas: z.number().int().nullable(),
  startsAt: isoDateTime.nullable(),
  endsAt: isoDateTime.nullable(),
  maxRedemptions: z.number().int().nullable(),
  maxPerCustomer: z.number().int().nullable(),
  /** Live redemptions so far. Denormalised from the redemption rows by the
   *  insert guard, which owns it — see `drizzle/0088`. */
  redeemedCount: z.number().int().min(0),
  /** Null means no limit, which is not the same as zero left. */
  redemptionsRemaining: z.number().int().nullable(),
  notes: z.string().nullable(),
})
export type DiscountCodeRow = z.infer<typeof discountCodeRow>

/** One use of a code. Append-only in spirit: a redemption is released, never
 *  deleted, so "how many times was this used" stays answerable after a code is
 *  taken off a document. */
export const discountCodeRedemptionRow = appRow({
  id: z.string(),
  discountCodeId: z.string(),
  code: z.string(),
  customerId: z.string().nullable(),
  customerName: z.string().nullable(),
  /** Exactly one of these two: a redemption belongs to the document that
   *  carries the discount. */
  estimateId: z.string().nullable(),
  estimateCode: z.string().nullable(),
  invoiceId: z.string().nullable(),
  invoiceCode: z.string().nullable(),
  /** What this code took off, in halalas, at the moment it was applied. Stored
   *  rather than recomputed: a percentage re-evaluated against a later subtotal
   *  would rewrite history. */
  discountHalalas: z.number().int().min(0),
  redeemedAt: isoDateTime,
  releasedAt: isoDateTime.nullable(),
})
export type DiscountCodeRedemptionRow = z.infer<typeof discountCodeRedemptionRow>