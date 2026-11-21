/** The week arithmetic and grid shaping behind the shift rota board
 *  (`ShiftRoster.dc.html`). Pure, so it is testable without a screen.
 *
 *  The board's week runs Saturday to Friday, the Saudi working week as the
 *  design draws it. Days are `YYYY-MM-DD` strings throughout: they are the
 *  `workDate` the server stores and filters on, and parsing them through a
 *  local-time `Date` would shift them across midnight in some zones. */

export const WEEK_LENGTH = 7

/** Saturday is the first column of the board; `getUTCDay()` gives Sunday 0. */
const SATURDAY = 6

export function addDays(iso: string, days: number): string {
  const at = new Date(`${iso}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

/** The Saturday on or before `iso`. */
export function weekStartOf(iso: string): string {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay()
  return addDays(iso, -((dow - SATURDAY + WEEK_LENGTH) % WEEK_LENGTH))
}

export function weekDays(start: string): string[] {
  return Array.from({ length: WEEK_LENGTH }, (_, index) => addDays(start, index))
}

/** The fields of a shift the grid reads. */
export interface GridShift {
  id?: string
  employeeId: string
  employeeName: string
  roleLabel: string | null
  workDate: string
  startTime: string
  endTime: string
  overnight: boolean
  published: boolean
}

export interface GridRow {
  employeeId: string
  name: string
  role: string | null
  /** One entry per day of the week, in order; empty for a day off the rota. */
  cells: GridShift[][]
}

/** One row per employee who has a shift in the week, a cell per day.
 *  Employees with no shift that week are absent: the rota draws who is
 *  scheduled, and the directory is not this screen's to enumerate. */
export function buildGrid(shifts: readonly GridShift[], days: readonly string[]): GridRow[] {
  const indexOfDay = new Map(days.map((day, index) => [day, index]))
  const rows = new Map<string, GridRow>()
  for (const shift of shifts) {
    const column = indexOfDay.get(shift.workDate)
    if (column === undefined) continue
    let row = rows.get(shift.employeeId)
    if (!row) {
      row = {
        employeeId: shift.employeeId,
        name: shift.employeeName,
        role: shift.roleLabel,
        cells: days.map(() => []),
      }
      rows.set(shift.employeeId, row)
    }
    row.cells[column].push(shift)
  }
  const grid = [...rows.values()]
  for (const row of grid) {
    for (const cell of row.cells) cell.sort((a, b) => a.startTime.localeCompare(b.startTime))
  }
  return grid.sort((a, b) => a.name.localeCompare(b.name))
}

/** Drafts anywhere in the week — what "Publish rota" would publish. */
export function draftShiftIds(shifts: readonly GridShift[]): string[] {
  return shifts.filter((shift) => !shift.published && shift.id).map((shift) => shift.id as string)
}

/** Employees on shift on a day, for the board's coverage line. */
export function onShiftCount(grid: readonly GridRow[], dayIndex: number): number {
  return grid.filter((row) => row.cells[dayIndex]?.length > 0).length
}
