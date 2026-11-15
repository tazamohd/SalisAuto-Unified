import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Login } from '@/screens/auth/Login'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from './helpers/render'

/** Login.Mobile.dc.html puts the 120px brand and heading above a compact
 *  20px-padding form. The desktop card keeps its larger brand and 24px form. */
describe('Login — designed phone composition', () => {
  it('uses the compact mobile brand and form at 390px', () => {
    setViewportWidth(390)
    const { container } = renderWithProviders(<Login />, { route: '/login' })

    expect(screen.getAllByAltText('SALIS AUTO')[0]).toHaveStyle({ width: '120px' })
    const form = container.querySelector('form')
    expect(form).toHaveClass('rounded-[14px]', 'border', 'bg-card', 'p-5')
    expect(form?.parentElement).toHaveClass('border-none', 'bg-transparent')
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument()
  })

  it('retains the desktop card composition', () => {
    const { container } = renderWithProviders(<Login />, { route: '/login' })

    expect(screen.getAllByAltText('SALIS AUTO')[0]).toHaveStyle({ width: '176px' })
    expect(container.querySelector('form')).toHaveClass('p-6')
  })
})
