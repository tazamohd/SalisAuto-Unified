import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { Timesheets } from '@/screens/hr/Timesheets'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from './_helpers/renderScreen'

/* Timesheets live on the server; one submitted record stands in for it. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  isLive: true,
}))
/* The screen reads the whole period (`useWholeCollection`), not page one. */
vi.mock('@/data/useCollection', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/useCollection')>()),
  useWholeCollection: () => ({
    data: [
      {
        _id: 't1',
        employeeId: 'e1',
        employeeName: 'Sample Employee',
        workDate: '2026-08-12',
        clockIn: '08:00',
        clockOut: '16:30',
        minutes: 510,
        hours: 8.5,
        status: 'submitted',
      },
    ],
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
}))

/** Timesheets at 390px: search on top, the status filter in a sheet, the figures
 *  two to a row and a card per record. */
describe('Timesheets on a phone', () => {
  it('puts search first, filters in a sheet and lists records as cards, in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      Timesheets,
      async ({ t, label }) => {
        expect(await screen.findByText('Sample Employee'), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Timesheets'))
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        expect(screen.queryByRole('table'), label).toBeNull()
        expect(screen.queryByRole('radiogroup'), label).toBeNull()
        expect(screen.getByRole('searchbox'), label).toBeInTheDocument()
        expect(screen.getByRole('link', { name: t('Leave Requests') }), label).toBeInTheDocument()
        expect(screen.getByText('2026-08-12'), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })

  it('keeps the empty state when the sheet filter leaves nothing', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      Timesheets,
      async ({ t, label }) => {
        fireEvent.click(await screen.findByRole('button', { name: new RegExp(t('Filters')) }))
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('radio', { name: t('approved') }))
        expect(screen.queryByRole('dialog'), label).toBeNull()
        expect(screen.getByText(t('No records match the current search and filter.')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
