import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RepositoryError } from '@/data/repository'
import type { TimeClockCurrent } from '@/data/repository'

/** CC-05: the punch, with its attendance evidence.
 *
 *  The behaviour under test is the sequence, not the server's verdict (that
 *  has its own suite against a real database). Specifically:
 *
 *   - a garage with both checks off punches with an empty body, so turning the
 *     feature off really does leave the old punch untouched;
 *   - a required location is read once per punch and sent;
 *   - a 422 naming `outsideReason` is a question, not a failure — it opens the
 *     reason prompt rather than surfacing an error;
 *   - the retry reuses the same coordinate fix but takes a fresh biometric
 *     assertion, because a WebAuthn challenge is single-use;
 *   - evidence the device cannot supply stops the punch before it is sent.
 *
 *  Two modules are stubbed, both standing in for something jsdom has no real
 *  version of: `timeClockApi` is the HTTP boundary, and `punchAttendance` is
 *  the browser's Geolocation and WebAuthn APIs. The latter is our own code, so
 *  it is exercised for real in `src/lib/punchAttendance.test.ts` rather than
 *  trusted only through this stub.
 */

const clockIn = vi.fn()
const clockOut = vi.fn()
const startBreak = vi.fn()
const punchChallenge = vi.fn()

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    timeClockApi: {
      clockIn: (...args: unknown[]) => clockIn(...args),
      clockOut: (...args: unknown[]) => clockOut(...args),
      startBreak: (...args: unknown[]) => startBreak(...args),
      endBreak: vi.fn(),
      punchChallenge: (...args: unknown[]) => punchChallenge(...args),
    },
  }
})

const capturePunchLocation = vi.fn()
const requestPunchBiometric = vi.fn()

vi.mock('@/lib/punchAttendance', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/punchAttendance')>()
  return {
    ...actual,
    capturePunchLocation: () => capturePunchLocation(),
    requestPunchBiometric: (...args: unknown[]) => requestPunchBiometric(...args),
  }
})

const { usePunch } = await import('@/screens/portals/technician/usePunch')
const { PunchEvidenceError } = await import('@/lib/punchAttendance')

const FIX = { latMicro: 24_713_600, lngMicro: 46_675_300, accuracyM: 9 }

function current(attendance: Partial<TimeClockCurrent['attendance']>): TimeClockCurrent {
  return {
    serverNow: '2026-10-19T08:00:00.000Z',
    linked: true,
    technician: { id: 'tech', name: 'Tech' },
    entry: null,
    needsCorrection: false,
    policy: {} as TimeClockCurrent['policy'],
    attendance: {
      requireLocation: false,
      requireBiometric: false,
      geofenceConfigured: true,
      pdplNoticeAr: null,
      pdplNoticeEn: null,
      ...attendance,
    },
  }
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return createElement(QueryClientProvider, { client }, children)
}

const outsideRefusal = () =>
  new RepositoryError('rule_violated', 'A reason is required when punching outside the garage.', {
    field: 'outsideReason',
    status: 422,
  })

