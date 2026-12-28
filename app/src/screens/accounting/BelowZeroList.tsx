import { Money } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas } from '@/screens/finance/money'
import type { BelowZero } from './cash-below-zero'

/** The cash and bank accounts an entry would take below zero, each with its
 *  balance now and after, shown while the poster is asked about it (FI6). */
export function BelowZeroList({ accounts }: { accounts: readonly BelowZero[] }) {
  const { t, rtl } = usePreferences()
  return (
    <ul
      className="m-0 flex list-none flex-col gap-3 p-0"
      aria-label={t('Accounts this entry takes below zero')}
    >
      {accounts.map((account) => (
        <li key={account.code} className="flex flex-col gap-1 text-[13px]">
          <span className="font-semibold text-heading">
            <span dir="ltr" className="font-mono">{account.code}</span> {rtl ? account.nameAr : account.name}
          </span>
          <span className="text-muted">
            {t('Balance now')} <Money sar={fromHalalas(account.nowHalalas)} className="text-heading" />
          </span>
          <span className="text-muted">
            {t('Balance after')}{' '}
            <Money sar={fromHalalas(account.afterHalalas)} className="font-semibold text-salis-orange-ink" />
          </span>
        </li>
      ))}
    </ul>
  )
}
