/** localStorage that survives private-mode and disabled-storage browsers.
 *
 *  The prototypes call `localStorage` bare inside render, which throws in
 *  Safari private mode and takes the whole screen down with it. */
export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* storage unavailable — the session still works, it just won't persist */
  }
}

export function clearStored(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

export const STORAGE_KEYS = {
  theme: 'salis-theme',
  lang: 'salis-lang',
  role: 'salis-role',
  notifications: 'salis-notif',
  region: 'salis-region',
  /** The garage a visitor picked on the public directory (JSON: id, name),
   *  so registration knows who it is for after a reload. */
  garage: 'salis-garage',
  /** JWT access token — read by the API client as `Authorization: Bearer`. */
  token: 'salis-token',
  /** Refresh token, exchanged for a new access token on 401. */
  refresh: 'salis-refresh',
  /** The signed-in user object (JSON), so a reload restores the session
   *  without a round-trip to `/auth/me`. */
  user: 'salis-user',
} as const
