import { afterEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentType } from 'react'
import { setViewportWidth } from '@/test-setup'
import { AccountingConfig } from '@/screens/accounting/AccountingConfig'
import { AccountingDashboard } from '@/screens/accounting/AccountingDashboard'
import { AccountsReceivable } from '@/screens/accounting/AccountsReceivable'
import { BudgetManagement } from '@/screens/accounting/BudgetManagement'
import { AssetsManagement } from '@/screens/accounting/AssetsManagement'
import { CapitalManagement } from '@/screens/accounting/CapitalManagement'
import { CloseTheMonth } from '@/screens/accounting/CloseTheMonth'
import { EquityManagement } from '@/screens/accounting/EquityManagement'
import { ExpensesManagement } from '@/screens/accounting/ExpensesManagement'
import { ExpenseTracking } from '@/screens/accounting/ExpenseTracking'
import { GeneralLedger } from '@/screens/accounting/GeneralLedger'
import { LiabilitiesManagement } from '@/screens/accounting/LiabilitiesManagement'
import { LossAccount } from '@/screens/accounting/LossAccount'
import { PartnersCurrentAccount } from '@/screens/accounting/PartnersCurrentAccount'
import { RetainedEarnings } from '@/screens/accounting/RetainedEarnings'
import { SalesManagement } from '@/screens/accounting/SalesManagement'
import { TrialBalance } from '@/screens/accounting/TrialBalance'
import { RecordPayment } from '@/screens/finance/RecordPayment'
import { arabic, headingText, renderScreen, OWNER } from '../_helpers/renderScreen'

/** Phone layouts for the accounting and finance screens (Section 4).
 *
 *  These screens are desktop ledgers: a filter row of date inputs and selects,
 *  a row of four stat cards, then a wide table. At 390px that control row is
 *  what pushes the page sideways, and four full-height stat cards push the
 *  figures a whole screen below the fold. Each screen therefore branches on
 *  `useIsMobile()`: the compact `MobilePageHeader` (24/32) instead of the
 *  desktop 34/40 title, the same controls moved into the header's filter
 *  drawer, and the totals as a pinned two-column grid above the ledger.
 *
 *  What is asserted here is the difference between the two compositions, not
 *  one of them in isolation: at 390px the compact title is rendered and the
 *  desktop one is not, and where a screen has controls, the drawer trigger
 *  exists on the phone and not on the desktop. The figures themselves are
 *  untouched — these screens already format integer halalas into SAR, and no
 *  assertion here depends on a width.
 */

const PHONE = 390
const DESKTOP = 1280

afterEach(() => setViewportWidth(DESKTOP))

/** `MobilePageHeader`'s own title, told apart from the two desktop headers by
 *  the truncation only it applies: `FeatureHeader` and `PageHeader` wrap their
 *  titles and size them at 34/40, this one stays one 24/32 line. */
const mobileTitles = () => Array.from(document.querySelectorAll('h1.truncate'))

/** Several of these screens load their ledger before they draw a header, so a
 *  test waits for the heading rather than reading the first paint. */
const settled = () => waitFor(() => expect(document.querySelector('h1')).not.toBeNull())

/** The filter drawer's trigger, by its translated label. */
const trigger = (t: (s: string) => string) => screen.queryByRole('button', { name: t('Filters') })

interface Case {
  name: string
  Screen: ComponentType<never>
  route: string
  /** The page title, as an English source string. */
  title: string
  /** This screen moves controls into the header's filter drawer on a phone. */
  drawer?: boolean
}

/* Every screen in the section that draws its own page frame — eighteen of the
 * twenty. The two left out are `DynamicPricing` and `IntelligentPriceOptimizer`,
 * which mount `PredictivePage`: that component owns the frame and already has a
 * phone header of its own, so what their own branch changes is the figures
 * above the table, which only exist once `predictiveApi` returns a report.
 * Those two are covered in `section4-pricing-phone.test.tsx`, which mocks it. */
