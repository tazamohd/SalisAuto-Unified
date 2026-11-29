import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { RoleManagement } from '@/screens/settings/RoleManagement'
import { ROLES } from '@/data/rbac'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from './_helpers/renderScreen'

/** Role management at 390px: search on top, one card per role, no table. */
describe('RoleManagement on a phone', () => {
  it('draws the phone header, search and a card per role, in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      RoleManagement,
      async ({ t, label }) => {
        expect(await screen.findByRole('searchbox'), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Role Management'))
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        expect(screen.queryByRole('table'), label).toBeNull()
        expect(screen.getAllByText(t('Permissions')), label).toHaveLength(ROLES.length)
      },
      { role: OWNER },
    )
  })

  it('narrows to the searched role and keeps an empty state', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      RoleManagement,
      async ({ t, label }) => {
        const search = await screen.findByRole('searchbox')
        fireEvent.change(search, { target: { value: ROLES[0]!.label } })
        expect(screen.getAllByText(t('Permissions')).length, label).toBeLessThan(ROLES.length)
        fireEvent.change(search, { target: { value: 'zzz' } })
        expect(screen.getByText(t('No roles match the search')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
