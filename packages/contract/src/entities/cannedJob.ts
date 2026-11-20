/** Canned Jobs — predefined service packages an advisor can drop onto an
 *  estimate instead of typing every line by hand (build-order item 5, after
 *  customer sign-off at delivery).
 *
 *  An estimate today is priced line by line, with no way to reuse a standard
 *  bundle — the same "30k Mile Service" gets retyped from scratch on every
 *  visit, at whatever price the advisor remembers or guesses. A canned job is
 *  a named, priced bundle of the same `estimateLine` shape estimates already
 *  use (`./estimate`'s `estimateLine`), so applying one to an estimate is a
 *  straight copy into `PATCH /estimates/:id`'s `lines` array — the same
 *  full-replace-and-recompute machinery `server/src/routes/estimates.ts`
 *  already runs, not a second pricing engine.
 *
 *  Reuses the `estimates` RBAC module rather than declaring a new one: the
 *  catalog is maintained by whoever can create/edit estimates (owner,
 *  manager, advisor), read by whoever can read an estimate, and — like
 *  `declinedJobs` — carries nothing a customer has any business browsing, so
 *  RLS denies the `self` scope outright rather than narrowing it. */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import { appRow } from './common'
import { estimateLine } from './estimate'
import { expectedMinutes, jobService } from './jobCard'

const cannedJobFields = z.object({
  name: nonEmpty.max(160),
  nameAr: z.string().max(160).optional(),
  category: z.string().max(64).optional(),
  description: z.string().max(2000).optional(),
  lines: z.array(estimateLine).min(1).max(50),
  /* ── CC-02: the standard job time ──────────────────────────────────────
   *
   * `service` is which job-card service this package is the garage's standard
   * bundle for, and `standardMinutes` is how long that work is expected to
   * take. Both optional: a canned job is a priced bundle first, and most
   * carry no standard time.
   *
   * Only one canned job per organization may state the standard time for a
   * given service — a partial unique index in drizzle/0106 enforces it, so
   * `GET /jobs/:id/expected-duration` resolves one number rather than picking
   * between two. Stating the minutes without the service is refused: a
   * standard time nothing can look up is a column nobody reads. */
  service: jobService.optional(),
  standardMinutes: expectedMinutes.optional(),
})

export const cannedJobCreate = cannedJobFields.refine(
  (input) => input.standardMinutes === undefined || input.service !== undefined,
  {
    message: 'A standard job time needs the service it is the standard for.',
    path: ['service'],
  },
)
export type CannedJobCreate = z.infer<typeof cannedJobCreate>

/** `active` is the only field the create body omits and update allows on its
 *  own — every canned job is born active, and retiring one is a deliberate
 *  edit, not a creation-time choice. (Derived from the bare field object:
 *  zod 4 removed `.innerType()`, and the refinement above never belonged on
 *  the update shape anyway — the writer re-checks the pair against the stored
 *  row.) */
export const cannedJobUpdate = cannedJobFields.partial().extend({
  /** Null clears the service or the standard time — a package that is no
   *  longer the garage's standard for a service gives up the claim rather
   *  than keeping a stale minute count. */
  service: jobService.nullable().optional(),
  standardMinutes: expectedMinutes.nullable().optional(),
  active: z.boolean().optional(),
  /** Offer (or withdraw) the package in the customer app's marketplace
   *  (BLK-013 wave 2, pack AG). Unpublished is the default: `r_self` on
   *  `canned_jobs` shows a customer only active, published packages. */
  customerVisible: z.boolean().optional(),
})
export type CannedJobUpdate = z.infer<typeof cannedJobUpdate>

export const cannedJobRow = appRow({
  name: nonEmpty,
  nameAr: z.string().nullable(),
  category: z.string().nullable(),
  description: z.string().nullable(),
  active: z.boolean(),
  customerVisible: z.boolean(),
  /** Sum of the lines' `qty × unitPriceHalalas` (`computeInvoiceTotals`'s
   *  `subtotalHalalas`) — the pre-tax list price. VAT is not this catalog's
   *  business; it is added once a copy of these lines lands on a real
   *  estimate. */
  priceHalalas: z.number().int().min(0),
  lineCount: z.number().int().min(0),
  /** CC-02: which job-card service this package is the standard bundle for,
   *  and the standard job time a job card's expected duration prefills from.
   *  Both null on a package that makes no such claim. */
  service: jobService.nullable(),
  standardMinutes: z.number().int().nullable(),
})
export type CannedJobRow = z.infer<typeof cannedJobRow>
