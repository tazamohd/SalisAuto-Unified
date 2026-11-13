import { describe, expect, it } from 'vitest'
import {
  generalLedgerQuery,
  groupAtLevel,
  groupDepths,
  signedBalanceOf,
  trialBalancePeriodQuery,
  withRunningBalance,
} from '../src/entities/ledger-report'
import { FINANCE_GROUP_LEDGER, FINANCE_ROLES, ROLE_IDS, can, financeCapabilitiesOf, financeRoleOf, rolesOfFinanceGroup } from '../src/rbac'

describe('signedBalanceOf', () => {
  it('keeps debit-natured classes and flips credit-natured ones', () => {
    expect(signedBalanceOf('Assets', 500)).toBe(500)
    expect(signedBalanceOf('Expense', 500)).toBe(500)
    expect(signedBalanceOf('Liabilities', 500)).toBe(-500)
    expect(signedBalanceOf('Equity', 500)).toBe(-500)
    expect(signedBalanceOf('Revenue', -20)).toBe(20)
  })
})

describe('withRunningBalance', () => {
  it('starts on the opening balance and ends on opening + debits − credits', () => {
    const lines = withRunningBalance(1_000, [
      { debitHalalas: 500, creditHalalas: 0 },
      { debitHalalas: 0, creditHalalas: 2_000 },
      { debitHalalas: 250, creditHalalas: 0 },
    ])
    expect(lines.map((l) => l.balanceHalalas)).toEqual([1_500, -500, -250])
  })
  it('returns nothing for no lines', () => {
    expect(withRunningBalance(7, [])).toEqual([])
  })
})

describe('group levels', () => {
  const groups = [
    { id: 'g1', parentId: null },
    { id: 'g11', parentId: 'g1' },
    { id: 'g111', parentId: 'g11' },
    { id: 'orphan', parentId: 'missing' },
    { id: 'c1', parentId: 'c2' },
    { id: 'c2', parentId: 'c1' },
  ]
  it('measures depth from the top', () => {
    const depths = groupDepths(groups)
    expect(depths.get('g1')).toBe(1)
    expect(depths.get('g11')).toBe(2)
    expect(depths.get('g111')).toBe(3)
    expect(depths.get('orphan')).toBe(1)
    expect(depths.get('c1')! + depths.get('c2')!).toBeGreaterThan(0)
  })
  it('picks the ancestor at the level, or the deepest one above a shallow chain', () => {
    expect(groupAtLevel(groups, 'g111', 1)).toBe('g1')
    expect(groupAtLevel(groups, 'g111', 2)).toBe('g11')
    expect(groupAtLevel(groups, 'g111', 3)).toBe('g111')
    expect(groupAtLevel(groups, 'g11', 5)).toBe('g11')
    expect(groupAtLevel(groups, 'g111', 0)).toBeNull()
    expect(groupAtLevel(groups, null, 2)).toBeNull()
    expect(groupAtLevel(groups, 'nope', 2)).toBeNull()
    expect(groupAtLevel(groups, 'c1', 1)).not.toBeNull()
  })
})

describe('report queries', () => {
  it('refuses a range that ends before it starts', () => {
    expect(trialBalancePeriodQuery.safeParse({ from: '2026-02-01', to: '2026-01-01' }).success).toBe(false)
    expect(generalLedgerQuery.safeParse({ accountId: 'a', from: '2026-02-01', to: '2026-01-31' }).success).toBe(false)
  })
  it('coerces the group level and bounds it', () => {
    expect(trialBalancePeriodQuery.parse({ groupLevel: '2' }).groupLevel).toBe(2)
    expect(trialBalancePeriodQuery.safeParse({ groupLevel: '99' }).success).toBe(false)
    expect(generalLedgerQuery.safeParse({}).success).toBe(false)
  })
})

describe('finance roles', () => {
  it('labels every group in both languages', () => {
    for (const r of FINANCE_ROLES) {
      expect(r.en.length).toBeGreaterThan(0)
      expect(r.ar.length).toBeGreaterThan(0)
    }
  })
  it('derives the groups from the matrix', () => {
    expect(financeRoleOf('accountant')).toBe('accountant')
    expect(financeRoleOf('test')).toBe('adviser')
    expect(financeRoleOf('frontdesk')).toBe('billing')
    expect(financeRoleOf('advisor')).toBe('billing')
    expect(financeRoleOf('manager')).toBe('auditor')
    expect(financeRoleOf('technician')).toBeNull()
  })
  it('gives no billing role any view of the ledger', () => {
    for (const role of rolesOfFinanceGroup('billing')) {
      expect(can('accounting', 'v', role)).toBe(false)
    }
  })
  it('reads every role’s capabilities from its matrix cells', () => {
    for (const role of ROLE_IDS) {
      expect(financeCapabilitiesOf(role)).toEqual({
        invoice: can('invoices', 'c', role),
        registerPayment: can('payments', 'c', role),
        journalEntries:
          can('accounting', 'c', role) && can('accounting', 'e', role) ? 'write' : can('accounting', 'v', role) ? 'read' : 'none',
        settings: can('settings', 'e', role),
      })
    }
  })
  it('puts every role in the group its ledger access defines', () => {
    for (const role of ROLE_IDS) {
      const group = financeRoleOf(role)
      const caps = financeCapabilitiesOf(role)
      if (group === null) {
        expect(caps).toEqual({ invoice: false, registerPayment: false, journalEntries: 'none', settings: false })
        continue
      }
      const ledger = FINANCE_GROUP_LEDGER[group]
      expect(caps.journalEntries, role).toBe(ledger.journalEntries)
      if (ledger.settings !== undefined) expect(caps.settings, role).toBe(ledger.settings)
      if (group === 'billing') expect(caps.invoice || caps.registerPayment, role).toBe(true)
    }
  })
  it('gives no auditor a write letter on the ledger', () => {
    for (const role of rolesOfFinanceGroup('auditor')) {
      expect(can('accounting', 'c', role) || can('accounting', 'e', role)).toBe(false)
    }
  })
})
