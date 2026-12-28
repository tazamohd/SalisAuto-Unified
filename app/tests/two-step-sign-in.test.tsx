import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders, type HarnessOptions } from './helpers/render'

/** A3 — the "Two-step sign-in" card on the profile page.
 *
 *  Driven through the real client and a stubbed `fetch`, so the method, path
 *  and body of every call are the ones the server gets. The key, codes and
 *  recovery codes below are invented and open nothing; none is snapshotted. */
vi.mock('@/data/repository/apis-own-sign-in', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository/apis-own-sign-in')>()
  return { ...actual, ownSignInApi: actual.createOwnSignInApi('https://api.test') }
})
const qr = vi.hoisted(() => ({ toDataURL: vi.fn(async () => 'data:image/png;base64,AAAA') }))
vi.mock('qrcode', () => qr)

const { TwoStepSignInCard } = await import('@/components/account/TwoStepSignIn')
const { Profile } = await import('@/screens/admin/Profile')

const SECRET = 'FAKEFAKEFAKEFAKE'
const URI = `otpauth://totp/Test?secret=${SECRET}`
const RECOVERY = ['fake1-aaaaa', 'fake2-bbbbb', 'fake3-ccccc']
const NEW_RECOVERY = ['fake4-ddddd', 'fake5-eeeee']
const GOOD = '000111'
const WRONG = '999999'

const fetchMock = vi.fn()
const writeText = vi.fn(async (_text: string) => undefined)
let server: { configured: boolean; enabled: boolean; pending: boolean; recoveryCodesLeft: number }
/** Set to refuse every change, as a support session or a missing key does. */
let refuse: { status: number; error: Record<string, unknown> } | null

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status })
const refusal = (message: string) => json(400, { error: { code: 'bad_request', message } })

function answer(url: string, init?: RequestInit): Response {
  const path = url.replace('https://api.test/auth/2fa', '')
  if ((init?.method ?? 'GET') === 'GET') return json(200, server)
  if (refuse) return json(refuse.status, { error: refuse.error })
  const { code } = JSON.parse(String(init?.body)) as { code?: string }
  if (path === '/enrol') {
    server = { ...server, pending: true }
    return json(200, { secret: SECRET, otpauthUri: URI })
  }
  if (path === '/confirm') {
    if (code !== GOOD) return refusal('That code is not correct. Check the time on your phone and try again.')
    server = { ...server, enabled: true, pending: false, recoveryCodesLeft: RECOVERY.length }
    return json(200, { recoveryCodes: RECOVERY })
  }
  if (path === '/recovery-codes') {
    if (code !== GOOD) return refusal('Enter a current code from your authenticator app.')
    server = { ...server, recoveryCodesLeft: NEW_RECOVERY.length }
    return json(200, { recoveryCodes: NEW_RECOVERY })
  }
  if (path === '/disable') {
    if (code !== GOOD && code !== RECOVERY[0]) return refusal('That code is not correct.')
    server = { ...server, enabled: false, recoveryCodesLeft: 0 }
    return json(204, null)
  }
  throw new Error(`unexpected request: ${url}`)
}

const mount = (options: HarnessOptions = {}) =>
  renderWithProviders(<TwoStepSignInCard />, { role: 'technician', ...options })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
function submitCode(label: string, code: string, button: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: code } })
  press(button)
}
async function turnOn() {
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on two-step sign-in' }))
  await screen.findByText(SECRET)
  submitCode('Code from the authenticator app', GOOD, 'Confirm and turn on')
  await screen.findByText(RECOVERY[0]!)
}
/** Everything the browser would keep after the card is gone. */
function stored() {
  return JSON.stringify([{ ...window.localStorage }, { ...window.sessionStorage }, window.location.href, document.cookie])
}

beforeEach(() => {
  server = { configured: true, enabled: false, pending: false, recoveryCodesLeft: 0 }
  refuse = null
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: unknown, init?: RequestInit) => answer(String(url), init))
  writeText.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText } })
  window.localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('turning two-step sign-in on', () => {
  it('shows the QR and the key, refuses a wrong code, then turns on with the right one', async () => {
    mount()
    expect(await screen.findByText('Two-step sign-in is off.')).toBeInTheDocument()
    press('Turn on two-step sign-in')
    expect(await screen.findByText(SECRET)).toBeInTheDocument()
    expect(await screen.findByAltText('QR code for your authenticator app')).toBeInTheDocument()
    expect(qr.toDataURL).toHaveBeenLastCalledWith(URI, expect.anything())

    submitCode('Code from the authenticator app', WRONG, 'Confirm and turn on')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That code is not correct. Check the time on your phone and try again.'
    )
    expect(screen.getByLabelText('Code from the authenticator app')).toHaveValue('')
    expect(screen.getByText('Two-step sign-in is off.')).toBeInTheDocument()

    submitCode('Code from the authenticator app', GOOD, 'Confirm and turn on')
    expect(await screen.findByText('Two-step sign-in is on.')).toBeInTheDocument()
    /* The key is gone as soon as it has done its work. */
    expect(screen.queryByText(SECRET)).toBeNull()
  })

  it('shows the recovery codes once, copies them, and keeps them nowhere', async () => {
    const view = mount()
    await turnOn()
    for (const code of RECOVERY) expect(screen.getByText(code)).toBeInTheDocument()
    press('Copy the codes')
    expect(await screen.findByText('Recovery codes copied.')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(RECOVERY.join('\n'))

    press('I have saved them')
    expect(screen.queryByText(RECOVERY[0]!)).toBeNull()
    expect(await screen.findByText('Recovery codes left: 3')).toBeInTheDocument()
    for (const secret of [SECRET, GOOD, ...RECOVERY]) expect(stored()).not.toContain(secret)

    view.unmount()
    mount()
    expect(await screen.findByText('Two-step sign-in is on.')).toBeInTheDocument()
    expect(screen.queryByText(RECOVERY[0]!)).toBeNull()
  })

  it('says so when the browser will not copy', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'))
    mount()
    await turnOn()
    press('Copy the codes')
    expect(await screen.findByRole('alert')).toHaveTextContent('The codes could not be copied')
  })
})

