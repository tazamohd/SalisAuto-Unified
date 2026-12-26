import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { JobGuideProgress, RepairGuide } from '@contract'
import { TechnicianKB } from '@/screens/workshop/TechnicianKB'
import { JobCardGuides } from '@/screens/workshop/JobCardGuides'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** BOARD-044: a guide's steps are ticked on a job card, and managers and
 *  advisors write the guides. The server's own rules are proved in
 *  `server/tests/repair-guides.test.ts`; this is what the screen does with them. */
const GUIDE = '01J00000000000000000000GDE'
const JOB = '01J00000000000000000000JB1'
const DELIVERED = '01J00000000000000000000JB2'

const h = vi.hoisted(() => ({
  api: { get: vi.fn(), create: vi.fn(), update: vi.fn(), onJob: vi.fn(), progress: vi.fn(), tick: vi.fn() },
  rows: {} as Record<string, Record<string, unknown>[]>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: 100, total: rows.length, totalPages: 1 } }
    },
  })
  return {
    ...actual,
    isLive: true,
    repairGuidesApi: h.api,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const guide = (over: Partial<RepairGuide> = {}): RepairGuide => ({
  id: GUIDE, code: 'RG-0001', version: 3, title: 'Front brake pads', titleAr: 'فحمات الفرامل الأمامية', category: 'Brakes',
  vehicle: 'Toyota Camry', minutes: 72, torque: null, torqueAr: null, bulletin: false,
  warning: 'Never press the pedal', warningAr: 'لا تضغط الدواسة',
  steps: [{ key: 'a', text: 'Lift the car', textAr: 'ارفع السيارة' }, { key: 'b', text: 'Remove the pads', textAr: null }],
  stepCount: 2, values: [{ label: 'Wheel nuts', labelAr: 'صواميل العجلات', value: '103', unit: 'N·m' }],
  tools: 'Torque wrench', toolsAr: null, partNumber: 'BP-1', inUse: null, ...over,
})
const progress = (ticks: Partial<JobGuideProgress['ticks'][number]>[] = [], open = true): JobGuideProgress => ({
  jobCardId: JOB, jobCode: 'JC-7', guideId: GUIDE, open,
  ticks: ticks.map((tick) => ({ key: 'a', text: 'Lift the car', textAr: 'ارفع السيارة', byName: 'Saeed', at: '2026-12-26T07:32:00.000Z', ...tick })),
})

const onCard = `/technician-kb?guide=${GUIDE}&job=${JOB}`
const open = (route: string, role: 'technician' | 'manager' | 'frontdesk' = 'technician', language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<TechnicianKB />, { role, route, language })

beforeEach(() => {
  setViewportWidth(1280)
  Object.values(h.api).forEach((fn) => fn.mockReset())
  h.api.get.mockResolvedValue(guide())
  h.api.progress.mockResolvedValue(progress())
  h.rows = {
    kbProcedures: [{ _id: GUIDE, id: 'RG-0001', title: 'Front brake pads', ar: 'فحمات الفرامل الأمامية', cat: 'Brakes', make: 'Toyota Camry', mins: 72, torque: '', ar_torque: '', steps: 2, views: 0, tsb: false }],
    jobs: [
      { _id: JOB, id: 'JC-7', cust: 'Nasser', veh: 'Camry 2022', stage: 'repair' },
      { _id: DELIVERED, id: 'JC-8', cust: 'Huda', veh: 'Accord 2020', stage: 'closed' },
    ],
  }
})

describe('following a guide on a job card', () => {
  it('shows the warning, both languages of a step and the values, and asks for a card before anything is ticked', async () => {
    const user = userEvent.setup()
    open(`/technician-kb?guide=${GUIDE}`)
    expect(await screen.findByRole('note', { name: 'Safety warning' })).toHaveTextContent('Never press the pedal')
    const steps = screen.getByRole('list', { name: /Steps/ })
    expect(within(steps).getByText('ارفع السيارة')).toBeInTheDocument()
    expect(within(steps).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('103 N·m')).toBeInTheDocument()
    expect(screen.getByText('BP-1')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Choose a job card/ }))
    // A delivered car's guide can no longer be followed, so its card is not offered.
    const offered = await within(await screen.findByRole('listbox')).findByRole('option', { name: /JC-7/ })
    expect(screen.queryByRole('option', { name: /JC-8/ })).not.toBeInTheDocument()
    await user.click(offered)
    await waitFor(() => expect(h.api.progress).toHaveBeenCalledWith(JOB, GUIDE))
  })

  it('ticks a step with the words on screen, and takes the tick back', async () => {
    const user = userEvent.setup()
    h.api.tick.mockResolvedValueOnce(progress([{}])).mockResolvedValueOnce(progress())
    open(onCard)
    const step = await screen.findByRole('button', { name: /Lift the car/ })
    expect(step).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('progressbar', { name: 'Steps done' })).toHaveAttribute('aria-valuenow', '0')
    await user.click(step)
    expect(h.api.tick).toHaveBeenLastCalledWith(JOB, GUIDE, 'a', { done: true, text: 'Lift the car', textAr: 'ارفع السيارة' })
    await waitFor(() => expect(step).toHaveAttribute('aria-pressed', 'true'))
    expect(step).toHaveTextContent('Saeed')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    await user.click(step)
    expect(h.api.tick).toHaveBeenLastCalledWith(JOB, GUIDE, 'a', expect.objectContaining({ done: false }))
    await waitFor(() => expect(step).toHaveAttribute('aria-pressed', 'false'))
  })

  it('does not count a tick on other words, and keeps what was ticked on a step since removed', async () => {
    h.api.progress.mockResolvedValue(progress([{ text: 'Raise the car' }, { key: 'gone', text: 'Check the fluid', textAr: null }]))
    open(onCard)
    const step = await screen.findByRole('button', { name: /Lift the car/ })
    expect(step).toHaveAttribute('aria-pressed', 'false')
    expect(step).toHaveTextContent('Changed since it was ticked. Do it again.')
    expect(screen.getByRole('heading', { name: 'Ticked before the guide changed' })).toBeInTheDocument()
    expect(screen.getByText('Check the fluid')).toBeInTheDocument()
    expect(screen.queryByText('Raise the car')).not.toBeInTheDocument()
  })

  it('puts a late answer on the card it was for, not the one now on screen', async () => {
    const user = userEvent.setup()
    const other = '01J00000000000000000000JB3'
    h.rows.jobs.push({ _id: other, id: 'JC-9', cust: 'Omar', veh: 'Yaris 2021', stage: 'repair' })
    let answer!: (value: JobGuideProgress) => void
    h.api.tick.mockReturnValue(new Promise((resolve) => { answer = resolve }))
    h.api.progress.mockImplementation(async (job: string) => ({ ...progress(), jobCardId: job, jobCode: job === JOB ? 'JC-7' : 'JC-9' }))
    open(onCard)
    await user.click(await screen.findByRole('button', { name: /Lift the car/ }))
    await user.click(screen.getByRole('button', { name: /^JC-7|Job card/ }))
    await user.click(await within(await screen.findByRole('listbox')).findByRole('option', { name: /JC-9/ }))
    await waitFor(() => expect(h.api.progress).toHaveBeenCalledWith(other, GUIDE))
    const step = await screen.findByRole('button', { name: /Lift the car/ })
    await act(async () => answer(progress([{}])))
    expect(step).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  })

  it('says a refused tick was not saved, and reads the guide again', async () => {
    const user = userEvent.setup()
    const { RepositoryError } = await import('@/data/repository')
    h.api.tick.mockRejectedValue(new RepositoryError('version_conflict', 'This step changed since you opened the guide. Read it again before you tick it.'))
    open(onCard, 'technician', 'ar')
    const reads = () => h.api.get.mock.calls.length
    const step = await screen.findByRole('button', { name: /ارفع السيارة/ })
    const before = reads()
    await user.click(step)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      arabic('This step changed since you opened the guide. Read it again before you tick it.'),
    )
    expect(step).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(reads()).toBeGreaterThan(before))
  })

  it.each([
    ['a card past the repair', 'technician', false],
    ['a role that only views cards', 'frontdesk', true],
  ] as const)('shows the ticks without buttons on %s', async (_name, role, isOpen) => {
    h.api.progress.mockResolvedValue(progress([{}], isOpen))
    open(onCard, role)
    const steps = await screen.findByRole('list', { name: /Steps/ })
    await waitFor(() => expect(within(steps).getByText('Done')).toBeInTheDocument())
    expect(within(steps).queryByRole('button')).not.toBeInTheDocument()
  })

  it('names the card a guide is in use on, and a guide with no step text says so', async () => {
    h.api.get.mockResolvedValue(guide({ steps: [], stepCount: 9, inUse: { jobCardId: JOB, jobCode: 'JC-7', byName: 'Saeed', at: '2026-12-26T07:32:00.000Z' } }))
    open(`/technician-kb?guide=${GUIDE}`)
    expect(await screen.findByRole('link', { name: 'Open the steps ticked on job card JC-7' })).toHaveAttribute('href', onCard)
    expect(screen.getByText('No steps written yet')).toBeInTheDocument()
    expect(screen.queryByText('Job card')).not.toBeInTheDocument()
  })
})

