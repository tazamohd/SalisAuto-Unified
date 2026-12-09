import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — `vi.mock` is hoisted above imports, so the repository seam below is
 * installed before the screen module is evaluated. */
import { NotificationsList } from '@/screens/notifications/NotificationsList'
import { RepositoryError } from '@/data/repository'

/** Sprint 6 (live-audit M1 follow-up): the mark-as-read toast used to print
 *  the raw English `cause.message` into an Arabic session. It now goes through
 *  `refusalText` (lib/refusal-text.ts): the server's bilingual `messages` when
 *  it sent them, else the Arabic catalogue line for the error's code — never
 *  the untranslated English sentence. */

const h = vi.hoisted(() => ({
  updateError: undefined as unknown,
  updated: [] as string[],
}))

const ROW = {
  _id: '01JNOTIF000000000000000001',
  _version: 1,
  title: 'Invoice INV-2026-0207 overdue',
  message: "Nasser Al-Dosari's invoice is past its due date.",
  category: 'invoice',
  severity: 'critical',
  read: false,
  readAt: null,
  link: null,
  createdAt: '2026-12-01T08:00:00.000Z',
}

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const collection = () => ({
    async list() {
      return { rows: [ROW], page: { page: 1, pageSize: 50, total: 1, totalPages: 1 } }
    },
    async get() {
      return ROW
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(id: string, patch: Record<string, unknown>) {
      h.updated.push(id)
      if (h.updateError) throw h.updateError
      return { ...ROW, ...patch }
    },
    async delete() {},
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
    repository: new Proxy({}, { get: () => collection() }),
  }
})

beforeEach(() => {
  h.updateError = undefined
  h.updated = []
})

/** Renders the feed in Arabic and clicks the row's mark-as-read action. */
async function markReadInArabic() {
  const user = userEvent.setup()
  renderWithProviders(<NotificationsList />, { role: 'owner', language: 'ar' })
  const row = (await screen.findByText(ROW.title)).closest('li')
  if (!row) throw new Error('no feed row around the seeded notification')
  await user.click(within(row).getByRole('button', { name: arabic('Mark as Read') }))
}

describe('NotificationsList — a refused write reads in Arabic, not in the server’s English', () => {
  it('shows the Arabic half of a bilingual refusal, never the raw cause.message', async () => {
    const english = 'Notifications are read-only while the feed is being migrated.'
    h.updateError = new RepositoryError('rule_violated', english, {
      messages: {
        en: english,
        ar: 'الإشعارات للقراءة فقط أثناء نقل السجل.',
      },
    })
    await markReadInArabic()

    expect(await screen.findByText('الإشعارات للقراءة فقط أثناء نقل السجل.')).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
    expect(screen.getByText(arabic('Could not update notification'))).toBeInTheDocument()
    expect(h.updated).toEqual([ROW._id])
  })

  it('falls back to the Arabic catalogue line for the code when the server sent no bilingual messages', async () => {
    const english = 'Your role cannot mark notifications as read.'
    h.updateError = new RepositoryError('forbidden', english)
    await markReadInArabic()

    expect(
      await screen.findByText(arabic('Your role cannot change this. Ask the workshop owner.'))
    ).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
  })
})
