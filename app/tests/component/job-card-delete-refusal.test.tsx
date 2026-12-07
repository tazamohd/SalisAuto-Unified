import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — `vi.mock` is hoisted above imports, so the repository seam below is
 * installed before the screen module is evaluated. */
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import { RepositoryError } from '@/data/repository'
import type { JobRow } from '@/screens/workshop/stages'

/** Live-platform audit follow-up: the delete toast used to print the raw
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
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const JOB: JobRow = {
  id: 'A3F8B2C1',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  st: 'in_progress',
  pr: 'medium',
  _id: '01JJOB0000000000000000001',
  _version: 1,
  vehicleBrand: 'Toyota',
  vehicleSeries: 'Camry',
  vehicleModel: null,
  vehicleYear: 2022,
  odometerKm: 45200,
}

beforeEach(() => {
  h.deleteError = undefined
  h.deleted = []
})

/** Opens the edit form in Arabic and runs the delete through its confirm. */
async function deleteInArabic(onClose: () => void) {
  const user = userEvent.setup()
  renderWithProviders(<JobCardForm open onClose={onClose} job={JOB} />, {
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

describe('JobCardForm — a refused delete reads in Arabic, not in the server’s English', () => {
  it('shows the Arabic half of a bilingual refusal, never the raw cause.message', async () => {
    const english = 'Job card A3F8B2C1 has posted invoices and cannot be deleted.'
    h.deleteError = new RepositoryError('rule_violated', english, {
      messages: {
        en: english,
        ar: 'بطاقة العمل A3F8B2C1 لها فواتير مرحّلة ولا يمكن حذفها.',
      },
    })
    const onClose = vi.fn()
    await deleteInArabic(onClose)

    expect(
      await screen.findByText('بطاقة العمل A3F8B2C1 لها فواتير مرحّلة ولا يمكن حذفها.')
    ).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
    expect(screen.getByText(arabic('Delete failed'))).toBeInTheDocument()
    expect(h.deleted).toEqual([JOB._id])
    expect(onClose, 'a refused delete keeps the form open').not.toHaveBeenCalled()
  })

  it('falls back to the Arabic catalogue line for the code when the server sent no bilingual messages', async () => {
    const english = 'Job card A3F8B2C1 has posted invoices and cannot be deleted.'
    h.deleteError = new RepositoryError('rule_violated', english)
    await deleteInArabic(vi.fn())

    expect(
      await screen.findByText(arabic('The server refused this because of a workshop rule.'))
    ).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
  })
})
