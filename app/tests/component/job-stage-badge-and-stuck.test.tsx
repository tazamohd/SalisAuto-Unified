import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { setViewportWidth } from '@/test-setup'
import type { Language, RoleId } from '@/data/types'
import { arabic, renderWithProviders } from '../helpers/render'

/** W4 — a job card's badge names the stage it is at, a card that has waited too
 *  long says so everywhere it is listed, and the estimate tile counts the cards
 *  at the estimate stage. Live mode is faked at the repository seam, so the
 *  dashboard, the list and the card all read the same rows here, as they do
 *  against one server. */
const h = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
  stuck: vi.fn(),
  split: { notSent: 0, withCustomer: 0, withShop: 0 } as object | null,
}))

const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } })

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const jobs = {
    ...actual.repository.jobs,
    list: async (query: { filter?: { status?: string } } = {}) =>
      page(h.jobs.filter((job) => !query.filter?.status || job.st === query.filter.status)),
    get: async (id: string) => h.jobs.find((job) => job.id === id || job._id === id),
  }
  const tally = (field: string, rows: Record<string, unknown>[]) =>
    [...new Set(rows.map((job) => job[field]))].map((key) => ({ key, count: rows.filter((job) => job[field] === key).length }))
  return {
    ...actual,
    isLive: true,
    repository: { ...actual.repository, jobs },
    workshopFloorApi: { stuckJobs: h.stuck },
    workshopReports: {
      workshop: async () => ({
        jobs: {
          total: h.jobs.length,
          byStatus: tally('st', h.jobs).map(({ key, count }) => ({ status: key, count })),
          byStage: tally('stage', h.jobs.filter((job) => job.st !== 'cancelled')).map(({ key, count }) => ({ stage: key, count })),
          atEstimate: h.split,
          serviceMix: [],
        },
      }),
    },
  }
})

const { Dashboard } = await import('@/screens/Dashboard')
const { JobCards } = await import('@/screens/workshop/JobCards')
const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')
const { TechnicianPortalMyJobs } = await import('@/screens/portals/technician/TechnicianPortalMyJobs')
const { jobBadgeFor, jobBadgeOrder, JOB_STAGES, STATUS_FOR_STAGE } = await import('@/screens/workshop/stages')

const HOUR = 3_600_000
const job = (n: number, stage: string, st?: string) => ({
  id: `JC-${n}`,
  _id: `01JOB${String(n).padStart(21, '0')}`,
  _createdAt: new Date(Date.now() - (50 - n) * HOUR).toISOString(),
  cust: `Customer ${n}`,
  veh: 'Toyota Camry',
  svc: 'maintenance',
  pr: 'medium',
  stage,
  st: st ?? STATUS_FOR_STAGE[stage as keyof typeof STATUS_FOR_STAGE],
})
const stuckRow = (n: number, stage: string, ageMinutes: number) => ({
  jobCardId: job(n, stage)._id,
  jobCode: `JC-${n}`,
  stage,
  stageEnteredAt: new Date(Date.now() - ageMinutes * 60_000).toISOString(),
  ageMinutes,
  thresholdMinutes: 60,
  overdueMinutes: ageMinutes - 60,
  escalatedAt: null,
  assignedTechId: null,
  customerName: `Customer ${n}`,
  vehicleLabel: 'Toyota Camry',
})
const stuckAre = (...rows: ReturnType<typeof stuckRow>[]) =>
  h.stuck.mockResolvedValue({ generatedAt: new Date().toISOString(), rows })

/** The words for each stage, as people read them. */
const BADGE: Record<string, { en: string; ar: string }> = {
  checkin: { en: 'Check-In', ar: 'التسجيل' },
  inspection: { en: 'Inspection', ar: 'الفحص' },
  estimate: { en: 'Estimate', ar: 'عرض سعر' },
  repair: { en: 'Repair', ar: 'الإصلاح' },
  qc: { en: 'Quality Check', ar: 'فحص الجودة' },
  delivery: { en: 'Ready for delivery', ar: 'جاهزة للتسليم' },
  invoiced: { en: 'Invoiced', ar: 'مُفوتَر' },
  closed: { en: 'Closed', ar: 'مغلق' },
}
const WIDTHS = [1280, 390] as const
const LANGUAGES: readonly Language[] = ['en', 'ar']

