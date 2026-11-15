import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { ReportExport } from '@/screens/finance/ReportExport'

describe('ReportExport without an API', () => {
  it('shows an unavailable state and no fixture-backed export controls', () => {
    renderScreen(ReportExport, { role: 'accountant' })

    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
    expect(
      screen.getByText('Report export reads every row from the server. This build has no API, so no fixture rows are exported.'),
    ).toBeInTheDocument()
    expect(screen.getByText('invoices/export · receipts/export · expenses/export · estimates/export')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Report/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Export/ })).toBeNull()
  })
})
