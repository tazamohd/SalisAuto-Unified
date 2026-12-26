import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { DeclinedJobs } from '@/screens/workshop/DeclinedJobs'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from './_helpers/renderScreen'

/* The demo build has no declined lines, so this record comes from a mock that
 * answers the `q` parameter the way the server's customer search does. */
vi.mock('@/data/useCollection', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/useCollection')>()),
  useCollection: (_key: string, query?: { q?: string }) => ({
    data: [
      {
        _id: 'd1',
        customer: 'Sample Customer',
        vehicle: 'Sample Vehicle',
        description: 'Brake pads',
        reasonCategory: 'cost',
        safetySeverity: 'urgent',
        valueHalalas: 40000,
        status: 'declined',
        followUpDate: null,
        reasonNotes: null,
      },
    ].filter((row) => !query?.q || row.customer.includes(query.q)),
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
}))

/** Declined Jobs at 390px: search on top, the status filter in a sheet, one card
 *  per record with its follow-up controls. */
describe('DeclinedJobs on a phone', () => {
  it('moves the status filter into a sheet and draws a card per record, in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      DeclinedJobs,
      async ({ t, label }) => {
        expect(await screen.findByText('Sample Customer'), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Declined Jobs'))
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        expect(screen.getByRole('searchbox'), label).toBeInTheDocument()
        expect(screen.queryByRole('radiogroup'), label).toBeNull()
        expect(screen.getByRole('combobox', { name: t('Follow-up status') }), label).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: new RegExp(t('Filters')) }))
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('radio', { name: t('Approved later') }))
        expect(screen.queryByRole('dialog'), label).toBeNull()
        expect(screen.getByText(t('Nothing here')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })

  it('keeps the empty state and the figures when the search matches nothing', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      DeclinedJobs,
      async ({ t, label }) => {
        fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'zzz' } })
        expect(await screen.findByText(t('Nothing matches the current filters.')), label).toBeInTheDocument()
        expect(screen.getByText(t('Open follow-ups')).previousElementSibling?.textContent, label).toBe('1')
      },
      { role: OWNER },
    )
  })
})

describe('DeclinedJobs for a technician', () => {
  it.each([390, 1280])('draws the record with no value and no revenue tile at %ipx, in both languages', async (width) => {
    setViewportWidth(width)
    await forEachLanguage(
      DeclinedJobs,
      async ({ t, label }) => {
        expect(await screen.findByText('Sample Customer'), label).toBeInTheDocument()
        expect(screen.getByText(t('Open follow-ups')), label).toBeInTheDocument()
        expect(screen.queryByText(t('Lost revenue')), label).toBeNull()
        expect(screen.queryByText(t('Recovered revenue')), label).toBeNull()
        expect(screen.queryByText(/400/), label).toBeNull()
        expect(screen.queryByText('—'), label).toBeNull()
      },
      { role: 'technician' },
    )
  })
})
