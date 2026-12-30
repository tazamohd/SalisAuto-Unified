import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Departments } from '@/screens/accounting/Accounting'
import { PERMS } from '@/data/rbac'
import { renderWithProviders } from '../helpers/render'

/** RAC1: "Add Department" follows the `departments` create right, the module
 *  the screen and the server gate on. Superadmin holds it; manager does not. */
describe('Departments add button', () => {
  for (const [role, shown] of [
    ['hr', true],
    ['superadmin', true],
    ['manager', false],
  ] as const) {
    it(`${role} ${shown ? 'sees' : 'does not see'} Add Department`, () => {
      expect((PERMS.departments[role] ?? '').includes('c')).toBe(shown)
      renderWithProviders(<Departments />, { role })
      const button = screen.queryByRole('button', { name: /Add Department/ })
      if (shown) expect(button).toBeInTheDocument()
      else expect(button).not.toBeInTheDocument()
    })
  }
})