describe('when it is already on', () => {
  beforeEach(() => {
    server = { configured: true, enabled: true, pending: false, recoveryCodesLeft: 2 }
  })

  it('gives new recovery codes for a code from the app', async () => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'New recovery codes' }))
    submitCode('Code from the authenticator app', WRONG, 'Get new codes')
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a current code from your authenticator app.')
    submitCode('Code from the authenticator app', GOOD, 'Get new codes')
    expect(await screen.findByText(NEW_RECOVERY[0]!)).toBeInTheDocument()
  })

  it('turns off for a code, not before', async () => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off' }))
    const label = 'Code from the authenticator app, or a recovery code'
    submitCode(label, WRONG, 'Turn off two-step sign-in')
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is not correct.')
    expect(screen.getByText('Two-step sign-in is on.')).toBeInTheDocument()
    submitCode(label, RECOVERY[0]!, 'Turn off two-step sign-in')
    expect(await screen.findByText('Two-step sign-in was turned off.')).toBeInTheDocument()
    expect(await screen.findByText('Two-step sign-in is off.')).toBeInTheDocument()
  })
})

describe('refusals', () => {
  const SUPPORT = {
    code: 'impersonation_blocked',
    message: 'Credentials cannot be changed while acting as another user. End the impersonation first.',
    messages: {
      en: 'Credentials cannot be changed while acting as another user. End the impersonation first.',
      ar: 'لا يمكن تغيير بيانات الدخول أثناء التصرف باسم مستخدم آخر.',
    },
  }

  it('offers nothing on a server with no encryption key, and says why', async () => {
    server = { ...server, configured: false }
    mount()
    expect(await screen.findByRole('note')).toHaveTextContent('This server has no encryption key set up')
    expect(screen.queryByRole('button', { name: 'Turn on two-step sign-in' })).toBeNull()
  })

  it('says the same when the server answers 503 to the press', async () => {
    refuse = { status: 503, error: { code: 'external_dependency_unavailable', message: 'Not configured.' } }
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Turn on two-step sign-in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This server has no encryption key set up')
  })

  it.each(['en', 'ar'] as const)("shows a support session the server's own words (%s)", async (language) => {
    refuse = { status: 403, error: SUPPORT }
    mount({ language })
    const t = (key: string) => (language === 'ar' ? arabic(key) : key)
    fireEvent.click(await screen.findByRole('button', { name: t('Turn on two-step sign-in') }))
    expect(await screen.findByRole('alert')).toHaveTextContent(SUPPORT.messages[language])
    expect(screen.queryByText(SECRET)).toBeNull()
  })
})

describe('where it is shown', () => {
  it('reads in Arabic, refusals included', async () => {
    mount({ language: 'ar' })
    fireEvent.click(await screen.findByRole('button', { name: 'تفعيل الدخول بخطوتين' }))
    await screen.findByText(SECRET)
    submitCode(arabic('Code from the authenticator app'), WRONG, arabic('Confirm and turn on'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'الرمز غير صحيح. تحقق من الوقت على هاتفك وحاول مرة أخرى.'
    )
  })

  it('has no card for a customer', () => {
    mount({ role: 'customer' })
    expect(screen.queryByText('Two-step sign-in')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['desktop', false],
    ['phone', true],
  ])('sits right after Change Password on the profile page (%s)', async (_width, phone) => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: phone && /max-width/.test(query),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia
    try {
      renderWithProviders(<Profile />, { role: 'technician', language: 'ar' })
      const card = await screen.findByRole('region', { name: arabic('Two-step sign-in') })
      await within(card).findByRole('button', { name: arabic('Turn on two-step sign-in') })
      const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
      expect(headings.indexOf(arabic('Two-step sign-in'))).toBe(headings.indexOf(arabic('Change Password')) + 1)
      /* The phone layout shows the name as text; only the desktop one edits it. */
      expect(screen.queryByLabelText(arabic('Full Name')) === null).toBe(phone)
    } finally {
      window.matchMedia = original
    }
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  })
})
