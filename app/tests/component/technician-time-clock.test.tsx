import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { repository, RepositoryError, type Collection, type CollectionKey } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { TechnicianShell } from '@/components/shell/TechnicianShell'
import { renderWithProviders } from '../helpers/render'

/** Technician Time Clock — portal and app (BLK-013, pack T).
 *
 *  Both screens were honest gap states; they now read `GET /time-clock/current`,
 *  `GET /time-clock/summary` and the `timeClockEntries` collection. Pinned here,
 *  in both modes:
 *
 *   - demo (no API): no punch button at all, the read-only notice, the empty
 *     state, and no invented hours;
 *   - live: the status reflects `current()`, Clock Out calls the API, the hour
 *     tiles are the SERVER's totals even when they disagree with the visible
 *     rows (§A10), and an unconfigured overtime reads "Not configured", never
 *     `0:00`. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>

const live = vi.hoisted(() => ({ api: null as Api | null, timer: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get timeClockApi() {
      return live.api
    },
    get jobTimerApi() {
      return live.timer
    },
  }
})

/** Entries are arranged through the test-only `seedFixtureRows` side door —
 *  the fixture collection refuses every write, and this partial mock spreads
 *  the original module through, so the side door still reaches the real
 *  store. */
function seed(patch: Record<string, unknown>) {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).timeClockEntries,
    [patch],
  )
}

const POLICY = {
  timeZone: 'Asia/Riyadh',
  weekStartsOn: 0,
  shiftStartMinute: null,
  lateGraceMinutes: 0,
  standardDayMinutes: null,
  paidBreaks: false,
  maxShiftMinutes: 960,
  configured: false,
}

/** `GET /time-clock/current` always carries the branch's attendance rules
 *  (CC-05). Both checks off is the shipped default: a garage opts in to the
 *  geofence and the device biometric per branch, so this is what the screens
 *  see until a manager turns one on. */
const ATTENDANCE_OFF = {
  requireLocation: false,
  requireBiometric: false,
  geofenceConfigured: false,
  pdplNoticeAr: null,
  pdplNoticeEn: null,
}

const OPEN_ENTRY = {
  _id: '01TCOPENENTRY0000000000001',
  _version: 1,
  technicianId: '01TECH00000000000000000001',
  technicianName: 'Saeed Al-Zahrani',
  workDate: '2026-09-26',
  clockInAt: '2026-09-26T05:00:00.000Z',
  clockOutAt: null,
  onBreakSince: null,
  breakMinutes: 0,
  workedMinutes: null,
  status: 'open',
  note: '',
  corrected: false,
  correctedAt: null,
  correctionReason: null,
  originalClockInAt: null,
  originalClockOutAt: null,
}

function summary(worked: number, breaks: number) {
  return {
    from: '2026-09-20',
    to: '2026-09-26',
    timeZone: 'Asia/Riyadh',
    weekStartsOn: 0,
    lateTracked: false,
    overtimeTracked: false,
    days: [],
    weeks: [],
    totals: {
      presentDays: 5,
      workedMinutes: worked,
      breakMinutes: breaks,
      lateDays: null,
      overtimeMinutes: null,
      openShifts: 1,
      needsCorrection: 0,
    },
  }
}

function liveApi(overrides: Partial<Api> = {}): Api {
  return {
    current: async () => ({
      serverNow: '2026-09-26T07:30:00.000Z',
      linked: true,
      technician: { id: OPEN_ENTRY.technicianId, name: OPEN_ENTRY.technicianName },
      entry: OPEN_ENTRY,
      needsCorrection: false,
      policy: POLICY,
      attendance: ATTENDANCE_OFF,
    }),
    /* Today's call names a range; the week's does not. */
    summary: async (q?: unknown) =>
      q && (q as { from?: string }).from ? summary(150, 10) : summary(754, 40),
    clockIn: vi.fn(async () => OPEN_ENTRY),
    clockOut: vi.fn(async () => ({ ...OPEN_ENTRY, status: 'closed' })),
    startBreak: vi.fn(async () => ({ ...OPEN_ENTRY, status: 'on_break' })),
    endBreak: vi.fn(async () => OPEN_ENTRY),
    ...overrides,
  }
}

/** The fixture collection is module state shared by every test in the file;
 *  each test starts from the honest empty ledger a demo build has. */
function clear(): void {
  removeFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).timeClockEntries,
    () => true,
  )
}

beforeEach(() => {
  live.api = null
  clear()
})

const SCREENS = [
  ['TechnicianPortalTimeClock', () => import('@/screens/portals/technician/TechnicianPortalTimeClock')],
  ['TechnicianAppClock', () => import('@/screens/portals/technician/TechnicianAppClock')],
] as const

