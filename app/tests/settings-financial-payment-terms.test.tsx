import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository } from '@/data/repository'
import { FinancialSettings } from '@/screens/settings/FinancialSettings'
import { computeDueDate } from '@contract/payment-term'
import { workshopToday } from '@/lib/workshopTimeZone'
import { formatDate } from '@/lib/formatDate'
import { arabic, renderWithProviders } from './helpers/render'

/** D-002 on the Financial Settings screen (task 1.5.3).
 *
 *  The organization's default payment term is one of its existing payment
 *  terms (a `paymentTerms` row), not a free number of days: the screen names
 *  the chosen term and previews the due date it gives an invoice raised today,
 *  computed from the term's own lines on the workshop's day (Riyadh) and drawn
 *  in the session's language. The dates are counted from the shared
 *  `workshopToday()` helper, not written down, so the test cannot expire. */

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
    get organizationApi() {
      return {
        taxProfile: async () => ({
          name: 'SALIS AUTO Riyadh',
          nameAr: null,
          vatNumber: '300123456700003',
          crNumber: '1010999888',
          vatRateBps: 1500,
          vatRateSource: 'deployment-configuration',
        }),
      }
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

const paged = (rows: unknown[]) => ({
  rows,
  page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 },
})

const decision = (over: Record<string, unknown> = {}) => ({
  key: 'finance.defaultPaymentTermId',
  module: 'settings',
  decision: 'D-002',
  description: 'The organization’s payment term that sets the due date of the invoices it raises.',
  configured: true,
  value: 'term-30',
  updatedAt: null,
  version: 1,
  editable: true,
  input: { kind: 'paymentTerm' },
  ...over,
})

beforeEach(() => {
  live.editor = null
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Financial Settings — the default payment term', () => {
  it('names the chosen term, previews the due date for an invoice raised today, and saves the chosen term id', async () => {
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(paged([TERM_30, TERM_60]) as never)
    live.editor = {
      list: vi.fn().mockResolvedValue({ rows: [decision()] }),
      set: vi.fn().mockResolvedValue({}),
      clear: vi.fn().mockResolvedValue({}),
    }
    const user = userEvent.setup()
    renderWithProviders(<FinancialSettings />, { role: 'owner' })

    expect(await screen.findByText('Default payment terms')).toBeInTheDocument()
    expect((await screen.findAllByText('Net 30')).length).toBeGreaterThan(0)

    const today = workshopToday()
    const dueThirty = computeDueDate(today, TERM_30)
    await waitFor(() =>
      expect(screen.getByTestId('default-terms-preview').textContent).toContain(formatDate(dueThirty, 'en')),
    )

    await user.selectOptions(screen.getByLabelText('Default payment terms'), 'term-60')
    const dueSixty = computeDueDate(today, TERM_60)
    expect(screen.getByTestId('default-terms-preview').textContent).toContain(formatDate(dueSixty, 'en'))

    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(live.editor!.set).toHaveBeenCalledWith('finance.defaultPaymentTermId', 'term-60'))
  })

  it('draws the sentence, the term name and the due date in Arabic', async () => {
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(paged([TERM_30]) as never)
    live.editor = {
      list: vi.fn().mockResolvedValue({ rows: [decision()] }),
      set: vi.fn().mockResolvedValue({}),
      clear: vi.fn().mockResolvedValue({}),
    }
    renderWithProviders(<FinancialSettings />, { role: 'owner', language: 'ar' })

    expect(await screen.findByText(arabic('Default payment terms'))).toBeInTheDocument()
    expect((await screen.findAllByText(TERM_30.nameAr)).length).toBeGreaterThan(0)
    const due = computeDueDate(workshopToday(), TERM_30)
    await waitFor(() => {
      const preview = screen.getByTestId('default-terms-preview')
      expect(preview.textContent).toContain(arabic('An invoice raised today would be due on'))
      expect(preview.textContent).toContain(formatDate(due, 'ar'))
    })
  })

  it('is view-only for a role that cannot edit settings, and still shows the preview', async () => {
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(paged([TERM_30]) as never)
    live.editor = {
      list: vi.fn().mockResolvedValue({ rows: [decision({ editable: false })] }),
      set: vi.fn().mockResolvedValue({}),
      clear: vi.fn().mockResolvedValue({}),
    }
    renderWithProviders(<FinancialSettings />, { role: 'accountant' })

    expect(await screen.findByText('Default payment terms')).toBeInTheDocument()
    expect((await screen.findAllByText('Net 30')).length).toBeGreaterThan(0)
    expect(screen.getByText(/View only/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    const due = computeDueDate(workshopToday(), TERM_30)
    await waitFor(() =>
      expect(screen.getByTestId('default-terms-preview').textContent).toContain(formatDate(due, 'en')),
    )
  })

  it('says there is no default term when the organization has not chosen one, and never invents days', async () => {
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(paged([TERM_30]) as never)
    live.editor = {
      list: vi.fn().mockResolvedValue({ rows: [decision({ configured: false, value: null, version: null })] }),
      set: vi.fn().mockResolvedValue({}),
      clear: vi.fn().mockResolvedValue({}),
    }
    renderWithProviders(<FinancialSettings />, { role: 'owner' })

    expect(await screen.findByText('Default payment terms')).toBeInTheDocument()
    expect(
      screen.getByText('No default payment term: each invoice carries the due date it was raised with.'),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('default-terms-preview')).toBeNull()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})
