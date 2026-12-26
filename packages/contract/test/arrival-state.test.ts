import { describe, expect, it } from 'vitest'
import { arrivalStateOf } from '../src'

const now = new Date('2026-12-25T10:40:00Z')
const at = (iso: string) => new Date(iso)

describe('arrivalStateOf', () => {
  it.each([
    ['confirmed', false, '2026-12-25T12:00:00Z', 'expected'],
    ['awaiting', false, '2026-12-25T12:00:00Z', 'expected'],
    ['confirmed', false, '2026-12-25T10:30:00Z', 'late'],
    ['confirmed', false, '2026-12-25T10:40:00Z', 'late'],
    ['no-show', false, '2026-12-25T10:30:00Z', 'no_show'],
    ['completed', false, '2026-12-25T10:30:00Z', 'arrived'],
    ['confirmed', true, '2026-12-25T10:30:00Z', 'arrived'],
    ['cancelled', false, '2026-12-25T10:30:00Z', null],
  ] as const)('a %s booking (ticket: %s) at %s is %s', (status, ticketed, start, expected) => {
    expect(arrivalStateOf({ status, ticketed, startsAt: at(start) }, now)).toBe(expected)
  })
})