const CASES: readonly Case[] = [
  { name: 'TrialBalance', Screen: TrialBalance, route: '/trial-balance', title: 'Trial Balance', drawer: true },
  { name: 'GeneralLedger', Screen: GeneralLedger, route: '/general-ledger', title: 'General Ledger', drawer: true },
  { name: 'AssetsManagement', Screen: AssetsManagement, route: '/assets-management', title: 'Assets Management' },
  { name: 'EquityManagement', Screen: EquityManagement, route: '/equity-management', title: 'Equity Management' },
  {
    name: 'LiabilitiesManagement',
    Screen: LiabilitiesManagement,
    route: '/liabilities-management',
    title: 'Liabilities Management',
  },
  { name: 'LossAccount', Screen: LossAccount, route: '/loss-account', title: 'Profit and Loss Account' },
  { name: 'CapitalManagement', Screen: CapitalManagement, route: '/capital-management', title: 'Capital Management' },
  { name: 'RetainedEarnings', Screen: RetainedEarnings, route: '/retained-earnings', title: 'Retained Earnings' },
  { name: 'ExpenseTracking', Screen: ExpenseTracking, route: '/expense-tracking', title: 'Expense Tracking', drawer: true },
  { name: 'SalesManagement', Screen: SalesManagement, route: '/sales-management', title: 'Sales Management', drawer: true },
  { name: 'AccountingConfig', Screen: AccountingConfig, route: '/accounting/configuration', title: 'Accounting Settings' },
  {
    name: 'PartnersCurrentAccount',
    Screen: PartnersCurrentAccount,
    route: '/partners-current-account',
    title: "Partners' Current Account",
  },
  { name: 'CloseTheMonth', Screen: CloseTheMonth, route: '/close-the-month', title: 'Close the month' },
  {
    name: 'AccountingDashboard',
    Screen: AccountingDashboard,
    route: '/accounting',
    title: 'Accounting dashboard',
  },
  {
    name: 'AccountsReceivable',
    Screen: AccountsReceivable,
    route: '/accounts-receivable',
    title: 'Receivables',
    drawer: true,
  },
  { name: 'BudgetManagement', Screen: BudgetManagement, route: '/budget-management', title: 'Budget Management' },
  {
    name: 'ExpensesManagement',
    Screen: ExpensesManagement,
    route: '/expenses-management',
    title: 'Expenses Management',
  },
  /* The payment page with no invoice in the link: its refusal state, which
   * needs no server, draws the same header as the other four states. */
  { name: 'RecordPayment', Screen: RecordPayment, route: '/invoice-payment', title: 'Record payment' },
]

describe('Section 4 phone layouts', () => {
  for (const { name, Screen, route, title, drawer } of CASES) {
    describe(name, () => {
      it(`draws the compact header at ${PHONE}px`, async () => {
        setViewportWidth(PHONE)
        renderScreen(Screen, { role: OWNER, route })
        await settled()
        expect(headingText(), 'phone heading').toContain(title)
        expect(mobileTitles().length, 'phone header').toBe(1)
      })

      it(`keeps the desktop header at ${DESKTOP}px`, async () => {
        setViewportWidth(DESKTOP)
        renderScreen(Screen, { role: OWNER, route })
        await settled()
        expect(headingText(), 'desktop heading').toContain(title)
        expect(mobileTitles().length, 'no phone header on desktop').toBe(0)
      })

      it('draws the compact header in Arabic too', async () => {
        setViewportWidth(PHONE)
        renderScreen(Screen, { role: OWNER, route, language: 'ar' })
        await settled()
        expect(document.documentElement.dir, 'direction').toBe('rtl')
        expect(mobileTitles().length, 'phone header in Arabic').toBe(1)
      })

      if (drawer) {
        it(`moves the controls into a drawer at ${PHONE}px and leaves them inline at ${DESKTOP}px`, async () => {
          setViewportWidth(PHONE)
          const phone = renderScreen(Screen, { role: OWNER, route })
          await settled()
          const open = trigger((s) => s)
          expect(open, 'phone drawer trigger').not.toBeNull()
          await userEvent.click(open as HTMLElement)
          expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument()
          phone.unmount()

          setViewportWidth(DESKTOP)
          renderScreen(Screen, { role: OWNER, route })
          await settled()
          expect(trigger((s) => s), 'no drawer trigger on desktop').toBeNull()
        })

        it('names the drawer trigger in Arabic', async () => {
          setViewportWidth(PHONE)
          renderScreen(Screen, { role: OWNER, route, language: 'ar' })
          await settled()
          expect(trigger((s) => arabic(s)), 'Arabic drawer trigger').not.toBeNull()
        })
      }
    })
  }
})