for (const [name, load] of SCREENS) {
  describe(name, () => {
    it('demo: offers no punch, says why, and invents no hours', async () => {
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { container } = renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Clocking in needs a live server')).toBeInTheDocument()
      expect(await screen.findByText('No time entries recorded')).toBeInTheDocument()
      for (const label of ['Clock In', 'Clock Out', 'Start Break', 'End Break']) {
        expect(screen.queryByRole('button', { name: new RegExp(label) })).not.toBeInTheDocument()
      }
      expect(container.textContent).not.toMatch(/\d+:\d{2}/)
      expect(container.textContent).not.toContain('Hours Today')
    })

    it('live: shows the open shift and clocks out through the API', async () => {
      const api = liveApi()
      live.api = api
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('On shift', { selector: 'p' })).toBeInTheDocument()
      const out = await screen.findByRole('button', { name: /Clock Out/ })
      fireEvent.click(out)
      await waitFor(() => expect(api.clockOut).toHaveBeenCalledTimes(1))
      expect(api.clockIn).not.toHaveBeenCalled()
    })

    it('live: a clock-out reads the job timer again, because the server stopped it', async () => {
      const current = vi.fn(async () => ({ serverNow: new Date().toISOString(), entry: null, activePause: null }))
      live.api = liveApi()
      live.timer = { current }
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(
        <TechnicianShell>
          <Screen />
        </TechnicianShell>,
        { role: 'technician' },
      )
      const out = await screen.findByRole('button', { name: /Clock Out/ })
      await waitFor(() => expect(current).toHaveBeenCalledTimes(1))
      fireEvent.click(out)
      await waitFor(() => expect(current).toHaveBeenCalledTimes(2))
    })

    it("live: the hour tiles are the server's totals, not a sum of the rows", async () => {
      /* One visible closed shift of 60 minutes; the server reports 12:34 for the
       * week. The tile must say 12:34. */
      seed({ ...OPEN_ENTRY, _id: undefined, status: 'closed', workedMinutes: 60, clockOutAt: '2026-09-25T06:00:00.000Z' })
      live.api = liveApi()
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('12:34')).toBeInTheDocument()
      expect(screen.getByText('2:30')).toBeInTheDocument()
      /* Overtime is untracked until the policy sets a standard day. */
      expect(screen.getByText('Not configured')).toBeInTheDocument()
    })

    it('live: tells an unlinked technician so, with no punch button', async () => {
      live.api = liveApi({
        current: async () => ({
          serverNow: '2026-09-26T07:30:00.000Z',
          linked: false,
          technician: null,
          entry: null,
          needsCorrection: false,
          policy: POLICY,
          attendance: ATTENDANCE_OFF,
        }),
      })
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Your account is not linked to a technician record')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Clock In/ })).not.toBeInTheDocument()
    })

    /* ── CC-05: location and device biometric at the punch ────────────── */

    it('live: shows no privacy notice while the garage requires neither check', async () => {
      live.api = liveApi()
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      await screen.findByText('On shift', { selector: 'p' })
      /* A PDPL notice about data we do not collect would be noise. */
      expect(screen.queryByText('Before you punch')).not.toBeInTheDocument()
    })

    it('live: states the PDPL limits before reading any location', async () => {
      live.api = liveApi({
        current: async () => ({
          serverNow: '2026-09-26T07:30:00.000Z',
          linked: true,
          technician: { id: OPEN_ENTRY.technicianId, name: OPEN_ENTRY.technicianName },
          entry: null,
          needsCorrection: false,
          policy: POLICY,
          attendance: { ...ATTENDANCE_OFF, requireLocation: true, geofenceConfigured: true },
        }),
      })
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Before you punch')).toBeInTheDocument()
      expect(
        screen.getByText(/read once, at the moment you punch/),
      ).toBeInTheDocument()
      expect(screen.getByText(/never tracked between punches/)).toBeInTheDocument()
    })

    it('live: says so when the garage requires a location but set no area', async () => {
      live.api = liveApi({
        current: async () => ({
          serverNow: '2026-09-26T07:30:00.000Z',
          linked: true,
          technician: { id: OPEN_ENTRY.technicianId, name: OPEN_ENTRY.technicianName },
          entry: null,
          needsCorrection: false,
          policy: POLICY,
          attendance: { ...ATTENDANCE_OFF, requireLocation: true, geofenceConfigured: false },
        }),
      })
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      /* An un-set fence is the manager's problem to fix, and the technician is
       * told whose problem it is rather than just being refused. */
      expect(
        await screen.findByText('This garage has no attendance area set yet. Ask a manager to set it before punching.'),
      ).toBeInTheDocument()
    })

    it('live: sends the punch-time fix, and shows the garage its own notice', async () => {
      const api = liveApi({
        current: async () => ({
          serverNow: '2026-09-26T07:30:00.000Z',
          linked: true,
          technician: { id: OPEN_ENTRY.technicianId, name: OPEN_ENTRY.technicianName },
          entry: null,
          needsCorrection: false,
          policy: POLICY,
          attendance: {
            requireLocation: true,
            requireBiometric: false,
            geofenceConfigured: true,
            pdplNoticeAr: null,
            pdplNoticeEn: 'Riyadh Central records where you punch.',
          },
        }),
      })
      live.api = api
      /* One fix, supplied by the device at the tap. */
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (ok: PositionCallback) =>
            ok({
              coords: { latitude: 24.7136, longitude: 46.6753, accuracy: 8 },
            } as unknown as GeolocationPosition),
        },
      })

      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      /* The garage's own wording replaces the built-in fallback. */
      expect(await screen.findByText('Riyadh Central records where you punch.')).toBeInTheDocument()

      fireEvent.click(await screen.findByRole('button', { name: /Clock In/ }))
      await waitFor(() => expect(api.clockIn).toHaveBeenCalledTimes(1))
      expect(api.clockIn).toHaveBeenCalledWith({
        location: { latMicro: 24_713_600, lngMicro: 46_675_300, accuracyM: 8 },
      })
    })

    it('live: asks for a reason when the server says the punch was outside', async () => {
      const api = liveApi({
        current: async () => ({
          serverNow: '2026-09-26T07:30:00.000Z',
          linked: true,
          technician: { id: OPEN_ENTRY.technicianId, name: OPEN_ENTRY.technicianName },
          entry: null,
          needsCorrection: false,
          policy: POLICY,
          attendance: { ...ATTENDANCE_OFF, requireLocation: true, geofenceConfigured: true },
        }),
        clockIn: vi.fn(async () => {
          throw new RepositoryError('rule_violated', 'A reason is required.', {
            field: 'outsideReason',
            status: 422,
          })
        }),
      })
      live.api = api
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (ok: PositionCallback) =>
            ok({ coords: { latitude: 24.0, longitude: 46.0, accuracy: 20 } } as unknown as GeolocationPosition),
        },
      })

      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      fireEvent.click(await screen.findByRole('button', { name: /Clock In/ }))

      /* The refusal becomes a question, not an error message. */
      expect(await screen.findByText('You are outside the workshop area')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Submit for approval/ })).toBeInTheDocument()
    })
  })
}

