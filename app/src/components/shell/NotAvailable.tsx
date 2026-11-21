import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A board region whose data the system does not hold yet — the one
 *  component for a whole region (a single value slot is `ui/Unavailable`).
 *
 *  The design draws it, nothing records it, and a zero or a made-up figure
 *  would be a claim about the workshop. So the region keeps its place and
 *  heading and says plainly that it is not available yet — never a number.
 *  The neutral dashed panel cannot be mistaken for a blue information note.
 *
 *  `title` and `reason` are English source strings, translated here. */
export function NotAvailable({
  title,
  reason,
  level = 2,
  className,
}: {
  title: string
  /** What is missing, and why. */
  reason?: string
  /** The heading level: 3 for a region nested under a section's own `h2`. */
  level?: 2 | 3
  className?: string
}) {
  const { t } = usePreferences()
  const name = t(title)
  return (
    <NotAvailableRegion
      title={name}
      label={name}
      reason={reason ? t(reason) : undefined}
      level={level}
      className={className}
    />
  )
}

/** The panel itself, for content that is already rendered: `title` and
 *  `reason` pass through untouched. Only `ui/NotAvailableYet`, which keeps
 *  its older already-translated props, should need this; new code uses
 *  `NotAvailable`. */
export function NotAvailableRegion({
  title,
  label,
  reason,
  level = 2,
  className,
}: {
  title: ReactNode
  /** The region's name as text, for assistive technology. */
  label?: string
  reason?: ReactNode
  level?: 2 | 3
  className?: string
}) {
  const { t } = usePreferences()
  const Heading = level === 3 ? 'h3' : 'h2'
  return (
    <section
      role="group"
      aria-label={label ? `${label} · ${t('Not available yet')}` : t('Not available yet')}
      data-not-available="true"
      className={cn('flex flex-col gap-1 rounded-xl border border-dashed border-border bg-inset p-4', className)}
    >
      <Heading className="m-0 flex items-center gap-2 font-display text-base font-bold text-heading">
        <Icon name="Info" size={16} className="flex-shrink-0 text-muted" />
        {title}
      </Heading>
      <p className="m-0 text-sm font-semibold text-muted">{t('Not available yet')}</p>
      {reason ? <p className="m-0 text-xs text-muted">{reason}</p> : null}
    </section>
  )
}
