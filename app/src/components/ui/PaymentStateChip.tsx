import { PAYMENT_STATES, type PaymentState } from '@contract'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The payment state of an invoice or credit note's move (finance F1-06, Odoo's
 *  `payment_state`): not paid, partially paid, in payment, paid or reversed.
 *
 *  The words come from the contract's `PAYMENT_STATES` (one source for the
 *  server, the list and this chip, in both languages). Blue means settled or
 *  settling, orange means money is still owed, neutral means the move was
 *  reversed. Every state carries an icon and its own words, so colour is never
 *  the only signal. Renders nothing when the document has no move yet (a
 *  draft) or the server sent no state. */
export const PAYMENT_STATE_STYLE = {
  not_paid: { icon: 'Circle', tone: ['var(--tint-orange)', 'var(--salis-orange-ink)'] },
  partial: { icon: 'CircleDot', tone: ['var(--tint-orange)', 'var(--salis-orange-ink)'] },
  in_payment: { icon: 'Clock', tone: ['var(--tint-blue)', 'var(--salis-blue)'] },
  paid: { icon: 'CircleCheck', tone: ['var(--tint-blue)', 'var(--salis-blue)'] },
  reversed: { icon: 'Undo2', tone: ['var(--tint-neutral)', 'var(--text-muted)'] },
} as const satisfies Record<PaymentState, { icon: string; tone: readonly [string, string] }>

export function PaymentStateChip({ state, className }: { state: string | null | undefined; className?: string }) {
  const { rtl } = usePreferences()
  const known = PAYMENT_STATES.find((item) => item.value === state)
  if (!known) return null
  const [background, color] = PAYMENT_STATE_STYLE[known.value].tone
  return (
    <Badge background={background} color={color} className={className}>
      <Icon name={PAYMENT_STATE_STYLE[known.value].icon} size={12} className="me-1" />
      {rtl ? known.ar : known.en}
    </Badge>
  )
}
