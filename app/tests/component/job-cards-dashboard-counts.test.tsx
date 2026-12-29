import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import type { Language, RoleId } from '@/data/types'
import { arabic, renderWithProviders } from '../helpers/render'

/** D2 · the dashboards and the job cards list count the same cards.
 *
 *  Both sides read one garage here: one card at each of the eight stages and
 *  one cancelled while still at check-in. The report below is the server's own
 *  rule (`workshop-reports.repository` `jobsByStage`): live rows that are not
 *  cancelled, grouped by their recorded stage. */
const h = vi.hoisted(() => ({ jobs: [] as Record<string, unknown>[] }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const list = async (query: { filter?: { status?: string } } = {}) => {
    const rows = h.jobs.filter((job) => !query.filter?.status || job.st === query.filter.status)
    return { rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } }
  }
  const tally = (field: string, rows: Record<string, unknown>[]) =>
    [...new Set(rows.map((job) => String(job[field])))].map((key) => [key, rows.filter((job) => job[field] === key).length] as const)
  return {
    ...actual,
    isLive: true,
    repository: { ...actual.repository, jobs: { ...actual.repository.jobs, list } },
    workshopFloorApi: { stuckJobs: async () => ({ generatedAt: new Date().toISOString(), rows: [] }) },
    workshopReports: {
      workshop: async () => ({
        jobs: {
          total: h.jobs.length,
          byStatus: tally('st', h.jobs).map(([status, count]) => ({ status, count })),
          byStage: tally('stage', h.jobs.filter((job) => job.st !== 'cancelled')).map(([stage, count]) => ({ stage, count })),
          atEstimate: null,
          serviceMix: [],
        },
      }),
    },
  }
})

const { Dashboard } = await import('@/screens/Dashboard')
const { DashboardHome } = await import('@/screens/dashboard/DashboardHome')
const { DashboardMain } = await import('@/screens/dashboard/DashboardMain')
const { WelcomePage } = await import('@/screens/dashboard/WelcomePage')
const { JobCards } = await import('@/screens/workshop/JobCards')
const { COUNTED_STAGES, JOB_STAGES, STATUS_FOR_STAGE, countedStageOf, isOpenJob, openJobTotal } = await import('@/screens/workshop/stages')

const card = (n: number, stage: string, st: string) => ({
  id: `JC-${n}`, _id: `01JOB${String(n).padStart(21, '0')}`, _createdAt: new Date(Date.now() - n * 3_600_000).toISOString(),
  cust: `Customer ${n}`, veh: 'Toyota Camry', svc: 'maintenance', pr: 'medium', st, stage,
})
const ONE_OF_EACH = [
  ...JOB_STAGES.map((stage, i) => card(i + 1, stage, STATUS_FOR_STAGE[stage])),
  card(9, 'checkin', 'cancelled'),
]
const OPEN = 7

const say = (text: string, language: Language) => (language === 'ar' ? arabic(text) : text)
/** The figures of a pipeline, label to number, as they read on the screen. */
const figures = (scope: HTMLElement, role: 'button' | 'link') =>
  within(scope)
    .getAllByRole(role)
    .map((tile) => ({ label: tile.textContent!.replace(/\d+/, '').trim(), count: Number(/\d+/.exec(tile.textContent!)?.[0]) }))
const rowCount = () => (screen.queryByRole('table') ? within(screen.getByRole('table')).getAllByRole('row').length - 1 : 0)

async function dashboardPipeline(language: Language) {
  const heading = await screen.findByRole('heading', { name: say('Workshop pipeline', language) })
  const panel = heading.closest('section')!
  await waitFor(() => expect(within(panel).getByRole('list')).toHaveTextContent('1'))
  return figures(within(panel).getByRole('list'), 'link')
}

beforeEach(() => {
  setViewportWidth(1280)
  h.jobs = ONE_OF_EACH
})

