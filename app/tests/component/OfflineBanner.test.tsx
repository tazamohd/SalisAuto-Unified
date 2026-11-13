import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { renderWithProviders } from '../helpers/render'

/** The offline banner follows the browser's own connection events. */
function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
}

function goOffline() {
  setOnline(false)
  act(() => {
    window.dispatchEvent(new Event('offline'))
  })
}

function goOnline() {
  setOnline(true)
  act(() => {
    window.dispatchEvent(new Event('online'))
  })
}

describe('OfflineBanner', () => {
  afterEach(() => vi.restoreAllMocks())

  it('says nothing while online, from a region that is already mounted', () => {
    setOnline(true)
    const { container } = renderWithProviders(<OfflineBanner />)
    const region = container.querySelector('[aria-live="polite"]')
    expect(region).not.toBeNull()
    expect(region).toBeEmptyDOMElement()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('appears on the offline event and goes on the online one', () => {
    setOnline(true)
    renderWithProviders(<OfflineBanner />)
    goOffline()
    expect(screen.getByRole('status')).toHaveTextContent('No connection')
    expect(screen.getByRole('status')).not.toHaveTextContent('saving on this device')
    goOnline()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('starts offline when the page opened offline', () => {
    setOnline(false)
    renderWithProviders(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('No connection')
  })

  it('names the queued changes only when it is told the count', () => {
    setOnline(false)
    const { unmount } = renderWithProviders(<OfflineBanner pendingCount={3} />)
    expect(screen.getByRole('status')).toHaveTextContent('Offline · 3 changes will sync when you reconnect')
    unmount()
    renderWithProviders(<OfflineBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Offline · Changes cannot be saved until you reconnect')
    expect(screen.getByRole('status')).not.toHaveTextContent('will sync')
  })

  it('speaks Arabic', () => {
    setOnline(false)
    renderWithProviders(<OfflineBanner />, { language: 'ar' })
    expect(screen.getByRole('status')).toHaveTextContent('لا يوجد اتصال')
    expect(screen.getByRole('status')).toHaveTextContent('لا يمكن حفظ التغييرات حتى يعود الاتصال')
  })
})
