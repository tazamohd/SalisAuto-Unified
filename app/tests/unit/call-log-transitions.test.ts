import { describe, expect, it } from 'vitest'
import {
  allowedCallLogStatuses,
  CALL_DIRECTIONS,
  CALL_DISPOSITIONS,
  CALL_LOG_STATUSES,
  CALL_LOG_STATUS_TRANSITIONS,
  formatDuration,
  localIsoDate,
} from '@/screens/call-center/call-log'
import * as contract from '../../../packages/contract/src/entities/call-log'

/** The call-log vocabulary the screens render, against the one the server
 *  enforces (BLK-013 pack R).
 *
 *  `app/src/screens/call-center/call-log.ts` transcribes
 *  `packages/contract/src/entities/call-log.ts`, because the contract package is
 *  not one of the app's dependencies. A transcribed lifecycle is only safe
 *  while something proves the two agree: this imports the contract module
 *  directly — the same object `checkTransition('callLog', …)` consults — and
 *  fails on any drift. If this file is deleted, the transcription must go with
 *  it. */
describe('call-log transcription parity', () => {
  it('has the same lifecycle table as the contract', () => {
    expect(CALL_LOG_STATUS_TRANSITIONS).toEqual(contract.CALL_LOG_STATUS_TRANSITIONS)
  })

  it('has the same enums as the contract', () => {
    expect([...CALL_LOG_STATUSES]).toEqual(contract.callLogStatus.options)
    expect([...CALL_DIRECTIONS]).toEqual(contract.callDirection.options)
    expect([...CALL_DISPOSITIONS]).toEqual(contract.callDisposition.options)
  })

  it('offers only the current status and its legal targets', () => {
    expect(allowedCallLogStatuses('logged')).toEqual(['logged', 'follow_up_required', 'resolved'])
    expect(allowedCallLogStatuses('follow_up_required')).toEqual(['follow_up_required', 'resolved'])
    /* Resolved is final: the select offers nothing to move to. */
    expect(allowedCallLogStatuses('resolved')).toEqual(['resolved'])
    /* An unknown stored status fails closed, as the server does. */
    expect(allowedCallLogStatuses('archived')).toEqual(['archived'])
  })
})

describe('call-log formatting', () => {
  it('formats a duration as m:ss, and an unknown one as a dash rather than 0:00', () => {
    expect(formatDuration(185)).toBe('3:05')
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(4500)).toBe('75:00')
    expect(formatDuration(null)).toBe('—')
    expect(formatDuration(undefined)).toBe('—')
  })

  it("reads today's date from the local calendar, not UTC", () => {
    /* 23:30 local on 3 March is 3 March wherever the test runs. */
    expect(localIsoDate(new Date(2031, 2, 3, 23, 30))).toBe('2031-03-03')
    expect(localIsoDate(new Date(2031, 0, 1, 0, 5))).toBe('2031-01-01')
  })
})
