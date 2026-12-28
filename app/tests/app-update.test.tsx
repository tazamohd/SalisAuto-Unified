import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** A tab left open across a deploy. It must notice the new build, offer it,
 *  and reload only on the person's press; the one automatic reload is for a
 *  screen whose code is gone, and it can never loop. */

class FakeWorker extends EventTarget {
  state = 'installing'
  postMessage = vi.fn()
}
class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null
  waiting: FakeWorker | null = null
  update = vi.fn(async () => undefined)
}
let container: EventTarget & { controller: object | null }

async function load() {
  vi.resetModules()
  return import('@/lib/app-update')
}

beforeEach(() => {
  container = Object.assign(new EventTarget(), { controller: {} as object | null })
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container })
  sessionStorage.clear()
})
afterEach(() => {
  vi.useRealTimers()
  // @ts-expect-error — removing the stub between cases
  delete navigator.serviceWorker
})

describe('watchForUpdates', () => {
  it('checks at an interval and on return to the tab, but not twice in a minute', async () => {
    vi.useFakeTimers()
    const { watchForUpdates, UPDATE_CHECK_INTERVAL_MS, UPDATE_CHECK_MIN_GAP_MS } = await load()
    const registration = new FakeRegistration()
    const stop = watchForUpdates(registration as never)

    window.dispatchEvent(new Event('focus'))
    expect(registration.update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(UPDATE_CHECK_MIN_GAP_MS)
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('focus'))
    expect(registration.update).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS)
    expect(registration.update).toHaveBeenCalledTimes(2)

    stop()
    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS * 2)
    expect(registration.update).toHaveBeenCalledTimes(2)
  })

  it('does not call a first installation an update', async () => {
    const { watchForUpdates, waitingUpdate } = await load()
    container.controller = null
    const registration = new FakeRegistration()
    registration.waiting = new FakeWorker()
    watchForUpdates(registration as never)()
    expect(waitingUpdate()).toBeNull()
  })
})

describe('the update prompt', () => {
  it('offers the new build, and reloads only when pressed', async () => {
    const { watchForUpdates, applyUpdate } = await load()
    const { UpdatePrompt } = await import('@/components/shell/UpdatePrompt')
    /* The prompt's modules were re-imported, so the harness must be too. */
    const { renderWithProviders: render } = await import('./helpers/render')
    const registration = new FakeRegistration()
    const stop = watchForUpdates(registration as never)
    render(<UpdatePrompt />)
    expect(screen.queryByText('New version available')).toBeNull()

    const worker = new FakeWorker()
    act(() => {
      registration.installing = worker
      registration.dispatchEvent(new Event('updatefound'))
      worker.state = 'installed'
      worker.dispatchEvent(new Event('statechange'))
    })
    expect(screen.getByText('New version available')).toBeInTheDocument()
    expect(worker.postMessage).not.toHaveBeenCalled()

    const reload = vi.fn()
    applyUpdate(reload)
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(reload).not.toHaveBeenCalled()
    container.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledTimes(1)

    await userEvent.click(screen.getByRole('button', { name: 'Later' }))
    expect(screen.queryByText('New version available')).toBeNull()
    stop()
  })

  it('shows nothing while the page is current', async () => {
    await load()
    const { UpdatePrompt } = await import('@/components/shell/UpdatePrompt')
    const { renderWithProviders: render } = await import('./helpers/render')
    render(<UpdatePrompt />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('reloadOnMissingChunk', () => {
  const fail = () => {
    const event = new Event('vite:preloadError', { cancelable: true })
    window.dispatchEvent(event)
    return event
  }

  it('reloads once per build and then lets the error show', async () => {
    const { reloadOnMissingChunk } = await load()
    const reload = vi.fn()
    let stop = reloadOnMissingChunk('/assets/index-A.js', reload)
    expect(fail().defaultPrevented).toBe(true)
    expect(fail().defaultPrevented).toBe(false)
    stop()
    /* The same build after the reload: still missing, no loop. */
    stop = reloadOnMissingChunk('/assets/index-A.js', reload)
    fail()
    stop()
    expect(reload).toHaveBeenCalledTimes(1)
    /* A later deploy may need its own. Going back to the first may not. */
    stop = reloadOnMissingChunk('/assets/index-B.js', reload)
    fail()
    stop()
    stop = reloadOnMissingChunk('/assets/index-A.js', reload)
    fail()
    stop()
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('does not reload a page somebody has typed on, but does for the next screen', async () => {
    const { reloadOnMissingChunk } = await load()
    const reload = vi.fn()
    const stop = reloadOnMissingChunk('/assets/index-T.js', reload)
    const from = window.location.pathname
    document.body.dispatchEvent(new Event('input', { bubbles: true }))
    expect(fail().defaultPrevented).toBe(false)
    expect(reload).not.toHaveBeenCalled()
    window.history.pushState(null, '', '/another-screen')
    expect(fail().defaultPrevented).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
    window.history.pushState(null, '', from)
    stop()
  })

  it('does not reload while offline, or without storage to remember it in', async () => {
    const { reloadOnMissingChunk } = await load()
    const reload = vi.fn()
    const stop = reloadOnMissingChunk('/assets/index-A.js', reload)
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    fail()
    online.mockRestore()
    const storage = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled')
    })
    fail()
    storage.mockRestore()
    stop()
    expect(reload).not.toHaveBeenCalled()
  })
})
