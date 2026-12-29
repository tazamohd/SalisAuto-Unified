import { memo, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PR_BADGE, ST_BADGE, SVC_BADGE, type BadgePalette } from '@/data/generated/badges'
import { StatusChip, STATUS_TONE, type StatusTone } from './StatusChip'

/** Status pill, rendered through the four `StatusChip` tones.
 *
 *  ~330 call sites still describe a pill by the colours it used to paint —
 *  `background="var(--tint-orange)" color="var(--salis-orange-ink)"`, from the
 *  design's palette tables or a screen's own status map. Those props are
 *  kept, and read for the one thing they reliably carry: which hue family the
 *  pill belonged to. That picks the tone; the tone's tokens do the painting.
 *  So every existing pill moves to the Workshop Flow chip (opaque tint, ink
 *  text that clears AA, solid blue for finished) without an edit, and no
 *  call site can paint a colour outside the four tones.
 *
 *  New code should pass `tone` (or use `StatusChip` directly); `tone` wins
 *  over the colour props when both are given. */
export const Badge = memo(function Badge({
  children,
  background = '',
  color = '',
  tone,
  className,
  strong,
}: {
  children: ReactNode
  /** Legacy fill colour, read only to choose a tone. */
  background?: string
  /** Legacy text colour, read only to choose a tone. */
  color?: string
  tone?: StatusTone
  className?: string
  /** Priority pills used a solid fill; they read as `done`, or `attention`
   *  when the fill was orange. */
  strong?: boolean
}) {
  return (
    <StatusChip tone={tone ?? legacyTone(background, color, strong)} className={cn('capitalize', className)}>
      {children}
    </StatusChip>
  )
})

const ORANGE = ['orange', 'warning', 'destructive', '249,115,22', '234,88,12', '180,60,10']
const BLUE = ['blue', 'bright', 'info', 'success', 'link', '10,94,215', '11,179,255', '9,82,192']
/** Solid fills that carried white text: the "finished" chip. */
const SOLID_BLUE = new Set([
  'var(--salis-blue)',
  'var(--salis-blue-hover)',
  'var(--salis-blue-ink)',
  'var(--blue-ink)',
  'var(--salis-navy)',
  'var(--success)',
])

/** The tone a legacy (background, color) pair meant. Orange anywhere in the
 *  pair is attention, a solid blue or navy fill is done, a blue tint is
 *  progress, and everything else — slate tints, navy tints, an empty value —
 *  is neutral. */
export function legacyTone(background: string, color: string, strong?: boolean): StatusTone {
  const bg = background.replace(/\s+/g, '').toLowerCase()
  const fg = color.replace(/\s+/g, '').toLowerCase()
  const has = (value: string, words: readonly string[]) => words.some((w) => value.includes(w))
  if (has(bg, ORANGE) || (!strong && has(fg, ORANGE))) return 'attention'
  if (strong || SOLID_BLUE.has(bg)) return 'done'
  if (has(bg, BLUE) || has(fg, BLUE)) return 'progress'
  return 'neutral'
}

function lookup(palette: BadgePalette, key: string): readonly string[] {
  return palette[key] ?? []
}

/** Service-type pill (maintenance, repair, diagnostic…). */
export function ServiceBadge({ value, label }: { value: string; label?: string }) {
  const { t } = usePreferences()
  const [bg = '', fg = ''] = lookup(SVC_BADGE, value)
  return <Badge tone={legacyTone(bg, fg)}>{label ?? t(value.replace(/_/g, ' '))}</Badge>
}

/** Job-status pill (pending, in_progress, completed…). */
export function StatusBadge({ value, label }: { value: string; label?: string }) {
  const { t } = usePreferences()
  const [bg = '', fg = ''] = lookup(ST_BADGE, value)
  return (
    <Badge tone={STATUS_TONE[value] ?? legacyTone(bg, fg)}>{label ?? t(value.replace(/_/g, ' '))}</Badge>
  )
}

/** Priority → tone. Urgent and high need attention; medium is in hand; low is
 *  ordinary. The word is always on the chip, so tone is never the only cue. */
const PRIORITY_TONE: Record<string, StatusTone> = {
  urgent: 'attention',
  high: 'attention',
  medium: 'progress',
  low: 'neutral',
}

/** Priority pill. */
export function PriorityBadge({ value, label }: { value: string; label?: string }) {
  const [bg = ''] = lookup(PR_BADGE, value)
  return <Badge tone={PRIORITY_TONE[value] ?? legacyTone(bg, '', true)}>{label ?? value}</Badge>
}