describe('dashboard counts agree with the job cards list', () => {
  for (const language of ['en', 'ar'] as const) {
    for (const width of [1280, 390]) {
      it(`gives the same number for every stage, and the same 7 open (${language}, ${width}px)`, async () => {
        setViewportWidth(width)
        /* Two of some stages, so a figure read off the wrong stage shows. */
        h.jobs = [...ONE_OF_EACH, card(10, 'delivery', 'completed'), card(11, 'invoiced', 'completed'), card(12, 'invoiced', 'completed'), card(13, 'closed', 'delivered')]
        const dashboard = renderWithProviders(<Dashboard />, { role: 'owner', route: '/dashboard', language })
        const onDashboard = await dashboardPipeline(language)
        const open = screen.getByText(say('Open job cards', language)).nextElementSibling
        expect(open).toHaveTextContent(String(OPEN + 3))
        dashboard.unmount()

        renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards', language })
        await screen.findByText('JC-1')
        const onList = figures(screen.getByTestId('pipeline-strip'), 'button')
        expect(onList).toEqual(onDashboard)
        expect(onList).toEqual(
          COUNTED_STAGES.map(({ id, label }) => ({ label: say(label, language), count: { delivery: 2, invoiced: 3 }[id as string] ?? 1 })),
        )
        expect(screen.getByText(new RegExp(`${OPEN + 3} ${say('open cards', language)}`))).toBeInTheDocument()
      })
    }
  }

  it('makes 7 open of one card at each stage and one cancelled, and the parts add up to the total', () => {
    const count = (id: string) => ONE_OF_EACH.filter((job) => countedStageOf(job) === id).length
    for (const { id } of COUNTED_STAGES) expect(count(id), id).toBe(1)
    const open = ONE_OF_EACH.filter(isOpenJob).length
    expect(open).toBe(OPEN)
    expect(COUNTED_STAGES.reduce((sum, { id }) => sum + count(id), 0)).toBe(open)
    expect(openJobTotal(JOB_STAGES.map((stage) => ({ stage, count: count(stage) })))).toBe(open)
    const cancelled = ONE_OF_EACH.filter((job) => countedStageOf(job) === null).length
    expect(open + count('closed') + cancelled).toBe(ONE_OF_EACH.length)
  })

  it.each([
    ['manager', 'Active Jobs'],
    ['advisor', 'Active Job Cards'],
    ['qc', 'Total Active'],
  ] as const)('counts the same 7 open for the %s', async (role: RoleId, label) => {
    renderWithProviders(<Dashboard />, { role, route: '/dashboard' })
    await waitFor(() => expect(screen.getByRole('group', { name: label })).toHaveTextContent(String(OPEN)))
  })

  it('counts the same 7 on the other dashboard pages', async () => {
    const home = renderWithProviders(<DashboardHome />, { role: 'owner', route: '/dashboard-home' })
    await waitFor(() => expect(screen.getByRole('link', { name: /Jobs Today/ })).toHaveTextContent(String(OPEN)))
    home.unmount()
    const main = renderWithProviders(<DashboardMain />, { role: 'owner', route: '/dashboard-main' })
    await waitFor(() => expect(screen.getByRole('link', { name: /Active Jobs/ })).toHaveTextContent(String(OPEN)))
    main.unmount()
    renderWithProviders(<WelcomePage />, { role: 'owner', route: '/welcome-page' })
    await waitFor(() => expect(screen.getByText('Active Jobs').parentElement?.nextElementSibling).toHaveTextContent(String(OPEN)))
  })
})

describe('choosing a figure on the list', () => {
  it('shows exactly as many rows as its number, for every one of them', async () => {
    h.jobs = [...ONE_OF_EACH, card(10, 'delivery', 'completed'), card(11, 'invoiced', 'completed'), card(12, 'closed', 'delivered')]
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    await screen.findByText('JC-1')
    for (const [i, { count }] of figures(screen.getByTestId('pipeline-strip'), 'button').entries()) {
      const tile = () => within(screen.getByTestId('pipeline-strip')).getAllByRole('button')[i]!
      expect(count).toBeGreaterThan(0)
      await userEvent.click(tile())
      expect(rowCount(), COUNTED_STAGES[i]!.id).toBe(count)
      await userEvent.click(tile())
    }
  })

  it('opens the invoiced cards from the dashboard’s link, and keeps closed ones for the Delivered status', async () => {
    const invoiced = renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards?stage=invoiced' })
    expect(await screen.findByText('JC-7')).toBeInTheDocument()
    expect(rowCount()).toBe(1)
    invoiced.unmount()

    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards?status=delivered' })
    expect(await screen.findByText('JC-8')).toBeInTheDocument()
    expect(rowCount()).toBe(1)
    const strip = figures(screen.getByTestId('pipeline-strip'), 'button')
    expect(strip.every(({ count }) => count === 0)).toBe(true)
  })

  it('leaves a cancelled card out of the stage it was cancelled at, as the server does', async () => {
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards?stage=checkin' })
    expect(await screen.findByText('JC-1')).toBeInTheDocument()
    expect(screen.queryByText('JC-9')).toBeNull()
  })
})
