import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { ExportPrintActions } from '@/screens/accounting/ReportControls'
import { PERMS } from '@/data/rbac'
import { renderWithProviders } from './helpers/render'

/** Audit RP3, RD5, RA5, RD3 (FI13): Export shows only with the `x` right. */
describe('ExportPrintActions', () => {
  it('shows Export CSV for a role with the accounting export right', () => {
    expect(PERMS.accounting.accountant).toContain('x')
    renderWithProviders(<ExportPrintActions onExport={vi.fn()} />, { role: 'accountant' })
    expect(screen.getByText('Export CSV')).toBeInTheDocument()
    expect(screen.getByText('Print')).toBeInTheDocument()
  })

  it('hides Export CSV, keeps Print, for a role without it', () => {
    expect(PERMS.accounting.advisor ?? '').not.toContain('x')
    renderWithProviders(<ExportPrintActions onExport={vi.fn()} />, { role: 'advisor' })
    expect(screen.queryByText('Export CSV')).not.toBeInTheDocument()
    expect(screen.getByText('Print')).toBeInTheDocument()
  })
})
