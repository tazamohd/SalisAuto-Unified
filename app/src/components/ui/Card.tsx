import { memo, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from './Icon'

export type CardTint = 'blue' | 'orange'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** `blue` — in-progress, AI suggestion, auto-filled. `orange` — attention.
   *  Tint fill with its matching tint border (master §2); there is no third. */
  tint?: CardTint
  /** The master's 24px card padding. Off by default because ~700 call sites
   *  already pass their own `p-*` (and tables want none); new code sets this
   *  instead of picking a number. */
  padded?: boolean
  /** Dense lists: 16px instead of 24. Implies `padded`. */
  dense?: boolean
}

const TINTS: Record<CardTint, string> = {
  blue: 'border-blue-tint-border bg-blue-tint',
  orange: 'border-orange-tint-border bg-orange-tint',
}

/** Surface panel: raised fill, 1px line, radius 12. No shadow and no gradient —
 *  the master's Don'ts list both. The unit every metric, table and panel sits
 *  in. */
export const Card = memo(function Card({ className, tint, padded, dense, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card',
        tint && TINTS[tint],
        dense ? 'p-4' : padded && 'p-6',
        className
      )}
      {...props}
    />
  )
})

/** Card header: section title (Montserrat 20/28/700) with an optional leading
 *  icon in blue and a trailing action. */
export function CardHeader({
  icon,
  title,
  action,
  className,
}: {
  /** lucide icon name, drawn in the brand blue beside the title. */
  icon?: string
  title: ReactNode
  /** Trailing control, e.g. a "View all" link. */
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <div className="flex min-w-0 items-center gap-2">
        {icon ? <Icon name={icon} size={20} className="flex-shrink-0 text-salis-blue" /> : null}
        <h2 className="font-display text-xl font-bold text-heading">{title}</h2>
      </div>
      {action}
    </div>
  )
}
