import { memo, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { PR_BADGE, ST_BADGE, SVC_BADGE, type BadgePalette } from '@/data/generated/badges'

/** Brand colours as they may be used for text or behind white text. The
 *  palettes (and ~370 call sites) name the brand fill; at 12px that fill is
 *  2.1–2.8:1 against its tint or against white, under WCAG AA. Resolving the
 *  swap here keeps every palette table unchanged. */
const TEXT_SAFE: Record<string, string> = {
  'var(--salis-orange)': 'var(--salis-orange-text)',
  'var(--salis-orange-hover)': 'var(--salis-orange-text)',
  'var(--salis-blue-bright)': 'var(--salis-bright-text)',
  'var(--salis-blue)': 'var(--salis-blue-text)',
  'var(--salis-navy)': 'var(--salis-navy-text)',
}
/** Fills that sit behind white text. The text shades above cannot double as
 *  these: in dark mode they resolve back to the bright brand colours. */
const WHITE_SAFE: Record<string, string> = {
  'var(--salis-orange)': 'var(--salis-orange-deep)',
  'var(--salis-blue-bright)': 'var(--salis-bright-deep)',
}
const whiteSafe = (c: string) => WHITE_SAFE[c.replace(/\s+/g, '')] ?? c
export const textSafe = (c: string) => TEXT_SAFE[c.replace(/\s+/g, '')] ?? c
/** The palette tables hold CSS variables and the one call site that wants white
 *  text passes the keyword, so `white` is the only spelling that reaches here.
 *  A `#fff` branch alongside it was unreachable, and spelling a hex in this
 *  file — even only to recognise one — is what `check-tokens` exists to stop. */
const onWhite = (c: string) => c === 'white'

/** Status pill.
 *
 *  Colours come from the design's palette tables rather than a tone enum,
 *  because the mapping (`in_progress` → blue, `pending` → orange) is data the
 *  backend will eventually own. Only blue, orange, navy and slate appear —
 *  green/red/yellow are forbidden brand-wide (README §7). */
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
  /** Priority pills use a solid fill and heavier weight. */
  strong?: boolean
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs capitalize',
        strong ? 'font-semibold' : 'font-medium',
        className
      )}
      style={onWhite(color) ? { background: whiteSafe(background), color } : { background, color: textSafe(color) }}
    >
      {children}
    </span>
  )
})

const FALLBACK = ['var(--tint-neutral)', 'var(--text-muted)'] as const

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

/** Priority pill — solid fill, white text. */
export function PriorityBadge({ value, label }: { value: string; label?: string }) {
  const [bg] = lookup(PR_BADGE, value)
  return (
    <Badge background={bg} color="white" strong>
      {label ?? value}
    </Badge>
  )
}
