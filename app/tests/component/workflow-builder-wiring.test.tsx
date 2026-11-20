import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WorkflowBuilder, approverRolesFor, stepKeys } from '@/screens/admin/WorkflowBuilder'
import { renderScreen } from '../helpers/render'

/** The Workflow Builder authors through the tenant's `/workflow-builder`
 *  collection (`server/src/registry.ts`, contract `workflow.ts`): a new
 *  definition is created as a draft, an edit goes back under the row's
 *  version, and a status change is an edit like any other. The server's side
 *  of that contract is pinned in `server/tests/workflow-builder.test.ts`; this
 *  file pins what the screen sends, against a controllable
 *  `repository.workflowBuilder` and nothing else of the module changed. */
const store = vi.hoisted(() => {
  const meta = { _id: '01JWORKFLOWBUILDER000001', _version: 3, _createdAt: '2026-10-01T00:00:00Z', _updatedAt: '2026-10-01T00:00:00Z' }
  return {
    meta,
    rows: [] as Record<string, unknown>[],
    reset() {
      this.rows = [
        {
          ...meta,
          id: '01JWORKFLOWBUILDER000001',
          title: 'Parts approval',
          nameAr: 'اعتماد القطع',
          description: 'Two signatures before a requisition is approved',
          status: 'draft',
          appliesTo: 'requisition',
          steps: [
            { key: 'dept', title: 'Department sign-off', titleAr: 'اعتماد القسم', approverRole: 'procurement' },
            { key: 'finance', title: 'Finance sign-off', approverRole: 'accountant' },
          ],
          stepCount: 2,
          runnable: true,
          notRunnableReason: '',
          runCount: 4,
        },
      ]
    },
  }
})

const calls = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
}))

const rbac = vi.hoisted(() => ({ matrix: vi.fn() }))

vi.mock('@/screens/admin/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/admin/api')>()
  return { ...mod, getRbacMatrix: rbac.matrix }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    repository: {
      ...mod.repository,
      workflowBuilder: {
        list: () =>
          Promise.resolve({
            rows: store.rows.slice(),
            page: { page: 1, pageSize: 100, total: store.rows.length, totalPages: 1 },
          }),
        get: (id: string) => Promise.resolve(store.rows.find((r) => r._id === id) ?? store.rows[0]!),
        create: calls.create,
        update: calls.update,
        delete: () => Promise.reject(new Error('not deletable')),
        bulkCreate: () => Promise.resolve([]),
        bulkUpdate: () => Promise.resolve([]),
        bulkDelete: () => Promise.resolve(),
      },
    },
  }
})

beforeEach(() => {
  store.reset()
  rbac.matrix.mockRejectedValue(new Error('The fixture build cannot perform this action.'))
  calls.create.mockImplementation((input: Record<string, unknown>) => {
    const row = {
      ...input,
      _id: '01JWORKFLOWBUILDER000002',
      _version: 1,
      id: '01JWORKFLOWBUILDER000002',
      nameAr: input.nameAr ?? '',
      status: 'draft',
      runCount: 0,
    }
    store.rows = [row, ...store.rows]
    return Promise.resolve(row)
  })
  calls.update.mockImplementation((id: string, patch: Record<string, unknown>) => {
    const index = store.rows.findIndex((r) => r._id === id)
    const next = { ...store.rows[index], ...patch, _version: ((store.rows[index]?._version as number) ?? 0) + 1 }
    store.rows[index] = next
    return Promise.resolve(next)
  })
})

afterEach(() => {
  vi.clearAllMocks()
})

async function chooseApprover(modal: HTMLElement, index: number, role: string) {
  await userEvent.selectOptions(within(modal).getAllByRole('combobox', { name: 'Approver' })[index]!, role)
}

