import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Per-job timer and its pause-approval queue (CC-01, checklist W12).
 *
 *  `server/tests/job-timer.test.ts` drives the routes against PostgreSQL. This
 *  file is the other half: what the two screens do with the answers, with the
 *  repository's `jobTimerApi` mocked, so it runs with no database.
 *
 *  Pinned here:
 *
 *   - demo (no API): the honest notice and no buttons — the screen never
 *     invents a running timer or a queue;
 *   - the first load does not render the start form before
 *     `GET /job-timer/current` has said whether a timer is already running;
 *   - a reason that requires a note cannot be submitted without one, which is
 *     the same refusal the route makes — the screen just makes it before the
 *     round trip;
 *   - elapsed and net minutes are anchored to the server's `serverNow` and
 *     `pausedMinutes`, never to the browser clock alone;
 *   - the queue needs `timeclock:a`: a technician is told so and no request is
 *     made, and a rejection carries a note.
 */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>

const live = vi.hoisted(() => ({ api: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get jobTimerApi() {
      return live.api
    },
  }
})

const SERVER_NOW = '2026-09-26T07:30:00.000Z'

/** A timer started 90.5 minutes before `SERVER_NOW`, with 10 approved pause
 *  minutes on it: elapsed 1:30, net 1:20.
 *
 *  The half minute is deliberate. `useServerClock` fixes its offset in an
 *  effect that runs a few milliseconds after the render that captured its
 *  `tick`, so the instant it reports is a hair behind `serverNow`. On a
 *  fixture started exactly 90 minutes earlier that lands on the floor
 *  boundary and reads 1:29 — which would make this a test of the boundary
 *  rather than of the screen. Production never notices: the skew is
 *  milliseconds against a display in whole minutes. */
const RUNNING = {
  _id: '01JTENTRY000000000000000001',
  _version: 1,
  _createdAt: '2026-09-26T05:59:30.000Z',
  _updatedAt: SERVER_NOW,
  technicianId: '01TECH00000000000000000001',
  technicianName: 'Saeed Al-Zahrani',
  jobCardId: '01JOB0000000000000000000001',
  jobCode: 'JC-2026-0418',
  startedAt: '2026-09-26T05:59:30.000Z',
  endedAt: null,
  status: 'running',
  pausedMinutes: 10,
  netMinutes: null,
}

const REASONS = [
  { _id: null, code: 'prayer', labelEn: 'Prayer', labelAr: 'صلاة', needsApproval: false, requiresNote: false, sort: 0 },
  {
    _id: null,
    code: 'waiting_parts',
    labelEn: 'Waiting for parts',
    labelAr: 'بانتظار القطع',
    needsApproval: true,
    requiresNote: true,
    sort: 2,
  },
]

const PENDING_PAUSE = {
  _id: '01JTPAUSE000000000000000001',
  _version: 1,
  _createdAt: '2026-09-26T07:00:00.000Z',
  _updatedAt: '2026-09-26T07:00:00.000Z',
  jobTimeEntryId: RUNNING._id,
  reasonCode: 'waiting_parts',
  reasonLabelEn: 'Waiting for parts',
  reasonLabelAr: 'بانتظار القطع',
  note: 'Pads on back order',
  status: 'pending',
  startedAt: '2026-09-26T07:00:00.000Z',
  endedAt: '2026-09-26T07:20:00.000Z',
  minutes: 20,
  approvedAt: null,
  rejectedAt: null,
  rejectionNote: null,
  technicianName: 'Saeed Al-Zahrani',
  jobCode: 'JC-2026-0418',
}

function liveApi(overrides: Partial<Api> = {}): Api {
  return {
    current: async () => ({
      serverNow: SERVER_NOW,
      linked: true,
      technician: { id: RUNNING.technicianId, name: RUNNING.technicianName },
      entry: RUNNING,
      activePause: null,
      settings: { requireOpenShift: true, configured: false },
    }),
    reasons: async () => ({ reasons: REASONS }),
    start: vi.fn(async () => RUNNING),
    pause: vi.fn(async () => ({ entry: { ...RUNNING, status: 'paused' }, pause: PENDING_PAUSE })),
    resume: vi.fn(async () => ({ entry: RUNNING, pause: { ...PENDING_PAUSE, status: 'approved' } })),
    stop: vi.fn(async () => ({ entry: { ...RUNNING, status: 'stopped', netMinutes: 80 } })),
    pendingPauses: vi.fn(async () => ({ rows: [PENDING_PAUSE] })),
    approvePause: vi.fn(async () => ({ ...PENDING_PAUSE, status: 'approved' })),
    rejectPause: vi.fn(async () => ({ ...PENDING_PAUSE, status: 'rejected' })),
    ...overrides,
  }
}

