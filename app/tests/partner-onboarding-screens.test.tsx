import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'
import { PartnerSignIn } from '@/screens/partner/onboarding/PartnerSignIn'
import { PartnerJoin } from '@/screens/partner/onboarding/PartnerJoin'
import { PartnerInvite } from '@/screens/partner/onboarding/PartnerInvite'
import { PartnerPortalStates } from '@/screens/partner/onboarding/PartnerPortalStates'

describe('PartnerSignIn — دخول الشركاء', () => {
  it('walks sign-in → two-step code → account picker, each account linking to its portal home', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartnerSignIn />, { route: '/partners/sign-in' })

    expect(screen.getByRole('heading', { name: 'Partner sign in' })).toBeInTheDocument()
    expect(screen.getByText('Insurers, fleets and suppliers')).toBeInTheDocument()
    expect(screen.getByLabelText('Work email')).toHaveValue('walid@alnukhba.sa')
    expect(screen.getByRole('link', { name: 'Register it' })).toHaveAttribute('href', '/partners/join')

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('heading', { name: 'Two-step verification' })).toBeInTheDocument()
    expect(screen.getByLabelText('Code')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(screen.getByRole('heading', { name: 'Choose account' })).toBeInTheDocument()
    expect(screen.getByText('Your email is linked to more than one establishment')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Al Nukhba Car Rental/ })).toHaveAttribute('href', '/fleet-partner')
    expect(screen.getByRole('link', { name: /Aman Al Mustaqbal Insurance/ })).toHaveAttribute('href', '/insurer-portal')
    expect(screen.getByRole('link', { name: /Al Faisal Parts Est\./ })).toHaveAttribute('href', '/supplier-partner')
  })

  it('offers the forgot-password branch and its sent confirmation', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartnerSignIn />, { route: '/partners/sign-in' })

    await user.click(screen.getByRole('button', { name: 'Forgot password?' }))
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument()
    expect(screen.getByText('We will send a link valid for 30 minutes')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Send the link' }))
    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('If the email is registered, a link will arrive within a minute.')

    await user.click(screen.getByRole('button', { name: 'Back to sign in' }))
    expect(screen.getByRole('heading', { name: 'Partner sign in' })).toBeInTheDocument()
  })

  it('can return from the code step and resend the code', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartnerSignIn />, { route: '/partners/sign-in' })

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await user.click(screen.getByRole('button', { name: 'Resend' }))
    expect(await screen.findByText('The code was sent again')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { name: 'Partner sign in' })).toBeInTheDocument()
  })
})

describe('PartnerJoin — سجّل منشأتك في سلس', () => {
  it('walks kind → establishment data → documents → received confirmation', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartnerJoin />, { route: '/partners/join' })

    // Step 1 — the kind picker, insurer preselected as on the board.
    expect(screen.getByRole('heading', { name: 'Register your establishment on SALIS' })).toBeInTheDocument()
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(screen.getByRole('radio', { name: /Insurance company/ })).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('radio', { name: /Fleet or rental company/ }))
    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Step 2 — establishment data with the commercial-registration fetch.
    expect(screen.getByRole('heading', { name: 'Establishment details' })).toBeInTheDocument()
    expect(screen.getByLabelText('Commercial registration')).toHaveValue('1010445566')
    expect(screen.getByLabelText('Number of vehicles')).toHaveValue('14')
    await user.click(screen.getByRole('button', { name: 'Fetch details' }))
    expect(screen.getByText('Name, address and VAT number from the Ministry of Commerce and ZATCA')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fetch details' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next · documents' }))

    // Step 3 — the send CTA stays blocked until every document is up.
    expect(screen.getByRole('heading', { name: 'Documents' })).toBeInTheDocument()
    expect(screen.getAllByText('Required')).toHaveLength(2)
    const send = screen.getByRole('button', { name: 'Send for review' })
    expect(send).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Upload Commercial registration' }))
    expect(send).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Upload Primary user authorization letter' }))
    expect(screen.getAllByText('Attached')).toHaveLength(2)
    expect(screen.queryByText('Required')).not.toBeInTheDocument()
    expect(send).toBeEnabled()

    await user.click(send)

    // Step 4 — received confirmation with the progress checklist.
    expect(screen.getByRole('heading', { name: 'We received your request' })).toBeInTheDocument()
    expect(screen.getByText('Establishment registration')).toBeInTheDocument()
    expect(screen.getByText('SALIS review')).toBeInTheDocument()
    expect(screen.getByText('Invite your team')).toBeInTheDocument()
    expect(screen.getByText('Link workshops')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Preview the portal' })).toHaveAttribute('href', '/fleet-partner')
  })

  it('asks kind-specific extra fields and documents of a supplier', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartnerJoin />, { route: '/partners/join' })

    await user.click(screen.getByRole('radio', { name: /Spare-parts supplier/ }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByLabelText('Brands and categories')).toBeInTheDocument()
    expect(screen.getByLabelText('Delivery areas')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next · documents' }))
    expect(screen.getByText('VAT certificate')).toBeInTheDocument()
    expect(screen.getAllByText('Required')).toHaveLength(3)
  })
})

describe('PartnerInvite — انضم لفريق النخبة', () => {
  it('shows the invite summary and links accept to the fleet portal home', () => {
    renderWithProviders(<PartnerInvite />, { route: '/partners/invite' })

    expect(screen.getByRole('heading', { name: 'Join the Al Nukhba Car Rental team' })).toBeInTheDocument()
    expect(screen.getByText('Walid Al-Anzi invited you as a "Service requester" on the SALIS fleet portal')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Saad Al-Dossari')
    expect(screen.getByLabelText('Email')).toHaveValue('saad@alnukhba.sa')
    expect(screen.getByLabelText('New password')).toBeInTheDocument()
    expect(screen.getByText('Role')).toBeInTheDocument()
    expect(screen.getAllByText('Service requester').length).toBeGreaterThan(0)
    expect(screen.getByText('Riyadh branch · 9 vehicles')).toBeInTheDocument()
    expect(screen.getByText('Up to 1,500.00 without approval')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Accept the invitation' })).toHaveAttribute('href', '/fleet-partner')
    expect(screen.getByRole('link', { name: 'Not Saad?' })).toHaveAttribute('href', '/partners/sign-in')
  })
})

describe('PartnerPortalStates — حالات بوابات الشركاء', () => {
  it('draws the four sections of the states reference board', () => {
    renderWithProviders(<PartnerPortalStates />, { route: '/partners/states' })

    expect(screen.getByRole('heading', { name: 'Partner portal states' })).toBeInTheDocument()
    for (const heading of ['Insurance', 'Fleet', 'Supplier', 'Shared']) {
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    }
    for (const title of [
      'No new claims',
      'Could not fetch the Najm report',
      'No vehicles yet',
      'No approval permission',
      'Catalogue upload failed',
      'You are offline',
      'Account under review',
      'Session expired',
      'Account suspended',
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument()
    }
  })

  it('acknowledges a card action with a toast', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PartnerPortalStates />, { route: '/partners/states' })

    await user.click(screen.getByRole('button', { name: 'Invite a workshop to the network' }))
    expect(await screen.findByText('Noted')).toBeInTheDocument()
  })
})
