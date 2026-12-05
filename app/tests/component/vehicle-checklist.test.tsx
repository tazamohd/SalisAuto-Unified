import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, RepositoryError, type Collection, type CollectionKey } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { VehicleChecklist } from '@/screens/workshop-ops/VehicleChecklist'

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

/** Rows are arranged through the test-only `seedFixtureRows` side door — the
 *  fixture collections refuse every write. */
function seed(key: CollectionKey, row: Record<string, unknown>) {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )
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
    expect(document.querySelector('[data-endpoint="workshop/checklists/summary"]')).not.toBeNull()
    expect(screen.queryByText('workshop/checklists/summary')).toBeNull()
    expect(container.textContent).not.toContain('With Failed Points')
  })

  it('fixture build: offers no checklist action, says why in plain words, and prints no API path', async () => {
    seed('vehicleChecklists', {
      templateId: 't-fixture',
      templateName: 'Fixture walk',
      vehicleLabel: 'Kia Sportage · RUH 1200',
      items: [{ key: 'lights', label: 'Lights' }],
      answers: [],
      status: 'in_progress',
      passCount: 0,
      failCount: 0,
      naCount: 0,
      completedAt: null,
    })
    const user = userEvent.setup()
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    const { container } = renderWithProviders(<VehicleChecklist />, { role: 'owner' })
    expect(await screen.findByRole('group', { name: 'Needs the live server · Not available yet' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start Checklist' })).toBeDisabled()

    // A walked row does not open a walk the build cannot save.
    await user.click((await screen.findAllByText('Kia Sportage · RUH 1200'))[0])
    expect(screen.queryByRole('dialog', { name: 'Walk Checklist' })).toBeNull()
    expect(container.textContent).not.toMatch(/VITE_API_URL|workshop\/checklists\/summary/)
  })

  it('live build: a refused answer save toasts the reader’s words, not the server’s sentence', async () => {
    seed('vehicleChecklists', {
      _id: 'vc-live-1',
      templateId: 't-live',
      templateName: 'Live walk',
      vehicleLabel: 'Toyota Hilux · JED 4411',
      items: [{ key: 'horn', label: 'Horn' }],
      answers: [],
      status: 'in_progress',
      passCount: 0,
      failCount: 0,
      naCount: 0,
      completedAt: null,
    })
    live.api = {
      checklistSummary: async () => null,
      answerChecklist: async () => {
        throw new RepositoryError('forbidden', 'raw server sentence')
      },
    }
    const user = userEvent.setup()
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'owner' })
    await user.click((await screen.findAllByText('Toyota Hilux · JED 4411'))[0])
    const dialog = await screen.findByRole('dialog', { name: 'Walk Checklist' })
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Your role cannot change this. Ask the workshop owner.')).toBeInTheDocument()
    expect(screen.queryByText('raw server sentence')).toBeNull()
  })

  it('lists a real template and a walked checklist with its tallies', async () => {
    seed('checklistTemplates', { name: 'Intake 12-point', nameAr: null, items: [{ key: 'lights', label: 'Lights' }], itemCount: 12, active: true })
    seed('vehicleChecklists', {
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

  it('is the board’s page: title, breadcrumb, the Repair guides link and the unmodelled regions as not available', async () => {
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'owner' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Inspection templates' })).toBeInTheDocument()
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: 'Repair guides' })).toHaveAttribute('href', '/technician-kb')
    expect(screen.getByRole('group', { name: 'Sections, measurements and required photos · Not available yet' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Suggestion only · Not available yet' })).toBeInTheDocument()
  })

  it('adds an item to the chosen template and saves the whole ordered list', async () => {
    const [created] = seedFixtureRows(
      (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).checklistTemplates,
      [{ name: 'Brakes intake', nameAr: null, items: [{ key: 'pads', label: 'Pad thickness' }], itemCount: 1, active: true }],
    )
    const update = vi.spyOn(repository.checklistTemplates, 'update').mockImplementation(async (_id, patch) => ({
      ...(created as never),
      ...(patch as object),
    }))
    const user = userEvent.setup()
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'owner' })
    await user.click(await screen.findByRole('radio', { name: /Brakes intake/ }))

    const save = screen.getByRole('button', { name: 'Save template' })
    expect(save).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'New item' }), 'Brake fluid level')
    await user.click(screen.getByRole('button', { name: 'Add item' }))
    expect(screen.getByText('Not saved yet')).toBeInTheDocument()
    await user.click(save)

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    const [id, patch] = update.mock.calls[0]
    expect(id).toBe((created as { _id: string })._id)
    expect(patch).toEqual({
      items: [
        { key: 'pads', label: 'Pad thickness' },
        { key: 'brake-fluid-level', label: 'Brake fluid level' },
      ],
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Template saved · applies to new checklists only')
    update.mockRestore()
    removeFixtureRows(
      (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).checklistTemplates,
      (row) => row._id === (created as { _id: string })._id,
    )
  })

  it('a refused save keeps the unsaved item and claims nothing', async () => {
    const [created] = seedFixtureRows(
      (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).checklistTemplates,
      [{ name: 'Pre-trip', nameAr: null, items: [{ key: 'lights', label: 'Lights' }], itemCount: 1, active: true }],
    )
    const update = vi
      .spyOn(repository.checklistTemplates, 'update')
      .mockRejectedValue(new RepositoryError('internal', 'Template refused'))
    const user = userEvent.setup()
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'owner' })
    await user.click(await screen.findByRole('radio', { name: /Pre-trip/ }))
    await user.type(screen.getByRole('textbox', { name: 'New item' }), 'Horn')
    await user.click(screen.getByRole('button', { name: 'Add item' }))
    await user.click(screen.getByRole('button', { name: 'Save template' }))

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(screen.getByText('Not saved yet')).toBeInTheDocument()
    expect(screen.queryByText('Template saved · applies to new checklists only')).not.toBeInTheDocument()
    update.mockRestore()
    removeFixtureRows(
      (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).checklistTemplates,
      (row) => row._id === (created as { _id: string })._id,
    )
  })

  it('shows the error state when the checklists cannot be read', async () => {
    const spy = vi
      .spyOn(repository.vehicleChecklists, 'list')
      .mockRejectedValue(new RepositoryError('internal', 'Checklists unavailable'))
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'advisor' })
    // The reader's words for the refusal; the server's own sentence never shows.
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument()
    expect(screen.queryByText('Checklists unavailable')).toBeNull()
    spy.mockRestore()
  })

  it('offers each template under its Arabic name when starting a checklist in Arabic', async () => {
    const [created] = seedFixtureRows(
      (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).checklistTemplates,
      [{ name: 'Pre-delivery', nameAr: 'فحص قبل التسليم', items: [{ key: 'lights', label: 'Lights' }], itemCount: 1, active: true }],
    )
    live.api = { checklistSummary: async () => null }
    const user = userEvent.setup()
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'owner', language: 'ar' })
    await user.click(await screen.findByRole('button', { name: 'بدء قائمة فحص' }))

    expect(await screen.findByRole('option', { name: 'فحص قبل التسليم' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Pre-delivery' })).toBeNull()
    removeFixtureRows(
      (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).checklistTemplates,
      (row) => row._id === (created as { _id: string })._id,
    )
  })
})
