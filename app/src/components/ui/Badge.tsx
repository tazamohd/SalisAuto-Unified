import { memo, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { PR_BADGE, ST_BADGE, SVC_BADGE, type BadgePalette } from '@/data/generated/badges'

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
      style={{ background: strong ? ink(background) : background, color: ink(color) }}
    >
      {children}
    </span>
  )
})

const FALLBACK = ['var(--tint-neutral)', 'var(--text-muted)'] as const

/** The palette tables name the bright brand values, which is right for a fill
 *  and an icon and wrong for 12px text: orange on its own tint is 2.5:1 and
 *  bright blue on its tint 2.1:1, white on either solid fill is under 3:1, and
 *  even the brand blue falls to 4.2:1 once its tint sits on the grey page.
 *  The same hues deepened (`--salis-*-ink`, tokens/colors.css) clear AA 4.5:1
 *  on every one of those backgrounds, so the tables stay the design's data and
 *  only the rendering reads them legibly. */
const INK: Record<string, string> = {
  'var(--salis-blue)': 'var(--salis-blue-ink)',
  'var(--salis-orange)': 'var(--salis-orange-ink)',
  'var(--salis-blue-bright)': 'var(--salis-bright-ink)',
}
const ink = (value: string) => INK[value] ?? value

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
