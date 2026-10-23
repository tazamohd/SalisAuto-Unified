import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { RepositoryError } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** True when the server refused a save because the odometer reading is lower
 *  than the vehicle's highest earlier one (CC-04). The server names the field,
 *  so this does not match on the message text. */
export function isOdometerRollback(cause: unknown): cause is RepositoryError {
  return cause instanceof RepositoryError && cause.field === 'odometerKm'
}

/** What a rollback override sends alongside the reading, or undefined while no
 *  reason has been given. */
export function odometerOverrideOf(reason: string): { reason: string } | undefined {
  const trimmed = reason.trim()
  return trimmed ? { reason: trimmed } : undefined
}

/** The supervisor override for a lower odometer reading: the server's own
 *  explanation, and a required reason. Shown only after the server refused the
 *  reading; the person saving must hold the approve grant for the retry to be
 *  accepted, and the server says so if they do not. */
export function OdometerOverrideField({
  message,
  reason,
  onReason,
  id,
}: {
  message: string
  reason: string
  onReason: (value: string) => void
  id: string
}) {
  const { t } = usePreferences()
  return (
    <div
      className="flex flex-col gap-2 rounded-md p-3"
      style={{ background: 'var(--tint-orange)', color: 'var(--salis-orange-ink)' }}
    >
      <p role="alert" className="m-0 flex items-start gap-2 text-[12.5px] font-medium">
        <Icon name="AlertTriangle" size={14} />
        <span>{message}</span>
      </p>
      <label htmlFor={id} className="font-action text-[11px] font-medium">
        {t('Supervisor override reason')}
      </label>
      <Input
        id={id}
        value={reason}
        onChange={(e) => onReason(e.target.value)}
        inputSize="sm"
        maxLength={500}
        aria-label={t('Supervisor override reason')}
      />
      <p className="m-0 text-[11.5px]">
        {t('A supervisor must record why this reading is lower, then save again.')}
      </p>
    </div>
  )
}
