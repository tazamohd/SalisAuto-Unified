import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SSOLogin } from '@/screens/auth/SSOLogin'
import { RepositoryError } from '@/data/repository/types'
import { destinationFor } from '@/data/rbac'
import { arabic, renderWithProviders } from './helpers/render'

/** SSO Login used to say "SSO is not available yet" whatever the server could
 *  do, although `/auth/sso/start` and `/auth/sso/callback` are built (MVP-X8).
 *  It now starts the OIDC flow with the server, follows the provider address
 *  the server returns, and on the way back exchanges `code` and `state` for
 *  the app's own session. Only the server's answer counts as signed in. */

const flags = vi.hoisted(() => ({ live: true }))
const complete = vi.hoisted(() => vi.fn())
const start = vi.hoisted(() => vi.fn())

vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return {
    ...mod,
    useSession: () => ({ ...mod.useSession(), live: flags.live, completeSso: complete }),
  }
})

vi.mock('@/lib/ssoSignIn', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/ssoSignIn')>()
  return { ...mod, startSso: start, ssoRedirectUri: () => 'https://app.example.test/ssologin' }
})

const assign = vi.fn()
const realLocation = window.location

beforeEach(() => {
  flags.live = true
  complete.mockReset()
  start.mockReset()
  assign.mockReset()
  Object.defineProperty(window, 'location', { configurable: true, value: { ...realLocation, assign } })
})

afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: realLocation })
})

function mount(route = '/ssologin', language: 'en' | 'ar' = 'en') {
  return renderWithProviders(
    <Routes>
      <Route path="/ssologin" element={<SSOLogin />} />
      <Route path="/force-password-change" element={<h1>Change password landed</h1>} />
      <Route path={destinationFor('manager')} element={<h1>Landing for the role</h1>} />
    </Routes>,
    { route, language }
  )
}

describe('starting single sign-on', () => {
  it('asks for a workspace ID before contacting the server', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: 'Continue with SSO' }))
    expect(screen.getByText('Please enter your workspace ID.')).toBeInTheDocument()
    expect(start).not.toHaveBeenCalled()
  })

  it('starts with the server and goes to the identity provider it names', async () => {
    start.mockResolvedValue({ redirectUrl: 'https://idp.example.test/authorize?state=s1', state: 's1' })
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Workspace ID'), '  Salis-Riyadh ')
    await user.click(screen.getByRole('button', { name: 'Continue with SSO' }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://idp.example.test/authorize?state=s1'))
    expect(start).toHaveBeenCalledWith('salis-riyadh', 'https://app.example.test/ssologin')
    expect(complete).not.toHaveBeenCalled()
  })

  it("shows the server's own reason when SSO is not configured, and stays on the form", async () => {
    start.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable', 'SSO is not configured.', {
        status: 503,
        messages: { en: 'Single sign-on is not set up on this deployment.', ar: 'الدخول الموحّد غير مُعدّ على هذا النظام.' },
      })
    )
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Workspace ID'), 'salis-riyadh')
    await user.click(screen.getByRole('button', { name: 'Continue with SSO' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Single sign-on is not set up on this deployment.')
    expect(assign).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Continue with SSO' })).toBeEnabled()
  })

  it('cannot start in a build with no server, and says why', () => {
    flags.live = false
    mount()
    expect(screen.getByRole('status')).toHaveTextContent('Single sign-on needs the live server, and this build has none.')
    expect(screen.getByRole('button', { name: 'Continue with SSO' })).toBeDisabled()
  })
})

describe('returning from the identity provider', () => {
  it('exchanges code and state once, then lands where the role belongs', async () => {
    complete.mockResolvedValue({ ok: true, role: 'manager', mustChangePassword: false })
    mount('/ssologin?code=c-123&state=s-456')
    expect(screen.getByRole('status')).toHaveTextContent('Finishing single sign-on…')
    expect(await screen.findByRole('heading', { name: 'Landing for the role' })).toBeInTheDocument()
    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete).toHaveBeenCalledWith('c-123', 's-456')
  })

  it('sends an account whose password was reset to change it first', async () => {
    complete.mockResolvedValue({ ok: true, role: 'manager', mustChangePassword: true })
    mount('/ssologin?code=c-1&state=s-1')
    expect(await screen.findByRole('heading', { name: 'Change password landed' })).toBeInTheDocument()
  })

  it('shows a refused or expired sign-in and offers the form again', async () => {
    complete.mockResolvedValue({ ok: false, code: 'unauthenticated', message: 'That sign-in has expired.' })
    mount('/ssologin?code=c-1&state=s-old')
    expect(await screen.findByRole('alert')).toHaveTextContent('Single sign-on did not complete. Start again.')
    expect(screen.getByLabelText('Workspace ID')).toBeInTheDocument()
    expect(screen.queryByText('That sign-in has expired.')).not.toBeInTheDocument()
  })

  it('treats a provider error as not signed in, without calling the server', async () => {
    mount('/ssologin?error=access_denied&state=s-1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Your identity provider did not complete the sign-in.')
    expect(complete).not.toHaveBeenCalled()
  })
})

describe('language', () => {
  it('reads in Arabic', () => {
    mount('/ssologin', 'ar')
    expect(screen.getByLabelText(arabic('Workspace ID'))).toHaveAttribute('dir', 'ltr')
    expect(screen.getByRole('button', { name: arabic('Continue with SSO') })).toBeInTheDocument()
  })
})
