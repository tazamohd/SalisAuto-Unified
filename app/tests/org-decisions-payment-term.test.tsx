import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository } from '@/data/repository'
import { OrgDecisionsSection } from '@/screens/admin/OrgDecisions'
import { renderWithProviders } from './helpers/render'

/** D-002 in the organization decisions editor: the value is one of the
 *  organization's payment terms, so the editor shows the term's name and
 *  offers a picker over the payment terms instead of a free text box, and
 *  saves the chosen term's id. */

type Fn = ReturnType<typeof vi.fn>
const live = vi.hoisted(() => ({
  editor: null as null | { list: Fn; set: Fn; clear: Fn },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get orgDecisionsEditor() {
      return live.editor
    },
  }
})

const TERM_30 = {
  _id: 'term-30',
  _version: 1,
  name: 'Net 30',
  nameAr: 'صافي 30 يومًا',
  lines: [{ valueType: 'balance' as const, days: 30, endOfMonth: false }],
  active: true,
}
const TERM_60 = {
  _id: 'term-60',
  _version: 1,
  name: 'Net 60',
  nameAr: 'صافي 60 يومًا',
  lines: [{ valueType: 'balance' as const, days: 60, endOfMonth: false }],
  active: true,
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the default payment term in the organization decisions editor', () => {
  it('shows the chosen term by name and saves the chosen term id', async () => {
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue({
      rows: [TERM_30, TERM_60],
      page: { page: 1, pageSize: 200, total: 2, totalPages: 1 },
    } as never)
    live.editor = {
      list: vi.fn().mockResolvedValue({
        rows: [
          {
            key: 'finance.defaultPaymentTermsDays',
            module: 'settings',
            decision: 'D-002',
            description: 'The organization’s payment term that sets the due date of the invoices it raises.',
            configured: true,
            value: 'term-30',
            updatedAt: null,
            version: 1,
            editable: true,
            input: { kind: 'paymentTerm' },
          },
        ],
      }),
      set: vi.fn().mockResolvedValue({}),
      clear: vi.fn().mockResolvedValue({}),
    }
    const user = userEvent.setup()
    renderWithProviders(<OrgDecisionsSection />, { role: 'owner' })

    const card = (await screen.findByText('Default payment terms')).closest('[data-setting]') as HTMLElement
    /* The term's name is the current value and the chosen option in the picker. */
    expect((await within(card).findAllByText('Net 30')).length).toBeGreaterThan(0)
    expect(within(card).getByText('One of the organization’s payment terms')).toBeInTheDocument()
    await within(card).findByRole('option', { name: 'Net 60' })

    await user.selectOptions(within(card).getByLabelText('Default payment terms'), 'term-60')
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(live.editor!.set).toHaveBeenCalledWith('finance.defaultPaymentTermsDays', 'term-60'),
    )
  })
})
