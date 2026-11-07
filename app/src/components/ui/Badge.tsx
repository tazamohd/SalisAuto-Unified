import { memo, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { PR_BADGE, ST_BADGE, SVC_BADGE, type BadgePalette } from '@/data/generated/badges'

/** Status pill.
 *
 *  Geometry is the design system's chip: 24px tall, 10px of side padding, a
 *  full pill radius, 11px semibold. One size, because a chip in a table row
 *  and a chip in a card header are the same object.
 *
 *  Which colour a status gets is data the backend will eventually own, so it
 *  stays in the generated palette tables rather than becoming a tone enum
 *  here. Only blue, orange and neutral appear — green/red/yellow are forbidden
 *  brand-wide. */
export const Badge = memo(function Badge({
  children,
  background,
  color,
  className,
  strong,
}: {
  children: ReactNode
  background: string
  color: string
  className?: string
  /** Priority pills use the solid brand fill instead of its tint. */
  strong?: boolean
}) {
  const fill = strong ? solid(background) : TINT[background] ?? background
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5',
        'text-[11px] font-semibold capitalize',
        className
      )}
      style={{ background: fill, color: strong ? onSolid(fill) : ink(color) }}
    >
      {children}
    </span>
  )
})

const FALLBACK = ['var(--surface-chip)', 'var(--text-muted)'] as const

/** The palette tables name the 10 % translucent washes, which were right for a
 *  card behind a large figure and are not what a chip is drawn with: the design
 *  system gives each status hue one opaque tint, so the chip reads the same on
 *  a card, on the page and on a hovered table row instead of picking up
 *  whatever is behind it. */
const TINT: Record<string, string> = {
  'var(--tint-blue)': 'var(--blue-tint)',
  'var(--tint-bright)': 'var(--blue-tint)',
  'var(--tint-orange)': 'var(--orange-tint)',
  'var(--tint-navy)': 'var(--surface-chip)',
  'var(--tint-neutral)': 'var(--surface-chip)',
}

/** The same tables name the bright brand values for text, which is right for a
 *  fill and an icon and wrong for 11px type: orange on its own tint is 2.5:1
 *  and bright blue on its tint 2.1:1. The deepened hues clear AA 4.5:1 on
 *  every tint above, so the tables stay the design's data and only the
 *  rendering reads them legibly. */
const INK: Record<string, string> = {
  'var(--salis-blue)': 'var(--salis-blue-ink)',
  'var(--salis-orange)': 'var(--salis-orange-ink)',
  'var(--salis-blue-bright)': 'var(--salis-blue-ink)',
}
const ink = (value: string) => INK[value] ?? value

/** A `strong` pill fills with the hue itself rather than its tint. */
const SOLID: Record<string, string> = {
  'var(--tint-blue)': 'var(--salis-blue)',
  'var(--tint-bright)': 'var(--salis-blue)',
  'var(--tint-orange)': 'var(--salis-orange)',
  'var(--tint-navy)': 'var(--salis-navy)',
  'var(--tint-neutral)': 'var(--surface-chip)',
}
const solid = (value: string) => SOLID[value] ?? value

/** What reads on that solid fill. Orange takes dark ink — white on the brand
 *  orange is 2.8:1 and fails at any size — and the neutral chip never carries
 *  white.
 *
 *  `--on-navy` is the token for "what reads on a dark brand fill", which is
 *  what a solid blue or navy pill is. */
function onSolid(fill: string): string {
  if (fill === 'var(--salis-orange)') return 'var(--on-orange)'
  if (fill === 'var(--surface-chip)') return 'var(--text-body)'
  return 'var(--on-navy)'
}

function lookup(palette: BadgePalette, key: string) {
  return palette[key] ?? FALLBACK
}

/** Service-type pill (maintenance, repair, diagnostic…). */
export function ServiceBadge({ value, label }: { value: string; label?: string }) {
  const [bg, fg] = lookup(SVC_BADGE, value)
  return (
    <Badge background={bg} color={fg}>
      {label ?? value.replace(/_/g, ' ')}
    </Badge>
  )
}

/** Job-status pill (pending, in_progress, completed…). */
export function StatusBadge({ value, label }: { value: string; label?: string }) {
  const [bg, fg] = lookup(ST_BADGE, value)
  return (
    <Badge background={bg} color={fg}>
      {label ?? value.replace(/_/g, ' ')}
    </Badge>
  )
}

/** Priority pill — solid fill. */
export function PriorityBadge({ value, label }: { value: string; label?: string }) {
  const [bg] = lookup(PR_BADGE, value)
  return (
    <Badge background={bg} color="" strong>
      {label ?? value}
    </Badge>
  )
}
