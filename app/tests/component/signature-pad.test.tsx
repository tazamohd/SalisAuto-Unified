import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { SignaturePad } from '@/components/ui/SignaturePad'
import { renderWithProviders } from '../helpers/render'

describe('SignaturePad', () => {
  it('does not turn a pointer click into a signature', () => {
    const onChange = vi.fn()
    renderWithProviders(<SignaturePad onChange={onChange} />)
    const canvas = screen.getByRole('img', { name: 'Signature pad' })
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 10, clientY: 10 })
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 10, clientY: 10 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('invalidates the path when a resize erases the canvas backing store', () => {
    let width = 300
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
      width,
      height: 150,
      left: 0,
      top: 0,
      right: width,
      bottom: 150,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }))
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(1)
    const onChange = vi.fn()
    renderWithProviders(<SignaturePad onChange={onChange} />)
    const canvas = screen.getByRole('img', { name: 'Signature pad' })
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 30, clientY: 40 })
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 30, clientY: 40 })
    expect(onChange).toHaveBeenLastCalledWith('M 10.0 10.0 L 30.0 40.0')

    width = 400
    fireEvent(window, new Event('resize'))
    expect(onChange).toHaveBeenLastCalledWith('')
    expect(screen.getByText('Tap or click to sign')).toBeInTheDocument()
  })
})
