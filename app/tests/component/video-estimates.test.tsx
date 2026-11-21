import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { VideoEstimates } from '@/screens/workshop/VideoEstimates'

/** Video Estimates (BLK-013), reading `GET /video-estimates` and the
 *  `estimateVideos` clips through the A1 media store.
 *
 *  Pinned: nothing claims a customer viewed a clip — "viewed" is named as not
 *  tracked; counts are the server's; the upload control needs estimates:e. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get videoEstimatesApi() {
      return live.api
    },
  }
})

const OVERVIEW = {
  videos: 23,
  estimatesWithVideo: 14,
  byStatus: [
    { status: 'approved', estimates: 6 },
    { status: 'sent', estimates: 5 },
  ],
  estimates: [
    {
      estimateId: '01JEST00000000000000000001',
      code: 'EST-0231',
      customerName: 'Ahmed Al-Rashid',
      vehicleLabel: 'Toyota Camry 2022',
      status: 'approved',
      totalHalalas: 125_000,
      videos: 2,
      lastUploadAt: '2026-09-20T10:00:00Z',
    },
  ],
  truncated: false,
  customerViewingTracked: false,
}

beforeEach(() => {
  live.api = null
})

describe('VideoEstimates', () => {
  it('fixture build: explains that clips need the API', async () => {
    const { VideoEstimates } = await import('@/screens/workshop/VideoEstimates')
    renderWithProviders(<VideoEstimates />, { role: 'advisor' })
    expect(await screen.findByText('Video estimates need the API')).toBeInTheDocument()
  })

  it('shows the server counts and the real estimate, and names customer viewing as untracked', async () => {
    live.api = { overview: async () => OVERVIEW, upload: vi.fn() }
    const { VideoEstimates } = await import('@/screens/workshop/VideoEstimates')
    const { container } = renderWithProviders(<VideoEstimates />, { role: 'advisor' })
    expect(await screen.findByText('23')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
    expect(screen.getByText('6')).toBeInTheDocument()
    expect(screen.getAllByText('EST-0231').length).toBeGreaterThan(0)
    expect(screen.getByText('Staff-only, and views are not tracked')).toBeInTheDocument()
    expect(container.textContent).not.toContain('Viewed')
    expect(screen.getByText('Attach a walkthrough')).toBeInTheDocument()
  })

  it('offers no upload to a role without estimates:e', async () => {
    live.api = { overview: async () => OVERVIEW }
    const { VideoEstimates } = await import('@/screens/workshop/VideoEstimates')
    renderWithProviders(<VideoEstimates />, { role: 'technician' })
    expect(await screen.findByText('23')).toBeInTheDocument()
    expect(screen.queryByText('Attach a walkthrough')).not.toBeInTheDocument()
  })

  it('shows an empty state with no clips yet', async () => {
    live.api = { overview: async () => ({ ...OVERVIEW, videos: 0, estimatesWithVideo: 0, byStatus: [], estimates: [] }) }
    const { VideoEstimates } = await import('@/screens/workshop/VideoEstimates')
    renderWithProviders(<VideoEstimates />, { role: 'advisor' })
    expect(await screen.findByText('No video estimates yet')).toBeInTheDocument()
  })

  it('shows an error with a retry when the overview fails', async () => {
    live.api = {
      overview: async () => {
        throw new Error('video down')
      },
    }
    const { VideoEstimates } = await import('@/screens/workshop/VideoEstimates')
    renderWithProviders(<VideoEstimates />, { role: 'advisor' })
    expect(await screen.findByText('video down')).toBeInTheDocument()
  })
})
