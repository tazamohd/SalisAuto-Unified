import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderScreen } from './helpers/render'
import { answerSessionRead, apiCalls, sessionReadMade } from './helpers/session-read'

/** Delete my account (App Store 5.1.1(v)) on a live build, through the staff
 *  profile. The point: nothing is sent until the second, password-confirmed
 *  press; the request is `POST /auth/delete-account` with the password; a
 *  success ends the session locally; and the two refusals the server can
 *  give — wrong password, last owner — are shown in the user's language
 *  rather than as the server's English. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { Profile } = await import('@/screens/admin/Profile')
const { CustomerAppProfile } = await import('@/screens/customer-app/CustomerApp')

const REFRESH_KEY = 'salis-refresh'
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
  },
})

async function signIn(language: 'en' | 'ar' = 'en') {
  window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
  fetchMock.mockResolvedValueOnce(json(200, tokenPair()))
  renderScreen(Profile, { role: 'advisor', language })
  await waitFor(() => expect(apiCalls(fetchMock)).toHaveLength(1))
  await waitFor(() => expect(sessionReadMade(fetchMock)).toBe(true))
  await screen.findByDisplayValue('Noura Al-Qahtani')
}

function lastCall() {
  const [url, init] = apiCalls(fetchMock).at(-1) as [string, RequestInit]
  return { url, init, body: JSON.parse(String(init.body)) as unknown }
}

beforeEach(() => {
  fetchMock.mockReset()
  answerSessionRead(fetchMock)
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('Delete account — live', () => {
  it('sends nothing on the first press; asks for the password first', async () => {
    await signIn()
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
    expect(screen.getByLabelText('Enter your password to confirm')).toBeInTheDocument()
    expect(apiCalls(fetchMock)).toHaveLength(1)
  })

  it('will not send an empty password', async () => {
    await signIn()
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
    fireEvent.click(screen.getByRole('button', { name: 'Permanently delete my account' }))
    expect(await screen.findByText('Required')).toBeInTheDocument()
    expect(apiCalls(fetchMock)).toHaveLength(1)
  })

  it('posts the password to /auth/delete-account and ends the session', async () => {
    await signIn()
    fetchMock.mockResolvedValueOnce(json(200, { deleted: true, sessionsRevoked: 1, devicesRemoved: 0 }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
    fireEvent.change(screen.getByLabelText('Enter your password to confirm'), {
      target: { value: 'correct-horse-battery-staple' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Permanently delete my account' }))

    await waitFor(() => expect(apiCalls(fetchMock)).toHaveLength(2))
    const { url, init, body } = lastCall()
    expect(url).toBe('https://api.test/auth/delete-account')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer access-token-1')
    expect(body).toEqual({ password: 'correct-horse-battery-staple' })
    await waitFor(() => expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull())
  })

  it('shows a wrong password beside the field, and keeps the session', async () => {
    await signIn()
    fetchMock.mockResolvedValueOnce(
      json(400, { error: { code: 'invalid_credentials', message: 'That password is incorrect.', field: 'password' } }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
    fireEvent.change(screen.getByLabelText('Enter your password to confirm'), { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Permanently delete my account' }))

    const field = screen.getByLabelText('Enter your password to confirm')
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'))
    expect(window.localStorage.getItem(REFRESH_KEY)).not.toBeNull()
  })

  it('in Arabic, the last-owner refusal is Arabic too', async () => {
    await signIn('ar')
    fetchMock.mockResolvedValueOnce(
      json(409, { error: { code: 'conflict', message: 'You are the only owner of this workshop.' } }),
    )
    fireEvent.click(screen.getByRole('button', { name: arabic('Delete my account') }))
    fireEvent.change(screen.getByLabelText(arabic('Enter your password to confirm')), {
      target: { value: 'correct-horse-battery-staple' },
    })
    fireEvent.click(screen.getByRole('button', { name: arabic('Permanently delete my account') }))
    const message = arabic(
      'You are the only owner of this workshop. Make another user an owner before deleting your account.',
    )
    expect(message).toMatch(/[؀-ۿ]/)
    expect(await screen.findByText(message)).toBeInTheDocument()
  })
})

describe('Delete account — customer app, live', () => {
  it('posts the customer’s password to /auth/delete-account', async () => {
    window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
    const pair = tokenPair()
    fetchMock.mockImplementation((input: string) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(json(200, { ...pair, user: { ...pair.user, role: 'customer', baseRole: 'customer' } }))
      }
      if (url.endsWith('/auth/delete-account')) return Promise.resolve(json(200, { deleted: true }))
      return Promise.resolve(json(404, { error: { code: 'not_found', message: 'Not found' } }))
    })
    renderScreen(CustomerAppProfile, { role: 'customer' })
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/refresh'))).toBe(true)
    )

    /* Only a customer account has a PIN and trusted devices to erase. */
    expect(await screen.findByText(/mobile number, password, PIN and trusted devices/)).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Delete my account' }))
    fireEvent.change(screen.getByLabelText('Enter your password to confirm'), { target: { value: 'pass-phrase' } })
    fireEvent.click(screen.getByRole('button', { name: 'Permanently delete my account' }))

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([url]) => String(url) === 'https://api.test/auth/delete-account')
      expect(call).toBeDefined()
      expect(JSON.parse(String((call?.[1] as RequestInit).body))).toEqual({ password: 'pass-phrase' })
    })
    await waitFor(() => expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull())
  })
})
