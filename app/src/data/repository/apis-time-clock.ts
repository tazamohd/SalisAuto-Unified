/** BLK-013 pack T · the technician time clock's own API client.
 *
 *  Split out of `apis-blk013.ts` when CC-05 added the attendance evidence to
 *  the punch: that file had reached the 1000-line ceiling the UX ratchet
 *  enforces, and the time clock is the self-contained half of pack T. Nothing
 *  about the shapes changed in the move — `repository.ts` re-exports this
 *  module alongside the other one, so every existing import path still
 *  resolves.
 */
import type { TimeClockEntryRow } from './rows'
import { request } from './http'
import { API_URL } from './active'

/* ── BLK-013 pack T: time & attendance ── */

/** The org's attendance policy as the time-clock routes report it. `null` on
 *  the shift start or the standard day means lateness or overtime is not
 *  tracked, and a screen says "Not configured" rather than showing a zero. */
export interface TimeClockPolicy {
  timeZone: string
  weekStartsOn: number
  shiftStartMinute: number | null
  lateGraceMinutes: number
  standardDayMinutes: number | null
  paidBreaks: boolean
  maxShiftMinutes: number
  configured: boolean
}

/** `GET /time-clock/current` — the caller's live shift, if any, read with the
 *  server's own clock beside it so a running timer is anchored to it. */
export interface TimeClockCurrent {
  serverNow: string
  linked: boolean
  technician: { id: string; name: string } | null
  entry: TimeClockEntryRow | null
  needsCorrection: boolean
  policy: TimeClockPolicy
  /** The punching branch's attendance rules (CC-05). The two checks are
   *  switchable per garage and read independently; `geofenceConfigured` tells
   *  the screen whether a required location check can actually be evaluated,
   *  and the PDPL notice is the garage's own text, shown before any coordinate
   *  is read. The centre and radius themselves are deliberately absent: a
   *  technician does not need the fence's geometry to punch, and the server is
   *  the only thing that decides inside from outside. */
  attendance: {
    requireLocation: boolean
    requireBiometric: boolean
    geofenceConfigured: boolean
    pdplNoticeAr: string | null
    pdplNoticeEn: string | null
  }
}

export interface TimeClockSummaryDay {
  date: string
  technicianId: string
  technicianName: string
  shifts: number
  firstInAt: string
  lastOutAt: string | null
  workedMinutes: number
  breakMinutes: number
  openShift: boolean
  late: boolean | null
  overtimeMinutes: number | null
}

/** `GET /time-clock/summary` — attendance aggregated on the server (§A10), so a
 *  screen never sums the page of entries it happens to hold. Minutes only. */
export interface TimeClockSummary {
  from: string
  to: string
  timeZone: string
  weekStartsOn: number
  lateTracked: boolean
  overtimeTracked: boolean
  days: TimeClockSummaryDay[]
  weeks: { weekStart: string; technicianId: string; workedMinutes: number; overtimeMinutes: number | null }[]
  totals: {
    presentDays: number
    workedMinutes: number
    breakMinutes: number
    lateDays: number | null
    overtimeMinutes: number | null
    openShifts: number
    needsCorrection: number
  }
}

export interface TimeClockCorrectionInput {
  clockInAt?: string
  clockOutAt?: string
  breakMinutes?: number
  reason: string
}

/** The body of clock-in and clock-out (CC-05). Every field is optional here
 *  because what is *required* is the garage's decision, not the client's: the
 *  server refuses the punch when a switch is on and the matching evidence is
 *  missing. Break start and end stay note-only. No time is ever sent — the
 *  server stamps `now()`. */
export interface TimeClockPunchInput {
  note?: string
  location?: { latMicro: number; lngMicro: number; accuracyM: number }
  biometric?: { challengeId: string; response: Record<string, unknown> }
  outsideReason?: string
}

/** `POST /auth/biometric/punch-challenge` — a challenge bound to the signed-in
 *  caller and scoped to their own passkeys. */
export interface TimeClockPunchChallenge {
  challengeId: string
  options: {
    challenge: string
    rpId?: string
    timeout?: number
    userVerification?: string
    allowCredentials?: { id: string; type?: string; transports?: string[] }[]
  }
}

