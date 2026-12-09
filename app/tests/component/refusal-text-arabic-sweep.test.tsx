import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite — `vi.mock` is hoisted above imports, so the repository seam below is
 * installed before the screen modules are evaluated. */
import { DepartmentFormModal } from '@/screens/accounting/DepartmentFormModal'
import { ToolFormModal } from '@/screens/admin/ToolFormModal'
import { ObligationFormModal } from '@/screens/compliance/ObligationFormModal'
import { RepositoryError } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'

/** Sprint 6, live-platform audit M1 follow-up: these screens used to print the
 *  raw English `cause.message` into an Arabic session's toasts and form
 *  refusals. They now go through `refusalText` (lib/refusal-text.ts): the
 *  server's bilingual `messages` when it sent them, else the Arabic catalogue
 *  line for the error's code — never the untranslated English sentence. One
 *  representative screen per swept module group: accounting (toast),
 *  admin (toast), compliance (form-level refusal). */

const h = vi.hoisted(() => ({
  deleteError: undefined as unknown,
  updateError: undefined as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const collection = (key: string) => ({
    async list() {
      return { rows: [], page: { page: 1, pageSize: 1, total: 0, totalPages: 1 } }
    },
    async get(id: string) {
      throw new actual.RepositoryError('not_found', `No ${key} "${id}".`)
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(_id: string, patch: Record<string, unknown>) {
      if (h.updateError) throw h.updateError
      return patch
    },
    async delete(_id: string) {
      if (h.deleteError) throw h.deleteError
    },
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })

  return {
    ...actual,
    /* Deleting only exists on a live build; the mocked repository presents
     * itself as live so the Delete footer action is exercised. */
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

beforeEach(() => {
  h.deleteError = undefined
  h.updateError = undefined
})

/** Clicks the footer Delete, then the confirm dialog's Delete, in Arabic. */
async function deleteThroughConfirm() {
  const user = userEvent.setup()
  await screen.findByRole('dialog')
  await user.click(screen.getByRole('button', { name: arabic('Delete') }))
  const dialogs = await screen.findAllByRole('dialog')
  await user.click(
    within(dialogs[dialogs.length - 1]!).getByRole('button', { name: arabic('Delete') })
  )
}

describe('accounting/DepartmentFormModal — a refused delete reads in Arabic', () => {
  const DEPARTMENT = {
    _id: '01JDEPT000000000000000001',
    _version: 1,
    name: 'Operations',
    costCenter: 'OPS',
    head: 'Ahmed Al-Rashid',
  } as unknown as RowOf<'departments'>

  it('shows the Arabic half of a bilingual refusal, never the raw cause.message', async () => {
    const english = 'Department OPS still has expenses booked against it.'
    h.deleteError = new RepositoryError('rule_violated', english, {
      messages: { en: english, ar: 'قسم OPS لا تزال عليه مصروفات مسجّلة.' },
    })
    renderWithProviders(<DepartmentFormModal open onClose={vi.fn()} existingRecord={DEPARTMENT} />, {
      role: 'owner',
      language: 'ar',
    })
    await deleteThroughConfirm()

    expect(await screen.findByText('قسم OPS لا تزال عليه مصروفات مسجّلة.')).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
    expect(screen.getByText(arabic('Delete failed'))).toBeInTheDocument()
  })

  it('falls back to the Arabic catalogue line for the code when the server sent no bilingual messages', async () => {
    const english = 'Department OPS still has expenses booked against it.'
    h.deleteError = new RepositoryError('rule_violated', english)
    renderWithProviders(<DepartmentFormModal open onClose={vi.fn()} existingRecord={DEPARTMENT} />, {
      role: 'owner',
      language: 'ar',
    })
    await deleteThroughConfirm()

    expect(
      await screen.findByText(arabic('The server refused this because of a workshop rule.'))
    ).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
  })
})

describe('admin/ToolFormModal — a refused delete reads in Arabic', () => {
  const TOOL = {
    _id: '01JTOOL000000000000000001',
    _version: 1,
    name: 'Torque wrench',
    category: 'hand',
    status: 'available',
  } as unknown as RowOf<'workshopTools'>

  it('shows the Arabic half of a bilingual refusal, never the raw cause.message', async () => {
    const english = 'Tool Torque wrench is checked out and cannot be deleted.'
    h.deleteError = new RepositoryError('rule_violated', english, {
      messages: { en: english, ar: 'الأداة مفتاح العزم مُسلَّمة حالياً ولا يمكن حذفها.' },
    })
    renderWithProviders(<ToolFormModal open onClose={vi.fn()} existingRecord={TOOL} />, {
      role: 'owner',
      language: 'ar',
    })
    await deleteThroughConfirm()

    expect(
      await screen.findByText('الأداة مفتاح العزم مُسلَّمة حالياً ولا يمكن حذفها.')
    ).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
    expect(screen.getByText(arabic('Delete failed'))).toBeInTheDocument()
  })
})

describe('compliance/ObligationFormModal — a refused save reads in Arabic', () => {
  const OBLIGATION = {
    _id: '01JOBLG000000000000000001',
    _version: 1,
    title: 'Civil Defense safety certificate',
    regulator: 'Civil Defense',
    reference: '',
    category: 'certification',
    ownerName: '',
    dueDate: '',
    evidenceNote: '',
    notes: '',
    status: 'open',
  } as unknown as RowOf<'complianceObligations'>

  it('shows the Arabic half of a bilingual refusal in the form summary, never the raw cause.message', async () => {
    const english = 'Obligation is locked while an audit is in progress.'
    h.updateError = new RepositoryError('rule_violated', english, {
      messages: { en: english, ar: 'الالتزام مقفل أثناء سير التدقيق.' },
    })
    const user = userEvent.setup()
    renderWithProviders(<ObligationFormModal open onClose={vi.fn()} existingRecord={OBLIGATION} />, {
      role: 'owner',
      language: 'ar',
    })
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('button', { name: arabic('Save Changes') }))

    expect(await screen.findByText('الالتزام مقفل أثناء سير التدقيق.')).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
  })
})