/** Section 2 — the portal Time Clock on a phone (390x844).
 *
 *  A technician opens this screen with gloves on to clock in or out. On a
 *  phone the punch controls therefore come first, directly under the compact
 *  header: before the hour tiles, before the ledger. On a desktop the reading
 *  order is the page's usual one — notices, then the shift, then the tiles. */
describe('TechnicianPortalTimeClock — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  async function mount() {
    const { TechnicianPortalTimeClock } = await import(
      '@/screens/portals/technician/TechnicianPortalTimeClock'
    )
    return renderWithProviders(<TechnicianPortalTimeClock />, { role: 'technician' })
  }

  /** True when `first` comes before `second` in document order. */
  const precedes = (first: Element, second: Element) =>
    (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

  it('puts the punch controls above the hour tiles', async () => {
    live.api = liveApi()
    setViewportWidth(390)
    await mount()

    const out = await screen.findByRole('button', { name: /Clock Out/ })
    const tile = await screen.findByText('Hours Today')
    expect(precedes(out, tile)).toBe(true)
    /* The compact card's controls are the 52px targets, not the 40px desktop ones. */
    expect(out.className).toMatch(/h-13/)
  })

  it('keeps the roomy desktop card on a wide viewport', async () => {
    live.api = liveApi()
    await mount()

    const out = await screen.findByRole('button', { name: /Clock Out/ })
    /* The wide card is not the compact one: standard controls, not 52px. */
    expect(out.className).not.toMatch(/h-13/)
    expect(screen.getByRole('heading', { name: 'Time Clock' })).toBeInTheDocument()
  })

  it('keeps the loading, empty and error states on a phone', async () => {
    setViewportWidth(390)
    await mount()
    /* No API: the honest notice and the empty ledger, no invented shift. */
    expect(await screen.findByText('Clocking in needs a live server')).toBeInTheDocument()
    expect(await screen.findByText('No time entries recorded')).toBeInTheDocument()

    live.api = liveApi({
      current: async () => {
        throw new RepositoryError('unavailable', 'The clock is unreachable.')
      },
    })
    const { container } = await mount()
    await waitFor(() => expect(container.textContent).toMatch(/Try again|Couldn/))
  })
})
