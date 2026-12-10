import { afterEach, describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { LogoutConfirmation, Unauthorized } from '@/screens/auth/StatusScreens'
import { Error404 } from '@/screens/auth/Error404'
import { Maintenance } from '@/screens/auth/Maintenance'
import { OrganizationSelection } from '@/screens/auth/OrganizationSelection'
import { RoleSelection } from '@/screens/auth/RoleSelection'
import { SocialLogin } from '@/screens/auth/SocialLogin'
import { PublicCookiePolicy } from '@/screens/public/CookiePolicy'
import { PublicPrivacyPolicy } from '@/screens/public/PrivacyPolicy'
import { PublicTerms } from '@/screens/public/Terms'

/** The content-only auth and legal pages: each renders fixed copy and reads no
 *  collection, so what there is to pin is that the page renders its own
 *  content and that its phone branch is real — the layout at 390px differs
 *  from the desktop one, it does not just shrink. */

const DESKTOP = 1280
const PHONE = 390

afterEach(() => setViewportWidth(DESKTOP))

function at(width: number) {
  act(() => setViewportWidth(width))
}

/** The closest flex row holding a control, so a test can read whether the
 *  action row stacks. */
function rowOf(el: HTMLElement): HTMLElement {
  const row = el.closest('div')
  if (!row) throw new Error('control has no containing row')
  return row as HTMLElement
}

describe('LogoutConfirmation', () => {
  it('asks before signing out and offers both actions', () => {
    renderWithProviders(<LogoutConfirmation />)
    expect(screen.getByRole('heading', { name: 'Confirm Logout' })).toBeInTheDocument()
    expect(screen.getByText('Are you sure you want to log out?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Logout' })).toBeInTheDocument()
  })

  it('takes the full phone width at 390px instead of the 360px desktop card', () => {
    at(PHONE)
    renderWithProviders(<LogoutConfirmation />)
    const card = screen.getByRole('heading', { name: 'Confirm Logout' }).closest('.rounded-lg')
    const frame = card?.parentElement as HTMLElement
    expect(frame.className).toContain('max-w-full')
    expect(frame.className).not.toContain('max-w-[360px]')
  })
})

