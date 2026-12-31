import { usePreferences } from '@/providers/PreferencesProvider'
import { typedHalalas } from './money'

/** Whether something was typed that is not an amount: `12abc`, `1234,50`.
 *  An empty field is not unreadable; whether it may stay empty is the form's
 *  own rule. */
export function isUnreadableAmount(text: string): boolean {
  return text.trim() !== '' && typedHalalas(text) === null
}

/** The reason under a money field that cannot be read. Nothing otherwise. */
export function AmountError({ id, text }: { id: string; text: string }) {
  const { t } = usePreferences()
  if (!isUnreadableAmount(text)) return null
  return (
    <span id={id} role="alert" className="text-[11px] text-salis-orange-ink">
      {t('Enter the amount in riyals, with at most two decimals.')}
    </span>
  )
}
