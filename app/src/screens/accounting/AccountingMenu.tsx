import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Design: project/finance-flow/Main.dc.html (the Odoo-style Accounting top
 *  menu every finance-flow board draws).
 *
 *  The six top-level sections of the accounting app. Each points at the screen
 *  that already owns that section rather than at a new one: customers are the
 *  invoice list, vendors the payables screen, accounting the bank
 *  reconciliation (where journal lines are matched), reporting the partner
 *  ledger, and configuration the chart of accounts. Configuration is not
 *  `/data-import-export`: that screen imports customers, vehicles and parts
 *  only, and is admin-only, so an accountant would lose the item. */
export type AccountingMenuKey = 'dashboard' | 'customers' | 'vendors' | 'accounting' | 'reporting' | 'configuration'

/** The accounting dashboard. `AccountsReceivable` already breadcrumbs here. */
export const ACCOUNTING_DASHBOARD_ROUTE = '/accounting'

interface MenuItem {
  key: AccountingMenuKey
  label: string
  to: string
  /** The registered screen behind `to`, for the session's `canScreen`. */
  screen: string
}

export const ACCOUNTING_MENU: readonly MenuItem[] = [
  { key: 'dashboard', label: 'Dashboard', to: ACCOUNTING_DASHBOARD_ROUTE, screen: 'Accounting-Dashboard' },
  { key: 'customers', label: 'Customers', to: '/invoices', screen: 'Invoices' },
  { key: 'vendors', label: 'Vendors', to: '/accounts-payable', screen: 'Accounts-Payable' },
  { key: 'accounting', label: 'Accounting', to: '/bank-reconciliation', screen: 'BankReconciliation' },
  { key: 'reporting', label: 'Reports', to: '/partners-current-account', screen: 'Partners-Current-Account' },
  { key: 'configuration', label: 'Configuration', to: '/chart-of-accounts', screen: 'ChartOfAccounts' },
]

/** Horizontal section menu across the top of an accounting screen.
 *
 *  Items the role cannot open are absent rather than disabled, the same rule
 *  the sidebar applies through `canScreen`. That includes the active section:
 *  a screen can sit under a section whose own landing screen the reader may
 *  not open (reception on Daily close), and a link there would only lead to
 *  /unauthorized. Links wrap on a narrow screen instead of
 *  scrolling, so no section hides off the edge. */
export function AccountingMenu({ active }: { active: AccountingMenuKey }) {
  const { t } = usePreferences()
  const { canScreen } = useSession()
  const items = ACCOUNTING_MENU.filter((item) => canScreen(item.screen))

  return (
    <nav aria-label={t('Accounting menu')} className="w-full border-b border-border bg-card">
      <ul className="m-0 flex list-none flex-wrap items-stretch gap-x-1 p-0 px-2">
        {items.map((item) => {
          const isActive = item.key === active
          return (
            <li key={item.key} className="flex">
              <Link
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 px-3 text-sm font-semibold no-underline',
                  'transition-colors duration-200 motion-reduce:transition-none',
                  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                  isActive
                    ? 'border-salis-blue text-salis-blue'
                    : 'border-transparent text-body hover:bg-blue-tint hover:text-heading'
                )}
              >
                {t(item.label)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
