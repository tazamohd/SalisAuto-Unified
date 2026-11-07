import { memo, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from './Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Surface panel: 12px radius, hairline border, no shadow. The unit every
 *  dashboard metric, chart and table sits in.
 *
 *  The design system's cards are separated by their border, not by a drop
 *  shadow — on the light theme's faintly blue page a shadow under a white card
 *  reads as grime, and the same shadow on the dark theme's near-black page is
 *  invisible, so two themes' worth of elevation had to be tuned to express one
 *  hairline. */
export const Card = memo(function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-lg border border-border bg-card', className)} {...props} />
})

/** Card header: the section title and its optional action.
 *
 *  The title is the display face at 20px, and it carries its English reading
 *  inline after a middot rather than stacked, because a card header sits on
 *  one baseline with the "View all" link opposite it. */
export function CardHeader({
  icon,
  title,
  action,
  className,
}: {
  /** lucide icon name. Flat blue tint, not a gradient chip: the design system
   *  has no gradients, and a 20px glyph on a 10 % wash was the one place a
   *  card still carried brand decoration. */
  icon?: string
  title: ReactNode
  /** Opposite the title, e.g. a "View all" link. */
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-baseline justify-between gap-4', className)}>
      <div className="flex items-center gap-3">
        {icon ? (
          <span className="flex rounded bg-blue-tint p-2 text-salis-blue-ink" aria-hidden>
            <Icon name={icon} size={20} />
          </span>
        ) : null}
        <h2 className="font-display text-title-md text-heading">{title}</h2>
      </div>
      {action}
    </div>
  )
}

/** A section title with both readings: the current language at full size, the
 *  other inline after a middot in the body face. `CardHeader`'s usual title. */
export function SectionTitle({ label }: { label: string }) {
  const { tPair } = usePreferences()
  const { primary, secondary } = tPair(label)
  return (
    <>
      {primary}
      {secondary ? (
        <span className="font-ui text-label font-medium text-muted"> · {secondary}</span>
      ) : null}
    </>
  )
}
