import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { act, screen } from '@testing-library/react'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders, arabic } from '../../../tests/helpers/render'
import { UnhandledErrorToaster } from './UnhandledErrorToaster'

/** The toast-on-unhandled-rejection path (H2). The scenarios the audit found
 *  silent — an approve answered 422, a gate pass 409, a self-approve 403 —
 *  each reduce to: a `RepositoryError` rejects, nobody catches it, and the
 *  user must still see the refusal in their language. The no-double-toast
 *  property is structural (`unhandledrejection` cannot fire for a caught
 *  promise), so what these tests pin is the other half: that the net claims
 *  only RepositoryError, and says the right thing when it does. */

/** jsdom does not fire `unhandledrejection` for real floating promises the
 *  way a browser does, so the tests dispatch the event the handler listens
 *  for, carrying the same `reason` a browser would attach. */
function rejectUnhandled(reason: unknown): Event {
  const event = new Event('unhandledrejection', { cancelable: true })
  Object.defineProperty(event, 'reason', { value: reason })
  act(() => {
    window.dispatchEvent(event)
  })
  return event
}

describe('UnhandledErrorToaster', () => {
  let consoleError: MockInstance

  beforeEach(() => {
    // The handler keeps a console record of what it claimed (the requestId is
    // how a server trace is found); silence it so suite output stays readable.
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleError.mockRestore()
  })

  it('toasts an unhandled RepositoryError in English, with the server’s rule sentence', () => {
    renderWithProviders(<UnhandledErrorToaster />)
    const event = rejectUnhandled(
      new RepositoryError('rule_violated', 'You raised this purchase order, so you may not also approve it.', {
        status: 403,
      }),
    )
    expect(screen.getByText('The server refused this because of a workshop rule.')).toBeInTheDocument()
    expect(
      screen.getByText('You raised this purchase order, so you may not also approve it.'),
    ).toBeInTheDocument()
    // Claimed: the default "Uncaught (in promise)" log is replaced by ours.
    expect(event.defaultPrevented).toBe(true)
    expect(consoleError).toHaveBeenCalledOnce()
  })

  it('toasts in Arabic for an Arabic reader', () => {
    renderWithProviders(<UnhandledErrorToaster />, { language: 'ar' })
    rejectUnhandled(new RepositoryError('conflict', 'Request failed with status 409.', { status: 409 }))
    expect(
      screen.getByText(arabic('This was changed somewhere else. Reload the page and try again.')),
    ).toBeInTheDocument()
  })

  it('shows the server’s own bilingual wording when the refusal carries one', () => {
    renderWithProviders(<UnhandledErrorToaster />, { language: 'ar' })
    rejectUnhandled(
      new RepositoryError('external_dependency_unavailable', 'Gov access not configured.', {
        status: 503,
        messages: { en: 'Government access is not configured.', ar: 'الربط الحكومي غير مُعدّ.' },
      }),
    )
    expect(screen.getByText('الربط الحكومي غير مُعدّ.')).toBeInTheDocument()
  })

  it('leaves a non-RepositoryError to the console and the ErrorBoundary', () => {
    renderWithProviders(<UnhandledErrorToaster />)
    const event = rejectUnhandled(new TypeError('x is not a function'))
    expect(event.defaultPrevented).toBe(false)
    expect(consoleError).not.toHaveBeenCalled()
    expect(screen.queryByText('Something went wrong. Please try again.')).toBeNull()
  })

  it('stops listening once unmounted', () => {
    const { unmount } = renderWithProviders(<UnhandledErrorToaster />)
    unmount()
    const event = rejectUnhandled(new RepositoryError('forbidden', 'nope', { status: 403 }))
    expect(event.defaultPrevented).toBe(false)
    expect(consoleError).not.toHaveBeenCalled()
  })
})
