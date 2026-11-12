import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { Breadcrumbs, type BreadcrumbItem } from '@/components/ui/Breadcrumbs'
import { usePreferences } from '@/providers/PreferencesProvider'
import { cn } from '@/lib/cn'

export interface PageHeaderMeta {
  icon?: string
  label: string
  value: ReactNode
  code?: boolean
}

export interface PageHeaderProps {
  icon?: string
  title: string
  subtitle?: ReactNode
  /** Legacy boolean retained for existing screens; new code uses `variant`. */
  compact?: boolean
  variant?: 'default' | 'compact' | 'quiet'
  eyebrow?: string
  actions?: ReactNode
  breadcrumbs?: readonly BreadcrumbItem[]
  back?: { to: string; label: string }
  meta?: readonly PageHeaderMeta[]
  /** Toolbar content, rendered below the title/action row. */
  children?: ReactNode
}

export function PageHeader({
  icon,
  title,
  subtitle,
  compact = false,
  variant = 'default',
  eyebrow,
  actions,
  breadcrumbs,
  back,
  meta,
  children,
}: PageHeaderProps) {
  const { t, rtl } = usePreferences()
  const isCompact = compact || variant === 'compact'
  const quiet = variant === 'quiet'

  return (
    <header data-testid="page-header" className="flex min-w-0 flex-col gap-4">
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
      <div className="flex min-w-0 flex-wrap items-center gap-3 sm:flex-nowrap">
        {icon && !quiet ? (
          <div className="relative flex-shrink-0" aria-hidden>
            <div
              className={cn(
                'absolute inset-0 bg-salis-blue opacity-30',
                isCompact ? 'rounded-xl blur-lg' : 'rounded-2xl blur-xl',
              )}
            />
            <div
              className={cn(
                'relative flex bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]',
                isCompact ? 'rounded-xl' : 'rounded-2xl',
              )}
            >
              <Icon name={icon} size={isCompact ? 20 : 28} />
            </div>
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="mb-1 font-action text-[11px] font-semibold uppercase tracking-[.08em] text-salis-blue">
              {t(eyebrow)}
            </p>
          ) : null}
          <h1
            data-testid="page-header-title"
            className={cn(
              'font-display font-black text-heading',
              isCompact || quiet ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[30px]',
            )}
          >
            {t(title)}
          </h1>
          {subtitle ? (
            <div className={cn('mt-0.5 text-muted', isCompact ? 'text-sm' : 'text-[13px]')}>
              {typeof subtitle === 'string' ? t(subtitle) : subtitle}
            </div>
          ) : null}
          {meta?.length ? (
            <dl className="m-0 mt-3 flex flex-wrap gap-x-5 gap-y-2">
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
        {actions ? (
          <div data-testid="page-header-actions" className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            {actions}
          </div>
        ) : null}
      </div>
      {children}
    </header>
  )
}