describe('WorkflowBuilder — authored through /workflow-builder', () => {
  it('lists each definition with its steps, approvers and status', async () => {
    renderScreen(WorkflowBuilder, { role: 'owner' })

    expect(await screen.findByText('Parts approval')).toBeInTheDocument()
    expect(screen.getByText('Two signatures before a requisition is approved')).toBeInTheDocument()
    expect(screen.getByText('Department sign-off')).toBeInTheDocument()
    expect(screen.getByText('Finance sign-off')).toBeInTheDocument()
    expect(screen.getByText('Purchase requisitions')).toBeInTheDocument()
    expect(screen.getByText('Draft')).toBeInTheDocument()
  })

  it('says why a definition will not run when it applies to nothing', async () => {
    store.rows[0] = { ...store.rows[0], appliesTo: '', runnable: false, notRunnableReason: 'This workflow does not say what it applies to.' }
    renderScreen(WorkflowBuilder, { role: 'owner' })

    expect(await screen.findByText('Choose what it applies to before it can run.')).toBeInTheDocument()
    expect(screen.getByText('Nothing yet')).toBeInTheDocument()
  })

  it('saves an edited chain under the row’s version, keeping the keys runs recorded', async () => {
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Parts approval')

    await user.click(screen.getByRole('button', { name: 'Edit: Parts approval' }))
    const modal = await screen.findByRole('dialog')
    expect(within(modal).getByDisplayValue('Parts approval')).toBeInTheDocument()
    expect(within(modal).getAllByLabelText('Step label').map((i) => (i as HTMLInputElement).value)).toEqual([
      'Department sign-off',
      'Finance sign-off',
    ])

    await user.click(within(modal).getByRole('button', { name: 'Add Step' }))
    const labels = within(modal).getAllByLabelText('Step label')
    await user.type(labels[2]!, 'Owner sign-off')
    await chooseApprover(modal, 2, 'owner')
    await user.click(within(modal).getByRole('button', { name: 'Save Changes' }))

    expect(calls.update).toHaveBeenCalledTimes(1)
    const [id, patch, options] = calls.update.mock.calls[0]!
    expect(id).toBe('01JWORKFLOWBUILDER000001')
    expect(options).toMatchObject({ version: 3 })
    expect(patch).toEqual({
      title: 'Parts approval',
      nameAr: 'اعتماد القطع',
      description: 'Two signatures before a requisition is approved',
      appliesTo: 'requisition',
      steps: [
        { key: 'dept', title: 'Department sign-off', titleAr: 'اعتماد القسم', approverRole: 'procurement' },
        { key: 'finance', title: 'Finance sign-off', approverRole: 'accountant' },
        { key: 'owner-sign-off', title: 'Owner sign-off', approverRole: 'owner' },
      ],
    })
    expect(await screen.findByText('Owner sign-off')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('creates a definition with its chain and no status — a new one is always a draft', async () => {
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Parts approval')

    await user.click(screen.getByRole('button', { name: 'New Workflow' }))
    const modal = await screen.findByRole('dialog')
    await user.type(within(modal).getByLabelText('Name'), 'Tyre orders')
    await user.selectOptions(within(modal).getByLabelText('Applies to'), 'requisition')
    await user.type(within(modal).getAllByLabelText('Step label')[0]!, 'Manager sign-off')
    await chooseApprover(modal, 0, 'manager')
    await user.click(within(modal).getByRole('button', { name: 'Create Workflow' }))

    expect(calls.create).toHaveBeenCalledTimes(1)
    expect(calls.create.mock.calls[0]![0]).toEqual({
      title: 'Tyre orders',
      appliesTo: 'requisition',
      steps: [{ key: 'manager-sign-off', title: 'Manager sign-off', approverRole: 'manager' }],
    })
    expect(await screen.findByText('Tyre orders')).toBeInTheDocument()
  })

  it('will not send a step with no approver, and says what is missing', async () => {
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Parts approval')

    await user.click(screen.getByRole('button', { name: 'New Workflow' }))
    const modal = await screen.findByRole('dialog')
    await user.type(within(modal).getByLabelText('Name'), 'Half done')
    await user.type(within(modal).getAllByLabelText('Step label')[0]!, 'Check')
    await user.click(within(modal).getByRole('button', { name: 'Create Workflow' }))

    expect(within(modal).getByRole('alert')).toHaveTextContent('Each step needs a label and an approver who may decide it.')
    expect(calls.create).not.toHaveBeenCalled()
  })

  it('offers only roles that may approve a requisition once the chain applies to one', async () => {
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Parts approval')
    await user.click(screen.getByRole('button', { name: 'New Workflow' }))
    const modal = await screen.findByRole('dialog')
    const approver = within(modal).getAllByRole('combobox', { name: 'Approver' })[0]!
    const offered = () => within(approver).getAllByRole('option').map((o) => (o as HTMLOptionElement).value).filter(Boolean)

    expect(offered()).toContain('technician')
    await user.selectOptions(within(modal).getByLabelText('Applies to'), 'requisition')
    expect(offered()).toEqual(approverRolesFor('requisition'))
    expect(offered()).not.toContain('technician')
    expect(offered()).toEqual(expect.arrayContaining(['owner', 'manager', 'accountant', 'procurement']))
  })

  it('offers the roles the tenant’s own matrix lets approve, not the shipped defaults', async () => {
    const { PERMS } = await import('@/data/generated/rbac')
    const procurement = { ...(PERMS as Record<string, Record<string, string>>).procurement, technician: 'va', manager: 'v' }
    rbac.matrix.mockResolvedValue({ ...PERMS, procurement })
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Parts approval')
    await waitFor(() => expect(rbac.matrix).toHaveBeenCalled())

    await user.click(screen.getByRole('button', { name: 'New Workflow' }))
    const modal = await screen.findByRole('dialog')
    await user.selectOptions(within(modal).getByLabelText('Applies to'), 'requisition')
    const approver = within(modal).getAllByRole('combobox', { name: 'Approver' })[0]!
    const offered = within(approver).getAllByRole('option').map((o) => (o as HTMLOptionElement).value).filter(Boolean)
    expect(offered).toContain('technician')
    expect(offered).not.toContain('manager')
  })

  it('does not ask for the matrix for a role that cannot author a chain', async () => {
    renderScreen(WorkflowBuilder, { role: 'manager' })
    await screen.findByText('Parts approval')
    expect(rbac.matrix).not.toHaveBeenCalled()
  })

  it('activates through an edit, and shows the server’s refusal when there is one', async () => {
    const { RepositoryError } = await import('@/data/repository')
    const user = userEvent.setup()
    renderScreen(WorkflowBuilder, { role: 'owner' })
    await screen.findByText('Parts approval')

    calls.update.mockRejectedValueOnce(new RepositoryError('conflict', 'Another workflow is already active for requisitions.'))
    await user.click(screen.getByRole('button', { name: 'Activate: Parts approval' }))

    expect(calls.update).toHaveBeenCalledWith('01JWORKFLOWBUILDER000001', { status: 'active' }, expect.objectContaining({ version: 3 }))
    expect(await screen.findByText('Another workflow is already active for requisitions.')).toBeInTheDocument()
    expect(screen.getByText('The workflow was not saved')).toBeInTheDocument()
  })

  it('gives a role without the authoring grant the list and nothing to change it with', async () => {
    renderScreen(WorkflowBuilder, { role: 'manager' })
    expect(await screen.findByText('Parts approval')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New Workflow' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Edit:/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Activate:/ })).not.toBeInTheDocument()
  })
})

describe('stepKeys', () => {
  it('keeps saved keys, derives new ones from the title, and never repeats one', () => {
    expect(
      stepKeys([
        { key: 'dept', title: 'Department' },
        { title: 'Dept' },
        { title: 'dept' },
        { title: 'اعتماد' },
      ]),
    ).toEqual(['dept', 'dept-2', 'dept-3', 'step-4'])
  })

  it('stays within the contract’s forty characters', () => {
    const [key] = stepKeys([{ title: 'A very long approval step title that keeps going and going' }])
    expect(key!.length).toBeLessThanOrEqual(40)
  })
})
