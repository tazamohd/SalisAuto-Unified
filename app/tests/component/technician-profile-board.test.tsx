import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { TechnicianOverview } from '@contract'
import { TechnicianProfile } from '@/screens/hr/TechnicianProfile'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import type { Language, RoleId } from '@/data/types'
import { arabic, renderWithProviders } from '../helpers/render'
import { technicianOverviewFixture } from '../helpers/technician-profile'

/** BOARD-050: the TechnicianProfile board drawn from a stubbed board read. */

const live = vi.hoisted(() => ({ api: null as unknown, certificates: [] as unknown[], certificateRead: 'success' as 'success' | 'pending' | 'error' }))

vi.mock('@/data/repository/apis-technician-kpis', () => ({
  get technicianKpiApi() {
    return live.api
  },
}))
vi.mock('@/screens/hr/certifications-api', () => ({
  useTechnicianCertificates: () => ({
    data: live.certificateRead === 'success' ? { linked: true, rows: live.certificates } : undefined,
    error: live.certificateRead === 'error' ? new Error('down') : null,
    isSuccess: live.certificateRead === 'success',
    isLoading: live.certificateRead === 'pending',
    isError: live.certificateRead === 'error',
  }),
}))

const NAME = 'Board Screen Tech'
const board = vi.fn<(id: string) => Promise<TechnicianOverview>>()

beforeAll(() => {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).technicians, [
    { name: NAME, specialty: 'Electrical', jobs: 1, rating: '4.5' },
  ])
})

beforeEach(() => {
  board.mockReset().mockImplementation(async (id) => technicianOverviewFixture({ technicianId: id }))
  live.certificates = []
  live.certificateRead = 'success'
  live.api = { board, series: async () => null }
})

const open = (role: RoleId = 'manager', language: Language = 'en') =>
  renderWithProviders(<TechnicianProfile techRef={NAME} />, { role, language })

const tile = (name: string) => within(screen.getByRole('group', { name }))

