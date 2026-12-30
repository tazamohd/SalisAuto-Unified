/** Noticing that a newer build has been deployed, and moving to it safely.
 *
 *  A workshop leaves this app open for days. The browser only looks for a new
 *  service worker on a navigation, and a single-page app makes none, so an
 *  open tab stayed on the old build until somebody happened to reload it.
 *
 *  Two rules:
 *
 *  - A waiting build is only *offered*. The page reloads when the person
 *    presses Reload, never by itself, because a reload discards whatever is
 *    typed into the screen.
 *  - The one exception is a screen whose code can no longer be downloaded,
 *    because the deploy that held it is gone. That screen cannot open at all,
 *    so the page reloads once for it — unless something has been typed on
 *    the page, when the missing file is a part of it (search, the camera)
 *    and the reload would discard the work. */

/** How often an open tab asks whether there is a newer build. */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60_000
/** The least time between two checks: coming back to the tab ten times in a
 *  minute is one question, not ten. */
export const UPDATE_CHECK_MIN_GAP_MS = 60_000

let waiting: ServiceWorker | null = null
const listeners = new Set<() => void>()

function setWaiting(worker: ServiceWorker): void {
  waiting = worker
  for (const listener of listeners) listener()
}

/** For `useSyncExternalStore`: called whenever a newer build is found. */
export function subscribeToUpdate(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The installed worker of a newer build, or `null` when this page is current.
 *  A different worker means a different build. */
export function waitingUpdate(): ServiceWorker | null {
  return waiting
}

/** Watch a registration for newer builds: on returning to the tab, when the
 *  connection comes back, and at an interval. Returns the way to stop. */
export function watchForUpdates(registration: ServiceWorkerRegistration): () => void {
  const container = navigator.serviceWorker

  /* With no controller this is the first installation, not an update: there
   * is no older page to move on from. */
  const offer = (worker: ServiceWorker | null) => {
    if (worker && container.controller) setWaiting(worker)
  }
  const onFound = () => {
    const worker = registration.installing
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') offer(worker)
    })
  }
  offer(registration.waiting)
  registration.addEventListener('updatefound', onFound)

  let lastCheck = Date.now()
  const check = () => {
    if (document.visibilityState === 'hidden' || !navigator.onLine) return
    if (Date.now() - lastCheck < UPDATE_CHECK_MIN_GAP_MS) return
    lastCheck = Date.now()
    /* A failed check is not an error to show: the next one asks again. */
    registration.update().catch(() => {})
  }
  const timer = window.setInterval(check, UPDATE_CHECK_INTERVAL_MS)
  window.addEventListener('focus', check)
  window.addEventListener('online', check)
  document.addEventListener('visibilitychange', check)

  return () => {
    window.clearInterval(timer)
    window.removeEventListener('focus', check)
    window.removeEventListener('online', check)
    document.removeEventListener('visibilitychange', check)
    registration.removeEventListener('updatefound', onFound)
  }
}

/** How long the waiting worker gets to take over before the page reloads
 *  anyway. Navigations are network-first, so that reload is current too. */
const TAKEOVER_DEADLINE_MS = 3000

/** Move to the waiting build. Call only from the person's own press. */
export function applyUpdate(reload: () => void = () => window.location.reload()): void {
  let done = false
  const once = () => {
    if (done) return
    done = true
    reload()
  }
  if (!waiting) {
    once()
    return
  }
  navigator.serviceWorker.addEventListener('controllerchange', once, { once: true })
  window.setTimeout(once, TAKEOVER_DEADLINE_MS)
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

const RELOADED_BUILDS_KEY = 'salis-chunk-reload'

/** Whether a failed code download may reload the page, recording that it did.
 *
 *  Once per build per tab. After the reload the page is normally on a newer
 *  build; if it is still on this one, the file is missing for another reason
 *  and reloading again would only loop. Without storage to remember that in,
 *  it does not reload. */
export function claimChunkReload(build: string): boolean {
  try {
    const seen = (sessionStorage.getItem(RELOADED_BUILDS_KEY) ?? '').split(' ').filter(Boolean)
    if (seen.includes(build)) return false
    sessionStorage.setItem(RELOADED_BUILDS_KEY, [...seen, build].join(' '))
    return true
  } catch {
    return false
  }
}

/** Reload once when a screen's code cannot be downloaded. A lost connection
 *  is not a new deploy: reloading then would swap a working page for none, so
 *  the screen's own error stands. Returns the way to stop. */
export function reloadOnMissingChunk(
  /* The hashed file this module was built into names the running build. */
  build: string = import.meta.url,
  reload: () => void = () => window.location.reload(),
): () => void {
  /* Where somebody last typed. Opening another screen changes the address
   * before its code is asked for, so only typing on this page counts. */
  let typedAt: string | null = null
  const onInput = () => {
    typedAt = window.location.pathname
  }
  const onError = (event: Event) => {
    if (typedAt === window.location.pathname) return
    if (!navigator.onLine || !claimChunkReload(build)) return
    /* The page is on its way out; do not flash the error first. */
    event.preventDefault()
    reload()
  }
  document.addEventListener('input', onInput, true)
  window.addEventListener('vite:preloadError', onError)
  return () => {
    document.removeEventListener('input', onInput, true)
    window.removeEventListener('vite:preloadError', onError)
  }
}
