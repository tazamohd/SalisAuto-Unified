import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
import { TechnicianPortalProfile } from '@/screens/portals/technician/TechnicianPortalProfile'
import { TechnicianProfile } from '@/screens/hr/TechnicianProfile'
import { TechnicianSchedule } from '@/screens/workshop/TechnicianSchedule'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { technicianOverviewFixture } from '../helpers/technician-profile'
import type { TechnicianKpiApi, TechnicianKpiSeries } from '@/data/repository/apis-technician-kpis'

/** PR K: technician hours and utilisation on the profile screens and the
 *  schedule, against a stubbed KPI API. */

const live = vi.hoisted(() => ({ api: null as unknown }))

vi.mock('@/data/repository/apis-technician-kpis', () => ({
  get technicianKpiApi() {
    return live.api
  },
}))

const figures = {
  clockedMinutes: 2430,
  billedMinutes: 1815,
  scheduledMinutes: 2400,
  availableMinutes: 2400,
  utilisationBps: 7563,
  billedToClockedBps: 7469,
}

function series(bucket: 'day' | 'week', over: Partial<typeof figures> = {}): TechnicianKpiSeries {
  const row = { ...figures, ...over }
  return {
    technicianId: 't1',
    from: '2026-03-01',
    to: '2026-03-07',
    bucket,
    timeZone: 'Asia/Riyadh',
    dayMinutes: null,
    buckets: [{ start: '2026-03-01', end: '2026-03-07', ...row }],
    totals: row,
  }
}

function api(over: Partial<TechnicianKpiApi> = {}): TechnicianKpiApi {
  return {
    series: vi.fn(async (_id, bucket) => series(bucket)),
    board: vi.fn(async (id) => technicianOverviewFixture({ technicianId: id })),
    own: vi.fn(async (bucket) => ({ linked: true, series: series(bucket) })),
    dayLengths: vi.fn(async (date) => ({ date, technicians: [] })),
    ...over,
  }
}

const region = () => screen.findByRole('region', { name: 'Hours and utilisation' })

beforeAll(() => {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).technicians, [
    { name: 'KPI Screen Tech', specialty: 'Electrical', jobs: 1, rating: '4.5' },
  ])
})

beforeEach(() => {
  live.api = null
})

describe('technician portal profile', () => {
  it('shows the technician their own hours and utilisation', async () => {
    live.api = api()
    renderWithProviders(<TechnicianPortalProfile />, { role: 'technician' })

    const panel = within(await region())
    expect(panel.getAllByText('40:30').length).toBeGreaterThan(0)
    expect(panel.getAllByText('30:15').length).toBeGreaterThan(0)
    expect(panel.getAllByText('76%').length).toBeGreaterThan(0)
  })

  it('says utilisation is not available rather than assuming a day length', async () => {
    live.api = api({
      own: async (bucket) => ({ linked: true, series: series(bucket, { utilisationBps: null as never }) }),
    })
    renderWithProviders(<TechnicianPortalProfile />, { role: 'technician' })

    const panel = within(await region())
    expect(panel.getByText('Not available')).toBeInTheDocument()
    expect(panel.queryByText('76%')).not.toBeInTheDocument()
  })

  it('has an empty state for four weeks with nothing recorded', async () => {
    live.api = api({
      own: async (bucket) => ({
        linked: true,
        series: series(bucket, { clockedMinutes: 0, billedMinutes: 0, scheduledMinutes: 0 }),
      }),
    })
    renderWithProviders(<TechnicianPortalProfile />, { role: 'technician' })

    expect(await screen.findByText('No hours recorded')).toBeInTheDocument()
  })

  it('offers a retry when the hours cannot be loaded', async () => {
    live.api = api({
      own: async () => {
        throw new Error('down')
      },
    })
    renderWithProviders(<TechnicianPortalProfile />, { role: 'technician' })

    expect(await screen.findByText('Hours could not be loaded', {}, { timeout: 5000 })).toBeInTheDocument()
  })
})

describe('HR technician profile', () => {
  it('asks for that technician’s series', async () => {
    const stub = api()
    live.api = stub
    renderWithProviders(<TechnicianProfile techRef="KPI Screen Tech" />, { role: 'hr' })

    await region()
    expect(stub.series).toHaveBeenCalledWith(expect.any(String), 'week')
  })

  it('does not ask on behalf of a role without HR view', async () => {
    const stub = api()
    live.api = stub
    renderWithProviders(<TechnicianProfile techRef="KPI Screen Tech" />, { role: 'advisor' })

    expect(await screen.findByText('Hours and utilisation')).toBeInTheDocument()
    expect(stub.series).not.toHaveBeenCalled()
  })
})

describe('technician schedule', () => {
  it('shows no utilisation figure when the server knows no day length', async () => {
    live.api = api()
    renderWithProviders(<TechnicianSchedule />, { role: 'owner' })

    expect((await screen.findAllByText('Not available')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })
})
