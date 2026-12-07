import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — `vi.mock` is hoisted above imports, so the repository seam below is
 * installed before the screen module is evaluated. */
import { FranchiseUnitFormModal } from '@/screens/enterprise/FranchiseUnitFormModal'
import { RepositoryError } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'

/** Sprint 6 (live-audit M1 follow-up): the delete toast used to print the raw
 *  English `cause.message` into an Arabic session. It now goes through
 *  `refusalText` (lib/refusal-text.ts): the server's bilingual `messages` when
 *  it sent them, else the Arabic catalogue line for the error's code — never
 *  the untranslated English sentence. */

const h = vi.hoisted(() => ({
  deleteError: undefined as unknown,
  deleted: [] as string[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const collection = () => ({
    async list() {
      return { rows: [], page: { page: 1, pageSize: 1, total: 0, totalPages: 1 } }
    },
    async get(id: string) {
      throw new actual.RepositoryError('not_found', `No record "${id}".`)
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(_id: string, patch: Record<string, unknown>) {
      return patch
    },
    async delete(id: string) {
      h.deleted.push(id)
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
    repository: new Proxy({}, { get: () => collection() }),
  }
})

const UNIT = {
  _id: '01JFRUNIT00000000000000001',
  _version: 1,
  branchId: '01JBRANCH00000000000000001',
  branchName: 'Al-Olaya',
  franchiseeName: 'Majed Al-Otaibi',
  franchiseeContact: '+966 55 000 2222',
  agreementStart: '2026-01-01',
  agreementEnd: null,
  royaltyRateBps: 750,
  feeHalalas: 5_000_000,
  status: 'active',
  notes: '',
} as unknown as RowOf<'franchiseUnits'>

beforeEach(() => {
  h.deleteError = undefined
  h.deleted = []
})

/** Opens the edit modal in Arabic and runs the delete through its confirm. */
async function deleteInArabic() {
  const user = userEvent.setup()
  renderWithProviders(<FranchiseUnitFormModal open onClose={vi.fn()} existingRecord={UNIT} />, {
    role: 'owner',
    language: 'ar',
  })
  await screen.findByRole('dialog')
  await user.click(screen.getByRole('button', { name: arabic('Delete') }))
  const dialogs = await screen.findAllByRole('dialog')
  await user.click(
    within(dialogs[dialogs.length - 1]!).getByRole('button', { name: arabic('Delete') })
  )
}

describe('FranchiseUnitFormModal — a refused delete reads in Arabic, not in the server’s English', () => {
  it('shows the Arabic half of a bilingual refusal, never the raw cause.message', async () => {
    const english = 'This franchise unit has royalty invoices and cannot be deleted.'
    h.deleteError = new RepositoryError('rule_violated', english, {
      messages: {
        en: english,
        ar: 'وحدة الامتياز هذه لها فواتير إتاوات ولا يمكن حذفها.',
      },
    })
    await deleteInArabic()

    expect(
      await screen.findByText('وحدة الامتياز هذه لها فواتير إتاوات ولا يمكن حذفها.')
    ).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
    expect(screen.getByText(arabic('Delete failed'))).toBeInTheDocument()
    expect(h.deleted).toEqual([UNIT._id])
  })

  it('falls back to the Arabic catalogue line for the code when the server sent no bilingual messages', async () => {
    const english = 'This franchise unit has royalty invoices and cannot be deleted.'
    h.deleteError = new RepositoryError('rule_violated', english)
    await deleteInArabic()

    expect(
      await screen.findByText(arabic('The server refused this because of a workshop rule.'))
    ).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
  })
})
