import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

/** `ReportExport` (finance/ReportExport.tsx).
 *
 *  CSV is the only format offered, because it is the only one the app can
 *  write; and scheduled delivery is stated as not offered, because the server
 *  has no scheduler — no control pretends otherwise.
 */
const { ReportExport } = await import('@/screens/finance/ReportExport')

describe('ReportExport', () => {
  it('offers the finance lists, and CSV only', async () => {
    renderScreen(ReportExport, { role: 'accountant' })

    const source = screen.getByLabelText(/Report/)
    expect(source).toHaveDisplayValue('Invoices')
    expect(screen.getByText('CSV')).toBeInTheDocument()
    expect(screen.queryByText('Excel')).toBeNull()
    expect(screen.queryByText('PDF')).toBeNull()
  })

  it('says plainly that the server sends no scheduled reports', () => {
    renderScreen(ReportExport, { role: 'accountant' })
    expect(screen.getByText('Reports are exported on demand. The server does not send scheduled reports.')).toBeInTheDocument()
  })

  it('switches the columns with the report', async () => {
    const user = userEvent.setup()
    renderScreen(ReportExport, { role: 'accountant' })

    await user.selectOptions(screen.getByLabelText(/Report/), 'receipts')
    expect(screen.getByText('Method')).toBeInTheDocument()
  })
})
