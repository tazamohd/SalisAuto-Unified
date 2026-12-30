import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderScreen } from './helpers/render'

/** Invite acceptance (Phase A) on a live build.
 *
 *  `InviteAcceptance` is the frontend half of `POST /admin/staff`'s invite
 *  mode: the link's `?token=` is the whole of what authorizes this screen, so
 *  the point of this file is that it actually calls `GET /auth/invite/:token`
 *  and `POST /auth/invite/:token/accept` rather than showing the decorative,
 *  disabled-button placeholder it used to.
 *
 *  Both answers carry the membership — the organization's display name and
 *  the assigned role, read off the account's own row
 *  (`InviteMembership`, `packages/contract/src/entities/auth.ts`) — so the
 *  screen says where the invite lands the reader before they commit a
 *  password, and says which organization and role they joined after the
 *  server wrote them. It never names a membership the server did not send. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { InviteAcceptance } = await import('@/screens/auth/InviteAcceptance')

const fetchMock = vi.fn()

/** What the server answers for an invite into the seeded garage as an
 *  advisor — the shape `auth-invite-lifecycle.test.ts` pins on the server. */
const MEMBERSHIP = { organizationName: 'SALIS AUTO Riyadh', organizationNameAr: null, role: 'advisor' }
const PREVIEW = { name: 'New Hire', email: 'new@salisauto.sa', membership: MEMBERSHIP }
const ACCEPTED = { message: 'Your password has been set. Sign in to continue.', membership: MEMBERSHIP }
const INVALID = {
  error: { code: 'bad_request', message: 'That invite link is invalid or has expired.' },
}

const PASSWORD = 'a-brand-new-and-quite-long-password'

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

/** The confirmation card: the element around its "Password set" heading. Not
 *  `getByRole('status')` — the toast announces itself with that role too. */
function confirmation(t: (source: string) => string = (source) => source) {
  const heading = screen.getByText(t('Password set'))
  return within(heading.parentElement as HTMLElement)
}

/** Fills and submits the password form. `t` is the language the screen was
 *  rendered in — `arabic` for an Arabic session — so the labels match. */
async function typePassword(user: ReturnType<typeof userEvent.setup>, t: (source: string) => string = (source) => source) {
  await user.type(screen.getByLabelText(t('New password')), PASSWORD)
  await user.type(screen.getByLabelText(t('Confirm password')), PASSWORD)
  await user.click(screen.getByRole('button', { name: t('Accept Invite') }))
}