export interface TimeClockLocationApprovalInput {
  approved: boolean
  reason?: string
}

export interface TimeClockApi {
  current(): Promise<TimeClockCurrent>
  clockIn(input?: TimeClockPunchInput): Promise<TimeClockEntryRow>
  clockOut(input?: TimeClockPunchInput): Promise<TimeClockEntryRow>
  startBreak(): Promise<TimeClockEntryRow>
  endBreak(): Promise<TimeClockEntryRow>
  correct(id: string, input: TimeClockCorrectionInput, version?: number): Promise<TimeClockEntryRow>
  voidEntry(id: string, reason: string): Promise<TimeClockEntryRow>
  summary(q?: { from?: string; to?: string; technicianId?: string }): Promise<TimeClockSummary>
  policy(): Promise<TimeClockPolicy>
  /** The device-verification challenge for a punch. */
  punchChallenge(): Promise<TimeClockPunchChallenge>
  /** A supervisor's decision on an outside-the-fence punch. */
  locationApproval(
    id: string,
    input: TimeClockLocationApprovalInput,
    version?: number,
  ): Promise<TimeClockEntryRow>
}

export function createTimeClockApi(baseUrl: string): TimeClockApi {
  const root = baseUrl.replace(/\/$/, '')
  /* The punch bodies are `.strict()` server-side, so an undefined field is
   * dropped rather than sent as `null` — a `null` would be an unknown-key 400. */
  const punch = (input?: TimeClockPunchInput) =>
    JSON.stringify({
      ...(input?.note ? { note: input.note } : {}),
      ...(input?.location ? { location: input.location } : {}),
      ...(input?.biometric ? { biometric: input.biometric } : {}),
      ...(input?.outsideReason ? { outsideReason: input.outsideReason } : {}),
    })
  return {
    async current() {
      return request<TimeClockCurrent>(`${root}/time-clock/current`)
    },
    async clockIn(input) {
      return request<TimeClockEntryRow>(`${root}/time-clock/clock-in`, { method: 'POST', body: punch(input) })
    },
    async clockOut(input) {
      return request<TimeClockEntryRow>(`${root}/time-clock/clock-out`, { method: 'POST', body: punch(input) })
    },
    async punchChallenge() {
      return request<TimeClockPunchChallenge>(`${root}/auth/biometric/punch-challenge`, {
        method: 'POST',
        body: '{}',
      })
    },
    async locationApproval(id, input, version) {
      return request<TimeClockEntryRow>(
        `${root}/time-clock/entries/${encodeURIComponent(id)}/location-approval`,
        { method: 'POST', body: JSON.stringify(input), version },
      )
    },
    async startBreak() {
      return request<TimeClockEntryRow>(`${root}/time-clock/break/start`, { method: 'POST', body: '{}' })
    },
    async endBreak() {
      return request<TimeClockEntryRow>(`${root}/time-clock/break/end`, { method: 'POST', body: '{}' })
    },
    async correct(id, input, version) {
      return request<TimeClockEntryRow>(`${root}/time-clock/entries/${encodeURIComponent(id)}/correct`, {
        method: 'POST',
        body: JSON.stringify(input),
        version,
      })
    },
    async voidEntry(id, reason) {
      return request<TimeClockEntryRow>(`${root}/time-clock/entries/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async summary(q = {}) {
      const params = new URLSearchParams()
      for (const [key, value] of Object.entries(q)) if (value) params.set(key, value)
      return request<TimeClockSummary>(`${root}/time-clock/summary?${params.toString()}`)
    },
    async policy() {
      return request<TimeClockPolicy>(`${root}/time-clock/policy`)
    },
  }
}

/** The technician time clock (BLK-013), live only. Null on the fixtures and
 *  with no mock: an invented punch or an invented "hours today" is exactly the
 *  defect the gap state refused, and a demo Clock In that "worked" would be a
 *  false success. The clock screens show a read-only notice when this is null. */
export const timeClockApi: TimeClockApi | null = API_URL ? /* @__PURE__ */ createTimeClockApi(API_URL) : null
