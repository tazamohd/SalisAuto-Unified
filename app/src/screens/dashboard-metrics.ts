/** Pure helpers for the Dashboard's KPI row. Split out from Dashboard.tsx so
 *  the guard logic — the part a bad input can actually break — is unit
 *  testable without mounting the screen. */

import type { InvoiceSummary } from '@/data/repository'

/** The two ranges the revenue figure compares: this month so far, and the
 *  whole of last month, as inclusive calendar days.
 *
 *  It works on the workshop's calendar day (`workshopToday`), never on an
 *  instant. A local midnight read back in UTC is the day before in Riyadh, so
 *  "month to date" used to begin on the last day of the month before. */
export function revenueRanges(today: string): {
  thisMonth: { from: string; to: string }
  lastMonth: { from: string; to: string }
} {
  const [year, month] = today.split('-').map(Number) as [number, number]
  /* Both ends are built and read in UTC, so no time zone can move them. */
  const day = (monthIndex: number, dayOfMonth: number) =>
    new Date(Date.UTC(year, monthIndex, dayOfMonth)).toISOString().slice(0, 10)
  return {
    thisMonth: { from: day(month - 1, 1), to: today },
    lastMonth: { from: day(month - 2, 1), to: day(month - 1, 0) },
  }
}

/** What a dated period invoiced, net of the credit and debit notes issued in
 *  it. A server that does not send the period's notes gives the gross figure. */
export function netInvoiced(summary: InvoiceSummary): number {
  return summary.period?.netInvoicedHalalas ?? summary.invoicedHalalas
}

/** Percentage change from `previous` to `current`, or `null` when it cannot
 *  be stated honestly: either figure is missing/non-finite, or the base is
 *  zero or negative (a real division would be `Infinity`, `-Infinity` or
 *  `NaN`). The caller renders no badge rather than one of those strings —
 *  §32 (dashboards): never render `NaN%` or `Infinity%`. */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null
  const change = ((current - previous) / previous) * 100
  return Number.isFinite(change) ? change : null
}
