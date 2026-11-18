import { describe, expect, it } from 'vitest'
import {
  addDays,
  buildGrid,
  draftShiftIds,
  onShiftCount,
  weekDays,
  weekStartOf,
  type GridShift,
} from '../src/screens/hr/roster-week'

const shift = (over: Partial<GridShift>): GridShift => ({
  id: 's1',
  employeeId: 'e1',
  employeeName: 'Saeed',
  roleLabel: null,
  workDate: '2026-10-24',
  startTime: '08:00',
  endTime: '16:00',
  overnight: false,
  published: true,
  ...over,
})

describe('roster week', () => {
  it('starts the week on the Saturday on or before the day', () => {
    // 2026-10-24 is a Saturday; the Friday after and a Wednesday inside map to it.
    expect(weekStartOf('2026-10-24')).toBe('2026-10-24')
    expect(weekStartOf('2026-10-30')).toBe('2026-10-24')
    expect(weekStartOf('2026-10-28')).toBe('2026-10-24')
    expect(weekStartOf('2026-10-23')).toBe('2026-10-17')
  })

  it('lists seven consecutive days and crosses month ends', () => {
    expect(weekDays('2026-10-29')).toEqual([
      '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04',
    ])
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('builds one row per scheduled employee, sorted by time within a day', () => {
    const days = weekDays('2026-10-24')
    const grid = buildGrid(
      [
        shift({ id: 'a', workDate: '2026-10-25', startTime: '13:00', endTime: '17:00' }),
        shift({ id: 'b', workDate: '2026-10-25', startTime: '08:00', endTime: '12:00' }),
        shift({ id: 'c', employeeId: 'e2', employeeName: 'Majed', workDate: '2026-10-24' }),
        shift({ id: 'd', workDate: '2026-11-30' }),
      ],
      days,
    )
    expect(grid.map((row) => row.name)).toEqual(['Majed', 'Saeed'])
    const saeed = grid[1]
    expect(saeed.cells[1].map((s) => s.startTime)).toEqual(['08:00', '13:00'])
    expect(saeed.cells[0]).toEqual([])
    // A shift outside the week is not drawn.
    expect(saeed.cells.flat()).toHaveLength(2)
    expect(onShiftCount(grid, 0)).toBe(1)
    expect(onShiftCount(grid, 1)).toBe(1)
  })

  it('returns no rows for an empty week rather than inventing employees', () => {
    expect(buildGrid([], weekDays('2026-10-24'))).toEqual([])
  })

  it('collects only drafts that have an id', () => {
    expect(
      draftShiftIds([
        shift({ id: 'a', published: false }),
        shift({ id: 'b', published: true }),
        shift({ id: undefined, published: false }),
      ]),
    ).toEqual(['a'])
  })
})
