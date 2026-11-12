import { ACCOUNT_PAYMENT_STATES, type AccountPaymentState } from '@contract'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The state of a payment (finance F1-07, Odoo's `account.payment` `state`):
 *  draft, in process, paid, canceled or rejected.
 *
 *  The words come from the contract's `ACCOUNT_PAYMENT_STATES`. Blue means the
 *  money has arrived or is on its way (paid, in process), orange means it
 *  needs attention (a draft not yet posted, a rejected payment), neutral means
 *  the payment was canceled. Every state carries an icon and its own words, so
 *  colour is never the only signal. */
export const ACCOUNT_PAYMENT_STATE_STYLE = {
  draft: { icon: 'Circle', tone: ['var(--tint-orange)', 'var(--salis-orange-ink)'] },
  in_process: { icon: 'Clock', tone: ['var(--tint-blue)', 'var(--salis-blue)'] },
  paid: { icon: 'CircleCheck', tone: ['var(--tint-blue)', 'var(--salis-blue)'] },
  canceled: { icon: 'Undo2', tone: ['var(--tint-neutral)', 'var(--text-muted)'] },
  rejected: { icon: 'AlertTriangle', tone: ['var(--tint-orange)', 'var(--salis-orange-ink)'] },
} as const satisfies Record<AccountPaymentState, { icon: string; tone: readonly [string, string] }>

export function AccountPaymentStateChip({ state, className }: { state: string | null | undefined; className?: string }) {
  const { rtl } = usePreferences()
  const known = ACCOUNT_PAYMENT_STATES.find((item) => item.value === state)
  if (!known) return null
  const [background, color] = ACCOUNT_PAYMENT_STATE_STYLE[known.value].tone
  return (
    <Badge background={background} color={color} className={className}>
      <Icon name={ACCOUNT_PAYMENT_STATE_STYLE[known.value].icon} size={12} className="me-1" />
      {rtl ? known.ar : known.en}
    </Badge>
  )
}
