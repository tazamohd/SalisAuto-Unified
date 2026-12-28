import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders, type HarnessOptions } from './helpers/render'

/** A2 — the "Sign-in number" card on the profile page.
 *
 *  Driven through the real client and a stubbed `fetch`. The numbers and codes
 *  are invented; the server's half is `server/tests/sign-in-number.test.ts`. */
vi.mock('@/data/repository/apis-own-sign-in', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository/apis-own-sign-in')>()
  return { ...actual, ownSignInApi: actual.createOwnSignInApi('https://api.test') }
})

const { SignInNumberCard } = await import('@/components/account/SignInNumber')
const { Profile } = await import('@/screens/admin/Profile')

const TYPED = '0500000101'
const MASKED = '**********101'
const PASSWORD = 'invented-password'
const CODE = '000111'

const fetchMock = vi.fn()
let server: { number: string | null; canSendCode: boolean }
/** Answers the next change with this instead. */
let refuse: { status: number; error: Record<string, unknown>; headers?: Record<string, string> } | null

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers })
const wrong = (field: string, en: string, ar: string, status = 400, code = 'invalid_credentials') => ({
  status,
  error: { code, message: en, messages: { en, ar }, field },
})
const WRONG_PASSWORD = wrong('currentPassword', 'That current password is incorrect.', 'كلمة المرور الحالية غير صحيحة.')
const WRONG_CODE = wrong('code', 'That code is not correct. The number was not saved.', 'الرمز غير صحيح. لم يُحفظ الرقم.')
const EXPIRED = wrong('code', 'That code has expired. Request a new one.', 'انتهت صلاحية هذا الرمز. اطلب رمزاً جديداً.')
const TAKEN = wrong(
  'phone',
  'That number is already used in this workshop. Use a different one.',
  'هذا الرقم مستخدم بالفعل في هذه الورشة. استخدم رقماً آخر.',
  409,
  'conflict'
)

function answer(url: string, init?: RequestInit): Response {
  const path = url.replace('https://api.test/auth', '')
  if (path.startsWith('/2fa')) {
    return json(200, { configured: true, enabled: false, pending: false, recoveryCodesLeft: 0 })
  }
  if ((init?.method ?? 'GET') === 'GET') return json(200, server)
  if (refuse) {
    const { status, error, headers } = refuse
    refuse = null
    return json(status, { error }, headers)
  }
  if (path === '/sign-in-number/request-code') {
    return json(202, { challengeId: 'challenge-1', expiresAt: '2030-01-01T00:00:00Z', destination: MASKED, resendAfterSeconds: 60 })
  }
  if (path === '/sign-in-number/confirm') {
    server = { ...server, number: MASKED }
    return json(200, server)
  }
  if (path === '/sign-in-number/remove') {
    server = { ...server, number: null }
    return json(204, null)
  }
  throw new Error(`unexpected request: ${url}`)
}

const mount = (options: HarnessOptions = {}) =>
  renderWithProviders(<SignInNumberCard />, { role: 'technician', ...options })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const sent = () =>
  fetchMock.mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST')
    .map(([url, init]) => [String(url).replace('https://api.test', ''), JSON.parse(String((init as RequestInit).body))])

function askForCode(t: (key: string) => string = (key) => key) {
  type(t('Your password now'), PASSWORD)
  type(t('New mobile number'), TYPED)
  press(t('Send code'))
}

