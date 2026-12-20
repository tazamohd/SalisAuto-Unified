import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { ExportPrintActions } from '@/screens/accounting/ReportControls'
import { PERMS, ROLES, SCREEN_MODULE } from '@/data/rbac'
import { renderWithProviders } from './helpers/render'

/** Audit RP3, RD5, RA5, RD3 (FI13): Export shows only with the `x` right of the
 *  module the screen is gated by. Each caller passes that module. */
const CALLERS: Array<[screen: string, module: string]> = [
  ['TaxManagement', 'accounting'],
  ['BankReconciliation', 'accounting'],
  ['Vehicle-Cost-Report', 'accounting'],
  ['Partners-Current-Account', 'accounting'],
  ['Profit-Analysis', 'execreports'],
  ['SalesReports', 'execreports'],
  ['CustomReports', 'reports'],
]

describe('ExportPrintActions', () => {
  for (const [name, module] of CALLERS) {
    it(`${name} is gated by ${module}`, () => {
      expect(SCREEN_MODULE[name]).toBe(module)
    })
    const withX = ROLES.map((r) => r.id).filter((r) => (PERMS[module]?.[r] ?? '').includes('x'))
    const withoutX = ROLES.map((r) => r.id).filter((r) => !(PERMS[module]?.[r] ?? '').includes('x'))
    for (const role of [withX[0], withoutX[0]]) {
      const has = withX.includes(role)
      it(`${name}: ${role} ${has ? 'sees' : 'does not see'} Export CSV`, () => {
        renderWithProviders(<ExportPrintActions onExport={vi.fn()} module={module} />, { role })
        if (has) expect(screen.getByText('Export CSV')).toBeInTheDocument()
        else expect(screen.queryByText('Export CSV')).not.toBeInTheDocument()
        expect(screen.getByText('Print')).toBeInTheDocument()
      })
    }
  }
})