beforeEach(() => {
  clockIn.mockResolvedValue({})
  clockOut.mockResolvedValue({})
  startBreak.mockResolvedValue({})
  capturePunchLocation.mockResolvedValue(FIX)
  punchChallenge.mockResolvedValue({ challengeId: 'ch-1', options: { challenge: 'x' } })
  requestPunchBiometric.mockResolvedValue({ challengeId: 'ch-1', response: { id: 'cred' } })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('usePunch', () => {
  it('sends an empty punch when the garage requires neither check', async () => {
    const { result } = renderHook(() => usePunch(current({})), { wrapper })
    await act(async () => result.current.punch('in'))
    await waitFor(() => expect(clockIn).toHaveBeenCalled())
    expect(clockIn).toHaveBeenCalledWith({})
    expect(capturePunchLocation).not.toHaveBeenCalled()
    expect(punchChallenge).not.toHaveBeenCalled()
  })

  it('reads one fix and sends it when the garage requires location', async () => {
    const { result } = renderHook(() => usePunch(current({ requireLocation: true })), { wrapper })
    await act(async () => result.current.punch('in'))
    await waitFor(() => expect(clockIn).toHaveBeenCalled())
    expect(capturePunchLocation).toHaveBeenCalledTimes(1)
    expect(clockIn).toHaveBeenCalledWith({ location: FIX })
  })

  it('verifies the device when the garage requires biometric', async () => {
    const { result } = renderHook(() => usePunch(current({ requireBiometric: true })), { wrapper })
    await act(async () => result.current.punch('out'))
    await waitFor(() => expect(clockOut).toHaveBeenCalled())
    expect(clockOut).toHaveBeenCalledWith({ biometric: { challengeId: 'ch-1', response: { id: 'cred' } } })
  })

  it('carries no evidence on a break punch', async () => {
    const { result } = renderHook(
      () => usePunch(current({ requireLocation: true, requireBiometric: true })),
      { wrapper },
    )
    await act(async () => result.current.punch('break'))
    await waitFor(() => expect(startBreak).toHaveBeenCalled())
    expect(capturePunchLocation).not.toHaveBeenCalled()
    expect(requestPunchBiometric).not.toHaveBeenCalled()
  })

  it('opens the reason prompt instead of reporting an error when outside the fence', async () => {
    clockIn.mockRejectedValueOnce(outsideRefusal())
    const { result } = renderHook(() => usePunch(current({ requireLocation: true })), { wrapper })
    await act(async () => result.current.punch('in'))
    await waitFor(() => expect(result.current.outside).not.toBeNull())
    expect(result.current.outside?.action).toBe('in')
    /* The refusal is a question, so nothing is shown as a failure. */
    expect(result.current.error).toBeNull()
  })

  it('reuses the judged fix and re-verifies the device on the reason retry', async () => {
    clockIn.mockRejectedValueOnce(outsideRefusal())
    const { result } = renderHook(
      () => usePunch(current({ requireLocation: true, requireBiometric: true })),
      { wrapper },
    )
    await act(async () => result.current.punch('in'))
    await waitFor(() => expect(result.current.outside).not.toBeNull())

    await act(async () => result.current.confirmOutside('Roadside assistance call'))
    await waitFor(() => expect(clockIn).toHaveBeenCalledTimes(2))

    /* One reading, two attempts: the technician explains the position already
     * judged, rather than a second, possibly different one. */
    expect(capturePunchLocation).toHaveBeenCalledTimes(1)
    /* A WebAuthn challenge is single-use, so the device verifies again. */
    expect(requestPunchBiometric).toHaveBeenCalledTimes(2)
    expect(clockIn).toHaveBeenLastCalledWith({
      location: FIX,
      biometric: { challengeId: 'ch-1', response: { id: 'cred' } },
      outsideReason: 'Roadside assistance call',
    })
    expect(result.current.outside).toBeNull()
  })

  it('does not punch at all when the device refuses location permission', async () => {
    capturePunchLocation.mockRejectedValueOnce(new PunchEvidenceError('location_denied'))
    const { result } = renderHook(() => usePunch(current({ requireLocation: true })), { wrapper })
    await act(async () => result.current.punch('in'))
    await waitFor(() => expect(result.current.evidenceReason).toBe('location_denied'))
    expect(clockIn).not.toHaveBeenCalled()
  })

  it('does not punch at all when device verification fails', async () => {
    requestPunchBiometric.mockRejectedValueOnce(new PunchEvidenceError('biometric_failed'))
    const { result } = renderHook(() => usePunch(current({ requireBiometric: true })), { wrapper })
    await act(async () => result.current.punch('in'))
    await waitFor(() => expect(result.current.evidenceReason).toBe('biometric_failed'))
    expect(clockIn).not.toHaveBeenCalled()
  })

  it('reports a refusal that is not about the reason as an error', async () => {
    clockIn.mockRejectedValueOnce(
      new RepositoryError('rule_violated', 'Already clocked in.', { status: 409 }),
    )
    const { result } = renderHook(() => usePunch(current({})), { wrapper })
    await act(async () => result.current.punch('in'))
    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.outside).toBeNull()
  })
})
