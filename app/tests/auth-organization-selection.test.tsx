import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { answerSessionRead } from './helpers/session-read'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports. */
import { OrganizationSelection } from '@/screens/auth/OrganizationSelection'
import { destinationFor } from '@/data/rbac'
import { arabic, renderWithProviders } from './helpers/render'

/** Organization Selection (D-OrganizationSelection) — an account belongs to
 *  one organization, shown; never a list to pick from.
 *
 *  The product's model is single-organization: `users.org_id` is one value, a
 *  session is bound to it, sign-in refuses an address that exists in two
 *  organizations rather than guess, and nothing in the API lists or switches
 *  memberships. So the screen has nothing to offer a choice between, and
 *  what it must not do is end in a Continue that can never be pressed.
 *
 *  Signed out, it explains where the organization comes from and continues to
 *  sign-in. Signed in, it shows the session's own organization as the server
 *  names it (`GET /auth/me`), and continues to where the session's role lands
 *  — the same answer sign-in gives. Both in Arabic as well as English. */

const { fetchMyOrganization } = vi.hoisted(() => ({ fetchMyOrganization: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))
vi.mock('@/screens/auth/organization', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/auth/organization')>()),
  fetchMyOrganization,
}))

/** Where the reader landed, by path. */
function Landing() {
  const location = useLocation()
  return <h1>Landed at {location.pathname}</h1>
}

function mount(language: 'en' | 'ar' = 'en', role: 'owner' | 'technician' = 'owner') {
  return renderWithProviders(
    <Routes>
      <Route path="/organization-selection" element={<OrganizationSelection />} />
      <Route path="*" element={<Landing />} />
    </Routes>,
    { route: '/organization-selection', language, role },
  )
}

const REFRESH_KEY = 'salis-refresh'
const fetchMock = vi.fn()

/** Mounts the screen on a live, signed-in session: the provider exchanges the
 *  stored refresh token for the token pair below before the first paint. */
async function mountSignedIn(language: 'en' | 'ar' = 'en', role: 'owner' | 'technician' = 'owner') {
  window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        accessToken: 'access-token-1',
        refreshToken: 'refresh-token-1',
        expiresIn: 900,
        user: { id: '01USER001', email: 'owner@salisauto.sa', name: 'Noura Al-Qahtani', role, baseRole: role, orgId: 'org1', branchId: 'branch1' },
      }),
      { status: 200 },
    ),
  )
  const view = mount(language, role)
  await waitFor(() => expect(fetchMyOrganization).toHaveBeenCalled())
  return view
}

const GARAGE = { id: 'org1', name: 'SALIS AUTO Riyadh', nameAr: null }
const GARAGE_AR = { id: 'org1', name: 'SALIS AUTO Riyadh', nameAr: 'ورشة سيلس أوتو الرياض' }

beforeEach(() => {
  fetchMock.mockReset()
  answerSessionRead(fetchMock)
  vi.stubGlobal('fetch', fetchMock)
  fetchMyOrganization.mockReset()
  window.localStorage.clear()
})

afterEach(() => vi.unstubAllGlobals())

