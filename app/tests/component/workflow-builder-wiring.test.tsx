import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WorkflowBuilder } from '@/screens/admin/WorkflowBuilder'
import { STORAGE_KEYS } from '@/lib/storage'
import { renderScreen } from '../helpers/render'

/** The repository wiring of the Workflow Builder screen.
 *
 *  The screen reads the `workflowBuilder` collection (server path
 *  `workflow-builder`: title / nameAr / description / status / runCount)
 *  through the repository seam, and keeps what its author builds as a
 *  device-local draft — there is no workflow engine to run one yet, so the
 *  screen never writes to the collection. This file mocks `@/data/repository`
 *  so that one collection is backed by a controllable store and its write
 *  methods are spies; everything else about the module is untouched.
 *
 *  (An earlier version of this file targeted a `workflowDefinitions`
 *  collection with a step-sequence editor; that design was never built.
 *  Draft storage itself is covered by `tests/workflow-builder-persistence`.) */
const store = vi.hoisted(() => {
  const meta = { _id: '01JWORKFLOWBUILDER00001', _version: 1, _createdAt: '2026-10-01T00:00:00Z', _updatedAt: '2026-10-01T00:00:00Z' }
  return {
    rows: [] as Record<string, unknown>[],
    fail: false,
    reset() {
      this.fail = false
      this.rows = [
        {
          ...meta,
          id: 'WF-0001',
          title: 'Job Card Lifecycle',
          nameAr: 'دورة أمر العمل',
          description: 'Full job card workflow from check-in to delivery',
          status: 'active',
          runCount: 42,
        },
      ]
    },
  }
})

const writes = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    repository: {
      ...mod.repository,
      workflowBuilder: {
        list: () =>
          store.fail
            ? Promise.reject(new Error('workflow-builder is unavailable'))
            : Promise.resolve({
                rows: store.rows.slice(),
                page: { page: 1, pageSize: 100, total: store.rows.length, totalPages: 1 },
              }),
        get: (id: string) => Promise.resolve(store.rows.find((r) => r._id === id) ?? store.rows[0]!),
        create: writes.create,
        update: writes.update,
        delete: writes.delete,
        bulkCreate: writes.create,
        bulkUpdate: writes.update,
        bulkDelete: writes.delete,
      },
    },
  }
})

beforeEach(() => {
  store.reset()
})

afterEach(() => {
  vi.clearAllMocks()
  window.localStorage.removeItem(STORAGE_KEYS.workflows)
})

describe('WorkflowBuilder — reads the workflowBuilder collection', () => {
  it('renders the rows the collection returned: title, status, runs and description', async () => {
    renderScreen(WorkflowBuilder, { role: 'owner' })

    const title = await screen.findByText('Job Card Lifecycle')
    const row = title.closest('tr')
    expect(row).not.toBeNull()
    const cells = within(row as HTMLElement)
    expect(cells.getByText('active')).toBeInTheDocument()
    expect(cells.getByText('42')).toBeInTheDocument()
    expect(cells.getByText('Full job card workflow from check-in to delivery')).toBeInTheDocument()
  })

  it('reports a failed read with a retry instead of an empty register', async () => {
    store.fail = true
    renderScreen(WorkflowBuilder, { role: 'owner' })

    expect(await screen.findByText('Could not load workflows', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByText('No workflows defined yet')).not.toBeInTheDocument()
  })

  it('keeps an authored workflow as a device draft and never writes it to the collection', async () => {
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Job Card Lifecycle')

    await user.click(screen.getByRole('button', { name: 'New Workflow' }))
    const modal = await screen.findByRole('dialog')
    await user.type(within(modal).getByLabelText(/^Name/), 'Customer Onboarding')
    await user.type(within(modal).getByLabelText('Description'), 'Registration and vehicle setup')
    await user.type(within(modal).getByLabelText(/Steps \(comma-separated\)/), 'Register, Add vehicle')
    await user.click(within(modal).getByRole('button', { name: 'Save draft' }))

    const drafts = await screen.findByRole('region', { name: 'Saved drafts' })
    expect(within(drafts).getByText('Customer Onboarding')).toBeInTheDocument()
    expect(within(drafts).getByText('Register')).toBeInTheDocument()
    expect(within(drafts).getByText('Add vehicle')).toBeInTheDocument()

    // The collection is read-only from this screen: no create/update reached it.
    expect(writes.create).not.toHaveBeenCalled()
    expect(writes.update).not.toHaveBeenCalled()
    // The server row is untouched beside the new draft.
    expect(screen.getByText('Job Card Lifecycle')).toBeInTheDocument()
  })
})
