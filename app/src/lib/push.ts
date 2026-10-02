import { clearStored, readStored, writeStored } from './storage'
import {
  isNative,
  nativePlatform,
  pushPermission,
  registerForPush,
  requestPushPermission,
  unregisterPushDevice,
} from './native'

/** Push registration against the API (MB2).
 *
 *  `native.ts` talks to the plugin; this file connects that to the server's
 *  device-token registry (`POST`/`DELETE /devices/push-token`). Kept apart so
 *  the bridge stays a pure no-op-off-native wrapper with no knowledge of the
 *  API.
 *
 *  The device token is remembered locally for one reason: to unregister it on
 *  sign-out, before the access token that authorises the `DELETE` is gone.
 *  Without that, a shared workshop phone would keep receiving the previous
 *  user's alerts until the provider eventually reported the token dead. */

export const PUSH_TOKEN_KEY = 'salis-push-token'

/** What enabling came to. Every value but `registered` means no push will
 *  arrive, and the caller can say why rather than claiming success. */
export type EnableResult =
  /** The OS permission is granted and the server has the token. */
  | 'registered'
  /** The user declined, now or before. */
  | 'denied'
  /** A browser, not the app. */
  | 'unsupported'
  /** Permission granted, but the provider or the server did not take the
   *  token — or this build has no API to register it with. */
  | 'unavailable'

interface Connection {
  apiUrl: string
  accessToken: string | null | undefined
  fetchImpl?: typeof fetch
}

const endpoint = (apiUrl: string) => `${apiUrl.replace(/\/$/, '')}/devices/push-token`

/** Asks for permission if it has not been decided, registers with the
 *  platform's push service, and hands the token to the server.
 *
 *  `ask: false` never shows the OS dialog — used to refresh a registration
 *  silently on start-up when permission was granted earlier. */
export async function enablePush(
  connection: Connection,
  locale: 'ar' | 'en',
  { ask = true }: { ask?: boolean } = {}
): Promise<EnableResult> {
  if (!isNative()) return 'unsupported'
  let permission = await pushPermission()
  if (permission === 'prompt' && ask) permission = await requestPushPermission()
  if (permission === 'unsupported') return 'unsupported'
  if (permission !== 'granted') return 'denied'

  const token = await registerForPush()
  if (!token || !connection.apiUrl || !connection.accessToken) return 'unavailable'

  const platform = nativePlatform()
  if (platform !== 'ios' && platform !== 'android') return 'unsupported'
  try {
    const response = await (connection.fetchImpl ?? fetch)(endpoint(connection.apiUrl), {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: `Bearer ${connection.accessToken}`,
      },
      body: JSON.stringify({ platform, token, locale }),
    })
    if (!response.ok) return 'unavailable'
  } catch {
    return 'unavailable'
  }
  writeStored(PUSH_TOKEN_KEY, token)
  return 'registered'
}

/** Removes this device from the server and stops the platform delivering to
 *  it. Called on sign-out and when notifications are switched off. Never
 *  throws: a sign-out must complete whether or not the server is reachable. */
export async function disablePush(connection: Connection): Promise<void> {
  const token = readStored(PUSH_TOKEN_KEY)
  clearStored(PUSH_TOKEN_KEY)
  if (token && connection.apiUrl && connection.accessToken) {
    try {
      await (connection.fetchImpl ?? fetch)(endpoint(connection.apiUrl), {
        method: 'DELETE',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: `Bearer ${connection.accessToken}`,
        },
        body: JSON.stringify({ token }),
      })
    } catch {
      /* The server row goes when the provider next reports the token dead. */
    }
  }
  if (token) unregisterPushDevice()
}

/** The in-app path a tapped push opens: the inbox.
 *
 *  The payload's `data` is deliberately not used to build the path. On Android
 *  it is reachable by other apps the same way a deep link is, and the inbox
 *  lists the new row first anyway — so nothing in a payload gets to choose the
 *  screen. */
export const PUSH_TARGET = '/notification-center'
