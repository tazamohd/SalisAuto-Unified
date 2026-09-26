import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../tests/helpers/render'
import { Suspense, useState } from 'react'
import { describe, it, expect } from 'vitest'
import userEvent from '@testing-library/user-event'
import { Modal } from './Modal'

/** Test that the modal's focus trap works correctly under Suspense boundaries. */
describe('Modal focus trap under concurrent rendering', () => {
  it('should restore focus after modal closes with Suspense siblings', async () => {
    const user = userEvent.setup()

    function SuspendingComponent() {
      const [count] = useState(0)

      const resource = new Promise((resolve) => {
        if (count > 0) {
          setTimeout(() => resolve(null), 50)
        } else {
          resolve(null)
        }
      })

      if (count > 0) {
        throw resource
      }

      return <div>Content {count}</div>
    }

    function TestComponent() {
      const [open, setOpen] = useState(false)
      const openButtonRef = (element: HTMLButtonElement) => {
        if (element) element.id = 'opener'
      }

      return (
        <>
          <button ref={openButtonRef} onClick={() => setOpen(true)}>
            Open Modal
          </button>
          <Suspense fallback={<div>Loading...</div>}>
            <SuspendingComponent />
          </Suspense>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Test Modal"
            footer={<button onClick={() => setOpen(false)}>Close</button>}
          >
            <p>Modal content</p>
          </Modal>
        </>
      )
    }

    renderWithProviders(<TestComponent />)

    const openButton = screen.getByText('Open Modal') as HTMLButtonElement
    expect(openButton).toBeDefined()

    // Open modal
    await user.click(openButton)
    expect(screen.getByTestId('modal')).toBeInTheDocument()

    /* The trap focuses the panel's *first* focusable, which is the header's
     * dismiss control — not the footer button that happens to share its name.
     * `getByText` finds the footer one; `getByLabelText` the header one. */
    const dismiss = screen.getByLabelText('Close')
    await waitFor(() => {
      expect(document.activeElement).toBe(dismiss)
    })

    // Close modal
    await user.click(dismiss)

    // Focus should restore to the opener button
    await waitFor(() => {
      expect(document.activeElement).toBe(openButton)
    })
  })

  it('should handle Escape key to close modal with Suspense', async () => {
    const user = userEvent.setup()

    function TestComponent() {
      const [open, setOpen] = useState(false)

      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <Suspense fallback={<div>Loading...</div>}>
            <div>Content</div>
          </Suspense>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Test"
            dismissible
          >
            <input placeholder="Focus me" />
          </Modal>
        </>
      )
    }

    renderWithProviders(<TestComponent />)

    await user.click(screen.getByText('Open'))
    expect(screen.getByTestId('modal')).toBeInTheDocument()

    // Press Escape
    await user.keyboard('{Escape}')

    await waitFor(() => {
      expect(screen.queryByTestId('modal')).not.toBeInTheDocument()
    })
  })

  it('should cycle focus within modal without escaping to parent', async () => {
    const user = userEvent.setup()

    function TestComponent() {
      const [open, setOpen] = useState(false)

      return (
        <>
          {/* A focusable sibling outside the modal. If the trap leaks, Tab
              lands here instead of cycling back to First. */}
          <button>Outside button</button>
          <button onClick={() => setOpen(true)}>Open</button>
          <Modal open={open} onClose={() => setOpen(false)} title="Test">
            <button>First</button>
            <button>Second</button>
            <button onClick={() => setOpen(false)}>Close</button>
          </Modal>
        </>
      )
    }

    /* Open it through the UI rather than rendering the tree several times —
     * the trap is installed on open, so a modal rendered already-open is not
     * the state this is about. */
    renderWithProviders(<TestComponent />)
    await user.click(screen.getByText('Open'))

    /* Panel order: the header's dismiss control, then the three children.
     * The trap only intervenes at the boundaries — in between, the browser's
     * own order stands. */
    const dismiss = screen.getByLabelText('Close')
    const firstButton = screen.getByText('First')
    const secondButton = screen.getByText('Second')
    const footerClose = screen.getByText('Close')

    firstButton.focus()

    await user.keyboard('{Tab}')
    expect(document.activeElement).toBe(secondButton)

    await user.keyboard('{Tab}')
    expect(document.activeElement).toBe(footerClose)

    /* Past the last control focus wraps to the first, rather than escaping to
     * `Outside button` — which is the whole point of the trap. */
    await user.keyboard('{Tab}')
    expect(document.activeElement).toBe(dismiss)
    expect(document.activeElement).not.toBe(screen.getByText('Outside button'))
  })
})