describe('Unauthorized', () => {
  it('names the refusal and offers a way out', () => {
    renderWithProviders(<Unauthorized />)
    expect(screen.getByRole('heading', { name: 'Unauthorized' })).toBeInTheDocument()
    expect(screen.getByText("You don't have permission to access this page.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Go to Dashboard/ })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: /Switch Account/ })).toHaveAttribute('href', '/login')
  })

  it('stacks its two actions on a phone', () => {
    renderWithProviders(<Unauthorized />)
    expect(rowOf(screen.getByRole('link', { name: /Switch Account/ })).className).not.toContain('flex-col')
    at(PHONE)
    expect(rowOf(screen.getByRole('link', { name: /Switch Account/ })).className).toContain('flex-col')
  })
})

describe('Error404', () => {
  it('says the page was not found and links home', () => {
    renderWithProviders(<Error404 />)
    expect(screen.getByRole('heading', { name: 'Page Not Found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Go to Dashboard/ })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeInTheDocument()
  })

  it('stacks the actions full width on a phone', () => {
    renderWithProviders(<Error404 />)
    expect(rowOf(screen.getByRole('button', { name: 'Go Back' })).className).not.toContain('flex-col')
    at(PHONE)
    const row = rowOf(screen.getByRole('button', { name: 'Go Back' }))
    expect(row.className).toContain('flex-col')
    expect(row.className).toContain('w-full')
  })
})

describe('Maintenance', () => {
  it('states the outage and the estimated return', () => {
    renderWithProviders(<Maintenance />)
    expect(screen.getByRole('heading', { name: 'System Under Maintenance' })).toBeInTheDocument()
    expect(screen.getByText('Est. Return')).toBeInTheDocument()
  })

  it('uses the narrow phone padding at 390px', () => {
    at(PHONE)
    renderWithProviders(<Maintenance />)
    expect(screen.getByRole('main').className).toContain('p-4')
    expect(screen.getByRole('main').className).not.toContain('p-6')
  })
})

describe('OrganizationSelection', () => {
  it('invents no organization, says where the real one comes from, and can continue', () => {
    renderWithProviders(<OrganizationSelection />)
    expect(screen.getByRole('heading', { name: 'Organization Selection' })).toBeInTheDocument()
    expect(screen.getByText('An account belongs to one organization')).toBeInTheDocument()
    expect(screen.getByText(/Your organization is the one you registered/)).toBeInTheDocument()
    /* No dead end: signed out, Continue leads to sign-in (`auth-organization-
     * selection.test.tsx` proves the destination and the live read). */
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    expect(screen.queryByTestId('my-organization')).toBeNull()
  })

  it('drops the 440px desktop frame on a phone', () => {
    const { container, unmount } = renderWithProviders(<OrganizationSelection />)
    expect(container.innerHTML).toContain('max-w-[440px]')
    unmount()
    at(PHONE)
    const phone = renderWithProviders(<OrganizationSelection />)
    expect(phone.container.innerHTML).not.toContain('max-w-[440px]')
    expect(phone.container.innerHTML).toContain('max-w-full')
  })
})

describe('RoleSelection', () => {
  it('explains that roles are assigned, and continues', () => {
    renderWithProviders(<RoleSelection />, { role: 'service_advisor' })
    expect(screen.getByRole('heading', { name: 'Your Role' })).toBeInTheDocument()
    expect(screen.getByText('Roles are assigned by your organization, not chosen at sign-up')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
  })

  it('drops the 560px desktop frame on a phone', () => {
    at(PHONE)
    const { container } = renderWithProviders(<RoleSelection />, { role: 'service_advisor' })
    expect(container.innerHTML).not.toContain('max-w-[560px]')
    expect(container.innerHTML).toContain('max-w-full')
  })
})

describe('SocialLogin', () => {
  it('offers email sign-in alongside the providers', () => {
    renderWithProviders(<SocialLogin />)
    expect(screen.getByRole('heading', { name: 'Sign In' })).toBeInTheDocument()
    expect(screen.getByText('Choose how to sign in')).toBeInTheDocument()
    expect(screen.getByText('Sign in with Email')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Continue with / }).length).toBeGreaterThan(0)
  })

  it('drops the 420px desktop frame on a phone', () => {
    at(PHONE)
    const { container } = renderWithProviders(<SocialLogin />)
    expect(container.innerHTML).not.toContain('max-w-[420px]')
    expect(container.innerHTML).toContain('max-w-full')
  })
})

/* The legal pages: the test reads the title, the version and the first clause
 * heading, never asserting on (or changing) the body text, which is pending
 * legal review (LEGAL_REVIEW_REQUIRED.md). */
describe.each([
  ['CookiePolicy', PublicCookiePolicy, 'Cookie Policy', 'What are cookies'],
  ['PrivacyPolicy', PublicPrivacyPolicy, 'Privacy Policy', 'Information we collect'],
  ['TermsConditions', PublicTerms, 'Terms & Conditions', null],
] as const)('%s', (_name, Page, title, firstHeading) => {
  it('renders its title, version and clauses', () => {
    renderWithProviders(<Page />)
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(screen.getByText(/Version/)).toHaveTextContent(/Version \d+\.\d+/)
    if (firstHeading) expect(screen.getByRole('heading', { name: new RegExp(firstHeading) })).toBeInTheDocument()
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(2)
  })

  it('adds the phone gutter at 390px only', () => {
    const { container, unmount } = renderWithProviders(<Page />)
    expect((container.firstElementChild as HTMLElement).className).not.toContain('px-1')
    unmount()
    at(PHONE)
    const phone = renderWithProviders(<Page />)
    expect((phone.container.firstElementChild as HTMLElement).className).toContain('px-1')
  })
})
