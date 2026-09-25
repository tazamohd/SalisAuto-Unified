import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEMO_PASSWORD } from '@contract'
import { Login } from '@/screens/auth/Login'
import { ROLES } from '@/data/rbac'
import type { Role } from '@/data/types'
import { renderWithProviders } from './helpers/render'

/** S0-T11, demo half. The fixture build (no `VITE_API_URL`) is what the public
 *  demo at salisauto.app runs, and its role cards are the only way in — so the
 *  shared demo password MUST stay visible and fillable here. The live half,
 *  where it must never appear, is tests/login-live.test.tsx. */

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

describe('Login — demo build keeps the shared demo password', () => {
  it('shows the shared-password notice and the demo badge', () => {
    renderWithProviders(<Login />, { route: '/login' })
    expect(screen.getByText(new RegExp(escape(DEMO_PASSWORD)))).toBeInTheDocument()
    expect(screen.getByTestId('demo-environment-badge')).toBeInTheDocument()
  })

  it('a role card fills the demo password into the form', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<Login />, { route: '/login' })
    const owner = (ROLES as readonly Role[]).find((r) => r.id === 'owner')!
    await user.click(screen.getByRole('button', { name: new RegExp(escape(owner.label)) }))
    expect((container.querySelector('#pw') as HTMLInputElement).value).toBe(DEMO_PASSWORD)
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe(owner.demo.email)
  })
})