describe('writing a guide', () => {
  it('is offered to a manager, and not to a technician', async () => {
    const { unmount } = open(`/technician-kb?guide=${GUIDE}`, 'manager')
    expect(await screen.findByRole('button', { name: 'Edit guide' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New guide' })).toBeInTheDocument()
    unmount()
    open(`/technician-kb?guide=${GUIDE}`)
    await screen.findByRole('list', { name: /Steps/ })
    expect(screen.queryByRole('button', { name: /guide$/ })).not.toBeInTheDocument()
  })

  it('writes a new guide and opens it', async () => {
    const user = userEvent.setup()
    h.api.create.mockResolvedValue(guide())
    open('/technician-kb', 'manager')
    await user.click(await screen.findByRole('button', { name: 'New guide' }))
    const form = screen.getByRole('form', { name: 'New guide' })
    await user.click(within(form).getByRole('button', { name: 'Add step' }))
    fireEvent.change(within(form).getByLabelText('Standard time in minutes'), { target: { value: 'an hour' } })
    await user.click(within(form).getByRole('button', { name: 'Save guide' }))
    // Nothing is sent, each field says what is wrong, and the first has the focus.
    expect(h.api.create).not.toHaveBeenCalled()
    expect(within(form).getByLabelText('Title')).toHaveFocus()
    expect(within(form).getByLabelText('Title')).toHaveAccessibleDescription('Give the guide a title.')
    expect(within(form).getByLabelText('What to do')).toHaveAccessibleDescription('Every step needs its text.')
    expect(within(form).getByLabelText('Standard time in minutes')).toHaveAccessibleDescription('Enter whole minutes, from 1 to 6,000.')

    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Front brake pads' } })
    fireEvent.change(within(form).getByLabelText('What to do'), { target: { value: 'Lift the car' } })
    fireEvent.change(within(form).getByLabelText('Standard time in minutes'), { target: { value: '72' } })
    await user.click(within(form).getByRole('button', { name: 'Save guide' }))
    await waitFor(() => expect(h.api.create).toHaveBeenCalledTimes(1))
    expect(h.api.create.mock.calls[0][0]).toMatchObject({
      title: 'Front brake pads', titleAr: null, minutes: 72, steps: [{ text: 'Lift the car', textAr: null }], values: [],
    })
    expect(await screen.findByRole('region', { name: 'Repair guide' })).toBeInTheDocument()
  })

  it('keeps each step’s key through a move, on the version it was opened at', async () => {
    const user = userEvent.setup()
    h.api.update.mockResolvedValue(guide({ version: 4 }))
    open(`/technician-kb?guide=${GUIDE}`, 'manager')
    await user.click(await screen.findByRole('button', { name: 'Edit guide' }))
    await user.click(screen.getByRole('button', { name: 'Move down: Step 1' }))
    await user.click(screen.getByRole('button', { name: 'Save guide' }))
    await waitFor(() => expect(h.api.update).toHaveBeenCalledTimes(1))
    const [id, input] = h.api.update.mock.calls[0]
    expect(id).toBe(GUIDE)
    expect(input.expectedVersion).toBe(3)
    expect(input.steps.map((step: { key: string }) => step.key)).toEqual(['b', 'a'])
    expect(await screen.findByRole('button', { name: 'Edit guide' })).toBeInTheDocument()
  })

  it('keeps the draft when a tablet is turned', async () => {
    const user = userEvent.setup()
    open('/technician-kb', 'manager')
    await user.click(await screen.findByRole('button', { name: 'New guide' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My guide' } })
    await user.click(screen.getByRole('button', { name: 'Add step' }))
    act(() => setViewportWidth(700))
    expect(screen.getByLabelText('Title')).toHaveValue('My guide')
    expect(screen.getByLabelText('What to do')).toBeInTheDocument()
  })

  it('does not leave a message on the wrong step when steps move', async () => {
    const user = userEvent.setup()
    open(`/technician-kb?guide=${GUIDE}`, 'manager')
    await user.click(await screen.findByRole('button', { name: 'Edit guide' }))
    fireEvent.change(screen.getAllByLabelText('What to do')[1], { target: { value: '' } })
    await user.click(screen.getByRole('button', { name: 'Save guide' }))
    expect(screen.getByText('Every step needs its text.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Move up: Step 2' }))
    expect(screen.queryByText('Every step needs its text.')).not.toBeInTheDocument()
  })

  it('keeps the draft when the save is refused', async () => {
    const user = userEvent.setup()
    const { RepositoryError } = await import('@/data/repository')
    h.api.update.mockRejectedValue(new RepositoryError('version_conflict', 'This guide changed since you opened it. Load it again.'))
    open(`/technician-kb?guide=${GUIDE}`, 'manager')
    await user.click(await screen.findByRole('button', { name: 'Edit guide' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My wording' } })
    await user.click(screen.getByRole('button', { name: 'Save guide' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This guide changed since you opened it.')
    expect(screen.getByLabelText('Title')).toHaveValue('My wording')
  })
})

describe('the guides on a job card', () => {
  it('links each one back to its steps on that card, and stays away when there are none', async () => {
    h.api.onJob.mockResolvedValue({ jobCardId: JOB, rows: [{ guideId: GUIDE, code: 'RG-0001', title: 'Front brake pads', titleAr: null, done: 1, total: 2 }] })
    const { unmount } = renderWithProviders(<JobCardGuides jobRef={JOB} />, { role: 'manager' })
    const link = await screen.findByRole('link', { name: /Front brake pads/ })
    expect(link).toHaveAttribute('href', onCard)
    expect(link).toHaveTextContent('1 / 2')
    unmount()
    h.api.onJob.mockResolvedValue({ jobCardId: JOB, rows: [] })
    renderWithProviders(<JobCardGuides jobRef={JOB} />, { role: 'manager' })
    await waitFor(() => expect(h.api.onJob).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('heading', { name: 'Repair guides' })).not.toBeInTheDocument()
  })
})
