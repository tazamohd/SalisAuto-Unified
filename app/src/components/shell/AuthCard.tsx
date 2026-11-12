import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { BrandLogo } from '@/components/shell/BrandLogo'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The bordered card most auth screens sit inside — logo or icon chip, title,
 *  optional description, then content. */
export function AuthCard({
  logo,
  icon,
  title,
  titleEn,
  description,
  children,
  center,
  footer,
  className,
}: {
  /** Show the wordmark above the title. */
  logo?: boolean
  /** lucide name for a circular tinted icon chip instead of the wordmark. */
  icon?: string
  title: ReactNode
  /** The English line under an Arabic title (MASTER §3). Shown in an Arabic
   *  session only, where it would not echo the title. */
  titleEn?: string
  description?: ReactNode
  children?: ReactNode
  /** Centre-align the body (used by the code-entry screens). */
  center?: boolean
  footer?: ReactNode
  className?: string
}) {
  const { rtl } = usePreferences()
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card p-6 desktop:p-8',
        center && 'text-center',
        className
      )}
    >
      <div className={cn('mb-4 flex flex-col gap-2.5', center ? 'items-center' : 'items-center')}>
        {logo ? (
          <BrandLogo className="h-auto w-[120px]" />
        ) : null}
        {icon ? (
          <span className="mb-3.5 inline-flex rounded-full bg-tint-blue p-3.5 text-salis-blue">
            <Icon name={icon} size={26} />
          </span>
        ) : null}
        <h2 className="m-0 text-center font-display text-xl font-bold leading-7 text-heading">{title}</h2>
        {titleEn && rtl ? (
          <p lang="en" className="m-0 text-center text-xs leading-4 text-muted">
            {titleEn}
          </p>
        ) : null}
        {description ? (
          <p className="m-0 text-center text-sm leading-5 text-muted">{description}</p>
        ) : null}
      </div>
      {children}
      {footer}
    </div>
  )
}

/** Field label + input wrapper with the design's 12px label treatment. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold leading-5 text-heading">
        {label}
      </label>
      {children}
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  )
}
