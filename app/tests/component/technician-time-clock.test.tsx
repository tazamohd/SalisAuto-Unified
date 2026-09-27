import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { repository, type CollectionKey } from '@/data/repository'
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

const live = vi.hoisted(() => ({ api: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get timeClockApi() {
      return live.api
    },
  }
})

async function seed(patch: Record<string, unknown>): Promise<void> {
  await (
    repository as unknown as Record<CollectionKey, { create: (input: unknown) => Promise<unknown> }>
  ).timeClockEntries.create(patch)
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
async function clear(): Promise<void> {
  const entries = (
    repository as unknown as Record<
      CollectionKey,
      { list: () => Promise<{ rows: { _id: string }[] }>; delete: (id: string) => Promise<void> }
    >
  ).timeClockEntries
  for (const row of (await entries.list()).rows) await entries.delete(row._id)
}

beforeEach(async () => {
  live.api = null
  await clear()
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

    it("live: the hour tiles are the server's totals, not a sum of the rows", async () => {
      /* One visible closed shift of 60 minutes; the server reports 12:34 for the
       * week. The tile must say 12:34. */
      await seed({ ...OPEN_ENTRY, _id: undefined, status: 'closed', workedMinutes: 60, clockOutAt: '2026-09-25T06:00:00.000Z' })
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
        }),
      })
      const mod = (await load()) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      renderWithProviders(<Screen />, { role: 'technician' })

      expect(await screen.findByText('Your account is not linked to a technician record')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Clock In/ })).not.toBeInTheDocument()
    })
  })
}