describe('technician board', () => {
  it('says who they are and what they are doing now', async () => {
    open()
    expect(await screen.findByText('Working now')).toBeInTheDocument()
    expect(screen.getByText('Senior technician')).toBeInTheDocument()
    expect(screen.getByText('Bay 1')).toBeInTheDocument()
    expect(screen.getByText(/^Shift today 8:00 am – 6:00 pm$/i)).toBeInTheDocument()
  })

  it('draws the week and follows the choice of week, comebacks aside', async () => {
    open()
    await screen.findByRole('region', { name: 'This week' })
    expect(tile('Clocked hours').getByText('8:30')).toBeInTheDocument()
    expect(tile('Efficiency').getByText('88%')).toBeInTheDocument()
    expect(tile('Comebacks').getByText('of 19 completed jobs · 5%')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Sunday 1 March: clocked 8:30, billed 7:30' })).toBeInTheDocument()
    expect(screen.getByText('Shift still open: 4:30 so far, added at clock-out.')).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('tab', { name: 'Last week' }))
    expect(screen.getByRole('region', { name: 'Last week' })).toBeInTheDocument()
    expect(tile('Clocked hours').getByText('16:00')).toBeInTheDocument()
    expect(tile('Efficiency').getByText('56%')).toBeInTheDocument()
    expect(tile('Comebacks').getByText('1')).toBeInTheDocument()
    /* The shift began this week, so it says nothing about the last one. */
    expect(screen.queryByText(/^Shift still open/)).not.toBeInTheDocument()
    expect(tile('Efficiency').getByText('Billed ÷ clocked')).toBeInTheDocument()
  })

  it('takes efficiency from the closed days, not from the week’s totals', async () => {
    const week = { ...technicianOverviewFixture().week, efficiencyBps: 4200 }
    board.mockResolvedValue(technicianOverviewFixture({ week }))
    open()
    await screen.findByRole('region', { name: 'This week' })
    expect(tile('Efficiency').getByText('42%')).toBeInTheDocument()
    expect(tile('Efficiency').getByText('Billed ÷ clocked, without the days a shift is still open')).toBeInTheDocument()
  })

  it('says a forgotten clock-out needs correction, in the week it began, with no hours', async () => {
    const log = technicianOverviewFixture().log.slice(2, 3)
    board.mockResolvedValue(
      technicianOverviewFixture({
        presence: 'needs_correction',
        openShift: { day: '2026-02-26', minutes: null },
        log: log.map((line) => ({ ...line, at: '2026-02-26T05:00:00.000Z', minutes: 6000, carriedOver: true })),
      }),
    )
    open()
    expect(await screen.findByText('Clock-out needs correction')).toBeInTheDocument()
    expect(screen.queryByText(/has no clock-out/)).not.toBeInTheDocument()
    expect(screen.getByText('Carried over from an earlier day · Needs correction')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('100:00')

    await userEvent.setup().click(screen.getByRole('tab', { name: 'Last week' }))
    expect(screen.getByText('The shift from Thursday 26 February has no clock-out. Correct it so its hours can count.')).toBeInTheDocument()
  })

  it('says a paused job is paused, and dates a line carried over', async () => {
    const line = technicianOverviewFixture().log[2]!
    board.mockResolvedValue(
      technicianOverviewFixture({
        presence: 'paused',
        log: [{ ...line, at: '2026-03-01T17:00:00.000Z', paused: true, carriedOver: true }],
      }),
    )
    open()
    await screen.findByRole('heading', { name: "Today's time log" })
    const [entry] = within(screen.getByRole('list', { name: "Today's time log" })).getAllByRole('listitem')
    expect(entry).toHaveTextContent('Carried over from an earlier day · Job paused · 3:55')
    expect(entry).toHaveTextContent(/1 Mar.*8:00 pm/i)
    expect(screen.queryByText(/In progress now/)).not.toBeInTheDocument()
  })

  it('lists today in the workshop’s time, with what each line came to', async () => {
    open()
    await screen.findByRole('heading', { name: "Today's time log" })
    const lines = within(screen.getByRole('list', { name: "Today's time log" })).getAllByRole('listitem')
    const text = lines.map((line) => line.textContent?.toLowerCase())
    expect(text).toEqual([
      '7:58 amclock in',
      '8:05 amjc-26-0001 · sonatauntil 9:20 am · 1:15',
      '9:25 amjc-26-0002 · camryin progress now · 3:55',
      '12:05 pmpaused · prayer0:20 · not counted',
      '12:25 pmresumed jc-26-0002',
    ])
  })

  it('shows job work without the card when the reader has no job-card access, and asks for no job cards', async () => {
    board.mockResolvedValue(
      technicianOverviewFixture({ log: technicianOverviewFixture().log.map((line) => ({ ...line, job: null })) }),
    )
    const list = vi.spyOn(repository.jobs, 'list')
    open('hr')
    expect(await screen.findAllByText('Job work')).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: /Assigned job cards/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Their jobs' })).not.toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
    list.mockRestore()
  })

  it('suggests from the recorded facts, and says when there is nothing to suggest', async () => {
    live.certificates = [
      { _id: 'c1', typeName: 'Toyota brakes', typeNameAr: null, state: 'expiring', daysLeft: 20, issuedOn: '2024-01-01', expiresOn: '2026-03-22' },
    ]
    const first = open()
    expect(await screen.findByText(/^Repair: 18% under the expected time over 12 jobs/)).toBeInTheDocument()
    expect(screen.getByText('Toyota brakes expires in 20 days. Renew it before then.')).toBeInTheDocument()
    first.unmount()

    live.certificates = []
    board.mockResolvedValue(technicianOverviewFixture({ fasterService: null }))
    open()
    expect(await screen.findByText(/^No suggestion yet\./)).toBeInTheDocument()
  })

  it.each([
    ['pending', /^Loading certificates/],
    ['error', 'Certificates could not be read, so none is checked here.'],
  ] as const)('does not claim there is no suggestion while the certificates read is %s', async (state, words) => {
    live.certificateRead = state
    board.mockResolvedValue(technicianOverviewFixture({ fasterService: null }))
    open()
    const card = (await screen.findByRole('heading', { name: 'Suggestion only' })).parentElement!
    expect(within(card).getByText(words)).toBeInTheDocument()
    expect(within(card).queryByText(/^No suggestion yet/)).not.toBeInTheDocument()
  })

  it('gives no figure where nothing is recorded', async () => {
    board.mockResolvedValue(
      technicianOverviewFixture({
        presence: 'off_shift',
        openShift: null,
        person: null,
        bay: null,
        shifts: [],
        log: [],
        comebacks: { completedJobs: 0, comebackJobs: 0, reworkBps: null },
      }),
    )
    open()
    expect(await screen.findByText('Not clocked in')).toBeInTheDocument()
    expect(screen.getByText('Nothing logged today')).toBeInTheDocument()
    expect(tile('Comebacks').getByText('—')).toBeInTheDocument()
    expect(screen.queryByText(/Shift today/)).not.toBeInTheDocument()
  })

  it('offers a retry when the board cannot be read', async () => {
    board.mockRejectedValueOnce(new Error('down'))
    open()
    expect(await screen.findByText('Hours could not be loaded')).toBeInTheDocument()
    await userEvent.setup().click(screen.getAllByRole('button', { name: /try again|retry/i })[0]!)
    expect(await screen.findByText('Working now')).toBeInTheDocument()
  })

  it('reads in Arabic, reasons and bay included', async () => {
    open('manager', 'ar')
    await waitFor(() => expect(screen.getByText(arabic('Working now'))).toBeInTheDocument())
    expect(screen.getByText('سعيد الزهراني')).toBeInTheDocument()
    expect(screen.getByText('منصة 1')).toBeInTheDocument()
    expect(screen.getByText(/متوقف · صلاة/)).toBeInTheDocument()
    expect(screen.getByText(/0:20 · غير محتسبة/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/\{[a-z]+\}/)
  })
})
