import type { ReactNode } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The page title block.
 *
 *  The design's page head is type, not a badge: a 34px display-face title with
 *  a 15px muted line under it. There is no gradient icon tile — the icon that
 *  used to sit here duplicated the sidebar item that got you to the screen,
 *  and it is the sidebar's job to say where you are.
 *
 *  `icon` is still accepted so the ~200 screens passing one keep compiling; it
 *  is deliberately not rendered. */
export function PageHeader({
  title,
  subtitle,
  compact,
  actions,
}: {
  /** Accepted and unused — see above. */
  icon?: string
  title: string
  subtitle: ReactNode
  /** Tighter title, for a panel head rather than a page head. */
  compact?: boolean
  /** Controls that belong to the page as a whole, opposite the title. */
  actions?: ReactNode
}) {
  const { t, tPair } = usePreferences()
  const { secondary } = tPair(title)
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1
          className={
            compact
              ? 'font-display text-title-md text-heading'
              : 'font-display text-title-xl text-heading'
          }
        >
          {t(title)}
        </h1>
        {/* Both the English reading of the title and the subtitle, on one
            muted line — the design runs them together rather than stacking a
            third row of type under a 34px heading. */}
        <p className="text-copy text-muted">
          {secondary ? <span>{secondary}</span> : null}
          {secondary && subtitle ? <span aria-hidden> — </span> : null}
          {typeof subtitle === 'string' ? t(subtitle) : subtitle}
        </p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
