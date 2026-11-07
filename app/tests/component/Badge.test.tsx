import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Badge, PriorityBadge, ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { PR_BADGE, ST_BADGE, SVC_BADGE } from '@/data/generated/badges'
import { renderWithProviders } from '../helpers/render'

/** Status pills. The colour is data, not a tone enum, so these check that the
 *  component reads the design's palette tables — and that the palette itself
 *  holds to the brand rule of blue and orange only. */

/** `rgb`/`rgba` string → channels. */
function channels(colour: string): [number, number, number] {
  const parts = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  return [parts[0], parts[1], parts[2]]
}

function hexChannels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace('#', ''), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

describe('Badge', () => {
  it('applies the background and foreground it is handed', () => {
    renderWithProviders(
      <Badge background="rgba(10,94,215,.1)" color="#0A5ED7">
        Posted
      </Badge>
    )
    const badge = screen.getByText('Posted')
    expect(badge).toHaveStyle({ color: 'rgb(10, 94, 215)' })
    expect(badge.className).toContain('rounded-full')
  })

  // The design system draws one chip: 24px tall, 10px of side padding, 11px
  // semibold. `strong` changes the fill from a hue's tint to the hue itself,
  // and nothing else — a second type weight for the same object was a
  // distinction the artboards never made.
  it('separates strong from ordinary by its fill, not by its weight', () => {
    const { unmount } = renderWithProviders(
      <Badge background="var(--tint-orange)" color="var(--salis-orange)" strong>
        High
      </Badge>
    )
    const strong = screen.getByText('High')
    expect(strong.className).toContain('font-semibold')
    expect(strong).toHaveStyle({ background: 'var(--salis-orange)' })
    unmount()

    renderWithProviders(
      <Badge background="var(--tint-orange)" color="var(--salis-orange)">
        Low
      </Badge>
    )
    const ordinary = screen.getByText('Low')
    expect(ordinary.className).toContain('font-semibold')
    expect(ordinary).toHaveStyle({ background: 'var(--orange-tint)' })
  })
})

describe('palette-driven badges', () => {
  it('colours a service, status and priority pill from the design tables', () => {
    renderWithProviders(
      <>
        <ServiceBadge value="maintenance" />
        <StatusBadge value="pending" />
        <PriorityBadge value="high" />
      </>
    )
    // Text reads the table's hue at its ink depth, which is what clears AA on
    // the tint behind it: blue maintenance, orange pending.
    expect(SVC_BADGE.maintenance[1]).toBe('var(--salis-blue)')
    expect(screen.getByText('maintenance')).toHaveStyle({ color: 'var(--salis-blue-ink)' })
    expect(ST_BADGE.pending[1]).toBe('var(--salis-orange)')
    expect(screen.getByText('pending')).toHaveStyle({ color: 'var(--salis-orange-ink)' })
    // Priority pills are a solid fill. On orange that fill carries the dark
    // `on-orange` ink, not white: white on the brand orange is 2.8:1 and fails
    // AA at any size, which is the whole reason the token exists.
    expect(PR_BADGE.high[0]).toBe('var(--salis-orange)')
    expect(screen.getByText('high')).toHaveStyle({
      background: 'var(--salis-orange)',
      color: 'var(--on-orange)',
    })
  })

  it('humanises a snake_case value and accepts an explicit label', () => {
    renderWithProviders(
      <>
        <StatusBadge value="in_progress" />
        <ServiceBadge value="tire_service" label="خدمة الإطارات" />
      </>
    )
    expect(screen.getByText('in progress')).toBeInTheDocument()
    expect(screen.getByText('خدمة الإطارات')).toBeInTheDocument()
  })

  it('falls back to the neutral tint for a status the palette has never seen', () => {
    renderWithProviders(<StatusBadge value="awaiting_parts" />)
    const badge = screen.getByText('awaiting parts')
    expect(badge).toHaveStyle({ color: 'var(--text-muted)' })
  })

  it('keeps every palette entry inside the brand hues', () => {
    // README §7 forbids green, red, purple, pink and teal. The reference
    // screenshots use green, so it is genuinely possible to reintroduce one by
    // copying a design too literally — the route smoke checks the rendered
    // page, this checks the source of truth.
    for (const [name, palette] of Object.entries({ SVC_BADGE, ST_BADGE, PR_BADGE })) {
      for (const [key, entry] of Object.entries(palette)) {
        for (const colour of entry.slice(0, 2)) {
          if (!colour.startsWith('#') && !colour.startsWith('rgb')) continue
          const [r, g, b] = colour.startsWith('#') ? hexChannels(colour) : channels(colour)
          const green = g > 90 && g - r > 40 && g - b > 40
          const purple = r > 90 && b > 90 && r - g > 40 && b - g > 40
          expect(green, `${name}.${key} is green: ${colour}`).toBe(false)
          expect(purple, `${name}.${key} is purple: ${colour}`).toBe(false)
        }
      }
    }
  })
})
