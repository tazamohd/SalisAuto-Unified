import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'

/** `ReportExport` (finance/ReportExport.tsx), reskinned to ReportExport.dc.html.
 *
 *  The board's report picker is real: four finance lists, one CSV download of
 *  every row. Its format/schedule and recipients sections are not backed —
 *  there is no Excel or PDF writer, no scheduler, no recipient list — so they
 *  render as "not available yet" regions, and no control pretends otherwise.
 */
const { downloadCsv } = vi.hoisted(() => ({ downloadCsv: vi.fn(() => true) }))
vi.mock('@/screens/accounting/reporting', async () => {
  const actual = await vi.importActual<typeof import('@/screens/accounting/reporting')>('@/screens/accounting/reporting')
  return { ...actual, downloadCsv }
})

const { ReportExport } = await import('@/screens/finance/ReportExport')

describe('ReportExport', () => {
  afterEach(() => {
    downloadCsv.mockClear()
  })

  it('offers the four finance lists as a single-choice picker, invoices first', () => {
    renderScreen(ReportExport, { role: 'accountant' })

    const picker = screen.getByRole('radiogroup', { name: /Report/ })
    const radios = within(picker).getAllByRole('radio')
    expect(radios.map((radio) => radio.textContent)).toEqual(['Invoices', 'Receipts', 'Expenses', 'Quotes and estimates'])
    expect(within(picker).getByRole('radio', { name: 'Invoices' })).toHaveAttribute('aria-checked', 'true')
  })

  it('draws format, schedule and recipients as not available yet, with no controls', () => {
    renderScreen(ReportExport, { role: 'accountant' })

    const notes = Array.from(document.querySelectorAll<HTMLElement>('[data-not-available]'))
    expect(notes).toHaveLength(3)
    for (const note of notes) expect(note).toHaveTextContent('Not available yet')
    expect(notes[0]).toHaveTextContent('Excel and PDF')
    expect(notes[1]).toHaveTextContent('Reports are exported on demand. The server does not send scheduled reports.')
    expect(notes[2]).toHaveTextContent('Recipients')
    // Nothing to schedule with or mail to.
    expect(screen.queryByRole('textbox', { name: /email/i })).toBeNull()
    expect(screen.queryByText('Excel')).toBeNull()
    expect(screen.queryByText('PDF')).toBeNull()
  })

  it('downloads the picked list as CSV with the chosen columns', async () => {
    const user = userEvent.setup()
    renderScreen(ReportExport, { role: 'accountant' })

    await user.click(screen.getByRole('radio', { name: 'Receipts' }))
    expect(screen.getByRole('radio', { name: 'Receipts' })).toHaveAttribute('aria-checked', 'true')
    const exportButton = await screen.findByRole('button', { name: /Export CSV/ })
    expect(screen.getByText('Method')).toBeInTheDocument()

    await user.click(exportButton)

    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1))
    const [name, csv] = downloadCsv.mock.calls[0] as unknown as [string, string]
    expect(name).toBe('receipts.csv')
    expect(csv.split(/\r?\n/)[0]).toBe('Receipt,Date,Customer,Invoice,Method,Amount')
    expect(await screen.findByText('Export complete')).toBeInTheDocument()
  })
})
