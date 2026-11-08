import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from './Icon'

type AlertVariant = 'info' | 'warning' | 'error' | 'neutral'

const VARIANT_STYLES: Record<AlertVariant, { bg: string; border: string; icon: string; iconColor: string }> = {
  info: {
    bg: 'bg-salis-blue/[.06]',
    border: 'border-salis-blue/[.2]',
    icon: 'Info',
    iconColor: 'text-salis-blue',
  },
  warning: {
    bg: 'bg-salis-orange/[.06]',
    border: 'border-salis-orange/[.2]',
    icon: 'AlertTriangle',
    iconColor: 'text-salis-orange-ink',
  },
  error: {
    bg: 'bg-salis-orange-hover/[.06]',
    border: 'border-salis-orange-hover/[.2]',
    icon: 'AlertCircle',
    iconColor: 'text-salis-orange-hover',
  },
  neutral: {
    bg: 'bg-muted/[.06]',
    border: 'border-muted/[.2]',
    icon: 'Info',
    iconColor: 'text-muted',
  },
}

export interface AlertProps {
  variant?: AlertVariant
  title?: string
  children: ReactNode
  icon?: string
  className?: string
  onDismiss?: () => void
}

export function Alert({ variant = 'info', title, children, icon, className, onDismiss }: AlertProps) {
  const { t } = usePreferences()
  const style = VARIANT_STYLES[variant]
  return (
    <div
      role="alert"
      className={cn(
        'flex gap-3 rounded-lg border p-4',
        style.bg,
        style.border,
        className,
      )}
    >
      <span className={cn('mt-0.5 flex flex-shrink-0', style.iconColor)}>
        <Icon name={icon ?? style.icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        {title ? <p className="text-sm font-semibold text-heading">{title}</p> : null}
        <div className={cn('text-[13px] text-muted', title && 'mt-1')}>{children}</div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('Dismiss')}
          className="flex flex-shrink-0 cursor-pointer border-none bg-transparent p-0.5 text-muted transition-colors hover:text-heading"
        >
          <Icon name="X" size={16} />
        </button>
      ) : null}
    </div>
  )
}

/** The offline banner from States.dc.html §7.
 *
 *  Its own component rather than an `Alert` variant for two reasons. It is
 *  `role="status"`, not `role="alert"`: losing the workshop Wi-Fi is a
 *  condition to report, and an assertive region would cut across whatever a
 *  screen reader was saying, repeatedly, on a connection that flaps. And it
 *  carries the solid orange tint with ink text throughout, where `Alert` puts
 *  its body copy in `--text-muted` — on this banner the whole message is the
 *  warning.
 *
 *  Orange because the palette has no amber and no red; this is attention, and
 *  the copy says the work is safe, which is the thing the user needs to know
 *  when the connection drops mid-inspection. */
export function OfflineBanner({
  /** Edits held on the device, if the caller is counting them. Omitted, the
   *  banner says only that there is no connection — it never guesses a number,
   *  because "3 changes will sync" is a promise about the user's work. */
  pendingChanges,
  className,
}: {
  pendingChanges?: number
  className?: string
}) {
  const { t } = usePreferences()
  return (
    <div
      role="status"
      className={cn(
        'flex items-center gap-3 rounded-xl border border-orange-tint-border bg-orange-tint p-3.5 text-salis-orange-ink',
        className,
      )}
    >
      <span className="flex flex-shrink-0">
        <Icon name="WifiOff" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {t('No connection — saving on this device')}
        </p>
        <p className="text-xs">
          {pendingChanges === undefined ? (
            t('Your work is kept here and syncs when you reconnect.')
          ) : (
            <>
              {/* The count is a numeral, not part of the sentence: folding it
                  into a translated string breaks the moment Arabic reorders
                  the clause around it. */}
              <span dir="ltr" className="font-mono">
                {pendingChanges}
              </span>{' '}
              {t('changes will sync when you reconnect.')}
            </>
          )}
        </p>
      </div>
    </div>
  )
}