async function loadTimer() {
  const mod = await import('@/screens/portals/technician/TechnicianPortalJobTimer')
  return mod.TechnicianPortalJobTimer
}

async function loadApprovals() {
  const mod = await import('@/screens/portals/technician/SupervisorJobTimerApprovals')
  return mod.SupervisorJobTimerApprovals
}

beforeEach(() => {
  live.api = null
})

describe('TechnicianPortalJobTimer', () => {
  it('demo: says it needs a live server and offers no timer buttons', async () => {
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician' })

    expect(await screen.findByText('The job timer needs a live server')).toBeInTheDocument()
    for (const label of ['Start', 'Pause', 'Resume', 'Stop']) {
      expect(screen.queryByRole('button', { name: new RegExp(label) })).not.toBeInTheDocument()
    }
  })

  it('does not offer to start a timer before the server has said whether one runs', async () => {
    /* The regression this pins: with `current` unresolved the screen used to
     * fall through to the start form, telling a technician whose timer is live
     * that they had none — and inviting a second start that the one-live index
     * refuses. */
    let release = (_: unknown) => {}
    const pending = new Promise((resolve) => {
      release = resolve
    })
    live.api = liveApi({ current: () => pending as Promise<unknown> })
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician' })

    expect(await screen.findByText('Loading job timer...')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Start/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Job')).not.toBeInTheDocument()

    release({
      serverNow: SERVER_NOW,
      linked: true,
      technician: { id: RUNNING.technicianId, name: RUNNING.technicianName },
      entry: RUNNING,
      activePause: null,
      settings: { requireOpenShift: true, configured: false },
    })
    expect(await screen.findByText('Running')).toBeInTheDocument()
  })

  it("shows elapsed and net anchored to the server's clock, not the browser's", async () => {
    live.api = liveApi()
    const Screen = await loadTimer()
    const { container } = renderWithProviders(<Screen />, { role: 'technician' })

    expect(await screen.findByText('Running')).toBeInTheDocument()
    // 90 whole minutes since startedAt, less the 10 approved pause minutes.
    await waitFor(() => expect(container.textContent).toContain('1:30'))
    expect(container.textContent).toContain('1:20')
    expect(container.textContent).toContain('JC-2026-0418')
  })

  it('refuses to pause on a note-requiring reason until a note is written', async () => {
    const api = liveApi()
    live.api = api
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician' })

    const picker = await screen.findByLabelText('Pause reason')
    const button = screen.getByRole('button', { name: /Pause/ })
    // No reason chosen yet.
    expect(button).toBeDisabled()

    fireEvent.change(picker, { target: { value: 'waiting_parts' } })
    expect(screen.getByRole('button', { name: /Pause/ })).toBeDisabled()
    expect(api.pause).not.toHaveBeenCalled()

    fireEvent.change(await screen.findByLabelText('Note'), { target: { value: 'Pads on back order' } })
    fireEvent.click(screen.getByRole('button', { name: /Pause/ }))
    await waitFor(() =>
      expect(api.pause).toHaveBeenCalledWith({ reasonCode: 'waiting_parts', note: 'Pads on back order' }),
    )
  })

  it('pauses on an automatic reason with no note at all', async () => {
    const api = liveApi()
    live.api = api
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician' })

    fireEvent.change(await screen.findByLabelText('Pause reason'), { target: { value: 'prayer' } })
    expect(screen.queryByLabelText('Note')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Pause/ }))
    await waitFor(() => expect(api.pause).toHaveBeenCalledWith({ reasonCode: 'prayer' }))
  })

  it('offers resume on a paused timer, names the reason, and offers no second pause', async () => {
    const api = liveApi({
      current: async () => ({
        serverNow: SERVER_NOW,
        linked: true,
        technician: { id: RUNNING.technicianId, name: RUNNING.technicianName },
        entry: { ...RUNNING, status: 'paused' },
        activePause: PENDING_PAUSE,
        settings: { requireOpenShift: true, configured: false },
      }),
    })
    live.api = api
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician' })

    expect(await screen.findByText('Paused')).toBeInTheDocument()
    expect(screen.getByText(/Waiting for parts/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Pause reason')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Resume/ }))
    await waitFor(() => expect(api.resume).toHaveBeenCalledTimes(1))
  })

  it('stops the timer through the API', async () => {
    const api = liveApi()
    live.api = api
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician' })

    fireEvent.click(await screen.findByRole('button', { name: /Stop/ }))
    await waitFor(() => expect(api.stop).toHaveBeenCalledTimes(1))
    expect(api.start).not.toHaveBeenCalled()
  })

  it('shows the refusal the route sends back, beside the timer', async () => {
    live.api = liveApi({
      stop: vi.fn(async () => {
        throw new Error('You have no running job timer.')
      }),
    })
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician' })

    fireEvent.click(await screen.findByRole('button', { name: /Stop/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You have no running job timer.')
  })

  it('picks the reason labels in Arabic when the session is Arabic', async () => {
    live.api = liveApi()
    const Screen = await loadTimer()
    renderWithProviders(<Screen />, { role: 'technician', language: 'ar' })

    const picker = await screen.findByLabelText('سبب الإيقاف المؤقت')
    expect(picker.textContent).toContain('بانتظار القطع')
    expect(picker.textContent).not.toContain('Waiting for parts')
  })
})

describe('SupervisorJobTimerApprovals', () => {
  it('demo: says it needs a live server', async () => {
    const Screen = await loadApprovals()
    renderWithProviders(<Screen />, { role: 'owner' })

    expect(await screen.findByText('The job timer needs a live server')).toBeInTheDocument()
  })

  it('tells a technician they have no approval access, and asks the server nothing', async () => {
    /* A technician holds `timeclock:vc`; the route needs `timeclock:a`. The
     * screen must not fetch a queue it cannot act on. */
    const api = liveApi()
    live.api = api
    const Screen = await loadApprovals()
    renderWithProviders(<Screen />, { role: 'technician' })

    expect(await screen.findByText('No approval access')).toBeInTheDocument()
    expect(api.pendingPauses).not.toHaveBeenCalled()
  })

  it('lists the pending pauses and approves one through the API', async () => {
    const api = liveApi()
    live.api = api
    const Screen = await loadApprovals()
    renderWithProviders(<Screen />, { role: 'owner' })

    expect(await screen.findByText(/Saeed Al-Zahrani/)).toBeInTheDocument()
    expect(screen.getByText(/Pads on back order/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Approve/ }))
    await waitFor(() => expect(api.approvePause).toHaveBeenCalledWith(PENDING_PAUSE._id))
    expect(api.rejectPause).not.toHaveBeenCalled()
  })

  it('will not reject without a note, and sends the note when there is one', async () => {
    const api = liveApi()
    live.api = api
    const Screen = await loadApprovals()
    renderWithProviders(<Screen />, { role: 'owner' })

    fireEvent.click(await screen.findByRole('button', { name: /Reject/ }))
    const note = await screen.findByLabelText('Reason')
    /* The dialog's own Reject is the second one on screen once it is open. */
    const confirm = screen.getAllByRole('button', { name: /Reject/ }).at(-1)!
    expect(confirm).toBeDisabled()
    expect(api.rejectPause).not.toHaveBeenCalled()

    fireEvent.change(note, { target: { value: 'The pads were on the shelf.' } })
    fireEvent.click(screen.getAllByRole('button', { name: /Reject/ }).at(-1)!)
    await waitFor(() =>
      expect(api.rejectPause).toHaveBeenCalledWith(PENDING_PAUSE._id, 'The pads were on the shelf.'),
    )
  })

  it('says the queue is empty rather than showing nothing', async () => {
    live.api = liveApi({ pendingPauses: vi.fn(async () => ({ rows: [] })) })
    const Screen = await loadApprovals()
    renderWithProviders(<Screen />, { role: 'owner' })

    expect(await screen.findByText('Nothing to approve')).toBeInTheDocument()
  })
})
