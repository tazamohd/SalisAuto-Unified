import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Onboarding } from '@/screens/auth/Onboarding'
import { renderWithProviders } from '../helpers/render'

/** WorkshopSetup.dc.html: «Continue» is unavailable until the business details
 *  are valid, and says why; the CR is checked for shape only. */
describe('Onboarding — gated steps', () => {
  it('blocks Continue with a reason until name, CR and VAT are complete', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Onboarding />, { route: '/onboarding' })
    const next = () => screen.getByRole('button', { name: 'Continue' })
    expect(next()).toBeDisabled()
    expect(screen.getByText('Enter the trade name')).toBeInTheDocument()

    await user.type(document.getElementById('ob-name') as HTMLElement, 'Al-Itqan')
    expect(screen.getByText('Complete the CR number')).toBeInTheDocument()
    await user.type(document.getElementById('ob-cr') as HTMLElement, '1010948123')
    expect(screen.getByText('Complete the VAT number')).toBeInTheDocument()
    await user.type(document.getElementById('ob-vat') as HTMLElement, '310458723600003')
    expect(next()).toBeEnabled()
  })

  it('steps the bay count and keeps it within bounds', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Onboarding />, { route: '/onboarding' })
    await user.type(document.getElementById('ob-name') as HTMLElement, 'Al-Itqan')
    await user.type(document.getElementById('ob-cr') as HTMLElement, '1010948123')
    await user.type(document.getElementById('ob-vat') as HTMLElement, '310458723600003')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(screen.getByText('5')).toBeInTheDocument()
    for (let i = 0; i < 6; i += 1) await user.click(screen.getByRole('button', { name: 'Fewer' }))
    expect(screen.getByRole('button', { name: 'Fewer' })).toBeDisabled()
  })

  it('refuses a malformed commercial registration without claiming to verify it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Onboarding />, { route: '/onboarding' })
    await user.type(document.getElementById('ob-cr') as HTMLElement, '123')
    expect(screen.getByText('The commercial registration is 10 digits.')).toBeInTheDocument()
    expect(screen.getByText(/checked for its shape only/)).toBeInTheDocument()
  })
})
