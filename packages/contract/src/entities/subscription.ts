/** The plan catalogue, and a tenant's own upgrade/downgrade filings against its
 *  plan.
 *
 *  The catalogue used to be empty, and this file used to open by saying so.
 *  `saas_plans` (0088) shipped as a table with no rows because a price was a
 *  product fact nobody had stated; 0146 fills it with the four tiers derived in
 *  `docs/24_COMMERCIAL_FINANCIAL/PLAN_CATALOGUE.md`, and
 *  `saasPlan`/`saasPlanModule` below are its shape over the wire.
 *
 *  Two things the types have to express that a plain number cannot:
 *
 *  - **An absent price is not a free one.** `monthlyPriceHalalas` is nullable
 *    and `isQuoteOnly` says which kind of absence it is — a quoted tier
 *    (Custom) or one nobody has priced.
 *  - **An absent ceiling is not an unlimited one.** `limitBasis` says what a
 *    null `maxUsers`/`maxBranches` means: `unlimited` is the Enterprise tier
 *    both public pricing pages already publish, `negotiated` is Custom, and
 *    `unstated` is 0088's original "nobody said", which the legacy `starter`
 *    row keeps.
 *
 *  `modules` lists the `moduleId`s a tier includes, and is **descriptive**:
 *  nothing checks it before serving a route, where access is decided by
 *  `requirePermission(...)` against the RBAC matrix alone (PLAN_CATALOGUE.md
 *  §8.4). It describes the commercial offer so the pricing screen, the website
 *  and the plan-change request cannot disagree about what a tier contains.
 *
 *  `organizations.plan` remains the free string a tenant is "on", and
 *  `subscription_requests` records a request to move it to a different one: `fromPlan`/`toPlan` name the two strings,
 *  `direction` is the requester's own characterization of the move (there is
 *  no plan ranking to derive it from), and `reason` is free text. The server
 *  fills `fromPlan` from the organization's current plan; only `toPlan`,
 *  `direction` and `reason` come from the client.
 */
import { z } from 'zod'
import { moduleId } from '../rbac'
import { nonEmpty } from '../primitives'

/** What a null `maxUsers`/`maxBranches` means on a plan row (0146). */
export const saasPlanLimitBasis = z.enum(['included', 'unlimited', 'negotiated', 'unstated'])
export type SaasPlanLimitBasis = z.infer<typeof saasPlanLimitBasis>

/** One tier of the catalogue, as a screen reads it.
 *
 *  Money is minor units (halalas), as everywhere else here; `annualPriceHalalas`
 *  is the full twelve-month amount when a year is prepaid, not a monthly
 *  equivalent, so a screen showing "per month" divides it by twelve itself. */
export const saasPlan = z.object({
  id: nonEmpty.max(26),
  code: nonEmpty.max(40),
  name: nonEmpty.max(120),
  nameAr: z.string().max(120).nullable(),
  description: z.string().nullable(),
  descriptionAr: z.string().nullable(),
  maxUsers: z.number().int().positive().nullable(),
  maxBranches: z.number().int().positive().nullable(),
  limitBasis: saasPlanLimitBasis,
  monthlyPriceHalalas: z.number().int().nonnegative().nullable(),
  annualPriceHalalas: z.number().int().nonnegative().nullable(),
  isQuoteOnly: z.boolean(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  /** The `moduleId`s this tier includes, ascending. Descriptive, not enforced. */
  modules: z.array(moduleId),
})
export type SaasPlan = z.infer<typeof saasPlan>

/** One (plan, module) membership row. */
export const saasPlanModule = z.object({
  planId: nonEmpty.max(26),
  module: moduleId,
})
export type SaasPlanModule = z.infer<typeof saasPlanModule>

export const subscriptionRequestDirection = z.enum(['upgrade', 'downgrade'])
export type SubscriptionRequestDirection = z.infer<typeof subscriptionRequestDirection>

export const subscriptionRequestStatus = z.enum(['pending', 'approved', 'rejected'])
export type SubscriptionRequestStatus = z.infer<typeof subscriptionRequestStatus>

/** The subscription-request lifecycle (enforced by
 *  `checkTransition('subscriptionRequest', …)` in `rules/transitions.ts`).
 *
 *  A request is filed `pending` and decided once by the platform. No write
 *  path decides it today; the platform review endpoint, when it is built, must
 *  call `assertTransition('subscriptionRequest', …)` rather than re-derive
 *  this. Both decisions are final: a tenant who wants a different plan files a
 *  new request. */
export const SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS: Readonly<
  Record<SubscriptionRequestStatus, readonly SubscriptionRequestStatus[]>
> = {
  pending: ['approved', 'rejected'],
  approved: [],
  rejected: [],
}

export const subscriptionRequestCreate = z.object({
  toPlan: nonEmpty.max(40),
  direction: subscriptionRequestDirection,
  reason: z.string().max(2000).optional(),
})
export type SubscriptionRequestCreate = z.infer<typeof subscriptionRequestCreate>
