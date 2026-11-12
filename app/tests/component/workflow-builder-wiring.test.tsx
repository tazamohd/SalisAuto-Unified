import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WorkflowBuilder } from '@/screens/admin/WorkflowBuilder'
import { renderScreen } from '../helpers/render'

/** The live half of the MVP-14 / BLK-013 wiring. The screen reads and writes
 *  `workflowDefinitions` through the repository seam; this file mocks
 *  `@/data/repository` so that one collection is backed by a controllable
 *  store — everything else about the module (the spread keeps `repository`,
 *  `RepositoryError`, the session plumbing) is untouched.
 *
 *  What is pinned here is the persistence contract the blocker names: a
 *  workflow the UI builds reaches the collection's create/update with its
 *  step sequence as the definition JSON, so what a reload would list back is
 *  what was edited. */
const store = vi.hoisted(() => {
  const meta = { _id: '01JWORKFLOWDEFINITION01', _version: 1, _createdAt: '2026-10-01T00:00:00Z', _updatedAt: '2026-10-01T00:00:00Z' }
  return {
    meta,
    rows: [] as Record<string, unknown>[],
    reset() {
      this.rows = [
        {
          ...meta,
          name: 'Job Card Lifecycle',
          desc: 'Full job card workflow from check-in to delivery',
          status: 'Active',
          definition: {
            steps: [
              { icon: 'Car', label: 'Check-In' },
              { icon: 'Wrench', label: 'Repair' },
              { icon: 'Truck', label: 'Deliver' },
            ],
          },
        },
      ]
    },
  }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  const apply = (patch: Record<string, unknown>) => {
    const row = store.rows[0] as Record<string, unknown> | undefined
    const next = { ...(row ?? {}), ...patch } as Record<string, unknown>
    next._version = ((row?._version as number | undefined) ?? 0) + 1
    next._updatedAt = '2026-10-02T00:00:00Z'
    store.rows[0] = next
    return next
  }
  return {
    ...mod,
    repository: {
      ...mod.repository,
      workflowDefinitions: {
        list: () =>
          Promise.resolve({
            rows: store.rows.slice(),
            page: { page: 1, pageSize: 100, total: store.rows.length, totalPages: 1 },
          }),
        get: (id: string) =>
          Promise.resolve(
            store.rows.find((r) => r._id === id) ??
            store.rows.find((r) => (r as { name?: string }).name === id) ??
            store.rows[0]!,
          ),
        create: (input: Record<string, unknown>) => Promise.resolve(apply(input)),
        update: (_id: string, patch: Record<string, unknown>) => Promise.resolve(apply(patch)),
        delete: () => {
          store.rows = []
          return Promise.resolve()
        },
        bulkCreate: () => Promise.resolve([]),
        bulkUpdate: () => Promise.resolve([]),
        bulkDelete: () => Promise.resolve(),
      },
    },
  }
})

beforeEach(() => {
  store.reset()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('WorkflowBuilder — persisted through workflowDefinitions', () => {
  it('renders the rows and step sequence the collection returned', async () => {
    renderScreen(WorkflowBuilder, { role: 'owner' })

    expect(await screen.findByText('Job Card Lifecycle')).toBeInTheDocument()
    expect(screen.getByText('Full job card workflow from check-in to delivery')).toBeInTheDocument()
    // The steps come from the definition JSON, in order.
    expect(screen.getByText('Check-In')).toBeInTheDocument()
    expect(screen.getByText('Repair')).toBeInTheDocument()
    expect(screen.getByText('Deliver')).toBeInTheDocument()
  })

  it('saves an edited step sequence back through update — the survives-reload contract', async () => {
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Job Card Lifecycle')

    await user.click(screen.getByRole('button', { name: /Edit: Job Card Lifecycle/ }))

    const modal = await screen.findByRole('dialog')
    // The editor opens on the row the collection holds.
    expect(within(modal).getByDisplayValue('Job Card Lifecycle')).toBeInTheDocument()

    // Add a QC step to the sequence and label it.
    await user.click(within(modal).getByRole('button', { name: 'Add Step' }))
    const stepInputs = within(modal).getAllByLabelText('Step label')
    await user.type(stepInputs[stepInputs.length - 1]!, 'QC')
    await user.click(within(modal).getByRole('button', { name: 'Save Changes' }))

    // The collection's update carried the edited definition — what the next
    // list would return is the four-step workflow.
    await screen.findByText('QC')
    const saved = store.rows[0] as { definition: { steps: { label: string }[] } }
    expect(saved.definition.steps.map((s) => s.label)).toEqual([
      'Check-In',
      'Repair',
      'Deliver',
      'QC',
    ])
  })

  it('creates a new workflow through the collection with its steps as the definition', async () => {
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Job Card Lifecycle')

    await user.click(screen.getByRole('button', { name: 'New Workflow' }))
    const modal = await screen.findByRole('dialog')

    // "Name *" — the required marker renders inside the label.
    await user.type(within(modal).getByLabelText(/^Name/), 'Customer Onboarding')
    await user.type(within(modal).getByLabelText('Description'), 'Registration and vehicle setup')
    await user.click(within(modal).getByRole('button', { name: 'Add Step' }))
    const stepInputs = within(modal).getAllByLabelText('Step label')
    await user.type(stepInputs[0]!, 'Register')
    await user.click(within(modal).getByRole('button', { name: 'Create Workflow' }))

    expect(await screen.findByText('Customer Onboarding')).toBeInTheDocument()
    expect(screen.getByText('Register')).toBeInTheDocument()
    const created = store.rows[0] as {
      name: string
      status: string
      definition: { steps: { label: string }[] }
    }
    expect(created.name).toBe('Customer Onboarding')
    /* The writer's defaults are the server's job; the client sends what the
     *  builder produced. */
    expect(created.definition.steps).toEqual([{ icon: 'Check', label: 'Register' }])
  })
})