beforeEach(() => {
  server = { number: null, canSendCode: true }
  refuse = null
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: unknown, init?: RequestInit) => answer(String(url), init))
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('adding, changing and removing', () => {
  it('adds a number: password and number, then the code, and only then says saved', async () => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Add a number' }))
    expect(screen.getByRole('button', { name: 'Send code' })).toBeDisabled()
    askForCode()
    expect(await screen.findByText(MASKED)).toBeInTheDocument()
    expect(screen.getByText('No sign-in number yet.')).toBeInTheDocument()

    type('One-time code', CODE)
    press('Confirm and save the number')
    expect(await screen.findByText('Your sign-in number was saved.')).toBeInTheDocument()
    expect(await screen.findByText(MASKED)).toBeInTheDocument()
    expect(sent()).toEqual([
      ['/auth/sign-in-number/request-code', { currentPassword: PASSWORD, phone: TYPED, locale: 'en' }],
      ['/auth/sign-in-number/confirm', { challengeId: 'challenge-1', phone: TYPED, code: CODE }],
    ])
    const kept = JSON.stringify([{ ...window.localStorage }, { ...window.sessionStorage }, window.location.href])
    for (const secret of [TYPED, CODE, PASSWORD]) {
      expect(kept).not.toContain(secret)
      expect(document.body.innerHTML).not.toContain(secret)
    }
  })

  it('changes it through the same two steps', async () => {
    server.number = '**********999'
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Change number' }))
    askForCode()
    await screen.findByLabelText('One-time code')
    type('One-time code', CODE)
    press('Confirm and save the number')
    expect(await screen.findByText('Your sign-in number was saved.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('**********999')).toBeNull())
    expect(screen.getByText(MASKED)).toBeInTheDocument()
  })

  it('removes it on the password, and keeps it when the password is wrong', async () => {
    server.number = MASKED
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Remove number' }))
    refuse = WRONG_PASSWORD
    type('Your password now', 'not-it')
    press('Remove the number')
    expect(await screen.findByRole('alert')).toHaveTextContent('That current password is incorrect.')
    expect(screen.getByText(MASKED)).toBeInTheDocument()

    type('Your password now', PASSWORD)
    press('Remove the number')
    expect(await screen.findByText('Your sign-in number was removed.')).toBeInTheDocument()
    expect(await screen.findByText('No sign-in number yet.')).toBeInTheDocument()
  })
})

describe('refusals', () => {
  it.each([
    ['a wrong password', WRONG_PASSWORD, 'Your password now'],
    ['a number already used', TAKEN, 'New mobile number'],
  ])('puts %s on its field and asks for no code', async (_what, refusal, label) => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Add a number' }))
    refuse = refusal
    askForCode()
    expect(await screen.findByRole('alert')).toHaveTextContent(refusal.error.message)
    expect(screen.getByLabelText(label)).toHaveAccessibleDescription(refusal.error.message)
    expect(screen.queryByLabelText('One-time code')).toBeNull()
  })

  it.each([
    ['wrong', WRONG_CODE],
    ['expired', EXPIRED],
  ])('says a %s code did not save the number, and lets the person start again', async (_kind, refusal) => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Add a number' }))
    askForCode()
    await screen.findByLabelText('One-time code')
    refuse = refusal
    type('One-time code', '999999')
    press('Confirm and save the number')
    expect(await screen.findByRole('alert')).toHaveTextContent(refusal.error.message)
    expect(screen.getByLabelText('One-time code')).toHaveValue('')
    expect(screen.getByText('No sign-in number yet.')).toBeInTheDocument()
    press('Back')
    expect(screen.getByLabelText('New mobile number')).toBeInTheDocument()
  })

  it('says how long to wait after too many tries', async () => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Add a number' }))
    refuse = { status: 429, error: { code: 'rate_limited', message: 'Slow down.' }, headers: { 'retry-after': '45' } }
    askForCode()
    expect(await screen.findByRole('alert')).toHaveTextContent('Wait 45 seconds')
  })

  it('with no SMS service: says so, offers no way to add one, and still lets a number go', async () => {
    server = { number: MASKED, canSendCode: false }
    mount()
    expect(await screen.findByRole('note')).toHaveTextContent('This server cannot send text messages yet')
    expect(screen.queryByRole('button', { name: 'Change number' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remove number' })).toBeInTheDocument()
  })

  it.each(['en', 'ar'] as const)("shows a support session the server's own words (%s)", async (language) => {
    const messages = {
      en: 'Credentials cannot be changed while acting as another user. End the impersonation first.',
      ar: 'لا يمكن تغيير بيانات الدخول أثناء التصرف باسم مستخدم آخر.',
    }
    const t = (key: string) => (language === 'ar' ? arabic(key) : key)
    mount({ language })
    fireEvent.click(await screen.findByRole('button', { name: t('Add a number') }))
    refuse = { status: 403, error: { code: 'impersonation_blocked', message: messages.en, messages } }
    askForCode(t)
    expect(await screen.findByRole('alert')).toHaveTextContent(messages[language])
  })
})

describe('where it is shown', () => {
  it('reads in Arabic, refusals included', async () => {
    mount({ language: 'ar' })
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة رقم' }))
    refuse = TAKEN
    askForCode(arabic)
    expect(await screen.findByRole('alert')).toHaveTextContent(TAKEN.error.messages.ar)
    expect(sent()[0]?.[1]).toMatchObject({ locale: 'ar' })
  })

  it('has no card for a customer', () => {
    mount({ role: 'customer' })
    expect(screen.queryByText('Sign-in number')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['desktop', false],
    ['phone', true],
  ])('follows the two-step card on the profile page (%s)', async (_width, phone) => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: phone && /max-width/.test(query),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia
    try {
      renderWithProviders(<Profile />, { role: 'technician', language: 'ar' })
      const card = await screen.findByRole('region', { name: arabic('Sign-in number') })
      await within(card).findByRole('button', { name: arabic('Add a number') })
      const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
      expect(headings.indexOf(arabic('Sign-in number'))).toBe(headings.indexOf(arabic('Two-step sign-in')) + 1)
      expect(screen.queryByLabelText(arabic('Full Name')) === null).toBe(phone)
    } finally {
      window.matchMedia = original
    }
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  })
})
