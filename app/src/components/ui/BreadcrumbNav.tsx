import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

export interface Crumb {
  /** English source string, translated here. */
  label: string
  /** Omit on the current page — the last crumb is where you are, not a link. */
  to?: string
  /** A record's own code (a job card's id): shown as it is rather than
   *  translated, and pinned left-to-right so an Arabic trail cannot reverse it. */
  code?: boolean
}

/** The trail above a page title: `لوحة التحكم / بطاقات العمل`.
 *
 *  14px muted, the current page in heading ink with `aria-current="page"`.
 *  The separators are `aria-hidden`: a screen reader already announces the
 *  list structure, and "slash" between every item is noise. */
export function BreadcrumbNav({ items, className }: { items: readonly Crumb[]; className?: string }) {
  const { t } = usePreferences()
  if (!items.length) return null
  return (
    <nav aria-label={t('Breadcrumb')} className={cn('text-sm text-muted', className)}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2">
              {item.to && !last ? (
                <Link
                  to={item.to}
                  dir={item.code ? 'ltr' : undefined}
                  className={cn(
                    /* A 44px hit area (master §8) held by padding and an equal negative
                     * margin, so the trail keeps its height. */
                    '-my-3 inline-flex min-h-11 items-center rounded-sm text-muted no-underline',
                    item.code && 'font-mono font-semibold',
                    'hover:text-link hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                  )}
                >
                  {item.code ? item.label : t(item.label)}
                </Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  dir={item.code ? 'ltr' : undefined}
                  className={cn(last && 'font-semibold text-heading', item.code && 'font-mono')}
                >
                  {item.code ? item.label : t(item.label)}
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
