import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { MAX_PAGE_SIZE, usePagedCollection, type RowOf } from '@/data/useCollection'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The week half of the Staff Scheduling screen — the ShiftRoster artboard
 *  (`project/workshop-flow/ShiftRoster{,.Mobile}.dc.html`).
 *
 *  A rota week runs Saturday to Friday, as the board draws it. The server
 *  filters `staffSchedules` by one `workDate` at a time (equality only), so a
 *  week is seven reads of that same filter — the day the old screen read, seven
 *  times — never a client-side guess at a date range.
 *
 *  Every cell is a shift that exists: a published one in the blue tint, a draft
 *  in the orange tint, nothing as a dash. The artboard's morning / evening /
 *  half-day / leave / rest colour classes are not drawn — a shift has no kind
 *  and the leave register is another collection — so the legend names only
 *  what a cell can truthfully be. */

export type Shift = RowOf<'staffSchedules'>

const DAYS_IN_WEEK = 7
/** `Date#getUTCDay()` of the day a rota week opens on: Saturday. */
const WEEK_OPENS_ON = 6

export function addDays(iso: string, days: number): string {
  const at = new Date(`${iso}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

/** The seven `YYYY-MM-DD` days of the rota week holding `iso`, Saturday first. */
export function weekOf(iso: string): string[] {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay()
  const start = addDays(iso, -((dow - WEEK_OPENS_ON + DAYS_IN_WEEK) % DAYS_IN_WEEK))
  return Array.from({ length: DAYS_IN_WEEK }, (_, index) => addDays(start, index))
}

const dayQuery = (workDate: string) => ({
  filter: { workDate },
  sort: 'startMinute:asc',
  pageSize: MAX_PAGE_SIZE,
})

/** The seven day reads of one rota week, in `days` order. Seven explicit calls:
 *  the number of hooks never varies. */
export function useWeekShifts(days: readonly string[]) {
  return [
    usePagedCollection('staffSchedules', dayQuery(days[0]!)),
    usePagedCollection('staffSchedules', dayQuery(days[1]!)),
    usePagedCollection('staffSchedules', dayQuery(days[2]!)),
    usePagedCollection('staffSchedules', dayQuery(days[3]!)),
    usePagedCollection('staffSchedules', dayQuery(days[4]!)),
    usePagedCollection('staffSchedules', dayQuery(days[5]!)),
    usePagedCollection('staffSchedules', dayQuery(days[6]!)),
  ] as const
}

interface RosterPerson {
  key: string
  name: string
  role: string | null
  /** Shifts by `YYYY-MM-DD`. */
  byDay: Map<string, Shift[]>
}

/** One row per employee who has at least one shift this week. */
export function peopleOf(week: readonly (readonly Shift[])[]): RosterPerson[] {
  const people = new Map<string, RosterPerson>()
  for (const shifts of week) {
    for (const shift of shifts) {
      const key = shift.employeeId || shift.employeeName
      const person = people.get(key) ?? { key, name: shift.employeeName, role: null, byDay: new Map() }
      person.role ??= shift.roleLabel
      person.byDay.set(shift.workDate, [...(person.byDay.get(shift.workDate) ?? []), shift])
      people.set(key, person)
    }
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name))
}

const weekday = (iso: string, language: 'en' | 'ar') =>
  formatDate(`${iso}T00:00:00Z`, language, { weekday: 'short', timeZone: 'UTC' })
const dayOfMonth = (iso: string, language: 'en' | 'ar') =>
  formatDate(`${iso}T00:00:00Z`, language, { day: 'numeric', timeZone: 'UTC' })

/** «24 Oct – 30 Oct» for the week's header line. */
export function weekRange(days: readonly string[], language: 'en' | 'ar'): string {
  const short = { day: 'numeric', month: 'short', timeZone: 'UTC' } as const
  return `${formatDate(`${days[0]}T00:00:00Z`, language, short)} – ${formatDate(`${days[6]}T00:00:00Z`, language, short)}`
}

/** The seven day buttons: one is the day the list below reads. */
export function DayStrip({
  days,
  selected,
  onPick,
  className,
}: {
  days: readonly string[]
  selected: string
  onPick: (day: string) => void
  className?: string
}) {
  const { language, t } = usePreferences()
  return (
    <div role="group" aria-label={t('Day of the week')} className={cn('grid grid-cols-7 gap-1', className)}>
      {days.map((day) => {
        const on = day === selected
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(day)}
            className={cn(
              'flex min-h-12 flex-col items-center justify-center gap-px rounded-lg border px-1 text-xs font-semibold',
              'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
              on ? 'border-salis-blue bg-salis-blue text-white' : 'border-border bg-card text-heading',
            )}
          >
            {weekday(day, language)}
            <span className="font-mono text-[11px] font-normal" dir="ltr">
              {dayOfMonth(day, language)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** The week as a technician-by-day grid (desktop). A cell never carries a
 *  colour on its own: the time is the text, the tint only says draft or
 *  published, and the legend below says which. */
export function RosterGrid({
  days,
  people,
  selected,
  onPick,
}: {
  days: readonly string[]
  people: readonly RosterPerson[]
  selected: string
  onPick: (day: string) => void
}) {
  const { language, t } = usePreferences()
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full min-w-[900px] border-separate border-spacing-1.5 p-2 text-sm">
        <caption className="sr-only">{t('Shifts this week')}</caption>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-1 text-start font-semibold text-heading">
              {t('Employee')}
            </th>
            {days.map((day) => (
              <th key={day} scope="col" className="p-0">
                <button
                  type="button"
                  aria-pressed={day === selected}
                  onClick={() => onPick(day)}
                  className={cn(
                    'flex min-h-12 w-full flex-col items-center justify-center rounded-lg border px-1.5 text-xs font-semibold',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    day === selected ? 'border-salis-blue bg-salis-blue text-white' : 'border-border bg-card text-heading',
                  )}
                >
                  {weekday(day, language)}
                  <span className="font-mono text-[11px] font-normal" dir="ltr">
                    {dayOfMonth(day, language)}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <tr key={person.key}>
              <th scope="row" className="px-2 py-1 text-start font-normal">
                <span className="block font-semibold text-heading">{person.name}</span>
                {person.role ? <span className="block text-xs text-muted">{person.role}</span> : null}
              </th>
              {days.map((day) => (
                <td key={day} className="p-0 align-top">
                  <ShiftCell shifts={person.byDay.get(day) ?? []} current={day === selected} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function ShiftCell({ shifts, current }: { shifts: readonly Shift[]; current: boolean }) {
  const { t } = usePreferences()
  if (shifts.length === 0) {
    return (
      <span
        className={cn(
          'flex min-h-11 items-center justify-center rounded-lg border border-border bg-inset text-xs text-muted',
          current && 'outline outline-2 outline-offset-1 outline-salis-navy',
        )}
      >
        <span aria-hidden="true">—</span>
        <span className="sr-only">{t('No shift')}</span>
      </span>
    )
  }
  return (
    <span className={cn('flex flex-col gap-1', current && 'rounded-lg outline outline-2 outline-offset-1 outline-salis-navy')}>
      {shifts.map((shift) => (
        <span
          key={shift._id ?? `${shift.startMinute}-${shift.endMinute}`}
          className={cn(
            'flex min-h-11 items-center justify-center rounded-lg px-1 font-mono text-xs font-semibold',
            shift.published ? 'bg-blue-tint text-blue-ink' : 'bg-orange-tint text-orange-ink',
          )}
          dir="ltr"
        >
          {shift.startTime}–{shift.endTime}
          {shift.overnight ? <span className="ms-1 text-[10px]">{t('+1 day')}</span> : null}
        </span>
      ))}
    </span>
  )
}

/** What a cell's tint means — only the two states a shift can be in. */
export function RosterLegend() {
  const { t } = usePreferences()
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3.5 rounded bg-blue-tint" />
        {t('Published')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3.5 rounded bg-orange-tint" />
        {t('Draft')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3.5 rounded border border-border bg-inset" />
        {t('No shift')}
      </span>
    </p>
  )
}
