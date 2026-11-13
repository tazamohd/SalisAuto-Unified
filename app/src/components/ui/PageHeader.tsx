import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BreadcrumbNav, type Crumb } from './BreadcrumbNav'

export interface PageHeaderProps {
  /** Page title. Translated here; already-translated text passes through. */
  title: string
  /** The English line under an Arabic title (master §3: every Arabic heading
   *  carries its English). Raw English, not a key. Not repeated in an English
   *  session, where it would echo the title. */
  titleEn?: string
  /** Context after the English line: «27 open, 142 this month». A string is
   *  translated; a node is rendered as given. */
  subtitle?: ReactNode
  /** Trail above the title. The last crumb is the current page. */
  breadcrumb?: readonly Crumb[]
  /** The page's one orange action (master §1.3). A single slot by design: a
   *  second primary has nowhere to go. */
  primaryAction?: ReactNode
  /** Secondary/ghost actions, rendered before the primary. */
  secondaryActions?: ReactNode
  /** The meta slot at the header's end — the dual-calendar date pill, a live
   *  badge. */
  children?: ReactNode
  /** Phone-size title (24/32) at every width, for headers inside a panel. */
  compact?: boolean
  /** Legacy: the gradient icon tile is gone (master §13: no gradients, no
   *  shadows). Still accepted so the ~160 existing call sites compile; it
   *  renders nothing. */
  icon?: string
  className?: string
}

/** The page header from the Workshop Flow screens: breadcrumb, then an h1 in
 *  Montserrat 34/40/700 (24/32 on a phone) with its English sub-line in 15px
 *  muted, and the meta slot and actions at the end, wrapping under the title
 *  when there is no room. */
export function PageHeader({
  title,
  titleEn,
  subtitle,
  breadcrumb,
  primaryAction,
  secondaryActions,
  children,
  compact,
  className,
}: PageHeaderProps) {
  const { t, rtl } = usePreferences()
  const english = rtl && titleEn ? titleEn : undefined
  const context = typeof subtitle === 'string' ? t(subtitle) : subtitle
  const hasEnd = Boolean(children || secondaryActions || primaryAction)

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {breadcrumb?.length ? <BreadcrumbNav items={breadcrumb} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1
            className={cn(
              'm-0 font-display font-bold text-heading',
              compact
                ? 'text-2xl leading-8'
                : 'text-2xl leading-8 desktop:text-[34px] desktop:leading-[40px]',
            )}
          >
            {t(title)}
          </h1>
          {english || context ? (
            <p className="m-0 text-[15px] leading-6 text-muted">
              {english ? <span lang="en">{english}</span> : null}
              {english && context ? ' · ' : null}
              {context}
            </p>
          ) : null}
        </div>
        {hasEnd ? (
          <div className="flex flex-wrap items-center gap-2">
            {children}
            {secondaryActions}
            {primaryAction}
          </div>
        ) : null}
      </div>
    </div>
  )
}
