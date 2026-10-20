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
 *  recorded the net timer minutes, CC-02 (drizzle/0104) the expected duration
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
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  customerFeedback,
  employees,
  invoices,
  jobCards,
  jobTimeEntries,
  staffSchedules,
  technicians,
  timeClockEntries,
} from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { KPI_FORMULAS, technicianKpis } from '@salis/contract/rules'
import type { RouteDeps } from './collections'

/** The job statuses that count as work the technician finished. Named in the
 *  response so the screen states the rule rather than implying one. */
const COMPLETED_STATUSES = ['completed', 'delivered'] as const

/** Invoice statuses that are not money owed: a draft has not been issued and a
 *  cancelled invoice has been withdrawn. Everything else counts. */
const EXCLUDED_INVOICE_STATUSES = ['draft', 'cancelled'] as const

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint/numeric sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export function registerTechnicianLeaderboardRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/reports/technician-leaderboard', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'hr', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const roster = await rows<{ id: string; name: string; specialty: string | null }>(
        tx,
        sql`select ${technicians.id} as id, ${technicians.name} as name, ${technicians.specialty} as specialty
            from ${technicians}
            where ${technicians.deletedAt} is null
            order by ${technicians.name}`,
      )

      /* Job counts per technician. `filter` rather than a second query so the
       * assigned and completed counts are over exactly the same rows. */
      const jobs = await rows<{
        technician_id: string
        assigned: number
        completed: number
        expected_minutes: number | string
        jobs_with_expected: number
      }>(
        tx,
        sql`
          select
            ${jobCards.assignedTechId}                                   as technician_id,
            count(*)::int                                                as assigned,
            count(*) filter (where ${jobCards.status} in ('completed', 'delivered'))::int as completed,
            /* CC-02: the expected duration, summed over the completed jobs
             * only — the same rows the net minutes below are summed over, so
             * the efficiency ratio has one population and not two. */
            coalesce(sum(${jobCards.expectedMinutes}) filter (
              where ${jobCards.status} in ('completed', 'delivered')
            ), 0)::bigint                                                as expected_minutes,
            count(*) filter (
              where ${jobCards.status} in ('completed', 'delivered')
                and ${jobCards.expectedMinutes} is not null
            )::int                                                       as jobs_with_expected
          from ${jobCards}
          where ${jobCards.deletedAt} is null and ${jobCards.assignedTechId} is not null
          group by ${jobCards.assignedTechId}
        `,
      )

      /* CC-01 net minutes on those completed jobs: floored whole clocked
       * minutes less the summed minutes of the `auto` and `approved` pauses,
       * which is the column `job-timer.ts` writes at stop (a pending or
       * rejected pause is working time and is not in that sum).
       *
       * Only stopped timers with a recorded net count. `net_minutes` is NULL
       * until the timer stops, and reading NULL as 0 would understate the
       * denominator and so overstate efficiency — the one direction this
       * figure must never be wrong in, since it flatters the technician.
       * Summed per assigned technician through the job card, the board's one
       * attribution. */
      const timers = await rows<{ technician_id: string; net_minutes: number | string }>(
        tx,
        sql`
          select
            ${jobCards.assignedTechId}                                   as technician_id,
            coalesce(sum(${jobTimeEntries.netMinutes}), 0)::bigint       as net_minutes
          from ${jobTimeEntries}
          join ${jobCards}
            on ${jobCards.id} = ${jobTimeEntries.jobCardId} and ${jobCards.orgId} = ${jobTimeEntries.orgId}
          where ${jobTimeEntries.deletedAt} is null
            and ${jobCards.deletedAt} is null
            and ${jobCards.assignedTechId} is not null
            and ${jobCards.status} in ('completed', 'delivered')
            and ${jobTimeEntries.status} = 'stopped'
            and ${jobTimeEntries.netMinutes} is not null
          group by ${jobCards.assignedTechId}
        `,
      )

      /* Attendance clocked at the punch ledger (0039). `worked_minutes` is
       * already net of breaks and is null while a shift is open, so an open
       * shift contributes nothing rather than a partial figure that changes
       * every time the report is run. */
      const attendance = await rows<{ technician_id: string; attended_minutes: number | string }>(
        tx,
        sql`
          select
            ${timeClockEntries.technicianId}                             as technician_id,
            coalesce(sum(${timeClockEntries.workedMinutes}), 0)::bigint  as attended_minutes
          from ${timeClockEntries}
          where ${timeClockEntries.deletedAt} is null
            and ${timeClockEntries.workedMinutes} is not null
          group by ${timeClockEntries.technicianId}
        `,
      )

      /* The rostered minutes attendance is measured against: published shifts
       * only — a draft shift is not a commitment anyone can be held to, and
       * `staff_schedules`' own `r_published` policy hides drafts from the
       * narrow scopes for the same reason.
       *
       * `staff_schedules` rosters an *employee*, and this board ranks
       * *technicians*: the two are joined through the user account they share
       * (`employees.user_id` = `technicians.user_id`). A technician with no
       * employee row, or an employee with no login, therefore has no rostered
       * minutes and reads "—" for attendance — which is the truth about the
       * records, not a zero. */
      const rostered = await rows<{ technician_id: string; scheduled_minutes: number | string }>(
        tx,
        sql`
          select
            ${technicians.id}                                            as technician_id,
            coalesce(sum(${staffSchedules.endMinute} - ${staffSchedules.startMinute}), 0)::bigint as scheduled_minutes
          from ${staffSchedules}
          join ${employees}
            on ${employees.id} = ${staffSchedules.employeeId} and ${employees.orgId} = ${staffSchedules.orgId}
          join ${technicians}
            on ${technicians.userId} = ${employees.userId} and ${technicians.orgId} = ${employees.orgId}
          where ${staffSchedules.deletedAt} is null
            and ${employees.deletedAt} is null
            and ${technicians.deletedAt} is null
            and ${staffSchedules.published} = true
            and ${employees.userId} is not null
          group by ${technicians.id}
        `,
      )

      /* Comebacks, in two steps rather than a self-join.
       *
       * First: how many comebacks point at each original job card. The partial
       * index `job_cards_redoes_idx` covers exactly this, and almost no job
       * card is a comeback, so the result is small.
       *
       * Then: which technician those originals belong to, looked up by id — so
       * the second query is bounded by the number of comebacks rather than by
       * the whole completed history. Only completed originals count, keeping
       * the rework numerator over the same rows as its denominator. */
      const comebacks = await rows<{ original_id: string; comebacks: number }>(
        tx,
        sql`
          select
            ${jobCards.redoesJobCardId}                                  as original_id,
            count(*)::int                                                as comebacks
          from ${jobCards}
          where ${jobCards.deletedAt} is null and ${jobCards.redoesJobCardId} is not null
          group by ${jobCards.redoesJobCardId}
        `,
      )
      const originalIds = comebacks.map((row) => row.original_id)
      const originals = originalIds.length
        ? await rows<{ id: string; technician_id: string }>(
            tx,
            sql`
              select ${jobCards.id} as id, ${jobCards.assignedTechId} as technician_id
              from ${jobCards}
              where ${jobCards.deletedAt} is null
                and ${jobCards.assignedTechId} is not null
                and ${jobCards.status} in ('completed', 'delivered')
                and ${jobCards.id} in (${sql.join(
                  originalIds.map((id) => sql`${id}`),
                  sql`, `,
                )})
            `,
          )
        : []

      /* Invoiced value of the completed jobs. Joined invoice → job card, so an
       * invoice with no job behind it (a parts sale, a fee) belongs to nobody
       * here and is not spread over the roster. The value is net of issued
       * credit notes (`total − credited_halalas`, S3-T4): revenue a credit note
       * reversed is not revenue the technician earned, and a fully credited
       * invoice therefore contributes 0 while still counting as an invoice. */
      const money = await rows<{ technician_id: string; invoices: number; total: number }>(
        tx,
        sql`
          select
            ${jobCards.assignedTechId}                                   as technician_id,
            count(*)::int                                                as invoices,
            coalesce(sum(${invoices.totalHalalas} - ${invoices.creditedHalalas}), 0)::bigint as total
          from ${invoices}
          join ${jobCards}
            on ${jobCards.id} = ${invoices.jobCardId} and ${jobCards.orgId} = ${invoices.orgId}
          where ${invoices.deletedAt} is null
            and ${jobCards.deletedAt} is null
            and ${jobCards.assignedTechId} is not null
            and ${jobCards.status} in ('completed', 'delivered')
            and ${invoices.status} not in ('draft', 'cancelled')
          group by ${jobCards.assignedTechId}
        `,
      )

      /* Customer feedback on their jobs. Summed as integers and divided into
       * tenths below — never averaged in floating point. */
      const ratings = await rows<{ technician_id: string; rated: number; rating_sum: number }>(
        tx,
        sql`
          select
            ${jobCards.assignedTechId}                                   as technician_id,
            count(*)::int                                                as rated,
            coalesce(sum(${customerFeedback.rating}), 0)::bigint         as rating_sum
          from ${customerFeedback}
          join ${jobCards}
            on ${jobCards.id} = ${customerFeedback.jobCardId} and ${jobCards.orgId} = ${customerFeedback.orgId}
          where ${customerFeedback.deletedAt} is null
            and ${jobCards.deletedAt} is null
            and ${jobCards.assignedTechId} is not null
          group by ${jobCards.assignedTechId}
        `,
      )

      const jobsBy = new Map(jobs.map((r) => [r.technician_id, r]))
      const moneyBy = new Map(money.map((r) => [r.technician_id, r]))
      const ratingsBy = new Map(ratings.map((r) => [r.technician_id, r]))
      const timersBy = new Map(timers.map((r) => [r.technician_id, r]))
      const attendanceBy = new Map(attendance.map((r) => [r.technician_id, r]))
      const rosteredBy = new Map(rostered.map((r) => [r.technician_id, r]))

      /* The comeback counts folded onto the technician of each original job:
       * `comebackJobs` counts comebacks (a job redone twice contributes two),
       * `jobsWithComeback` counts the jobs that came back at all (that job
       * contributes one). Rework divides by the first, quality by the second —
       * see the formulas in `rules/technician-kpis.ts` for why they are not
       * complements of each other. */
      const techOfOriginal = new Map(originals.map((r) => [r.id, r.technician_id]))
      const comebackJobsBy = new Map<string, number>()
      const jobsWithComebackBy = new Map<string, number>()
      for (const row of comebacks) {
        const techId = techOfOriginal.get(row.original_id)
        if (!techId) continue
        comebackJobsBy.set(techId, (comebackJobsBy.get(techId) ?? 0) + num(row.comebacks))
        jobsWithComebackBy.set(techId, (jobsWithComebackBy.get(techId) ?? 0) + 1)
      }

      const leaderboard = roster.map((tech) => {
        const job = jobsBy.get(tech.id)
        const invoiced = moneyBy.get(tech.id)
        const rating = ratingsBy.get(tech.id)
        const rated = num(rating?.rated)
        const completed = num(job?.completed)
        const expectedMinutes = num(job?.expected_minutes)
        const netMinutes = num(timersBy.get(tech.id)?.net_minutes)
        const attendedMinutes = num(attendanceBy.get(tech.id)?.attended_minutes)
        const scheduledMinutes = num(rosteredBy.get(tech.id)?.scheduled_minutes)
        const comebackJobs = comebackJobsBy.get(tech.id) ?? 0
        const jobsWithComeback = jobsWithComebackBy.get(tech.id) ?? 0

        /* One call, so every ratio on this row is divided by the module that
         * documents it — never by arithmetic written again here. */
        const kpis = technicianKpis({
          completedJobs: completed,
          expectedMinutes,
          jobsWithExpected: num(job?.jobs_with_expected),
          netMinutes,
          attendedMinutes,
          scheduledMinutes,
          comebackJobs,
          jobsWithComeback,
          ratingSum: num(rating?.rating_sum),
          ratedJobs: rated,
        })

        return {
          technicianId: tech.id,
          name: tech.name,
          specialty: tech.specialty,
          jobsAssigned: num(job?.assigned),
          jobsCompleted: completed,
          invoiceCount: num(invoiced?.invoices),
          invoicedHalalas: num(invoiced?.total),
          ratedJobs: rated,
          /* CC-02: the inputs are reported beside the ratios they produced, so
           * a reader can check the division rather than trust it. */
          expectedMinutes,
          jobsWithExpected: num(job?.jobs_with_expected),
          netMinutes,
          attendedMinutes,
          scheduledMinutes,
          comebackJobs,
          jobsWithComeback,
          productivityBps: kpis.productivityBps,
          efficiencyBps: kpis.efficiencyBps,
          reworkBps: kpis.reworkBps,
          qualityBps: kpis.qualityBps,
          attendanceBps: kpis.attendanceBps,
          /* Null, not zero: nobody has rated one of these jobs. */
          avgRatingTenths: kpis.avgRatingTenths,
        }
      })

      /* Ordered by the one metric the leaderboard ranks on, then by name so the
       * order is total and stable. Not by the invoiced value as a tie-break:
       * money is absent in a build with no API, and a ranking that reorders
       * itself depending on connectivity is two different rankings. The rank
       * itself is not in the payload — it *is* this ordering, and the reader
       * derives it. */
      leaderboard.sort(
        (a, b) => b.jobsCompleted - a.jobsCompleted || a.name.localeCompare(b.name),
      )

      const [totals] = await rows<{ job_cards: number; assigned: number; completed: number }>(
        tx,
        sql`
          select
            count(*)::int                                                as job_cards,
            count(*) filter (where ${jobCards.assignedTechId} is not null)::int as assigned,
            count(*) filter (where ${jobCards.status} in ('completed', 'delivered'))::int as completed
          from ${jobCards}
          where ${jobCards.deletedAt} is null
        `,
      )

      return {
        /* What the ordering above is by, stated rather than implied. */
        rankedBy: 'jobsCompleted',
        completedStatuses: [...COMPLETED_STATUSES],
        excludedInvoiceStatuses: [...EXCLUDED_INVOICE_STATUSES],
        /* CC-02: every formula the five KPI columns were divided by, from the
         * one module that defines them. The leaderboard screen prints this
         * table as its help text rather than describing the arithmetic in
         * prose that could drift from it. */
        formulas: KPI_FORMULAS.map((formula) => ({ ...formula })),
        /* How much was counted, so a figure is never read as covering more
         * than it does. */
        counted: {
          technicians: roster.length,
          jobCards: num(totals?.job_cards),
          assignedJobCards: num(totals?.assigned),
          completedJobCards: num(totals?.completed),
          ratedJobCards: ratings.reduce((sum, r) => sum + num(r.rated), 0),
          invoices: money.reduce((sum, r) => sum + num(r.invoices), 0),
          /* How many comeback links exist at all, so a board of empty rework
           * columns reads as "nothing was recorded" and not as "no work came
           * back". The two are very different claims. */
          comebackLinks: comebacks.reduce((sum, r) => sum + num(r.comebacks), 0),
          jobCardsWithExpected: jobs.reduce((sum, r) => sum + num(r.jobs_with_expected), 0),
        },
        rows: leaderboard,
      }
    })
  })
}
