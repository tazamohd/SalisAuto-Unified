/** The payroll period (`YYYY-MM`) a moment falls in, by the organization's own
 *  calendar.
 *
 *  A period is a calendar month in the workshop's time zone, not in UTC. The
 *  difference only shows at a month boundary, and most painfully at a year
 *  end: a commission earned at 01:30 on 1 January in Riyadh is 22:30 on
 *  31 December in UTC, so `toISOString().slice(0, 7)` filed it under the
 *  previous December — the wrong month and the wrong year's payroll.
 *
 *  `Intl.DateTimeFormat` with `en-CA` gives ISO-ordered digits whatever the
 *  host locale; the month comes back as `01`–`12`, so the result always
 *  satisfies the contract's `payrollPeriod`. */
export function periodInZone(at: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(at)
  const year = parts.find((p) => p.type === 'year')?.value
  const month = parts.find((p) => p.type === 'month')?.value
  if (!year || !month) throw new Error(`could not resolve a period for ${at.toISOString()} in ${timeZone}`)
  return `${year}-${month}`
}
