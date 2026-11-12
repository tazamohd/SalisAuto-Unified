import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Badge, PriorityBadge, ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { PR_BADGE, ST_BADGE, SVC_BADGE } from '@/data/generated/badges'
import { renderWithProviders } from '../helpers/render'

/** Status pills. Call sites still describe a pill by the colours of the
 *  design's palette tables; the component reads those for their hue family
 *  and renders one of the four Workshop Flow tones (StatusChip). These check
 *  that mapping — and that the palette itself holds to the brand rule of blue
 *  and orange only. */

/** `rgb`/`rgba` string → channels. */
function channels(colour: string): [number, number, number] {
  const parts = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
  return [parts[0], parts[1], parts[2]]
}

function hexChannels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace('#', ''), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

const TONES = {
  neutral: ['bg-chip', 'text-body'],
  progress: ['bg-blue-tint', 'text-blue-ink'],
  done: ['bg-salis-blue', 'text-white'],
  attention: ['bg-orange-tint', 'text-orange-ink'],
} as const

/** The element carries exactly the named tone's classes and no other tone's. */
function expectTone(el: HTMLElement, tone: keyof typeof TONES) {
  const classes = el.className.split(/\s+/)
  for (const [name, pair] of Object.entries(TONES)) {
    for (const cls of pair) {
      if (name === tone) expect(classes, `${tone} needs ${cls}`).toContain(cls)
      else if (!(TONES[tone] as readonly string[]).includes(cls)) expect(classes, `${tone} must not carry ${cls}`).not.toContain(cls)
    }
  }
}

describe('Badge', () => {
  it('renders the tone the colours it is handed belong to, not the colours', () => {
    renderWithProviders(
      <Badge background="var(--tint-blue)" color="var(--salis-blue)">
        Posted
      </Badge>
    )
    const badge = screen.getByText('Posted')
    expectTone(badge, 'progress')
    expect(badge.className).toContain('rounded-full')
    expect(badge.className).toContain('whitespace-nowrap')
    // No inline colour: only the token classes paint the pill.
    expect(badge.getAttribute('style')).toBeNull()
  })

  it('maps each hue family onto its tone', () => {
    renderWithProviders(
      <>
        <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">Late</Badge>
        <Badge background="rgba(249,115,22,.13)" color="var(--salis-orange)">Waiting</Badge>
        <Badge background="var(--salis-blue)" color="white">Paid</Badge>
        <Badge background="rgba(11,179,255,.12)" color="var(--salis-bright-ink)">Partial</Badge>
        <Badge background="rgba(107,114,128,.08)" color="var(--text-muted)">Type</Badge>
        <Badge background="var(--tint-navy)" color="var(--salis-navy)">Archived</Badge>
      </>
    )
    expectTone(screen.getByText('Late'), 'attention')
    expectTone(screen.getByText('Waiting'), 'attention')
    expectTone(screen.getByText('Paid'), 'done')
    expectTone(screen.getByText('Partial'), 'progress')
    expectTone(screen.getByText('Type'), 'neutral')
    expectTone(screen.getByText('Archived'), 'neutral')
  })

  it('reads a strong (solid) pill as done, or attention when it was orange', () => {
    renderWithProviders(
      <>
        <Badge background="var(--salis-blue)" color="white" strong>Low</Badge>
        <Badge background="var(--salis-orange)" color="white" strong>Urgent</Badge>
      </>
    )
    expectTone(screen.getByText('Low'), 'done')
    expectTone(screen.getByText('Urgent'), 'attention')
  })

  it('lets an explicit tone win over the colour props', () => {
    renderWithProviders(
      <Badge tone="done" background="var(--tint-orange)" color="var(--salis-orange)">
        Ready
      </Badge>
    )
    expectTone(screen.getByText('Ready'), 'done')
  })
})

describe('palette-driven badges', () => {
  it('tones a service, status and priority pill', () => {
    renderWithProviders(
      <>
        <ServiceBadge value="maintenance" />
        <ServiceBadge value="repair" />
        <StatusBadge value="pending" />
        <StatusBadge value="completed" />
        <PriorityBadge value="high" />
        <PriorityBadge value="low" />
      </>
    )
    // Service types keep the design table's hue family.
    expect(SVC_BADGE.maintenance[0]).toBe('var(--tint-blue)')
    expectTone(screen.getByText('maintenance'), 'progress')
    expect(SVC_BADGE.repair[0]).toBe('var(--tint-orange)')
    expectTone(screen.getByText('repair'), 'attention')
    // Job statuses follow STATUS_TONE: not started is neutral, finished solid.
    expectTone(screen.getByText('pending'), 'neutral')
    expectTone(screen.getByText('completed'), 'done')
    expect(PR_BADGE.high[0]).toBe('var(--salis-orange)')
    expectTone(screen.getByText('high'), 'attention')
    expectTone(screen.getByText('low'), 'neutral')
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

  it('tones a status the palette has never seen from STATUS_TONE, else neutral', () => {
    renderWithProviders(
      <>
        <StatusBadge value="awaiting_parts" />
        <StatusBadge value="something_new" />
      </>
    )
    expectTone(screen.getByText('awaiting parts'), 'attention')
    expectTone(screen.getByText('something new'), 'neutral')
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
