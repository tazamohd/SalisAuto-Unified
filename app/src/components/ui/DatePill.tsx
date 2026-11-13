import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import { formatDualDate } from '@/lib/format'

/** The day in both calendars, as the page header shows it (Main.dc.html):
 *  «السبت 13 جمادى الأولى 1448هـ» over `Sat 24 Oct 2026` (MASTER §9).
 *
 *  Without a `date` it shows today and turns over at midnight on its own, so a
 *  dashboard left open overnight does not greet the morning shift with
 *  yesterday. The Gregorian line is Latin and sits in `dir="ltr"` so the day
 *  number and the year do not reorder inside an RTL page. */
export function DatePill({ date, className }: { date?: Date | string | number; className?: string }) {
  const today = useToday(date === undefined)
  const pair = formatDualDate(date ?? today)
  if (!pair) return null
  return (
    <span
      className={cn(
        'inline-flex flex-col items-start gap-0.5 rounded-md border border-border bg-card px-4 py-2',
        className
      )}
    >
      <span lang="ar" className="text-sm font-semibold text-body">
        {pair.hijri}
      </span>
      <span lang="en" dir="ltr" className="text-xs text-muted">
        {pair.gregorian}
      </span>
    </span>
  )
}

/** The current day, re-read just after each local midnight. */
function useToday(active: boolean): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!active) return
    const next = new Date(now)
    next.setHours(24, 0, 5, 0)
    const id = window.setTimeout(() => setNow(new Date()), next.getTime() - now.getTime())
    return () => window.clearTimeout(id)
  }, [active, now])
  return now
}