const say = (text: string, language: Language) => (language === 'ar' ? arabic(text) : text)
const show = (ui: ReactElement, route: string, language: Language = 'en', role: RoleId = 'owner') =>
  renderWithProviders(ui, { route, language, role })
/** The row or tappable card one job is drawn in. */
const entryOf = async (code: string) => {
  const found = await screen.findAllByText(code)
  return found[0]!.closest<HTMLElement>('tr, li, [role="button"], button')!
}

beforeEach(() => {
  setViewportWidth(1280)
  h.split = { notSent: 0, withCustomer: 0, withShop: 0 }
  h.stuck.mockReset()
  stuckAre()
  h.jobs = [...JOB_STAGES.map((stage, i) => job(i + 1, stage)), job(9, 'estimate', 'cancelled')]
})

describe('the badge names the stage', () => {
  it('has a word for all eight stages in both languages, and keeps Cancelled', () => {
    expect(Object.keys(BADGE)).toEqual([...JOB_STAGES])
    for (const stage of JOB_STAGES) {
      const { key, label } = jobBadgeFor({ stage, st: STATUS_FOR_STAGE[stage] })
      expect(key).toBe(stage)
      expect({ en: label, ar: arabic(label) }).toEqual(BADGE[stage])
      expect(jobBadgeFor({ stage, st: 'cancelled' }).label, stage).toBe('Cancelled')
    }
  })

  it('says the board status of a row that records no stage, rather than guessing one', () => {
    expect(jobBadgeFor({ st: 'in_progress' }).label).toBe('In Progress')
  })

  it('sorts in the order the work moves, cancelled last', () => {
    const order = [...JOB_STAGES.map((stage) => ({ stage, st: STATUS_FOR_STAGE[stage] })), { stage: 'checkin', st: 'cancelled' }]
    expect(order.map(jobBadgeOrder)).toEqual(order.map((_, i) => i))
  })

  for (const language of LANGUAGES) {
    for (const width of WIDTHS) {
      it(`is on every row of the job cards list (${language}, ${width}px)`, async () => {
        setViewportWidth(width)
        show(<JobCards />, '/job-cards', language)
        for (const [i, stage] of JOB_STAGES.entries()) {
          expect(await entryOf(`JC-${i + 1}`), stage).toHaveTextContent(BADGE[stage]![language])
        }
        expect(await entryOf('JC-9')).toHaveTextContent(say('Cancelled', language))
        expect(await entryOf('JC-9')).not.toHaveTextContent(BADGE.estimate![language])
      })

      it(`is on the job card itself (${language}, ${width}px)`, async () => {
        setViewportWidth(width)
        show(<JobCardDetail />, '/job-card-detail?id=JC-6', language)
        await screen.findByRole('heading', { level: 1, name: /JC-6/ })
        expect(screen.getAllByText(BADGE.delivery![language]).length).toBeGreaterThan(0)
        expect(screen.queryByText(say('Completed', language))).toBeNull()
      })
    }

    it.each(['owner', 'manager', 'technician'] as const)(`is on the ${language} dashboard of the %s`, async (role) => {
      show(<Dashboard />, '/dashboard', language, role)
      expect(await entryOf('JC-3')).toHaveTextContent(BADGE.estimate![language])
      expect(await entryOf('JC-5')).toHaveTextContent(BADGE.qc![language])
      expect(screen.queryByText('JC-9')).toBeNull()
    })

    it(`is on the technician’s own job list in ${language}`, async () => {
      setViewportWidth(390)
      show(<TechnicianPortalMyJobs />, '/technician-portal-my-jobs', language, 'technician')
      expect(await entryOf('JC-3')).toHaveTextContent(BADGE.estimate![language])
      expect(await entryOf('JC-5')).toHaveTextContent(BADGE.qc![language])
    })
  }
})

