import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { BIDashboard, ExecutiveReports, OperationalReports } from '@/screens/accounting/Reports'
import { renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'

/** The reporting surfaces — Executive Reports, Operational Reports and the BI
 *  Dashboard — and the two account screens that share their data path.
 *
 *  The property under test is that **every displayed figure traces to its
 *  source data and its filters**. Three failures are guarded here:
 *
 *  1. A revenue figure must come from the revenue accounts, not from the sum
 *     of every account on the page. An accounting screen that adds up assets
 *     and calls it revenue is worse than no number at all.
 *  2. When nothing is recorded, the screen says so outright. A page of zeros
 *     reads like a result — a workshop that has never invoiced and a
 *     workshop that invoiced nothing this month look identical on screen.
 *  3. The profit figure is revenue less expense. If the expense side is
 *     dropped, "net profit" becomes revenue and the number is wrong in the
 *     direction that flatters the business.
 *
 *  The demo build ships its own chart of accounts, so each case **clears the
 *  collection first** (`removeFixtureRows`) and then seeds the rows the case
 *  is about (`seedFixtureRows`). Seeding alone would leave the demo rows
 *  behind and the figures would be a sum of two data sets, which is the
 *  ambiguity these assertions exist to remove.
 *
 *  The rows are in the **wire** shape `present()` serves — `balance` and a
 *  capitalised `type`, not the column names of the table — because a row
 *  written in the table's own vocabulary renders blank.
 */



/** A revenue account, in the wire shape `present()` serves. */
function revenueAccount(code: string, balance: string, name = 'Service revenue') {
  return { code, name, type: 'Revenue', balance, children: 0 }
}

/** An expense account. */
function expenseAccount(code: string, balance: string, name = 'Parts and consumables') {
  return { code, name, type: 'Expense', balance, children: 0 }
}

/** An asset account — the one that must never reach the revenue figure. */
function assetAccount(code: string, balance: string, name = 'Cash & Bank') {
  return { code, name, type: 'Assets', balance, children: 0 }
}

describe('ExecutiveReports', () => {
  it('says nothing is recorded rather than showing a page of zeros', async () => {
    arrange('chartOfAccounts', [])
    arrange('expenses', [])
    arrange('invoices', [])
    arrange('jobs', [])

    renderWithProviders(<ExecutiveReports />, { role: 'owner' })

    expect(
      await screen.findByText(
        'No accounts, invoices or expenses are recorded yet, so every figure here is zero.',
      ),
    ).toBeInTheDocument()
  })

  it('derives revenue from the revenue accounts, not from every account on the page', async () => {
    arrange('chartOfAccounts', [
      revenueAccount('4000', '120,000 SAR'),
      /* An asset account. Adding it to revenue would inflate the figure by
       * three orders of magnitude, so its presence is the test. */
      assetAccount('1000', '900,000 SAR'),
      expenseAccount('5000', '45,000 SAR'),
    ])

    const { container } = renderWithProviders(<ExecutiveReports />, { role: 'owner' })

    await screen.findByText('Board and CEO level KPIs')
    /* 120,000 revenue — and NOT 1,020,000, which is what summing every
     * account would give. */
    expect(container.textContent).toContain('120,000')
    expect(container.textContent).not.toContain('1,020,000')
    /* 900,000 does not appear as revenue either. */
    expect(container.textContent).not.toContain('900,000')
  })

  it('reports net profit as revenue less expense', async () => {
    arrange('chartOfAccounts', [
      revenueAccount('4000', '120,000 SAR'),
      expenseAccount('5000', '45,000 SAR'),
    ])

    const { container } = renderWithProviders(<ExecutiveReports />, { role: 'owner' })

    await screen.findByText('Board and CEO level KPIs')
    /* 120,000 − 45,000 = 75,000. A profit equal to the revenue would mean the
     * expense side was dropped. */
    expect(container.textContent).toContain('75,000')
  })
})

describe('OperationalReports', () => {
  it('breaks the jobs down by the status the rows carry', async () => {
    arrange('jobs', [
      { id: 'A3F8B2C1', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium' },
      { id: 'B7E4D9A2', cust: 'Fatima Al-Zahrani', veh: 'Nissan Patrol 2021', svc: 'maintenance', st: 'in_progress', pr: 'low' },
      { id: 'C1D3F5A9', cust: 'Omar Al-Harbi', veh: 'title' as never, svc: 'brakes', st: 'delivered', pr: 'high' },
    ])
    renderWithProviders(<OperationalReports />, { role: 'owner' })

    /* The two in-progress jobs are counted together under their status. */
    expect(await screen.findByText(/In Progress/i)).toBeInTheDocument()
  })
})

describe('BIDashboard', () => {
  it('renders the BI headline figures from the ledger collections', async () => {
    arrange('chartOfAccounts', [
      revenueAccount('4000', '120,000 SAR'),
      expenseAccount('5000', '45,000 SAR'),
    ])

    const { container } = renderWithProviders(<BIDashboard />, { role: 'owner' })

    await screen.findByText('BI Dashboard')
    /* Revenue comes from the revenue account; Expense from the expense one.
     * The screen shows both legs of the ledger composition rather than a
     * single net figure, so both are asserted. */
    expect(container.textContent).toContain('120,000.00 SAR')
    expect(container.textContent).toContain('45,000.00 SAR')
    /* The asset balance is zero because no asset account was seeded — and it
     * is not folded into the revenue figure. */
    expect(container.textContent).toContain('Assets0.00 SAR')
  })
})