describe('OrganizationSelection — signed out', () => {
  it('offers no list, because the product has no list to offer', () => {
    const { container } = mount()
    expect(screen.getByRole('heading', { level: 1, name: 'Organization Selection' })).toBeInTheDocument()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('option')).toBeNull()
    expect(container.querySelectorAll('input, select')).toHaveLength(0)
    expect(container.querySelectorAll('li')).toHaveLength(0)
    /* No organization is invented to fill the space. */
    expect(screen.queryByTestId('my-organization')).toBeNull()
  })

  it('says where the organization comes from, and its Continue is no dead end', async () => {
    const user = userEvent.setup()
    mount()
    expect(
      screen.getByText(
        'Your organization is the one you registered, or the one that invited you. Sign in from your email address and you are placed in it.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Starting a new workshop or company? Register and its organization is created with you as its owner.',
      ),
    ).toBeInTheDocument()

    const proceed = screen.getByRole('button', { name: 'Continue' })
    expect(proceed).toBeEnabled()
    await user.click(proceed)
    expect(await screen.findByText('Landed at /login')).toBeInTheDocument()
  })

  it('offers the way to register a new organization, which makes you its owner', () => {
    mount()
    expect(screen.getByRole('link', { name: 'Register a new organization' })).toHaveAttribute('href', '/register')
  })

  it('says the same in Arabic, and Continue is enabled there too', async () => {
    const user = userEvent.setup()
    mount('ar')
    expect(screen.getByRole('heading', { level: 1, name: arabic('Organization Selection') })).toBeInTheDocument()
    expect(screen.getByText(arabic('An account belongs to one organization'))).toBeInTheDocument()
    expect(
      screen.getByText(
        arabic(
          'Your organization is the one you registered, or the one that invited you. Sign in from your email address and you are placed in it.',
        ),
      ),
    ).toBeInTheDocument()
    const proceed = screen.getByRole('button', { name: arabic('Continue') })
    expect(proceed).toBeEnabled()
    await user.click(proceed)
    expect(await screen.findByText('Landed at /login')).toBeInTheDocument()
  })
})

describe('OrganizationSelection — signed in', () => {
  it('shows the session’s own organization, as the server names it, and continues to the role’s home', async () => {
    const user = userEvent.setup()
    fetchMyOrganization.mockResolvedValue(GARAGE)
    await mountSignedIn()

    const card = await screen.findByTestId('my-organization')
    expect(card).toHaveTextContent('SALIS AUTO Riyadh')
    expect(card).toHaveTextContent(
      'This is the only organization your account belongs to. To work in another one, ask it for an invite and sign in from its address.',
    )
    /* One organization, and no way to pick another: the membership is one. */
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Register a new organization' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText(`Landed at ${destinationFor('owner')}`)).toBeInTheDocument()
  })

  it('continues to the technician’s portal for a technician', async () => {
    const user = userEvent.setup()
    fetchMyOrganization.mockResolvedValue(GARAGE)
    await mountSignedIn('en', 'technician')
    await screen.findByTestId('my-organization')

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText(`Landed at ${destinationFor('technician')}`)).toBeInTheDocument()
  })

  it('shows the Arabic name in an Arabic session, and the Latin one when no Arabic name is recorded', async () => {
    fetchMyOrganization.mockResolvedValue(GARAGE_AR)
    await mountSignedIn('ar')
    expect(await screen.findByTestId('my-organization')).toHaveTextContent('ورشة سيلس أوتو الرياض')
    expect(screen.getByText(arabic('An account belongs to one organization'))).toBeInTheDocument()
  })

  it('falls back to the Latin name in Arabic when none is recorded', async () => {
    fetchMyOrganization.mockResolvedValue(GARAGE)
    await mountSignedIn('ar')
    expect(await screen.findByTestId('my-organization')).toHaveTextContent('SALIS AUTO Riyadh')
  })

  it('offers to try again when the organization cannot be read, and recovers on retry', async () => {
    const user = userEvent.setup()
    fetchMyOrganization.mockRejectedValueOnce(new Error('The server could not be reached. Nothing was loaded.'))
    fetchMyOrganization.mockResolvedValue(GARAGE)
    await mountSignedIn()

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("Couldn't load your organization")).toBeInTheDocument()
    expect(within(alert).getByText('The server could not be reached. Nothing was loaded.')).toBeInTheDocument()
    /* Not a dead end even here: the way out is still offered. */
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()

    await user.click(within(alert).getByRole('button', { name: /retry|try again/i }))
    expect(await screen.findByTestId('my-organization')).toHaveTextContent('SALIS AUTO Riyadh')
  })

  it('says so when the server names no organization, and still lets the reader continue', async () => {
    const user = userEvent.setup()
    fetchMyOrganization.mockResolvedValue(null)
    await mountSignedIn()

    expect(await screen.findByText('No organization on this account')).toBeInTheDocument()
    expect(screen.queryByTestId('my-organization')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText(`Landed at ${destinationFor('owner')}`)).toBeInTheDocument()
  })
})
