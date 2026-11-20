import { describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Onboarding } from '@/screens/auth/Onboarding'
import { renderWithProviders } from './helpers/render'

/** Workshop setup is the four-step design (`WorkshopSetup.dc.html`). This
 *  deployment has no endpoint that creates an organization or a branch, so
 *  the wizard keeps what was typed while it is open, shows it back on the
 *  review step, and says plainly that nothing was stored. */

function mount() {
  return renderWithProviders(
    <Routes>
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
    </Routes>,
    { route: '/onboarding' }
  )
}

const currentStep = () => document.querySelector('li[aria-current="step"]')

async function continueTimes(user: ReturnType<typeof userEvent.setup>, n: number) {
  for (let i = 0; i < n; i += 1) await user.click(screen.getByRole('button', { name: 'Continue' }))
}

describe('Onboarding', () => {
  it('says which step this is and keeps the smoke heading', () => {
    mount()
    expect(screen.getByRole('heading', { name: 'Welcome to SALIS AUTO' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Workshop')
    expect(currentStep()).toHaveTextContent('Step 1 of 4')
    expect(screen.getByRole('list', { name: 'Workshop setup steps' }).querySelectorAll('li')).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
  })

  it('checks the shape of the commercial registration and VAT numbers', async () => {
    const user = userEvent.setup()
    mount()
    const cr = screen.getByLabelText(/Commercial Registration/)
    const vat = screen.getByLabelText(/VAT Number/)
    expect(cr).toHaveAttribute('dir', 'ltr')
    expect(vat).toHaveAttribute('dir', 'ltr')

    await user.type(cr, '123')
    expect(screen.getByText('The commercial registration is 10 digits.')).toBeInTheDocument()
    expect(cr).toHaveAttribute('aria-invalid', 'true')
    await user.type(cr, '4567890')
    expect(screen.queryByText('The commercial registration is 10 digits.')).not.toBeInTheDocument()

    await user.type(vat, '123')
    expect(screen.getByText('The VAT number is 15 digits, starting and ending with 3.')).toBeInTheDocument()
    await user.clear(vat)
    await user.type(vat, '300000000000003')
    expect(screen.queryByText('The VAT number is 15 digits, starting and ending with 3.')).not.toBeInTheDocument()
  })

  it('advances with the values and comes back to them', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText(/Trade name — English/), 'Salis Riyadh')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(currentStep()).toHaveTextContent('Step 2 of 4')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Branch and bays')
    expect(screen.getByLabelText(/Service Bays/)).toHaveAttribute('dir', 'ltr')

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(currentStep()).toHaveTextContent('Step 1 of 4')
    expect(screen.getByLabelText(/Trade name — English/)).toHaveValue('Salis Riyadh')
  })

  it('has real toggles for the working days', async () => {
    const user = userEvent.setup()
    mount()
    await continueTimes(user, 2)
    expect(currentStep()).toHaveTextContent('Step 3 of 4')

    const days = screen.getByRole('group', { name: 'Working days' })
    expect(days.querySelectorAll('button')).toHaveLength(7)
    const friday = screen.getByRole('button', { name: 'Friday' })
    expect(friday).toHaveAttribute('aria-pressed', 'false')
    await user.click(friday)
    expect(friday).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Opens')).toHaveValue('08:00')
    expect(screen.getByLabelText('Closes')).toHaveValue('18:00')
  })

  it('reviews what was entered and says it was not stored', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText(/Trade name — English/), 'Salis Riyadh')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.type(screen.getByLabelText(/Branch Name/), 'Main Workshop')
    await continueTimes(user, 2)

    expect(currentStep()).toHaveTextContent('Step 4 of 4')
    expect(screen.getByText('Salis Riyadh')).toBeInTheDocument()
    expect(screen.getByText('Main Workshop')).toBeInTheDocument()
    expect(document.body.textContent).toContain('nothing you entered was stored')
    expect(document.body.textContent).not.toContain('Workspace ready')
  })

  it('finishes on the dashboard', async () => {
    const user = userEvent.setup()
    mount()
    await continueTimes(user, 3)
    await user.click(screen.getByRole('button', { name: 'Get Started' }))
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })
})
