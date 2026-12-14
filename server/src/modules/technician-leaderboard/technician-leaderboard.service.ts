/** Technician leaderboard (BLK-004, CC-02): folds the per-technician
 *  aggregates into one ranked row per technician, divides every KPI through
 *  `technicianKpis` in `@salis/contract/rules`, and states what was counted.
 *
 *  The queries live in `technician-leaderboard.repository.ts`; the `hr:v`
 *  grant is checked by the route. Read-only, so nothing here is audited.
 */
import { KPI_FORMULAS, technicianKpis } from '@salis/contract/rules'
import type { Tx } from '../../db/tenant'
import * as repo from './technician-leaderboard.repository'

/** The job statuses that count as work the technician finished. Named in the
 *  response so the screen states the rule rather than implying one. */
const COMPLETED_STATUSES = ['completed', 'delivered'] as const

/** Invoice statuses that are not money owed: a draft has not been issued and a
 *  cancelled invoice has been withdrawn. Everything else counts. */
const EXCLUDED_INVOICE_STATUSES = ['draft', 'cancelled'] as const

/** The driver returns bigint/numeric sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** GET /reports/technician-leaderboard: the whole board, in one transaction. */
export async function leaderboard(tx: Tx) {
  const roster = await repo.roster(tx)
  const jobs = await repo.jobCounts(tx)
  const timers = await repo.timerMinutes(tx)
  const attendance = await repo.attendedMinutes(tx)
  const rostered = await repo.rosteredMinutes(tx)
  const comebacks = await repo.comebacksByOriginal(tx)
  const originalIds = comebacks.map((row) => row.original_id)
  const originals = originalIds.length ? await repo.completedOriginals(tx, originalIds) : []
  const money = await repo.invoicedValue(tx)
  const ratings = await repo.feedbackRatings(tx)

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

  const board = roster.map((tech) => {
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
  board.sort((a, b) => b.jobsCompleted - a.jobsCompleted || a.name.localeCompare(b.name))

  const totals = await repo.jobCardTotals(tx)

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
    rows: board,
  }
}
