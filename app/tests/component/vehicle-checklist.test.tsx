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
function seed(key: CollectionKey, row: Record<string, unknown>): { _id: string } {
  const [created] = seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )
  return created as { _id: string }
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
      attentionCount: 0,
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
      attentionCount: 0,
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
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Result: Horn' }), 'pass')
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
      attentionCount: 0,
      failCount: 2,
      naCount: 0,
      completedAt: '2026-09-25T09:00:00.000Z',
    })
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'advisor' })
    expect((await screen.findAllByText('Hyundai Tucson · DMM 3310')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Needs Work').length).toBeGreaterThan(0)
    expect(screen.getByRole('radio', { name: /Intake 12-point/ })).toHaveTextContent('12 points')
  })

  it('live build: the tiles are the server’s counts', async () => {
    live.api = {
      checklistSummary: async () => ({
        checklists: 57,
        completed: 50,
        inProgress: 7,
        completedClean: 35,
        completedWithAttention: 6,
        completedWithFailures: 9,
        failedItems: 13,
        templates: 3,
        activeTemplates: 2,
        byTemplate: [],
      }),
    }
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'advisor' })
    expect(await screen.findByText('57')).toBeInTheDocument()
    expect(screen.getByText('Failed points across completed checklists: 13 · Completed with attention points only: 6')).toBeInTheDocument()
  })

  it('is the board’s page: title, breadcrumb, the Repair guides link and the suggestion card saying why it is empty', async () => {
    const { VehicleChecklist } = await import('@/screens/workshop-ops/VehicleChecklist')
    renderWithProviders(<VehicleChecklist />, { role: 'owner' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Inspection templates' })).toBeInTheDocument()
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: 'Repair guides' })).toHaveAttribute('href', '/technician-kb')
    expect(screen.getByRole('heading', { name: 'Suggestion only' })).toBeInTheDocument()
    expect(screen.getByText(/^No suggestion yet\./)).toBeInTheDocument()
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

  /** One template in the fixture store, taken out again after the case. */
  async function withTemplate(row: Record<string, unknown>, run: (created: { _id: string }) => Promise<void>) {
    const templates = (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).checklistTemplates
    const [created] = seedFixtureRows(templates, [{ nameAr: null, active: true, itemCount: (row.items as unknown[]).length, ...row }])
    const { _id } = created as { _id: string }
    try {
      await run({ _id })
    } finally {
      removeFixtureRows(templates, (entry) => entry._id === _id)
    }
  }

  const GROUPED = {
    name: 'Full check',
    items: [
      { key: 'pads', label: 'Front pads', section: 'Brakes', sectionAr: 'الفرامل', kind: 'mm' },
      { key: 'tread', label: 'Tread', section: 'Tyres', kind: 'mm' },
      { key: 'fluid', label: 'Brake fluid', section: 'Brakes', photoRequired: true },
    ],
  }

  it('groups the points by section, and saves a photo switch, a new section and a typed point together', async () => {
    await withTemplate(GROUPED, async ({ _id }) => {
      const update = vi
        .spyOn(repository.checklistTemplates, 'update')
        .mockImplementation(async (id, patch) => ({ ...(GROUPED as object), _id: id, ...(patch as object) }) as never)
      const user = userEvent.setup()
      renderWithProviders(<VehicleChecklist />, { role: 'owner' })
      await user.click(await screen.findByRole('radio', { name: /Full check/ }))

      const brakes = screen.getByRole('list', { name: 'Brakes' })
      expect(within(brakes).getAllByRole('listitem')).toHaveLength(2)
      expect(within(brakes).getByText('Measurement in mm')).toBeInTheDocument()
      expect(screen.getByRole('switch', { name: 'Photo required: Brake fluid' })).toBeChecked()

      await user.click(screen.getByRole('switch', { name: 'Photo required: Front pads' }))
      await user.click(screen.getByRole('switch', { name: 'Photo required: Brake fluid' }))
      expect(update).not.toHaveBeenCalled()

      await user.selectOptions(screen.getByRole('combobox', { name: 'Section' }), 'New section')
      await user.type(screen.getByRole('textbox', { name: 'Section name' }), 'Lights')
      await user.selectOptions(screen.getByRole('combobox', { name: 'Answer type' }), 'text')
      await user.type(screen.getByRole('textbox', { name: 'New item' }), 'Bulb code')
      await user.click(screen.getByRole('button', { name: 'Add item' }))
      expect(within(screen.getByRole('list', { name: 'Lights' })).getByText('Bulb code')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Save template' }))
      await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
      expect(update.mock.calls[0].slice(0, 2)).toEqual([
        _id,
        {
          items: [
            { ...GROUPED.items[0], photoRequired: true },
            GROUPED.items[1],
            { key: 'fluid', label: 'Brake fluid', section: 'Brakes' },
            { key: 'bulb-code', label: 'Bulb code', section: 'Lights', kind: 'text' },
          ],
        },
      ])
      update.mockRestore()
    })
  })

  it('corrects a point without changing its key, and keeps the draft while another template is open', async () => {
    await withTemplate(GROUPED, async () => {
      await withTemplate({ name: 'Short check', items: [{ key: 'horn', label: 'Horn' }] }, async () => {
        const update = vi
          .spyOn(repository.checklistTemplates, 'update')
          .mockImplementation(async (id, patch) => ({ ...(GROUPED as object), _id: id, ...(patch as object) }) as never)
        const user = userEvent.setup()
        renderWithProviders(<VehicleChecklist />, { role: 'owner' })
        await user.click(await screen.findByRole('radio', { name: /Full check/ }))
        await user.click(screen.getByRole('button', { name: 'Edit item: Tread' }))
        const dialog = await screen.findByRole('dialog', { name: 'Edit item' })
        const name = within(dialog).getByRole('textbox', { name: 'Item name' })
        await user.clear(name)
        await user.type(name, 'Tread depth')
        await user.type(within(dialog).getByRole('textbox', { name: 'Name in Arabic' }), 'عمق المداس')
        await user.click(within(dialog).getByRole('button', { name: 'Apply' }))

        await user.click(screen.getByRole('radio', { name: /Short check/ }))
        expect(screen.getByText('Horn')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Save template' })).toBeDisabled()
        await user.click(screen.getByRole('radio', { name: /Full check/ }))
        expect(screen.getByText('Tread depth')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Save template' }))
        await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
        expect((update.mock.calls[0][1] as { items: unknown[] }).items[1]).toEqual({
          key: 'tread',
          label: 'Tread depth',
          labelAr: 'عمق المداس',
          section: 'Tyres',
          kind: 'mm',
        })
        update.mockRestore()
      })
    })
  })

  it('shows a role that cannot edit the switches, but lets it change none', async () => {
    await withTemplate(GROUPED, async () => {
      const user = userEvent.setup()
      renderWithProviders(<VehicleChecklist />, { role: 'accountant' })
      await user.click(await screen.findByRole('radio', { name: /Full check/ }))
      expect(screen.getByRole('switch', { name: 'Photo required: Front pads' })).toBeDisabled()
      expect(screen.queryByRole('button', { name: 'Save template' })).toBeNull()
      expect(screen.queryByRole('button', { name: /^Edit item/ })).toBeNull()
    })
  })

  it('shows how often a template was used and the point most often set aside', async () => {
    await withTemplate(GROUPED, async ({ _id }) => {
      live.api = {
        checklistSummary: async () => ({
          checklists: 14, completed: 12, inProgress: 2, completedClean: 12, completedWithAttention: 0, completedWithFailures: 0, failedItems: 0,
          templates: 1, activeTemplates: 1,
          byTemplate: [{ templateId: _id, checklists: 14, mostSkipped: { key: 'tread', skipped: 5, answered: 12 } }],
        }),
      }
      const user = userEvent.setup()
      renderWithProviders(<VehicleChecklist />, { role: 'owner' })
      const radio = await screen.findByRole('radio', { name: /Full check/ })
      await user.click(radio)
      await waitFor(() => expect(radio).toHaveTextContent('Uses: 14'))
      const card = screen.getByRole('heading', { name: 'Suggestion only' }).parentElement as HTMLElement
      expect(card).toHaveTextContent(
        'Tread: marked not applicable in 42% of checklists completed in the last 12 months (5 of 12). Check that it belongs on this template.',
      )
    })
  })

  it('the walk says what each point still needs, and completes only when nothing is missing', async () => {
    const { _id: walkId } = seed('vehicleChecklists', {
      templateId: 't', templateName: 'Full check', vehicleLabel: 'Mazda 6 · RUH 7720',
      items: [
        { key: 'pads', label: 'Front pads', section: 'Brakes', kind: 'mm' },
        { key: 'code', label: 'DOT code', section: 'Tyres', kind: 'text' },
        { key: 'fluid', label: 'Brake fluid', section: 'Brakes', photoRequired: true },
      ],
      answers: [], status: 'in_progress', passCount: 0, attentionCount: 0, failCount: 0, naCount: 0, completedAt: null,
    })
    const answerChecklist = vi.fn(async () => ({}))
    const uploadChecklistPhoto = vi.fn(async () => {
      seed('workshopPhotos', {
        purpose: 'checklist', vehicleChecklistId: walkId, checklistItemKey: 'fluid', jobCardId: null, walkaroundId: null,
        partWarrantyId: null, caption: null, mimeType: 'image/jpeg', sizeBytes: 3, url: 'workshop-photos/x/content',
      })
      return {}
    })
    live.api = { checklistSummary: async () => null, answerChecklist, uploadChecklistPhoto }
    const user = userEvent.setup()
    renderWithProviders(<VehicleChecklist />, { role: 'owner' })
    await user.click((await screen.findAllByText('Mazda 6 · RUH 7720'))[0])
    const dialog = await screen.findByRole('dialog', { name: 'Walk Checklist' })
    const result = (label: string) => within(dialog).getByRole('combobox', { name: `Result: ${label}` })
    const complete = within(dialog).getByRole('button', { name: 'Complete' })

    await user.selectOptions(result('Front pads'), 'attention')
    await user.selectOptions(result('DOT code'), 'pass')
    await user.selectOptions(result('Brake fluid'), 'pass')
    expect(within(dialog).getByText('Still needed: Reading')).toBeInTheDocument()
    expect(within(dialog).getByText('Still needed: Text')).toBeInTheDocument()
    expect(within(dialog).getByText('Still needed: Photo')).toBeInTheDocument()
    expect(complete).toBeDisabled()

    await user.type(within(dialog).getByRole('textbox', { name: 'Measurement in mm: Front pads' }), '٣٫٥')
    await user.type(within(dialog).getByRole('textbox', { name: 'Text: DOT code' }), 'DOT 2319')
    expect(complete).toBeDisabled()
    const file = new File(['x'], 'fluid.jpg', { type: 'image/jpeg' })
    await user.upload(within(dialog).getByLabelText('Add photo: Brake fluid', { selector: 'input' }), file)
    expect(uploadChecklistPhoto).toHaveBeenCalledWith(walkId, 'fluid', file)
    await waitFor(() => expect(complete).toBeEnabled())

    /* Set aside, a point sends no reading even though one was typed. */
    await user.selectOptions(result('DOT code'), 'na')
    await user.click(complete)
    expect(answerChecklist).toHaveBeenCalledWith(
      walkId,
      [
        { key: 'pads', result: 'attention', hundredths: 350 },
        { key: 'code', result: 'na' },
        { key: 'fluid', result: 'pass' },
      ],
      true,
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
