import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'

/** Invite acceptance (Phase A) on a live build.
 *
 *  `InviteAcceptance` is the frontend half of `POST /admin/staff`'s invite
 *  mode: the link's `?token=` is the whole of what authorizes this screen, so
 *  the point of this file is that it actually calls `GET /auth/invite/:token`
 *  and `POST /auth/invite/:token/accept` rather than showing the decorative,
 *  disabled-button placeholder it used to. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { InviteAcceptance } = await import('@/screens/auth/InviteAcceptance')

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

describe('InviteAcceptance — live', () => {
  it('previews the invite, then accepts it and sets the password', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { name: 'New Hire', email: 'new@salisauto.sa' }))
      .mockResolvedValueOnce(jsonResponse(200, { message: 'ok' }))

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })

    expect(await screen.findByText(/New Hire/)).toBeInTheDocument()
    expect(screen.getByText(/new@salisauto\.sa/)).toBeInTheDocument()

    const [previewUrl] = fetchMock.mock.calls[0] as [string]
    expect(previewUrl).toBe('https://api.test/auth/invite/abc123')

    await user.type(screen.getByLabelText('New password'), 'a-brand-new-and-quite-long-password')
    await user.type(screen.getByLabelText('Confirm password'), 'a-brand-new-and-quite-long-password')
    await user.click(screen.getByRole('button', { name: 'Accept Invite' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    const [acceptUrl, acceptInit] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(acceptUrl).toBe('https://api.test/auth/invite/abc123/accept')
    expect(JSON.parse(acceptInit.body as string)).toEqual({
      password: 'a-brand-new-and-quite-long-password',
    })

    expect(await screen.findByText('Password set')).toBeInTheDocument()
  })

  it('refuses mismatched passwords without calling the server', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { name: 'New Hire', email: 'new@salisauto.sa' }))
    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })
    await screen.findByText(/New Hire/)

    await user.type(screen.getByLabelText('New password'), 'a-brand-new-and-quite-long-password')
    await user.type(screen.getByLabelText('Confirm password'), 'does-not-match-at-all')
    await user.click(screen.getByRole('button', { name: 'Accept Invite' }))

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows an invalid-invitation state for an expired or unknown token', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }))
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=expired' })
    expect(await screen.findByText('Invalid invitation')).toBeInTheDocument()
  })

  it('reports the acceptance with what the server sent, and nothing more', async () => {
    /* The acceptance answers with a message and nothing else
     * (server/src/auth/routes.ts:508), and the preview carries the name and
     * the address and nothing else
     * (server/src/auth/service.ts:1920). So the screen can say the password
     * was set and who the invite was for — and cannot say which
     * organization the account joined or what role it holds, because neither
     * was ever sent to it. */
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { name: 'New Hire', email: 'new@salisauto.sa' }))
      .mockResolvedValueOnce(jsonResponse(200, { message: 'Your password has been set. Sign in to continue.' }))

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })
    expect(await screen.findByText(/New Hire/)).toBeInTheDocument()

    await user.type(screen.getByLabelText('New password'), 'a-brand-new-and-quite-long-password')
    await user.type(screen.getByLabelText('Confirm password'), 'a-brand-new-and-quite-long-password')
    await user.click(screen.getByRole('button', { name: 'Accept Invite' }))

    expect(await screen.findByText('Password set')).toBeInTheDocument()
    expect(screen.getByText('Sign in with your new password to continue.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to Sign In' })).toBeInTheDocument()
    /* The membership and the role are not on the page, because the server
     * did not send them. */
    expect(document.body.textContent).not.toContain('organization')
    expect(document.body.textContent).not.toContain('role')
  })
})

describe('InviteAcceptance — a link that has already been used', () => {
  it('does not report a second success when the invite is accepted again', async () => {
    /* The server answers 404 for a link whose account is no longer pending,
     * so the second visit is an invalid invitation rather than another
     * success. */
    fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }))
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })

    expect(await screen.findByText('Invalid invitation')).toBeInTheDocument()
    expect(screen.queryByText('Password set')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Accept Invite' })).toBeNull()
  })

  it('says why when the server refuses the second acceptance', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { name: 'New Hire', email: 'new@salisauto.sa' }))
      .mockResolvedValueOnce(
        jsonResponse(400, {
          error: { code: 'bad_request', message: 'That invite link is invalid or has expired.' },
        })
      )

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })
    expect(await screen.findByText(/New Hire/)).toBeInTheDocument()

    await user.type(screen.getByLabelText('New password'), 'a-brand-new-and-quite-long-password')
    await user.type(screen.getByLabelText('Confirm password'), 'a-brand-new-and-quite-long-password')
    await user.click(screen.getByRole('button', { name: 'Accept Invite' }))

    expect(
      await screen.findByText('That invite link is invalid or has expired.')
    ).toBeInTheDocument()
    expect(screen.queryByText('Password set')).toBeNull()
  })
})
