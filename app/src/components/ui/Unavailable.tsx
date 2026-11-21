import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A single value slot the API has no data for — a KPI cell, one line of a
 *  summary. (A whole board region is `shell/NotAvailable`.)
 *
 *  Renders the words "not available yet" and the reason, never a zero, a dash
 *  that reads as a value, or a fixture. `label` names the slot for assistive
 *  technology; `reason` says what the server does not provide. Both are
 *  English source strings, translated here. */
export function Unavailable({
  label,
  reason,
  className,
}: {
  label: string
  reason: string
  className?: string
}) {
  const { t } = usePreferences()
  return (
    <div
      role="group"
      aria-label={t(label)}
      data-unavailable="true"
      className={cn('flex items-start gap-2 text-sm text-muted', className)}
    >
      <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-body">{t('Not available yet')}</span>
        <span className="text-xs">{t(reason)}</span>
      </span>
    </div>
  )
}