describe('InviteAcceptance — live', () => {
  it('previews the invite with its organization and role, then accepts it and sets the password', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, PREVIEW)).mockResolvedValueOnce(jsonResponse(200, ACCEPTED))

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })

    expect(await screen.findByText(/New Hire/)).toBeInTheDocument()
    expect(screen.getByText(/new@salisauto\.sa/)).toBeInTheDocument()

    const [previewUrl] = fetchMock.mock.calls[0] as [string]
    expect(previewUrl).toBe('https://api.test/auth/invite/abc123')

    /* Before any password: where this invite lands the reader. */
    expect(screen.getByTestId('invite-organization')).toHaveTextContent('SALIS AUTO Riyadh')
    expect(screen.getByTestId('invite-role')).toHaveTextContent('Service Advisor')

    await typePassword(user)

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    const [acceptUrl, acceptInit] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(acceptUrl).toBe('https://api.test/auth/invite/abc123/accept')
    expect(JSON.parse(acceptInit.body as string)).toEqual({ password: PASSWORD })

    expect(await screen.findByText('Password set')).toBeInTheDocument()
  })

  it('confirms the organization and role the acceptance wrote, not the preview copy of them', async () => {
    /* The two answers differ on purpose: the confirmation must be the
     * membership read back off the activated account, whatever the preview
     * said earlier. */
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, {
          ...PREVIEW,
          membership: { ...MEMBERSHIP, organizationName: 'Renamed in the meantime', role: 'technician' },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, ACCEPTED))

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })
    await screen.findByText(/New Hire/)

    await typePassword(user)

    expect(await screen.findByText('Password set')).toBeInTheDocument()
    const confirmed = confirmation()
    expect(confirmed.getByText('You have joined')).toBeInTheDocument()
    expect(screen.getByTestId('accepted-organization')).toHaveTextContent('SALIS AUTO Riyadh')
    expect(screen.getByTestId('accepted-role')).toHaveTextContent('Service Advisor')
    expect(screen.queryByText('Renamed in the meantime')).toBeNull()
    expect(confirmed.queryByText('Technician')).toBeNull()
    expect(confirmed.getByText('Sign in with your new password to continue.')).toBeInTheDocument()
    expect(confirmed.getByRole('button', { name: 'Go to Sign In' })).toBeInTheDocument()
    /* The password form is gone once the account exists. */
    expect(screen.queryByLabelText('New password')).toBeNull()
  })

  it('shows the same organization and role in Arabic, with the Arabic names where they exist', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, {
          ...PREVIEW,
          membership: { organizationName: 'SALIS AUTO Riyadh', organizationNameAr: 'سيلس أوتو الرياض', role: 'advisor' },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          ...ACCEPTED,
          membership: { organizationName: 'SALIS AUTO Riyadh', organizationNameAr: 'سيلس أوتو الرياض', role: 'advisor' },
        }),
      )

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123', language: 'ar' })
    expect(await screen.findByText(/New Hire/)).toBeInTheDocument()

    /* The preview: labels translated, the organization's own Arabic name,
     * and the catalogue's Arabic role label. */
    expect(screen.getByText(arabic('Organization'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Role'))).toBeInTheDocument()
    expect(screen.getByTestId('invite-organization')).toHaveTextContent('سيلس أوتو الرياض')
    expect(screen.getByTestId('invite-role')).toHaveTextContent(arabic('Service Advisor'))

    await typePassword(user, arabic)

    const confirmed = confirmation(arabic)
    expect(confirmed.getByText(arabic('You have joined'))).toBeInTheDocument()
    expect(screen.getByTestId('accepted-organization')).toHaveTextContent('سيلس أوتو الرياض')
    expect(screen.getByTestId('accepted-role')).toHaveTextContent(arabic('Service Advisor'))
    expect(confirmed.getByRole('button', { name: arabic('Go to Sign In') })).toBeInTheDocument()
  })

  it('falls back to the Latin name in Arabic when no Arabic name is recorded', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, PREVIEW))
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123', language: 'ar' })
    expect(await screen.findByText(/New Hire/)).toBeInTheDocument()
    expect(screen.getByTestId('invite-organization')).toHaveTextContent('SALIS AUTO Riyadh')
    expect(screen.getByTestId('invite-role')).toHaveTextContent(arabic('Service Advisor'))
  })

  it('invents no membership when the server sent none', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { name: 'New Hire', email: 'new@salisauto.sa' }))
      .mockResolvedValueOnce(jsonResponse(200, { message: 'Your password has been set. Sign in to continue.' }))

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })
    expect(await screen.findByText(/New Hire/)).toBeInTheDocument()
    expect(screen.queryByTestId('invite-organization')).toBeNull()
    expect(screen.queryByTestId('invite-role')).toBeNull()

    await typePassword(user)

    const confirmed = confirmation()
    expect(confirmed.getByText('Sign in with your new password to continue.')).toBeInTheDocument()
    expect(confirmed.getByRole('button', { name: 'Go to Sign In' })).toBeInTheDocument()
    expect(screen.queryByTestId('accepted-organization')).toBeNull()
    expect(screen.queryByTestId('accepted-role')).toBeNull()
    expect(screen.queryByText('You have joined')).toBeNull()
  })

  it('refuses mismatched passwords without calling the server', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, PREVIEW))
    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })
    await screen.findByText(/New Hire/)

    await user.type(screen.getByLabelText('New password'), PASSWORD)
    await user.type(screen.getByLabelText('Confirm password'), 'does-not-match-at-all')
    await user.click(screen.getByRole('button', { name: 'Accept Invite' }))

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows an invalid-invitation state for an expired or unknown token', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }))
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=expired' })
    expect(await screen.findByText('Invalid invitation')).toBeInTheDocument()
    expect(screen.getByText('That invite link is invalid or has expired. Ask whoever invited you to send a new one.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept Invite' })).toBeNull()
  })

  it('sends no request at all for a link with no token', async () => {
    renderScreen(InviteAcceptance, { route: '/invite-acceptance' })
    expect(await screen.findByText('Invalid invitation')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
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

  it('turns a refusal at accept time into the invalid-invitation state, in the reader language', async () => {
    /* The preview resolved, but by the time the password was submitted the
     * link had been spent (or had expired, or was tampered with). The server's
     * one sentence for all three is matched by value and shown as the
     * translated invalid state with its way back to sign-in — never as a
     * second success, and never as the server's English line in an Arabic
     * session. */
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, PREVIEW))
      .mockResolvedValueOnce(jsonResponse(400, INVALID))

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123', language: 'ar' })
    await screen.findByText(/New Hire/)

    await typePassword(user, arabic)

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(await screen.findByText(arabic('Invalid invitation'))).toBeInTheDocument()
    expect(
      screen.getByText(
        arabic('That invite link is invalid or has expired. Ask whoever invited you to send a new one.'),
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(arabic('Password set'))).toBeNull()
    expect(screen.queryByText('That invite link is invalid or has expired.', { exact: true })).toBeNull()
    expect(screen.getByRole('link', { name: arabic('Back to Sign In') })).toHaveAttribute('href', '/login')
  })

  it('keeps a password-policy refusal on the form, in the server words', async () => {
    const refused = 'This password has appeared in a known breach. Choose another.'
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, PREVIEW))
      .mockResolvedValueOnce(jsonResponse(400, { error: { code: 'bad_request', message: refused } }))

    const user = userEvent.setup()
    renderScreen(InviteAcceptance, { route: '/invite-acceptance?token=abc123' })
    await screen.findByText(/New Hire/)

    await typePassword(user)

    /* Not the invalid state: the link is still good, the password is what
     * the server refused, so the form stays and can be corrected. */
    expect(await screen.findByText(refused)).toBeInTheDocument()
    expect(screen.queryByText('Invalid invitation')).toBeNull()
    expect(screen.queryByText('Password set')).toBeNull()
    expect(screen.getByLabelText('New password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accept Invite' })).toBeEnabled()
  })
})
