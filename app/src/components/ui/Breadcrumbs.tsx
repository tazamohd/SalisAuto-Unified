import { Fragment } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { routeForRole } from '@/lib/technician-routes'
import type { BreadcrumbItem } from '@/lib/useBreadcrumbs'
import { Icon } from './Icon'

export type { BreadcrumbItem }

export interface Crumb extends BreadcrumbItem {
  /** A record's own code (a job card's id): shown as it is rather than
   *  translated, and pinned left-to-right so an Arabic trail cannot reverse it. */
  code?: boolean
}

/** Where the page sits in the product — the one breadcrumb trail.
 *
 *  Every operational route is at least two levels deep (group › screen), and
 *  detail pages are three, so a trail is orientation the sidebar's highlight
 *  cannot give once the group is scrolled out of view. The last item is the
 *  page itself: not a link, marked `aria-current`. Labels are English source
 *  strings, translated here, except a `code` crumb, which is shown as it is.
 *
 *  Two looks, by `separator`:
 *  - `chevron` (default): the 12px route trail `PageHeader` derives from the
 *    navigation, chevrons flipping with the document direction.
 *  - `slash`: the 14px trail above a detail page's title
 *    (`لوحة التحكم / بطاقات العمل`), the current page in heading ink.
 *  Separators are `aria-hidden` either way: a screen reader already announces
 *  the list structure. */
export function Breadcrumbs({
  items,
  className,
  separator = 'chevron',
  testId = separator === 'chevron' ? 'page-header-breadcrumbs' : undefined,
}: {
  items: readonly Crumb[]
  className?: string
  separator?: 'chevron' | 'slash'
  testId?: string
}) {
  const { t, rtl } = usePreferences()
  const { role } = useSession()
  if (items.length === 0) return null
  const text = (item: Crumb) => (item.code ? item.label : t(item.label))
  const dir = (item: Crumb) => (item.code ? 'ltr' : undefined)

  if (separator === 'slash') {
    return (
      <nav aria-label={t('Breadcrumb')} data-testid={testId} className={cn('text-sm text-muted', className)}>
        <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
          {items.map((item, index) => {
            const last = index === items.length - 1
            return (
              <li key={`${item.label}-${index}`} className="flex items-center gap-2">
                {item.to && !last ? (
                  <Link
                    to={routeForRole(item.to, role)}
                    dir={dir(item)}
                    className={cn(
                      /* A 44px hit area (master §8) held by padding and an equal negative
                       * margin, so the trail keeps its height. */
                      '-my-3 inline-flex min-h-11 items-center rounded-sm text-muted no-underline',
                      item.code && 'font-mono font-semibold',
                      'hover:text-link hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    )}
                  >
                    {text(item)}
                  </Link>
                ) : (
                  <span
                    aria-current={last ? 'page' : undefined}
                    dir={dir(item)}
                    className={cn(last && 'font-semibold text-heading', item.code && 'font-mono')}
                  >
                    {text(item)}
                  </span>
                )}
                {last ? null : <span aria-hidden="true">/</span>}
              </li>
            )
          })}
        </ol>
      </nav>
    )
  }

  return (
    <nav aria-label={t('Breadcrumb')} data-testid={testId} className={className}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-1 p-0 text-[12px] text-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <Fragment key={`${item.label}-${index}`}>
              {index > 0 ? (
                <li aria-hidden className="flex text-faint">
                  <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={12} />
                </li>
              ) : null}
              <li className="flex min-w-0 items-center">
                {item.to && !last ? (
                  <Link
                    to={routeForRole(item.to, role)}
                    dir={dir(item)}
                    className={cn(
                      'truncate rounded px-0.5 no-underline transition-colors hover:text-salis-blue hover:no-underline',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue'
                    )}
                  >
                    {text(item)}
                  </Link>
                ) : (
                  <span
                    aria-current={last ? 'page' : undefined}
                    dir={dir(item)}
                    className={cn('truncate px-0.5', last && 'font-medium text-heading')}
                  >
                    {text(item)}
                  </span>
                )}
              </li>
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}
