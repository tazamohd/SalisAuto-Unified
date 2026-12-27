import { describe, expect, it } from 'vitest'
import { rules } from '../src'

const state = rules.technicianBoardState

describe('technicianBoardState', () => {
  it('puts a break above the job timer, and the timer above being clocked in', () => {
    expect(state({ shift: 'on_break', timer: 'running', onLeave: false })).toBe('on_break')
    expect(state({ shift: 'open', timer: 'running', onLeave: false })).toBe('working')
    expect(state({ shift: null, timer: 'running', onLeave: false })).toBe('working')
    expect(state({ shift: 'open', timer: 'paused', onLeave: false })).toBe('paused')
    expect(state({ shift: 'open', timer: null, onLeave: false })).toBe('available')
  })

  it('calls leave only when nobody clocked in', () => {
    expect(state({ shift: null, timer: null, onLeave: true })).toBe('on_leave')
    expect(state({ shift: 'open', timer: null, onLeave: true })).toBe('available')
    expect(state({ shift: null, timer: null, onLeave: false })).toBe('off')
  })
})

describe('lateMinutes', () => {
  const now = 1_000 * 60_000
  const before = (minutes: number) => now - minutes * 60_000

  it('counts from the earlier of the booked start and the promise', () => {
    expect(rules.lateMinutes(before(12), before(-60), now)).toBe(12)
    expect(rules.lateMinutes(before(12), before(40), now)).toBe(40)
  })

  it('is null with no due time, or none passed by a whole minute', () => {
    expect(rules.lateMinutes(null, null, now)).toBeNull()
    expect(rules.lateMinutes(before(-5), null, now)).toBeNull()
    expect(rules.lateMinutes(now - 59_000, null, now)).toBeNull()
  })
})
