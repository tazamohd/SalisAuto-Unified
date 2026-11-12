import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BreadcrumbNav, type Crumb } from './BreadcrumbNav'
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs'
import { Icon } from './Icon'

export interface PageHeaderMeta {
  icon?: string
  label: string
  value: ReactNode
  code?: boolean
}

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
  /** The route trail from `useBreadcrumbs` (group › screen), shown from `sm`
   *  up. Used by the stage frames; `breadcrumb` is the plain label trail. */
  breadcrumbs?: readonly BreadcrumbItem[]
  /** A phone-only link back to the parent list. */
  back?: { to: string; label: string }
  /** Small eyebrow line above the title. */
  eyebrow?: string
  /** The page's one orange action (master §1.3). A single slot by design: a
   *  second primary has nowhere to go. */
  primaryAction?: ReactNode
  /** Secondary/ghost actions, rendered before the primary. */
  secondaryActions?: ReactNode
  /** Free-form actions slot, rendered after the secondary and primary slots.
   *  Kept for screens that compose their own action row. */
  actions?: ReactNode
  /** Labelled facts under the subtitle (job card, plate, status). */
  meta?: readonly PageHeaderMeta[]
  /** The meta slot at the header's end — the dual-calendar date pill, a live
   *  badge. */
  children?: ReactNode
  /** Toolbar content, rendered below the title/action row. */
  toolbar?: ReactNode
  /** Phone-size title (24/32) at every width, for headers inside a panel. */
  compact?: boolean
  /** `compact` as a name, and `quiet` for a header that is only a title. */
  variant?: 'default' | 'compact' | 'quiet'
  /** Legacy: the gradient icon tile is gone (master §13: no gradients, no
   *  shadows). Still accepted so the existing call sites compile; it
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
  breadcrumbs,
  back,
  eyebrow,
  primaryAction,
  secondaryActions,
  actions,
  meta,
  children,
  toolbar,
  compact,
  variant = 'default',
  className,
}: PageHeaderProps) {
  const { t, rtl } = usePreferences()
  const english = rtl && titleEn ? titleEn : undefined
  const context = typeof subtitle === 'string' ? t(subtitle) : subtitle
  const small = compact || variant === 'compact' || variant === 'quiet'
  const hasEnd = Boolean(children || secondaryActions || primaryAction || actions)

  return (
    <header data-testid="page-header" className={cn('flex min-w-0 flex-col gap-4', className)}>
      {breadcrumb?.length ? <BreadcrumbNav items={breadcrumb} /> : null}
      {breadcrumbs?.length ? <Breadcrumbs items={breadcrumbs} className="hidden sm:block" /> : null}
      {back ? (
        <Link
          to={back.to}
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded text-[13px] font-medium text-salis-blue no-underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue sm:hidden"
        >
          <Icon name={rtl ? 'ArrowRight' : 'ArrowLeft'} size={15} />
          {t(back.label)}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          {eyebrow ? (
            <p className="m-0 font-action text-[11px] font-semibold uppercase tracking-[.08em] text-salis-blue">
              {t(eyebrow)}
            </p>
          ) : null}
          <h1
            data-testid="page-header-title"
            className={cn(
              'm-0 font-display font-bold text-heading',
              small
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
          {meta?.length ? (
            <dl className="m-0 mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {meta.map((item, index) => (
                <div key={`${item.label}-${index}`} className="flex items-center gap-1.5 text-xs">
                  {item.icon ? <Icon name={item.icon} size={13} className="text-muted" /> : null}
                  <dt className="text-muted">{t(item.label)}</dt>
                  <dd dir={item.code ? 'ltr' : undefined} className={cn('m-0 font-medium text-heading', item.code && 'font-mono')}>
                    {typeof item.value === 'string' ? t(item.value) : item.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
        {hasEnd ? (
          <div data-testid="page-header-actions" className="flex flex-wrap items-center gap-2">
            {children}
            {secondaryActions}
            {primaryAction}
            {actions}
          </div>
        ) : null}
      </div>
      {toolbar}
    </header>
  )
}
