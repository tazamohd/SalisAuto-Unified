import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'
import { STORAGE_KEYS } from '@/lib/storage'
import { parseSavedWorkflows } from '@/screens/admin/WorkflowBuilder'

/** Workflow Builder used to keep drafts only on the device (`salis-workflows`).
 *  Definitions now live in the tenant's `/workflow-builder` collection, so the
 *  screen writes nothing to device storage. A draft left there from before is
 *  not lost: it is listed, can be opened in the editor and saved to the
 *  organization — after which the device copy is removed — or deleted. */
const create = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  const page = { page: 1, pageSize: 100, total: 0, totalPages: 1 }
  return {
    ...mod,
    repository: {
      ...mod.repository,
      workflowBuilder: {
        ...mod.repository.workflowBuilder,
        list: () => Promise.resolve({ rows: [], page }),
        create,
      },
    },
  }
})

const KEY = STORAGE_KEYS.workflows

const LEFT_ON_DEVICE = {
  id: 'wf-reload-1',
  name: 'Rebuild estimate flow',
  desc: 'Rebuilt after the pricing change',
  steps: ['Estimate', 'Review', 'Approve'],
  savedAt: '2026-10-15T09:00:00.000Z',
}

beforeEach(() => {
  create.mockImplementation((input: Record<string, unknown>) =>
    Promise.resolve({ ...input, _id: '01JWORKFLOWBUILDER000009', _version: 1, id: '01JWORKFLOWBUILDER000009', nameAr: '', status: 'draft' }),
  )
})

afterEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
})

describe('Workflow Builder — drafts left on the device', () => {
  it('lists a device draft and opens it in the editor with its steps', async () => {
    window.localStorage.setItem(KEY, JSON.stringify([LEFT_ON_DEVICE]))
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })

    const section = screen.getByRole('region', { name: 'Drafts on this device' })
    expect(within(section).getByText('Rebuild estimate flow')).toBeInTheDocument()
    await userEvent.click(within(section).getByRole('button', { name: 'Open in editor: Rebuild estimate flow' }))

    const modal = await screen.findByRole('dialog')
    expect(within(modal).getByDisplayValue('Rebuild estimate flow')).toBeInTheDocument()
    expect(within(modal).getByDisplayValue('Rebuilt after the pricing change')).toBeInTheDocument()
    expect(within(modal).getAllByLabelText('Step label').map((i) => (i as HTMLInputElement).value)).toEqual([
      'Estimate',
      'Review',
      'Approve',
    ])
  })

  it('saves it to the organization, then removes the device copy', async () => {
    window.localStorage.setItem(KEY, JSON.stringify([LEFT_ON_DEVICE]))
    const user = userEvent.setup()
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })

    await user.click(screen.getByRole('button', { name: 'Open in editor: Rebuild estimate flow' }))
    const modal = await screen.findByRole('dialog')
    for (const approver of within(modal).getAllByRole('combobox', { name: 'Approver' })) {
      await user.selectOptions(approver, 'manager')
    }
    await user.click(within(modal).getByRole('button', { name: 'Create Workflow' }))

    expect(create).toHaveBeenCalledWith(
      {
        title: 'Rebuild estimate flow',
        description: 'Rebuilt after the pricing change',
        steps: [
          { key: 'estimate', title: 'Estimate', approverRole: 'manager' },
          { key: 'review', title: 'Review', approverRole: 'manager' },
          { key: 'approve', title: 'Approve', approverRole: 'manager' },
        ],
      },
      undefined,
    )
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Drafts on this device' })).not.toBeInTheDocument())
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual([])
  })

  it('keeps the device copy when the server refuses the save', async () => {
    const { RepositoryError } = await import('@/data/repository')
    create.mockRejectedValueOnce(new RepositoryError('validation', 'title: Required'))
    window.localStorage.setItem(KEY, JSON.stringify([LEFT_ON_DEVICE]))
    const user = userEvent.setup()
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })

    await user.click(screen.getByRole('button', { name: 'Open in editor: Rebuild estimate flow' }))
    const modal = await screen.findByRole('dialog')
    for (const approver of within(modal).getAllByRole('combobox', { name: 'Approver' })) {
      await user.selectOptions(approver, 'manager')
    }
    await user.click(within(modal).getByRole('button', { name: 'Create Workflow' }))

    expect(await screen.findByText('title: Required')).toBeInTheDocument()
    expect(parseSavedWorkflows(window.localStorage.getItem(KEY))).toHaveLength(1)
  })

  it('opens a draft longer than the limit whole, and will not save or forget it until steps are removed', async () => {
    const long = { ...LEFT_ON_DEVICE, steps: Array.from({ length: 12 }, (_, i) => `Step ${i + 1}`) }
    window.localStorage.setItem(KEY, JSON.stringify([long]))
    const user = userEvent.setup()
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })

    await user.click(screen.getByRole('button', { name: 'Open in editor: Rebuild estimate flow' }))
    const modal = await screen.findByRole('dialog')
    expect(within(modal).getAllByLabelText('Step label')).toHaveLength(12)
    for (const approver of within(modal).getAllByRole('combobox', { name: 'Approver' })) {
      await user.selectOptions(approver, 'manager')
    }
    await user.click(within(modal).getByRole('button', { name: 'Create Workflow' }))

    expect(within(modal).getByRole('alert')).toHaveTextContent('A workflow can have at most 10 steps. Remove the extra steps before saving.')
    expect(create).not.toHaveBeenCalled()
    expect(parseSavedWorkflows(window.localStorage.getItem(KEY))[0]!.steps).toHaveLength(12)
  })

  it('deletes a device draft from storage', async () => {
    window.localStorage.setItem(KEY, JSON.stringify([LEFT_ON_DEVICE]))
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })

    await userEvent.click(screen.getByRole('button', { name: 'Delete draft: Rebuild estimate flow' }))
    expect(screen.queryByText('Rebuild estimate flow')).not.toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual([])
  })

  it('keeps a corrupted storage value from crashing the screen', async () => {
    window.localStorage.setItem(KEY, '{not json')
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })
    expect(await screen.findByText('No workflows defined yet')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Drafts on this device' })).not.toBeInTheDocument()
  })

  it('writes nothing to device storage when a workflow is created', async () => {
    const user = userEvent.setup()
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderScreen(WorkflowBuilder, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: 'New Workflow' }))
    const modal = await screen.findByRole('dialog')
    await user.type(within(modal).getByLabelText('Name'), 'Server only')
    await user.type(within(modal).getAllByLabelText('Step label')[0]!, 'Sign')
    await user.selectOptions(within(modal).getAllByRole('combobox', { name: 'Approver' })[0]!, 'owner')
    await user.click(within(modal).getByRole('button', { name: 'Create Workflow' }))

    expect(create).toHaveBeenCalledTimes(1)
    expect(window.localStorage.getItem(KEY)).toBeNull()
  })
})
