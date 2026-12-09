import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite — `vi.mock` is hoisted above imports, so the repository seam below is
 * installed before the screen modules are evaluated. */
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { TechnicianFormModal } from '@/screens/registry/TechnicianFormModal'
import { SegmentFormModal } from '@/screens/crm/SegmentFormModal'
import { RepositoryError } from '@/data/repository'
import type { AppointmentRow, RowOf } from '@/data/repository'

/** Sprint 6 sweep (live-platform audit M1 follow-up): the delete toasts of the
 *  workshop, registry and crm modules used to print the raw English
 *  `cause.message` into an Arabic session. They now go through `refusalText`
 *  (lib/refusal-text.ts): the server's bilingual `messages` when it sent them,
 *  else the Arabic catalogue line for the error's code — never the
 *  untranslated English sentence. One representative screen per module here;
 *  the call-center half lives in call-center.test.tsx beside that screen's
 *  existing seams. */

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
     * itself as live so each Delete footer action is exercised. */
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const APPOINTMENT = {
  _id: '01JAPPT0000000000000000001',
  _version: 1,
  id: 'APT-2026-0042',
  cust: 'Ahmed Al-Rashid',
  plate: 'RUH 4821',
  veh: 'Toyota Camry 2022',
  vehicleBrand: 'Toyota',
  vehicleSeries: 'Camry',
  vehicleModel: null,
  vehicleYear: 2022,
  vin: null,
  svc: 'Oil Change',
  scheduledDate: '2026-03-02',
  time: '9:00 AM',
  mins: 60,
  bay: 'Bay 1',
  status: 'awaiting',
} as unknown as AppointmentRow

const TECHNICIAN = {
  _id: '01JTECH0000000000000000001',
  _version: 1,
  name: 'Khalid Al-Otaibi',
  specialty: 'Engine',
} as unknown as RowOf<'technicians'>

const SEGMENT = {
  _id: '01JSEG0000000000000000001',
  _version: 1,
  name: 'High-value fleet customers',
  rules: 'Total Spent > 10,000 SAR',
} as unknown as RowOf<'segments'>

const ENGLISH = 'This record is referenced by posted documents and cannot be deleted.'
const ARABIC_HALF = 'هذا السجل مرتبط بمستندات مرحّلة ولا يمكن حذفه.'

beforeEach(() => {
  h.deleteError = new RepositoryError('rule_violated', ENGLISH, {
    messages: { en: ENGLISH, ar: ARABIC_HALF },
  })
  h.deleted = []
})

/** Runs the open modal's delete through its lifecycle confirm, in Arabic. */
async function deleteViaConfirm(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('dialog')
  await user.click(screen.getByRole('button', { name: arabic('Delete') }))
  const dialogs = await screen.findAllByRole('dialog')
  await user.click(
    within(dialogs[dialogs.length - 1]!).getByRole('button', { name: arabic('Delete') })
  )
}

async function expectArabicRefusal(expectedDeletedId: string) {
  expect(await screen.findByText(ARABIC_HALF)).toBeInTheDocument()
  expect(screen.queryByText(ENGLISH)).toBeNull()
  expect(screen.getByText(arabic('Delete failed'))).toBeInTheDocument()
  expect(h.deleted).toEqual([expectedDeletedId])
}

describe('a refused delete reads in Arabic, never in the server’s English (M1 sweep)', () => {
  it('workshop — AppointmentForm shows the Arabic half of a bilingual refusal', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentForm open onClose={() => {}} existingRecord={APPOINTMENT} />, {
      role: 'owner',
      language: 'ar',
    })
    await deleteViaConfirm(user)
    await expectArabicRefusal('01JAPPT0000000000000000001')
  })

  it('registry — TechnicianFormModal shows the Arabic half of a bilingual refusal', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianFormModal open onClose={() => {}} existingRecord={TECHNICIAN} />, {
      role: 'owner',
      language: 'ar',
    })
    await deleteViaConfirm(user)
    await expectArabicRefusal('01JTECH0000000000000000001')
  })

  it('crm — SegmentFormModal shows the Arabic half of a bilingual refusal', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SegmentFormModal open onClose={() => {}} existingRecord={SEGMENT} />, {
      role: 'owner',
      language: 'ar',
    })
    await deleteViaConfirm(user)
    await expectArabicRefusal('01JSEG0000000000000000001')
  })

  it('falls back to the Arabic catalogue line for the code when the server sent no bilingual messages', async () => {
    h.deleteError = new RepositoryError('rule_violated', ENGLISH)
    const user = userEvent.setup()
    renderWithProviders(<SegmentFormModal open onClose={() => {}} existingRecord={SEGMENT} />, {
      role: 'owner',
      language: 'ar',
    })
    await deleteViaConfirm(user)
    expect(
      await screen.findByText(arabic('The server refused this because of a workshop rule.'))
    ).toBeInTheDocument()
    expect(screen.queryByText(ENGLISH)).toBeNull()
  })
})
