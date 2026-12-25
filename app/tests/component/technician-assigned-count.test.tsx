import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/data/useCollection'
import { Dashboard } from '@/screens/Dashboard'
import { TechnicianPortalDashboard } from '@/screens/portals/technician/TechnicianPortalDashboard'
import { TechnicianPortalMyJobs } from '@/screens/portals/technician/TechnicianPortalMyJobs'
import { TechnicianAppHome } from '@/screens/portals/technician/TechnicianAppHome'
import { renderWithProviders } from '../helpers/render'

/** 4.3.1 — one "assigned" count for the technician, computed on the server.
 *
 *  The technician's boards used to count in the browser, over the rows the
 *  browser happened to be holding, and the counts disagreed with each other.
 *  The rule now lives in the server's SQL — the job cards assigned to this
 *  technician that are still open — and every board reads it from one answer.
 *
 *  These pin that: the number on screen is the server's, it is the same
 *  number on every board, and a build with no server says so rather than
 *  counting rows for itself. */

const live = vi.hoisted(() => ({
  portal: null as Record<string, (...args: unknown[]) => Promise<unknown>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get portalApi() {
      return live.portal
    },
  }
})

/** The server's answer: 42 still open out of 65 cards: 20 finished, 3 cancelled. */
function portal(assigned = 42) {
  return {
    technicianJobSummary: async () => ({
      technicianId: 'tech-1',
      assigned,
      total: assigned + 23,
      byStatus: { pending: assigned - 5, in_progress: 5, completed: 8, delivered: 12, cancelled: 3 },
      excludedStatuses: ['completed', 'delivered', 'cancelled'],
    }),
    technicianParts: async () => ({ lines: [], networkRequests: [], partRequests: [] }),
  }
}

/** The figure inside a KPI tile: the mono number in the LTR island. */
function tileFigure(label: string): string {
  const tile = screen.getByRole('group', { name: label })
  return (tile.querySelector('span[dir="ltr"]')?.textContent ?? '').trim()
}

/** The same figure, once the server's answer has arrived. */
async function figureOf(label: string): Promise<string> {
  await waitFor(() => expect(tileFigure(label)).not.toBe('…'))
  return tileFigure(label)
}

beforeEach(() => {
  live.portal = portal()
})

describe('the technician\'s assigned count', () => {
  it('is the server\'s number on the portal dashboard', async () => {
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    await screen.findByRole('group', { name: 'Assigned Jobs' })
    expect(await figureOf('Assigned Jobs')).toBe('42')
  })

  it('is the same number on the My Jobs board', async () => {
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    const term = await screen.findByText('Assigned Jobs')
    const value = () => term.closest('div')?.querySelector('dd')?.textContent?.trim()
    await waitFor(() => expect(value()).toBe('42'))
  })

  it('is the same number on the technician\'s home board', async () => {
    renderWithProviders(<TechnicianAppHome />, { role: 'technician' })
    await screen.findByRole('group', { name: 'Assigned' })
    expect(await figureOf('Assigned')).toBe('42')
  })

  it('is the same number on the role dashboard', async () => {
    renderWithProviders(<Dashboard />, { role: 'technician' })
    await screen.findByRole('group', { name: 'My Jobs' })
    expect(tileFigure('My Jobs')).toBe('42')
  })

  it('follows the server when the count changes', async () => {
    live.portal = portal(7)
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    await screen.findByRole('group', { name: 'Assigned Jobs' })
    expect(await figureOf('Assigned Jobs')).toBe('7')
  })

  it('is read again when the job lists are refreshed, as a rejected offer does', async () => {
    function RefreshJobs() {
      const client = useQueryClient()
      return (
        <button type="button" onClick={() => void client.invalidateQueries({ queryKey: queryKeys.all('jobs') })}>
          refresh jobs
        </button>
      )
    }
    renderWithProviders(<><TechnicianPortalDashboard /><RefreshJobs /></>, { role: 'technician' })
    await screen.findByRole('group', { name: 'Assigned Jobs' })
    expect(await figureOf('Assigned Jobs')).toBe('42')

    live.portal = portal(41)
    fireEvent.click(screen.getByRole('button', { name: 'refresh jobs' }))
    await waitFor(() => expect(tileFigure('Assigned Jobs')).toBe('41'))
  })

  it('says there is no number rather than counting rows for itself', async () => {
    live.portal = null
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    await screen.findByRole('group', { name: 'Assigned Jobs' })
    await waitFor(() => expect(tileFigure('Assigned Jobs')).toBe('—'))
  })
})
