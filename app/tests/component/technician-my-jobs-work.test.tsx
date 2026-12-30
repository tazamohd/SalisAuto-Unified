import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** My jobs with a live server (`TechMyJobs.dc.html`): the vehicle card, the
 *  timer paused with a reason, the tasks, the photo and the hand-over. */
const h = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
  findings: [] as Record<string, unknown>[],
  fetchWorkLines: vi.fn(),
  setWorkLineDone: vi.fn(),
  transitionJob: vi.fn(),
  createInspectionFinding: vi.fn(),
  uploadInspectionMedia: vi.fn(),
  timer: {
    current: vi.fn(),
    reasons: vi.fn(),
    start: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
  },
}))

vi.mock('@/screens/workshop/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/api')>()),
  fetchWorkLines: h.fetchWorkLines,
  setWorkLineDone: h.setWorkLineDone,
  transitionJob: h.transitionJob,
}))
vi.mock('@/screens/workshop/inspection-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/workshop/inspection-api')>()),
  createInspectionFinding: h.createInspectionFinding,
  uploadInspectionMedia: h.uploadInspectionMedia,
}))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = key === 'jobs' ? h.jobs : key === 'inspectionFindings' ? h.findings : []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
  })
  return {
    ...actual,
    isLive: true,
    jobTimerApi: h.timer,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const { TechnicianPortalMyJobs } = await import('@/screens/portals/technician/TechnicianPortalMyJobs')

const JOB = {
  _id: '01JOB0000000000000000000A1',
  id: 'JC-1',
  cust: 'Ahmed',
  veh: 'Toyota Camry 2022',
  svc: 'repair',
  st: 'in_progress',
  stage: 'repair',
  plate: 'RUH 4821',
  bayName: 'Bay 1',
  expectedMinutes: 270,
}
const line = (lineId: string, done: boolean) => ({
  lineId,
  estimateId: '01EST',
  estimateCode: 'EST-9',
  description: `Work ${lineId}`,
  descriptionAr: null,
  kind: 'part',
  qty: 1,
  done,
  doneAt: null,
  doneBy: null,
  doneByName: null,
  note: null,
})
const card = (done: boolean[], more: Record<string, unknown> = {}) => ({
  jobCardId: JOB._id,
  stage: 'repair',
  rows: done.map((d, i) => line(`L${i + 1}`, d)),
  declined: [],
  loggedMinutes: 0,
  ...more,
})
const NOW = Date.now()
const minutesAgo = (n: number) => new Date(NOW - n * 60_000).toISOString()
const timerState = (entry: Record<string, unknown> | null, activePause: Record<string, unknown> | null = null) => ({
  serverNow: new Date(NOW).toISOString(),
  linked: true,
  technician: null,
  entry: entry && { jobCardId: JOB._id, jobCode: JOB.id, pausedMinutes: 0, status: 'running', ...entry },
  activePause,
  settings: { requireOpenShift: false, configured: true },
})
const REASONS = [
  { code: 'prayer', labelEn: 'Prayer', labelAr: 'صلاة', needsApproval: false, requiresNote: false, sort: 0 },
  { code: 'waiting_parts', labelEn: 'Waiting for parts', labelAr: 'بانتظار القطع', needsApproval: true, requiresNote: true, sort: 1 },
]

const show = () => renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
const send = () => screen.findByRole('button', { name: 'Done · Send to quality check' })

beforeEach(() => {
  vi.clearAllMocks()
  h.jobs = [JOB]
  h.findings = []
  h.fetchWorkLines.mockResolvedValue(card([true, false]))
  h.timer.current.mockResolvedValue(timerState(null))
  h.timer.reasons.mockResolvedValue({ reasons: REASONS })
  h.timer.pause.mockResolvedValue({})
  h.timer.resume.mockResolvedValue({})
  h.timer.stop.mockResolvedValue({ entry: { netMinutes: 55 } })
  h.transitionJob.mockResolvedValue({})
})

describe('My jobs — the vehicle in hand', () => {
  it('names the car, the plate, the bay, the promised time and the work not to fit', async () => {
    h.jobs = [{ ...JOB, promisedAt: new Date(new Date().setHours(16, 30, 0, 0)).toISOString() }]
    h.fetchWorkLines.mockResolvedValue(
      card([true], { declined: [{ id: 'D1', description: 'Rear pads', descriptionAr: null }] }),
    )
    show()
    const vehicle = await screen.findByRole('region', { name: 'Now' })
    expect(within(vehicle).getByRole('heading', { name: JOB.veh })).toBeInTheDocument()
    expect(vehicle).toHaveTextContent('RUH 4821 · JC-1 · Bay 1')
    expect(vehicle).toHaveTextContent(/Delivery 4:30\sPM/)
    expect(await screen.findByRole('note')).toHaveTextContent('Customer declined Rear pads. Do not fit.')
  })

  it('draws no chip and no warning when nothing was promised or declined', async () => {
    show()
    expect(await screen.findByRole('region', { name: 'Now' })).not.toHaveTextContent('Delivery')
    await screen.findByText('Work L1')
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('puts the job the timer is on in hand, ahead of an earlier one', async () => {
    h.jobs = [{ ...JOB, _id: '01JOB0000000000000000000B2', id: 'JC-2', veh: 'Nissan Patrol' }, JOB]
    h.timer.current.mockResolvedValue(timerState({ startedAt: minutesAgo(5) }))
    show()
    await waitFor(() => expect(screen.getByRole('region', { name: 'Now' })).toHaveTextContent('JC-1'))
    expect(within(screen.getByRole('region', { name: 'Up next' })).getByRole('link', { name: /Nissan Patrol/ })).toHaveTextContent(
      'Also in hand',
    )
  })
})

describe('My jobs — the timer', () => {
  it('adds the time already logged to the live timer, against the estimate', async () => {
    h.fetchWorkLines.mockResolvedValue(card([false], { loggedMinutes: 60 }))
    h.timer.current.mockResolvedValue(timerState({ startedAt: minutesAgo(40), pausedMinutes: 10 }))
    show()
    const timer = await screen.findByRole('timer')
    await waitFor(() => expect(timer).toHaveTextContent(/^1:30:\d\d$/))
    expect(screen.getByRole('region', { name: 'Job Timer' })).toHaveTextContent('Running · of 4:30 h estimated')
  })

  it('pauses at once on a reason that needs no note', async () => {
    h.timer.current.mockResolvedValue(timerState({ startedAt: minutesAgo(5) }))
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Prayer' }))
    expect(h.timer.pause).toHaveBeenCalledWith({ reasonCode: 'prayer' })
  })

  it('asks for the note a reason requires before pausing', async () => {
    h.timer.current.mockResolvedValue(timerState({ startedAt: minutesAgo(5) }))
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Waiting for parts' }))
    expect(h.timer.pause).not.toHaveBeenCalled()
    const pause = screen.getByRole('button', { name: 'Pause' })
    expect(pause).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'Pads tomorrow')
    await userEvent.click(pause)
    expect(h.timer.pause).toHaveBeenCalledWith({ reasonCode: 'waiting_parts', note: 'Pads tomorrow' })
  })

  it('holds the figure still while paused, says why, and resumes', async () => {
    h.timer.current.mockResolvedValue(
      timerState(
        { startedAt: minutesAgo(50), status: 'paused' },
        { startedAt: minutesAgo(20), reasonLabelEn: 'Waiting for parts', reasonLabelAr: 'بانتظار القطع', status: 'pending' },
      ),
    )
    show()
    expect(await screen.findByRole('timer')).toHaveTextContent('0:30:00')
    expect(screen.getByRole('region', { name: 'Job Timer' })).toHaveTextContent(
      'Paused for: Waiting for parts · counted as work until a supervisor approves it',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }))
    expect(h.timer.resume).toHaveBeenCalled()
  })

  it('starts one when none runs', async () => {
    h.timer.start.mockResolvedValue({})
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Start timer on this job' }))
    expect(h.timer.start).toHaveBeenCalledWith(JOB._id)
  })
})

