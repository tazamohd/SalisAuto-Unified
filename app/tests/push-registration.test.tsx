import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PushBridge, PushOptInPrompt } from '@/providers/PushBridge'
import { usePreferences } from '@/providers/PreferencesProvider'
import { arabic, renderWithProviders } from './helpers/render'

/** Push registration (MB2), at the seams jsdom can reach.
 *
 *  `lib/native.ts` is mocked here, unlike in `native-bridge.test.tsx`, because
 *  what is under test is not the plugin but `lib/push.ts`'s decisions around
 *  it: when the OS dialog may be shown, what is sent to the server, what is
 *  remembered for sign-out, and that no outcome but a server-accepted token
 *  is reported as `registered`. */

const native = vi.hoisted(() => ({
  isNative: vi.fn(() => true),
  nativePlatform: vi.fn(() => 'android'),
  pushPermission: vi.fn(async () => 'prompt' as string),
  requestPushPermission: vi.fn(async () => 'granted' as string),
  registerForPush: vi.fn(async () => 'fcm-device-token-1' as string | null),
  unregisterPushDevice: vi.fn(),
}))

vi.mock('@/lib/native', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/native')>()),
  ...native,
}))

const { enablePush, disablePush, PUSH_TOKEN_KEY, PUSH_TARGET } = await import('@/lib/push')

const ok = () => vi.fn(async () => new Response('{}', { status: 201 }))

beforeEach(() => {
  window.localStorage.clear()
  native.isNative.mockReturnValue(true)
  native.nativePlatform.mockReturnValue('android')
  native.pushPermission.mockResolvedValue('prompt')
  native.requestPushPermission.mockResolvedValue('granted')
  native.registerForPush.mockResolvedValue('fcm-device-token-1')
  native.unregisterPushDevice.mockClear()
  native.requestPushPermission.mockClear()
})
afterEach(() => vi.clearAllMocks())

describe('enablePush', () => {
  it('asks, registers, and hands the token to the server with the device language', async () => {
    const fetchImpl = ok()
    const result = await enablePush({ apiUrl: 'https://api.test/api/v1/', accessToken: 'jwt', fetchImpl }, 'ar')
    expect(result).toBe('registered')
    expect(native.requestPushPermission).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.test/api/v1/devices/push-token')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer jwt')
    expect(JSON.parse(init.body as string)).toEqual({ platform: 'android', token: 'fcm-device-token-1', locale: 'ar' })
    expect(window.localStorage.getItem(PUSH_TOKEN_KEY)).toBe('fcm-device-token-1')
  })

  it('never shows the OS dialog on a silent refresh', async () => {
    const fetchImpl = ok()
    const result = await enablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl }, 'en', { ask: false })
    expect(result).toBe('denied')
    expect(native.requestPushPermission).not.toHaveBeenCalled()
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('reports a refusal as denied and registers nothing', async () => {
    native.requestPushPermission.mockResolvedValue('denied')
    const fetchImpl = ok()
    expect(await enablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl }, 'ar')).toBe('denied')
    expect(native.registerForPush).not.toHaveBeenCalled()
  })

  it('is unavailable, not registered, when the server refuses the token', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 503 }))
    expect(await enablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl }, 'ar')).toBe('unavailable')
    expect(window.localStorage.getItem(PUSH_TOKEN_KEY)).toBeNull()
  })

  it('is unavailable in a build with no API to register with', async () => {
    expect(await enablePush({ apiUrl: '', accessToken: null, fetchImpl: ok() }, 'ar')).toBe('unavailable')
  })

  it('is unavailable when the push service returns no token', async () => {
    native.registerForPush.mockResolvedValue(null)
    expect(await enablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl: ok() }, 'ar')).toBe('unavailable')
  })

  it('does nothing in a browser', async () => {
    native.isNative.mockReturnValue(false)
    const fetchImpl = ok()
    expect(await enablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl }, 'ar')).toBe('unsupported')
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

describe('disablePush', () => {
  it('removes the remembered token from the server and the device', async () => {
    window.localStorage.setItem(PUSH_TOKEN_KEY, 'fcm-device-token-1')
    const fetchImpl = vi.fn(async () => new Response('{"removed":1}', { status: 200 }))
    await disablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.test/devices/push-token')
    expect(init.method).toBe('DELETE')
    expect(JSON.parse(init.body as string)).toEqual({ token: 'fcm-device-token-1' })
    expect(native.unregisterPushDevice).toHaveBeenCalledTimes(1)
    expect(window.localStorage.getItem(PUSH_TOKEN_KEY)).toBeNull()
  })

  it('never throws — a sign-out completes with the server unreachable', async () => {
    window.localStorage.setItem(PUSH_TOKEN_KEY, 'fcm-device-token-1')
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('offline')
    })
    await expect(disablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl })).resolves.toBeUndefined()
    expect(native.unregisterPushDevice).toHaveBeenCalledTimes(1)
  })

  it('is a no-op with nothing registered', async () => {
    const fetchImpl = vi.fn()
    await disablePush({ apiUrl: 'https://api.test', accessToken: 'jwt', fetchImpl })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(native.unregisterPushDevice).not.toHaveBeenCalled()
  })
})

describe('the opt-in prompt', () => {
  function Harness({ onAllow = vi.fn(), onDismiss = vi.fn() }: { onAllow?: () => void; onDismiss?: () => void }) {
    const { t } = usePreferences()
    return <PushOptInPrompt busy={false} onAllow={onAllow} onDismiss={onDismiss} t={t} />
  }

  it('speaks Arabic, and says the alert carries no details', () => {
    renderWithProviders(<Harness />, { language: 'ar' })
    expect(screen.getByRole('dialog', { name: arabic('Get workshop alerts on this phone') })).toBeInTheDocument()
    expect(arabic('Get workshop alerts on this phone')).toMatch(/[؀-ۿ]/)
    expect(screen.getByRole('button', { name: arabic('Allow notifications') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: arabic('Not now') })).toBeInTheDocument()
    expect(screen.getByText(/تبقى التفاصيل داخل التطبيق/)).toBeInTheDocument()
  })

  it('routes the two answers to their handlers', async () => {
    const onAllow = vi.fn()
    const onDismiss = vi.fn()
    renderWithProviders(<Harness onAllow={onAllow} onDismiss={onDismiss} />)
    await userEvent.click(screen.getByRole('button', { name: 'Allow notifications' }))
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(onAllow).toHaveBeenCalledTimes(1)
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('is not shown without a live session — there is nowhere to register a token', () => {
    renderWithProviders(<PushBridge />, { role: 'advisor' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(native.requestPushPermission).not.toHaveBeenCalled()
  })

  it('opens the inbox on a tap, never a path taken from the payload', () => {
    expect(PUSH_TARGET).toBe('/notification-center')
  })
})
