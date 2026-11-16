import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SignaturePad } from '@/components/ui/SignaturePad'

/** The signature pad: the ink, the resize and the keyboard.
 *
 *  The pad is the one surface a customer has to sign on, and it used to lose
 *  the signature in two ways:
 *
 *  - **The resize wiped it.** The store was re-made on a resize, which clears
 *    it, and the path was only redrawn when the path itself changed — which a
 *    resize does not do. So rotating a tablet or resizing a window left the
 *    customer looking at an empty pad that still said "signed".
 *  - **It could only be signed with a pointer.** A canvas is not a control:
 *    it takes no focus and no keys, so a customer who cannot drag a finger
 *    cannot sign at all.
 *
 *  jsdom has no 2D context, so the context is a recorder here: what it draws
 *  is what a real canvas would show.
 */

interface Draw {
  name: string
  args: unknown[]
}

function fakeContext() {
  const draws: Draw[] = []
  const context = {
    draws,
    lineCap: '',
    lineJoin: '',
    lineWidth: 0,
    strokeStyle: '',
    setTransform: (...args: unknown[]) => draws.push({ name: 'setTransform', args }),
    clearRect: (...args: unknown[]) => draws.push({ name: 'clearRect', args }),
    beginPath: () => draws.push({ name: 'beginPath', args: [] }),
    moveTo: (x: number, y: number) => draws.push({ name: 'moveTo', args: [x, y] }),
    lineTo: (x: number, y: number) => draws.push({ name: 'lineTo', args: [x, y] }),
    stroke: () => draws.push({ name: 'stroke', args: [] }),
  }
  return context
}

let context = fakeContext()
let box = { width: 600, height: 180 }

beforeEach(() => {
  context = fakeContext()
  box = { width: 600, height: 180 }
  /* The app is bilingual and the default here is Arabic, so the pad's label
   * is read in English here to keep the queries readable. */
  window.localStorage.setItem('salis-lang', 'en')
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => context as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
    () =>
      ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: box.width,
        bottom: box.height,
        width: box.width,
        height: box.height,
        toJSON: () => ({}),
      }) as DOMRect,
  )
})

afterEach(() => {
  vi.restoreAllMocks()
})

function drawStroke(canvas: HTMLElement) {
  fireEvent.pointerDown(canvas, { clientX: 10, clientY: 20, pointerId: 1 })
  fireEvent.pointerMove(canvas, { clientX: 30, clientY: 40, pointerId: 1 })
  fireEvent.pointerUp(canvas, { clientX: 30, clientY: 40, pointerId: 1 })
}

describe('the signature pad', () => {
  it('captures a stroke as a path', () => {
    const onChange = vi.fn()
    render(<PreferencesProvider><SignaturePad onChange={onChange} /></PreferencesProvider>)
    const canvas = screen.getByLabelText('Signature pad')

    drawStroke(canvas)

    const last = onChange.mock.calls.at(-1)?.[0] as string
    expect(last).toContain('M 10.0 20.0')
    expect(last).toContain('L 30.0 40.0')
  })

  it('keeps the signature when the pad is resized', () => {
    const onChange = vi.fn()
    render(<PreferencesProvider><SignaturePad onChange={onChange} /></PreferencesProvider>)
    const canvas = screen.getByLabelText('Signature pad') as HTMLCanvasElement

    drawStroke(canvas)
    const drawn = context.draws.filter((d) => d.name === 'moveTo').length
    expect(drawn).toBeGreaterThan(0)

    /* The pad is resized — a rotated tablet, a resized window. */
    box = { width: 300, height: 180 }
    fireEvent(window, new Event('resize'))

    /* The store follows the box… */
    expect(canvas.width).toBe(300)
    /* …and the ink is redrawn into it, so the customer is not looking at an
     * empty pad that still says "signed". */
    const redrawn = context.draws.filter((d) => d.name === 'moveTo')
    expect(redrawn.length).toBeGreaterThan(drawn)
    expect(redrawn.at(-1)?.args).toEqual([10, 20])
    /* And the path — the record — was never cleared. */
    expect(onChange).not.toHaveBeenCalledWith('')
  })

  it('can be signed without a pointer', () => {
    const onChange = vi.fn()
    render(<PreferencesProvider><SignaturePad onChange={onChange} /></PreferencesProvider>)
    const canvas = screen.getByLabelText('Signature pad')

    /* The pad takes focus: it is a control, not a picture. */
    expect(canvas).toHaveAttribute('tabindex', '0')
    expect(canvas).toHaveAttribute('role', 'application')

    fireEvent.keyDown(canvas, { key: 'ArrowRight' })
    fireEvent.keyDown(canvas, { key: 'ArrowRight' })
    fireEvent.keyDown(canvas, { key: 'Enter' })
    fireEvent.keyDown(canvas, { key: 'ArrowDown' })
    fireEvent.keyDown(canvas, { key: 'Enter' })

    const last = onChange.mock.calls.at(-1)?.[0] as string
    expect(last).toContain('M ')
    expect(last).toContain('L ')
  })

  it('is cleared by Escape, and says so to a screen reader', () => {
    const onChange = vi.fn()
    render(<PreferencesProvider><SignaturePad onChange={onChange} /></PreferencesProvider>)
    const canvas = screen.getByLabelText('Signature pad')

    drawStroke(canvas)
    fireEvent.keyDown(canvas, { key: 'Escape' })

    expect(onChange).toHaveBeenLastCalledWith('')
    expect(screen.getByText(/arrow keys/i)).toBeInTheDocument()
  })
})