describe('a stuck card is marked', () => {
  const mark = (language: Language, age: string) => `${say('Stuck', language)} · ${age}`

  for (const language of LANGUAGES) {
    for (const width of WIDTHS) {
      it(`on the list, with how long, and one inside its limit is not (${language}, ${width}px)`, async () => {
        setViewportWidth(width)
        stuckAre(stuckRow(3, 'estimate', 90))
        show(<JobCards />, '/job-cards', language)
        const age = `1 ${say('h', language)}`
        await waitFor(async () => expect(await entryOf('JC-3')).toHaveTextContent(mark(language, age)))
        expect(await entryOf('JC-4')).not.toHaveTextContent(say('Stuck', language))
      })

      it(`on the card itself (${language}, ${width}px)`, async () => {
        setViewportWidth(width)
        stuckAre(stuckRow(3, 'estimate', 90))
        show(<JobCardDetail />, '/job-card-detail?id=JC-3', language)
        expect(await screen.findByText(new RegExp(`^${say('Stuck', language)} ·`))).toBeInTheDocument()
      })
    }

    it.each(['owner', 'manager', 'advisor'] as const)(`and counted on the ${language} dashboard of the %s, opening Blocked work`, async (role) => {
      stuckAre(stuckRow(3, 'estimate', 90), stuckRow(4, 'repair', 5000))
      show(<Dashboard />, '/dashboard', language, role)
      const tile = await screen.findByRole('link', { name: new RegExp(say('Stuck jobs', language)) })
      expect(tile).toHaveAttribute('href', '/blocked-work')
      await waitFor(() => expect(tile).toHaveTextContent('2'))
    })
  }

  it('not on a card inside its limit', async () => {
    stuckAre(stuckRow(3, 'estimate', 90))
    show(<JobCardDetail />, '/job-card-detail?id=JC-4')
    await screen.findByRole('heading', { level: 1, name: 'JC-4' })
    await waitFor(() => expect(h.stuck).toHaveBeenCalled())
    expect(screen.queryByText(/^Stuck ·/)).toBeNull()
  })

  it('no longer once it has moved on from the stage it was stuck at', async () => {
    stuckAre(stuckRow(4, 'estimate', 90), stuckRow(3, 'estimate', 90))
    show(<JobCards />, '/job-cards')
    await waitFor(async () => expect(await entryOf('JC-3')).toHaveTextContent('Stuck'))
    expect(await entryOf('JC-4')).not.toHaveTextContent('Stuck')
  })

  it('nowhere when the read is refused, and the pages still work', async () => {
    const { RepositoryError } = await import('@/data/repository')
    h.stuck.mockRejectedValue(new RepositoryError('forbidden', 'Not allowed'))

    const list = show(<JobCards />, '/job-cards')
    expect(await entryOf('JC-3')).toHaveTextContent('Estimate')
    await waitFor(() => expect(h.stuck).toHaveBeenCalled())
    expect(screen.queryByText(/Stuck/)).toBeNull()
    expect(screen.queryByText('Not allowed')).toBeNull()
    list.unmount()

    const card = show(<JobCardDetail />, '/job-card-detail?id=JC-3')
    await screen.findByRole('heading', { level: 1, name: 'JC-3' })
    expect(screen.queryByText(/Stuck/)).toBeNull()
    card.unmount()

    show(<Dashboard />, '/dashboard')
    expect(await entryOf('JC-3')).toHaveTextContent('Estimate')
    expect(screen.getByRole('link', { name: /Stuck jobs/ })).toHaveTextContent('—')
  })
})

describe('the estimate tile', () => {
  for (const language of LANGUAGES) {
    for (const width of WIDTHS) {
      it(`counts the cards at the stage, splits them, and opens them (${language}, ${width}px)`, async () => {
        setViewportWidth(width)
        h.jobs = Array.from({ length: 6 }, (_, i) => job(i + 1, 'estimate'))
        h.split = { notSent: 1, withCustomer: 3, withShop: 2 }
        show(<Dashboard />, '/dashboard', language)
        const tile = await screen.findByRole('link', { name: new RegExp(say('At the estimate stage', language)) })
        expect(tile).toHaveAttribute('href', '/job-cards?stage=estimate')
        await waitFor(() => expect(within(tile).getByText('6')).toBeInTheDocument())
        expect(tile).toHaveTextContent(`1 ${say('Not sent yet', language)}`)
        expect(tile).toHaveTextContent(`3 ${say('Waiting for the customer', language)}`)
        expect(tile).toHaveTextContent(`2 ${say('Waiting for the shop', language)}`)
      })
    }
  }

  it('shows the number alone to a role the server keeps the split from', async () => {
    h.split = null
    show(<Dashboard />, '/dashboard')
    const tile = await screen.findByRole('link', { name: /At the estimate stage/ })
    await waitFor(() => expect(tile).toHaveTextContent('1'))
    expect(tile).not.toHaveTextContent('Not sent yet')
  })
})
