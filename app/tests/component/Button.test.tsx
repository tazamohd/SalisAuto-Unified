import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from '@/components/ui/Button'
import { renderWithProviders } from '../helpers/render'

/** Workshop Flow buttons (MASTER §5, §7): flat orange primary, raised
 *  secondary, text-only ghost, and a busy state that keeps its width. */

describe('Button', () => {
  it('renders the primary as a flat orange fill with on-orange text', () => {
    renderWithProviders(<Button>Save</Button>)
    const cls = screen.getByRole('button', { name: 'Save' }).className
    expect(cls).toContain('bg-salis-orange')
    expect(cls).toContain('text-on-orange')
    expect(cls).not.toMatch(/gradient|shadow|translate/)
    expect(cls).toContain('h-11')
  })

  it('keeps outline and subtle as the secondary treatment', () => {
    renderWithProviders(
      <>
        <Button variant="secondary">A</Button>
        <Button variant="outline">B</Button>
        <Button variant="subtle">C</Button>
      </>
    )
    const [a, b, c] = ['A', 'B', 'C'].map((name) => screen.getByRole('button', { name }).className)
    expect(a).toContain('bg-card')
    expect(a).toContain('border-border')
    expect(a).toContain('text-body')
    expect(b).toBe(a)
    expect(c).toBe(a)
  })

  it('draws the blue variant solid with its busy ring in the white label colour', () => {
    renderWithProviders(
      <Button variant="blue" loading>
        Confirm
      </Button>
    )
    const button = screen.getByRole('button', { name: 'Confirm' })
    expect(button.className).toContain('bg-salis-blue')
    expect(button.className).toContain('text-white')
    // The ring is currentColor: a blue ring here would vanish into the fill.
    const ring = button.querySelector('.animate-spin')
    expect(ring).not.toBeNull()
    expect(ring?.className).not.toContain('text-salis-blue')
  })

  it('paints disabled as a colour change rather than a fade', () => {
    renderWithProviders(<Button disabled>Send</Button>)
    const button = screen.getByRole('button', { name: 'Send' })
    expect(button).toBeDisabled()
    expect(button.className).toContain('disabled:bg-chip')
    expect(button.className).toContain('disabled:text-muted')
    expect(button.className).not.toContain('opacity-50')
  })

  it('marks a busy button, keeps its name and swallows the click', async () => {
    const onClick = vi.fn()
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    renderWithProviders(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading onClick={onClick}>
          Save
        </Button>
      </form>
    )
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    // Still focusable: busy is not disabled.
    expect(button).not.toBeDisabled()
    // The label stays in place (invisible) so the width does not change.
    expect(screen.getByText('Save').className).toContain('opacity-0')
    expect(button.querySelector('.animate-spin')).not.toBeNull()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('calls onClick when not busy', async () => {
    const onClick = vi.fn()
    renderWithProviders(<Button onClick={onClick}>Go</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Go' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Go' })).not.toHaveAttribute('aria-busy')
  })
})
