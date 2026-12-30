/** Workshop reports: the server-computed workshop analytics (F-029) — job
 *  counts, the QC pass rate, bay time, technician hours and the
 *  diagnostic-report total, every figure derived here from SQL aggregates so
 *  no client computes one from a page of rows.
 *
 *  Queries live in `workshop-reports.repository.ts`; the grant
 *  (`jobcards:v`) is checked by the route.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './workshop-reports.repository'

/** The driver returns bigint/numeric sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The whole report. `rateBps` is the configured VAT rate (§A37). Without
 *  `pricesVisible` the diagnostic totals are null: they are sums of selling
 *  prices, and over a single line the sum is the price. Without
 *  `estimatesVisible` the split of the estimate stage is null: it says how each
 *  card's estimate stands, which is the estimates module's to tell. */
export async function buildWorkshopReport(
  tx: Tx,
  rateBps: number,
  { pricesVisible, estimatesVisible }: { pricesVisible: boolean; estimatesVisible: boolean },
) {
  const jobTotals = await repo.countLiveJobs(tx)

  const byStatus = await repo.jobsByStatus(tx)
  const byStage = await repo.jobsByStage(tx)
  const atEstimate = estimatesVisible ? await repo.jobsAtEstimate(tx) : undefined
  const serviceMix = await repo.jobServiceMix(tx)

  /* QC pass rate from the audit trail. A move out of the qc stage is a
   * decision; landing in delivery is a pass, anything else (back to repair)
   * is a rework. */
  const qc = await repo.qcDecisions(tx)
  const decisions = num(qc?.decisions)
  const passes = num(qc?.passes)

  /* Bay time from the booked appointment durations. */
  const bay = await repo.bayTotals(tx)

  /* Technician hours, from the appointments grouped by the assigned
   * technician. Bay minutes → hours to one decimal, computed here so the
   * client renders a figure it never divided. */
  const techs = await repo.technicianBayTime(tx)

  /* The diagnostic-report subtotal, summed in SQL, then VAT at the
   * configured rate — integer halalas throughout (§5b, §A37). */
  const parts = await repo.diagPartsSubtotal(tx)
  const labour = await repo.diagLabourSubtotal(tx)
  const diagSubtotal = num(parts?.subtotal) + num(labour?.subtotal)
  const diagTax = Math.round((diagSubtotal * rateBps) / 10_000)

  return {
    jobs: {
      total: num(jobTotals?.total),
      byStatus: byStatus.map((r) => ({ status: r.key, count: num(r.count) })),
      byStage: byStage.map((r) => ({ stage: r.key, count: num(r.count) })),
      atEstimate: estimatesVisible
        ? {
            notSent: num(atEstimate?.not_sent),
            withCustomer: num(atEstimate?.with_customer),
            withShop: num(atEstimate?.with_shop),
          }
        : null,
      serviceMix: serviceMix.map((r) => ({ service: r.key, count: num(r.count) })),
    },
    qc: {
      decisions,
      passes,
      reworks: num(qc?.reworks),
      /* Null, not zero, when nothing has been through QC — a rate over no
       * decisions is undefined, and a fabricated 0% would read as failure. */
      passRatePct: decisions === 0 ? null : Math.round((passes / decisions) * 100),
    },
    bay: {
      appointments: num(bay?.appointments),
      totalBayMinutes: num(bay?.total_mins),
      averageBayMinutes: num(bay?.avg_mins),
    },
    technicians: techs.map((r) => ({
      technicianId: r.technician_id,
      name: r.name ?? '',
      appointments: num(r.appts),
      bayMinutes: num(r.mins),
      hours: Math.round((num(r.mins) / 60) * 10) / 10,
    })),
    diagnostics: {
      rateBps,
      subtotalHalalas: pricesVisible ? diagSubtotal : null,
      taxHalalas: pricesVisible ? diagTax : null,
      totalHalalas: pricesVisible ? diagSubtotal + diagTax : null,
    },
  }
}
