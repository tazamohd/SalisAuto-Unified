import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderScreen } from './helpers/render'
import { answerSessionRead, apiCalls } from './helpers/session-read'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ForcePasswordChange } from '@/screens/auth/PasswordScreens'

/** OC-05/T13 on the client: the screen a session whose password an
 *  administrator reset is sent to, and the only one it may open.
 *
 *  What is worth asserting here, as opposed to on the server:
 *
 *  - The form refuses what it can see is wrong — a missing temporary password,
 *    a short new one, a mismatch, and reusing the temporary password — without
 *    a round trip, because each of those is a mistake the server would refuse
 *    one request later.
 *  - What it sends is `POST /auth/change-password` with the pair, which is the
 *    one endpoint such a session is allowed.
 *  - The copy explains *why*, in Arabic as well as English. A screen that
 *    demanded a new password without saying an administrator reset it reads as
 *    a malfunction, and the person's first move is to call the administrator
 *    who already knows.
 */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { ForcePasswordChange } = await import('@/screens/auth/PasswordScreens')

const REFRESH_KEY = 'salis-refresh'
const TEMPORARY = 'handed-over-by-the-admin'
const CHOSEN = 'a-password-only-i-know-now'

const fetchMock = vi.fn()
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

const tokenPair = () => ({
  accessToken: 'access-token-1',
  refreshToken: 'refresh-token-1',
  expiresIn: 900,
  user: {
    id: '01USER001',
    email: 'advisor@salisauto.sa',
    name: 'Noura Al-Qahtani',
    role: 'advisor',
    baseRole: 'advisor',
    orgId: 'org1',
    branchId: 'branch1',
    mustChangePassword: true,
  },
})

/** Mounts the screen on a live session that is being forced to change. */
async function openForced(language: 'en' | 'ar' = 'en') {
  window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
  fetchMock.mockResolvedValueOnce(json(200, tokenPair()))
  renderScreen(ForcePasswordChange, { role: 'advisor', language })
  await waitFor(() => expect(apiCalls(fetchMock).length).toBeGreaterThan(0))
  return apiCalls(fetchMock).length
}

function fill(temporary: string, next: string, confirm: string, labels = {
  temporary: 'Temporary Password',
  next: 'New Password',
  confirm: 'Confirm Password',
}) {
  fireEvent.change(screen.getByLabelText(labels.temporary), { target: { value: temporary } })
  fireEvent.change(screen.getByLabelText(labels.next), { target: { value: next } })
  fireEvent.change(screen.getByLabelText(labels.confirm), { target: { value: confirm } })
}

function changePasswordCalls() {
  return apiCalls(fetchMock).filter(([url]) => String(url).endsWith('/auth/change-password'))
}

beforeEach(() => {
  fetchMock.mockReset()
  answerSessionRead(fetchMock)
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('ForcePasswordChange', () => {
  it('says an administrator reset the password, rather than just demanding one', async () => {
    await openForced()
    expect(
      screen.getByText(
        'An administrator reset your password, so the one you just used is known to somebody else. Choose your own to continue.',
      ),
    ).toBeInTheDocument()
    /* "Temporary", not "current": the person did not choose it and would not
     * recognise it as theirs. */
    expect(screen.getByLabelText('Temporary Password')).toBeInTheDocument()
  })

  it('explains itself in Arabic too', async () => {
    await openForced('ar')
    expect(
      screen.getByText(
        arabic(
          'An administrator reset your password, so the one you just used is known to somebody else. Choose your own to continue.',
        ),
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(arabic('Temporary Password'))).toBeInTheDocument()
  })

  it('sends nothing without the temporary password', async () => {
    await openForced()
    fireEvent.change(screen.getByLabelText('New Password'), { target: { value: CHOSEN } })
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: CHOSEN } })
    fireEvent.click(screen.getByRole('button', { name: 'Set New Password' }))
    expect(await screen.findByText('Enter the temporary password you were given')).toBeInTheDocument()
    expect(changePasswordCalls()).toHaveLength(0)
  })

  it('sends nothing when the two new passwords disagree', async () => {
    await openForced()
    fill(TEMPORARY, CHOSEN, `${CHOSEN}-typo`)
    fireEvent.click(screen.getByRole('button', { name: 'Set New Password' }))
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument()
    expect(changePasswordCalls()).toHaveLength(0)
  })

  it('refuses the temporary password as the new one, without asking the server', async () => {
    await openForced()
    fill(TEMPORARY, TEMPORARY, TEMPORARY)
    fireEvent.click(screen.getByRole('button', { name: 'Set New Password' }))
    /* Keeping the administrator's password is the one outcome this screen
     * exists to prevent, so it is refused here rather than being allowed to
     * look like it worked. */
    expect(
      await screen.findByText('The new password must differ from the temporary one'),
    ).toBeInTheDocument()
    expect(changePasswordCalls()).toHaveLength(0)
  })

  it('posts the pair to the one endpoint such a session may call', async () => {
    await openForced()
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }))
    fill(TEMPORARY, CHOSEN, CHOSEN)
    fireEvent.click(screen.getByRole('button', { name: 'Set New Password' }))

    await waitFor(() => expect(changePasswordCalls()).toHaveLength(1))
    const [, init] = changePasswordCalls()[0] as [string, RequestInit]
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({
      currentPassword: TEMPORARY,
      newPassword: CHOSEN,
    })
  })

  it('shows the server’s refusal rather than claiming success', async () => {
    await openForced()
    fetchMock.mockResolvedValueOnce(
      json(400, {
        error: { code: 'invalid_credentials', message: 'That current password is incorrect.', field: 'current' },
      }),
    )
    fill('the-wrong-temporary-one', CHOSEN, CHOSEN)
    fireEvent.click(screen.getByRole('button', { name: 'Set New Password' }))
    expect(await screen.findByText('That current password is incorrect.')).toBeInTheDocument()
  })

  it('offers signing out as the only way off the screen', async () => {
    await openForced()
    /* No "back to sign in" link: the session is signed in already and every
     * other route answers 403, so a link away from here leads to a refusal. */
    expect(screen.getByRole('button', { name: 'Sign out instead' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Back to Sign In' })).not.toBeInTheDocument()
  })
})
