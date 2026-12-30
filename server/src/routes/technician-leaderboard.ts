/** Server-computed technician performance — GET /reports/technician-leaderboard
 *  (BLK-004, Technician Leaderboards).
 *
 *  The screen this feeds used to render ten invented technicians with invented
 *  job counts, ratings, "efficiency" percentages and revenue. Every one of those
 *  is an aggregate, so the only honest version of the screen is one where each
 *  figure is computed from records the workshop actually holds — and the money
 *  figure has to be computed here, in SQL over the whole tenant scope, because
 *  §5b forbids a client-side cross-record total and a browser summing the page
 *  of invoices it happens to hold would report one page's revenue as the year's.
 *
 *  What is computed, and from what:
 *   - `jobsAssigned` / `jobsCompleted` — `job_cards` grouped by
 *     `assigned_tech_id`. "Completed" is `status in ('completed','delivered')`:
 *     those are the two terminal working states of `jobStatus`
 *     (pending → in_progress → completed → delivered), and a car handed back to
 *     its owner is not an uncompleted job. The statuses counted are named in the
 *     response rather than left implicit.
 *   - `invoicedHalalas` — the invoices raised against those completed jobs
 *     (`invoices.job_card_id`), excluding `draft` and `cancelled`: a draft is
 *     not money anyone owes. This is the invoiced value of the work, not the
 *     technician's earnings or margin, and the screen says so.
 *   - `ratedJobs` / `avgRatingTenths` — `customer_feedback` joined to the
 *     technician's jobs through `job_card_id`. Tenths (a 4.6 average is 46), the
 *     `parts_network_members.rating_tenths` discipline: integer arithmetic, no
 *     float drift. Null when nobody has rated one of their jobs — an average
 *     over no ratings is undefined, not 0.0.
 *
 *  ─── CC-02: the five KPIs that were missing ─────────────────────────────
 *
 *  Efficiency used to be absent from this endpoint, and the comment here said
 *  why: "it would need estimated-versus-actual labour hours per job, and
 *  `job_cards` records neither". Both halves now exist — CC-01 (drizzle/0094)
 *  recorded the net timer minutes, CC-02 (drizzle/0106) the expected duration
 *  and the comeback link — so the figure is computed rather than refused.
 *
 *  Every division is `technicianKpis` in `@salis/contract/rules`, which states
 *  each formula beside it; this route's job is only to sum the inputs in SQL.
 *  The response echoes `formulas`, the same table the leaderboard screen's help
 *  text prints, so the API, the comment and the screen cannot drift into three
 *  definitions of "efficiency".
 *
 *  All five are attributed through `job_cards.assigned_tech_id`, exactly like
 *  the job counts and the invoiced value above — including the net minutes,
 *  which are the job's net clocked time rather than the technician's own
 *  timers. Mixing the two attributions (expected over jobs assigned to them,
 *  net over time they personally clocked) would divide one population by
 *  another and produce a ratio of nothing in particular.
 *
 *  Productivity and efficiency are **withheld** for a technician none of whose
 *  completed jobs carries an expected duration: the sum would be 0, and 0%
 *  productivity is a claim about the technician rather than about a missing
 *  expectation. A garage that has not started setting durations reads "—".
 *
 *  What is deliberately absent:
 *   - **A technician rating.** `technicians.rating` is a stored number nothing
 *     computes, and this endpoint does not read it. The rating here is the
 *     customer's rating of the *visit*, attributed to the technician the job was
 *     assigned to, with the count of rated jobs beside it so the reader can see
 *     what it is an average of.
 *   - **`rank`.** Rank is an ordering over these figures, so it is derived where
 *     the ordering is; nothing here or in the database stores one.
 *
 *  Gated on `hr:v`. This is a named-staff performance ranking, which is a
 *  narrower audience than the `technicians` roster: `technicians:v` is held by
 *  advisor, technician, qc and frontdesk, none of whom have a reason to see
 *  their colleagues ranked by revenue. `hr` already grants exactly the audience
 *  that does — owner, manager, accountant, hr (and the all-access `test`
 *  account) — so no cell in the matrix moves.
 *
 *  The rules (folding, KPI division, ordering) live in
 *  `modules/technician-leaderboard/technician-leaderboard.service.ts` and the
 *  queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as technicianLeaderboard from '../modules/technician-leaderboard/technician-leaderboard.service'
import type { RouteDeps } from './collections'

export function registerTechnicianLeaderboardRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/reports/technician-leaderboard', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'hr', 'v')

    return withTenant(deps.db, principal, (tx) => technicianLeaderboard.leaderboard(tx))
  })
}
