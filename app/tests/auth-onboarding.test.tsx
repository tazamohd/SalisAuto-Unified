import { describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Onboarding } from '@/screens/auth/Onboarding'
import { renderWithProviders } from './helpers/render'

/** Workshop setup is the board's wizard (`WorkshopSetup.dc.html`) less its
 *  team step, which has no endpoint to call: business details, branch and
 *  bays (with the working days and hours, as the board places them), and a
 *  review. This deployment has no endpoint that creates an organization or a
 *  branch, so the wizard keeps what was typed while it is open, shows it back
 *  on the review step, and says plainly that nothing was stored. «Continue»
 *  stays unavailable until the business details have a valid shape. */

function mount() {
  return renderWithProviders(
    <Routes>
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
    </Routes>,
    { route: '/onboarding' }
  )
}

const steps = () => screen.getByRole('navigation', { name: 'Workshop setup steps' })
const currentStep = () => steps().querySelector('[aria-current="step"]')
const caption = (n: number) => screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === `Step ${n} of 3`)

/** A trade name, a 10-digit CR and a 15-digit VAT number starting and ending
 *  in 3 — the least the first step lets through. */
async function fillBusiness(user: ReturnType<typeof userEvent.setup>, english = '') {
  await user.type(screen.getByLabelText(/Trade name — Arabic/), 'الإتقان')
  if (english) await user.type(screen.getByLabelText(/Trade name — English/), english)
  await user.type(screen.getByLabelText(/Commercial Registration/), '1010948123')
  await user.type(screen.getByLabelText(/VAT Number/), '310458723600003')
}

const continueButton = () => screen.getByRole('button', { name: 'Continue' })

describe('Onboarding', () => {
  it('says which step this is and keeps the smoke heading', () => {
    mount()
    expect(screen.getByRole('heading', { name: 'Welcome to SALIS AUTO' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Business details')
    expect(caption(1)).toBeInTheDocument()
    expect(steps().querySelectorAll('button')).toHaveLength(3)
    expect(currentStep()).toHaveTextContent('Business details')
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
    await fillBusiness(user, 'Salis Riyadh')
    await user.click(continueButton())
    expect(caption(2)).toBeInTheDocument()
    expect(currentStep()).toHaveTextContent('Branch and bays')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Branch and bays')
    expect(screen.getByLabelText(/Branch Name/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(caption(1)).toBeInTheDocument()
    expect(screen.getByLabelText(/Trade name — English/)).toHaveValue('Salis Riyadh')
  })

  it('has real toggles for the working days', async () => {
    const user = userEvent.setup()
    mount()
    await fillBusiness(user)
    await user.click(continueButton())
    expect(caption(2)).toBeInTheDocument()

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
    await fillBusiness(user, 'Salis Riyadh')
    await user.click(continueButton())
    await user.type(screen.getByLabelText(/Branch Name/), 'Main Workshop')
    await user.click(continueButton())

    expect(caption(3)).toBeInTheDocument()
    expect(screen.getByText(/Salis Riyadh/)).toBeInTheDocument()
    expect(screen.getByText('Main Workshop')).toBeInTheDocument()
    expect(document.body.textContent).toContain('nothing you entered was stored')
    expect(document.body.textContent).not.toContain('Workspace ready')
  })

  it('finishes on the dashboard', async () => {
    const user = userEvent.setup()
    mount()
    await fillBusiness(user)
    await user.click(continueButton())
    await user.click(continueButton())
    await user.click(screen.getByRole('button', { name: 'Get Started' }))
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })
})