describe('My jobs — the tasks', () => {
  it('ticks a task and asks for a part on this job', async () => {
    h.setWorkLineDone.mockResolvedValue(card([true, true]))
    show()
    await userEvent.click(await screen.findByRole('checkbox', { name: /Work L2/ }))
    expect(h.setWorkLineDone).toHaveBeenCalledWith(JOB._id, 'L2', true)
    expect(await screen.findByText('2 / 2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Request a part' })).toHaveAttribute('href', '/technician-portal-parts?job=JC-1')
  })

  it('keeps every photo of the work on one entry', async () => {
    h.createInspectionFinding.mockResolvedValue({ _id: 'F1' })
    h.uploadInspectionMedia.mockResolvedValue({})
    const { container, unmount } = show()
    const photo = new File(['x'], 'pads.jpg', { type: 'image/jpeg' })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Photo' })).toBeEnabled())
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [photo] } })
    await waitFor(() => expect(h.uploadInspectionMedia).toHaveBeenCalledWith('F1', photo, 'after'))
    expect(h.createInspectionFinding).toHaveBeenCalledWith(
      JOB._id,
      expect.objectContaining({ category: 'Repair', item: 'Photos of the work', severity: 'ok' }),
    )
    unmount()

    h.findings = [{ _id: 'F1', category: 'Repair', item: 'Photos of the work', severity: 'ok', reviewStatus: 'recorded' }]
    const again = show()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Photo' })).toBeEnabled())
    fireEvent.change(again.container.querySelector('input[type="file"]')!, { target: { files: [photo] } })
    await waitFor(() => expect(h.uploadInspectionMedia).toHaveBeenCalledTimes(2))
    expect(h.createInspectionFinding).toHaveBeenCalledTimes(1)
  })
})

