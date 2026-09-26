/** Cross-tab serialisation for the refresh-token exchange (DEF-003).
 *
 *  The refresh token rotates: using it spends it. Two tabs that each read the
 *  stored token and exchange it at the same moment present the same token
 *  twice, and the server's reuse detection used to sign the user out of every
 *  tab for it. Holding one exclusive lock across "read the stored token, POST
 *  /auth/refresh, store the result" means the second tab reads the token the
 *  first one just stored instead of the one it spent.
 *
 *  **Web Locks, not a localStorage lease.** A lock taken through
 *  `navigator.locks` is released by the browser the moment its document
 *  unloads — which is exactly the double-F5 case, where the tab holding it is
 *  torn down mid-request. A localStorage lease would be left behind by that
 *  same reload and need a TTL guess to recover from.
 *
 *  Where Web Locks are missing (older WebViews, jsdom) this falls back to
 *  running `fn` directly; `SessionProvider` still single-flights within the
 *  tab, and the server's reuse grace window covers the rest. The case no client
 *  can cover alone — the page that sent the request is gone before its answer
 *  arrives, so the next load presents the spent token — is what that server
 *  window exists for.
 */
export const REFRESH_LOCK_NAME = 'salis-auth-refresh'

interface LockManagerLike {
  request<T>(name: string, options: { mode: 'exclusive' }, callback: () => Promise<T>): Promise<T>
}

export function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks =
    typeof navigator !== 'undefined'
      ? (navigator as unknown as { locks?: LockManagerLike }).locks
      : undefined
  if (!locks || typeof locks.request !== 'function') return fn()
  return locks.request(REFRESH_LOCK_NAME, { mode: 'exclusive' }, fn)
}
