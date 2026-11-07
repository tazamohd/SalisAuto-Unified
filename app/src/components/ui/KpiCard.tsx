import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

export const TONES = {
  blue:    { bg: 'var(--tint-blue)',    fg: 'var(--salis-blue)' },
  bright:  { bg: 'var(--tint-bright)',  fg: 'var(--salis-bright-ink)' },
  orange:  { bg: 'var(--tint-orange)',  fg: 'var(--salis-orange-ink)' },
  navy:    { bg: 'var(--tint-navy)',    fg: 'var(--text-heading)' },
  neutral: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
} as const

export interface Kpi {
  label: string
  value: string
  icon: string
  bg: string
  fg: string
  /** Monospace the figure. Defaults to on when the value contains a digit —
   *  a count, a sum or a percentage wants to line up down a column, and a
   *  one-word value ("Riyadh") does not. */
  mono?: boolean
  /** The line under the figure: what it is made of, or how it is trending. */
  detail?: ReactNode
  /** Draws the whole tile in the attention tint — the design's treatment for a
   *  figure that is someone's queue rather than a fact, e.g. "awaiting
   *  customer approval". At most one tile in a row. */
  attention?: boolean
}

/** One figure, in the design system's metric tile.
 *
 *  The figure is monospaced and forced LTR whichever way the page runs:
 *  Arabic reads right to left and a number does not, and a column of
 *  proportional figures cannot be scanned for the odd one out. */
export function KpiCard({ label, value, icon, bg, fg, mono, detail, attention }: Kpi) {
  const { tPair } = usePreferences()
  const figures = mono ?? /\d/.test(value)
  const { primary, secondary } = tPair(label)
  return (
    <Card
      // A stable hook for the tests that assert a figure is derived from rows
      // rather than written down. They used to find the tile by its utility
      // classes, which made every restyle look like a regression.
      data-kpi={label}
      className={cn(
        'flex flex-col gap-2 p-6',
        attention && 'border-orange-tint-border bg-orange-tint text-salis-orange-ink'
      )}
    >
      <div className="flex items-center gap-2">
        {attention ? null : (
          <span className="flex rounded p-1.5" style={{ background: bg, color: fg }} aria-hidden>
            <Icon name={icon} size={16} />
          </span>
        )}
        <span className="text-label">{primary}</span>
      </div>
      {secondary ? (
        <span className={cn('text-caption', attention ? undefined : 'text-muted')}>
          {secondary}
        </span>
      ) : null}
      <p
        dir="ltr"
        className={cn(
          'text-end text-title-xl font-semibold',
          figures ? 'font-mono' : 'font-display',
          attention ? undefined : 'text-heading'
        )}
      >
        {value}
      </p>
      {detail ? (
        <span className={cn('text-caption', attention ? undefined : 'text-muted')}>{detail}</span>
      ) : null}
    </Card>
  )
}