describe('My jobs — the hand-over', () => {
  it('says how many tasks are left and sends nothing', async () => {
    show()
    expect(await screen.findByText('Complete all items before handover · 1 left')).toBeInTheDocument()
    const button = await send()
    expect(button).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(button)
    expect(h.transitionJob).not.toHaveBeenCalled()
  })

  it('stops the timer, sends the job, and states its time', async () => {
    h.fetchWorkLines.mockResolvedValue(card([true, true], { loggedMinutes: 180 }))
    h.timer.current.mockResolvedValue(timerState({ startedAt: minutesAgo(55) }))
    show()
    expect(await screen.findByText('Sending stops your timer.')).toBeInTheDocument()
    await userEvent.click(await send())
    await waitFor(() => expect(h.transitionJob).toHaveBeenCalledWith(JOB._id, 'qc', expect.any(String)))
    expect(h.timer.stop.mock.invocationCallOrder[0]).toBeLessThan(h.transitionJob.mock.invocationCallOrder[0]!)
    const heading = await screen.findByRole('heading', { name: 'Sent to quality check' })
    expect(heading).toHaveFocus()
    expect(screen.getByText('Time 3:55 of 4:30 estimated')).toBeInTheDocument()
  })

  it('keeps the sent card until the technician goes on to the next job', async () => {
    const next = { ...JOB, _id: '01JOB0000000000000000000B2', id: 'JC-2', veh: 'Nissan Patrol' }
    h.jobs = [JOB, next]
    h.fetchWorkLines.mockResolvedValue(card([true]))
    /* The server's list no longer has the card in the technician's hands. */
    h.transitionJob.mockImplementation(async () => {
      h.jobs = [{ ...JOB, stage: 'qc' }, next]
      return {}
    })
    show()
    await userEvent.click(await send())
    const go = await screen.findByRole('button', { name: 'Go to the next job' })
    await waitFor(() => expect(screen.getByRole('region', { name: 'Waiting' })).toHaveTextContent('JC-1'))
    expect(screen.getByRole('heading', { name: 'Sent to quality check' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Done · Send to quality check' })).toBeNull()
    await userEvent.click(go)
    expect(await screen.findByRole('heading', { name: 'Nissan Patrol' })).toHaveFocus()
    expect(screen.queryByRole('heading', { name: 'Sent to quality check' })).toBeNull()
  })

  it('says the timer was stopped when the job could not be sent after it', async () => {
    h.fetchWorkLines.mockResolvedValue(card([true]))
    h.timer.current.mockResolvedValue(timerState({ startedAt: minutesAgo(55) }))
    h.transitionJob.mockRejectedValue(new Error('refused'))
    show()
    await screen.findByText('Sending stops your timer.')
    await userEvent.click(await send())
    expect(await screen.findByText('Not sent to quality check')).toBeInTheDocument()
    expect(screen.getByText(/Your timer was stopped\./)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Sent to quality check' })).toBeNull()
  })

  it('leaves a timer on another job alone', async () => {
    h.fetchWorkLines.mockResolvedValue(card([true]))
    h.timer.current.mockResolvedValue(timerState({ jobCardId: 'OTHER', jobCode: 'JC-9', startedAt: minutesAgo(5) }))
    show()
    await userEvent.click(await send())
    await waitFor(() => expect(h.transitionJob).toHaveBeenCalled())
    expect(h.timer.stop).not.toHaveBeenCalled()
  })
})

describe('My jobs — a timer on a job that moved on', () => {
  it.each(['checkin', 'estimate', 'qc', 'delivery'])('keeps the timed job in hand at the %s stage', async (stage) => {
    h.jobs = [{ ...JOB, _id: '01JOB0000000000000000000B2', id: 'JC-2', veh: 'Nissan Patrol' }, { ...JOB, stage }]
    h.timer.current.mockResolvedValue(timerState({ startedAt: minutesAgo(5) }))
    show()
    await waitFor(() => expect(screen.getByRole('region', { name: 'Now' })).toHaveTextContent('JC-1'))
    expect(screen.getByRole('region', { name: 'Job Timer' })).toHaveTextContent('Running')
    /* Listed once: in hand, not in the queue or the waiting list as well. */
    expect(screen.queryByRole('region', { name: 'Waiting' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Up next' })).not.toHaveTextContent('JC-1')
  })
})
