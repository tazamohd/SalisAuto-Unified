import type { ReactNode } from 'react'
import { NotAvailableRegion } from '@/components/shell/NotAvailable'

/** Kept for existing imports: a board region the system has no data for yet,
 *  drawn by the canonical `shell/NotAvailable` panel.
 *
 *  Unlike `NotAvailable`, `title` and `children` arrive already translated
 *  (the caller passes each literal through `t`). New code should use
 *  `NotAvailable` with English source strings instead. */
export function NotAvailableYet({
  title,
  children,
  className,
}: {
  title: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <NotAvailableRegion
      title={title}
      label={typeof title === 'string' ? title : undefined}
      reason={children}
      level={3}
      className={className}
    />
  )
}
