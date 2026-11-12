import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import { TOAST_DURATION_MS, useToast } from '@/components/ui/Toast'
import { renderWithProviders } from '../helpers/render'

/** The success toast: 5 s, held open while hovered or focused, with Undo. */
function Trigger({ onUndo }: { onUndo?: () => void }) {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={() =>
        toast.show({
          title: 'Estimate sent',
          description: 'Sent via WhatsApp',
          action: onUndo ? { label: 'Undo', onClick: onUndo } : undefined,
        })
      }
    >
      go
    </button>
  )
}

function card() {
  return (screen.queryByText('Estimate sent')?.closest('[role="status"]') ?? null) as HTMLElement | null
}

describe('Toast', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('goes away by itself after five seconds', () => {
    renderWithProviders(<Trigger />)
    fireEvent.click(screen.getByRole('button', { name: 'go' }))
    expect(card()).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS - 1)
    })
    expect(card()).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(card()).toBeNull()
  })

  it('pauses while the pointer is over it, and resumes with the time that was left', () => {
    renderWithProviders(<Trigger />)
    fireEvent.click(screen.getByRole('button', { name: 'go' }))
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    fireEvent.mouseEnter(card() as HTMLElement)
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(card()).not.toBeNull()

    fireEvent.mouseLeave(card() as HTMLElement)
    act(() => {
      vi.advanceTimersByTime(2999)
    })
    expect(card()).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(card()).toBeNull()
  })

  it('pauses while focus is inside it', () => {
    renderWithProviders(<Trigger onUndo={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'go' }))
    const undo = screen.getByRole('button', { name: 'Undo' })
    act(() => {
      undo.focus()
    })
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(card()).not.toBeNull()
    act(() => {
      undo.blur()
    })
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS)
    })
    expect(card()).toBeNull()
  })

  it('runs its action and closes', () => {
    const onUndo = vi.fn()
    renderWithProviders(<Trigger onUndo={onUndo} />)
    fireEvent.click(screen.getByRole('button', { name: 'go' }))
    const undo = screen.getByRole('button', { name: 'Undo' })
    expect(undo.className).toContain('h-11')
    fireEvent.click(undo)
    expect(onUndo).toHaveBeenCalledOnce()
    expect(card()).toBeNull()
  })

  it('is a navy card with no shadow, lifted above a bottom action bar', () => {
    renderWithProviders(<Trigger />)
    fireEvent.click(screen.getByRole('button', { name: 'go' }))
    const classes = (card() as HTMLElement).className
    expect(classes).toContain('bg-salis-navy')
    expect(classes).toContain('--bottom-bar-h')
    expect(classes).toContain('start-4')
    expect(classes).not.toMatch(/shadow/)
  })
})
