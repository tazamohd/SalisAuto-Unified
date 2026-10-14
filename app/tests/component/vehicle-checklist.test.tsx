import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError, type CollectionKey } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Vehicle Checklist (BLK-013 wave 2 · pack AC). Templates and walked
 *  checklists are real collections; totals come from
 *  `GET /workshop/checklists/summary`. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return {
    ...mod,
    get opsApi() {
      return live.api
    },
  }
})

async function seed(key: CollectionKey, row: Record<string, unknown>) {
  await (repository as unknown as Record<string, { create: (r: unknown) => Promise<unknown> }>)[key].create(row)
}

beforeEach(() => {
  live.api = null
})

describe('VehicleChecklist', () => {
  it('fixture build: empty states for both lists, and no invented totals', async () => {
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    const { container } = renderWithProviders(<VehicleChecklist />, { role: 'advisor' })
    expect(await screen.findByText('No checklists walked yet')).toBeInTheDocument()
    expect(screen.getByText('No checklist templates yet')).toBeInTheDocument()
    expect(screen.getByText('workshop/checklists/summary')).toBeInTheDocument()
    expect(container.textContent).not.toContain('With Failed Points')
  })

  it('lists a real template and a walked checklist with its tallies', async () => {
    await seed('checklistTemplates', { name: 'Intake 12-point', nameAr: null, items: [{ key: 'lights', label: 'Lights' }], itemCount: 12, active: true })
    await seed('vehicleChecklists', {
      templateId: 't1',
      templateName: 'Intake 12-point',
      vehicleLabel: 'Hyundai Tucson · DMM 3310',
      items: [],
      answers: [],
      status: 'completed',
      passCount: 10,
      failCount: 2,
      naCount: 0,
      completedAt: '2026-09-25T09:00:00.000Z',
    })
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'advisor' })
    expect((await screen.findAllByText('Hyundai Tucson · DMM 3310')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Needs Work').length).toBeGreaterThan(0)
    expect(screen.getByText('12 points')).toBeInTheDocument()
  })

  it('live build: the tiles are the server’s counts', async () => {
    live.api = {
      checklistSummary: async () => ({
        checklists: 57,
        completed: 50,
        inProgress: 7,
        completedClean: 41,
        completedWithFailures: 9,
        failedItems: 13,
        templates: 3,
        activeTemplates: 2,
      }),
    }
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'advisor' })
    expect(await screen.findByText('57')).toBeInTheDocument()
    expect(screen.getByText('Failed points across completed checklists: 13')).toBeInTheDocument()
  })

  it('shows the error state when the checklists cannot be read', async () => {
    const spy = vi
      .spyOn(repository.vehicleChecklists, 'list')
      .mockRejectedValue(new RepositoryError('internal', 'Checklists unavailable'))
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'advisor' })
    expect(await screen.findByText('Checklists unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
