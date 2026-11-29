/** Today on the workshop's calendar — Asia/Riyadh, UTC+3, no daylight saving.
 *
 *  Six screens defaulted a date field with `new Date().toISOString().slice(0, 10)`
 *  (or `getUTCFullYear()`), which is the **UTC** calendar date: between midnight
 *  and 03:00 in Riyadh it is still yesterday, so an accountant posting a journal
 *  entry at 00:30 on the 23rd saw the 22nd pre-filled. The server already bounds
 *  payment dates by Riyadh's today (`riyadhToday` in `routes/payables.ts`), so a
 *  UTC default in that window is not only wrong but *refused* — "a payment
 *  cannot be dated in the future" the moment the real date is typed over it.
 *
 *  `en-CA` prints `YYYY-MM-DD`, the wire format every date field uses.
 *  `AccountsPayable.tsx` established the pattern; this is the shared home.
 *  `now` is injectable so tests pin the midnight boundary without a wall clock. */
const RIYADH_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Riyadh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Today's Riyadh calendar date, `YYYY-MM-DD`. */
export function riyadhToday(now: Date = new Date()): string {
  return RIYADH_DAY.format(now)
}

/** The current Riyadh calendar year, for period pickers. */
export function riyadhYear(now: Date = new Date()): number {
  return Number(riyadhToday(now).slice(0, 4))
}

/** The Riyadh calendar date `days` from today, for default payment terms.
 *  Adding whole days to the instant is exact: Riyadh has no daylight saving,
 *  so every day is 24 hours. */
export function riyadhDateInDays(days: number, now: Date = new Date()): string {
  return riyadhToday(new Date(now.getTime() + days * 86_400_000))
}
