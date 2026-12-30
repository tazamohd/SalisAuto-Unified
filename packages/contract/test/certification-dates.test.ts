import { describe, expect, it } from 'vitest'
import { addMonthsToDay } from '../src/rules/certification'

describe('addMonthsToDay', () => {
  it.each([
    ['0050-01-31', 1, '0050-02-28'],
    ['0099-12-15', 2, '0100-02-15'],
    ['2024-01-31', 1, '2024-02-29'],
  ])('adds months to %s without moving the century', (day, months, expected) => {
    expect(addMonthsToDay(day, months)).toBe(expected)
  })
})
