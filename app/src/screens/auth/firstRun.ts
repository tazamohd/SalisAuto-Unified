import { readStored, STORAGE_KEYS } from '@/lib/storage'

/** Small shared facts of the first-run chain, kept out of the screen modules
 *  so Login's chunk does not have to carry RegionSelection or the status
 *  screens just to read a city name or a router-state email. */

export const REGION_CITIES = ['Riyadh', 'Jeddah', 'Dammam', 'Makkah', 'Madinah'] as const
export const DEFAULT_REGION = 'Riyadh'

/** The stored region, or the default the picker would have shown. */
export function storedRegion(): string {
  return readStored(STORAGE_KEYS.region) ?? DEFAULT_REGION
}

/** The address a sign-in screen was reached with, carried in router state so
 *  Login can prefill it. Anything that is not a plausible email is ignored. */
export function emailFromState(state: unknown): string | null {
  if (state && typeof state === 'object' && 'email' in state) {
    const value = (state as { email?: unknown }).email
    if (typeof value === 'string' && value.includes('@')) return value
  }
  return null
}

/** Whether a path is a route inside this application.
 *
 *  A return destination arrives in router state, and router state is something
 *  a caller cannot normally write — but a deep link can carry one, and a
 *  redirect to `//evil.example` or `/https://evil.example` would leave the
 *  application entirely. So the rule is deliberately narrow: one leading
 *  slash, no authority, no scheme, and not one of the screens that would
 *  bounce the reader straight back here. */
export function isInternalRoute(path: string): boolean {
  if (!path.startsWith('/')) return false
  /* `//host` is protocol-relative: another origin, not a path. */
  if (path.startsWith('//')) return false
  /* A backslash is a separator in a browser's URL parser, so `/\\host` is
   * `//host` to the browser even though it does not look like it. */
  if (path.startsWith('/\\')) return false
  /* `/https://host` — a scheme after the slash is another origin. */
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(path)) return false
  const pathname = path.split(/[?#]/)[0]
  /* Back to sign-in, to the expiry notice or to the boot screen is a loop,
   * not a destination. */
  if (pathname === '/login' || pathname === '/session-expired' || pathname === '/splash') {
    return false
  }
  return true
}

/** The route a sign-in was reached from, carried in router state so the
 *  reader lands back where they were once they have signed in again — or
 *  null when there is none, or when it is not a route inside this
 *  application. */
export function returnPathFromState(state: unknown): string | null {
  if (state && typeof state === 'object' && 'from' in state) {
    const value = (state as { from?: unknown }).from
    if (typeof value === 'string' && isInternalRoute(value)) return value
  }
  return null
}

/** `mm:ss`, zero-padded, for a live countdown. */
export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds))
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
}
