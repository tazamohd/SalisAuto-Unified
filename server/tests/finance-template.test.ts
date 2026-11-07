/** Finance F1-02 — the Saudi garage template is internally consistent and
 *  covers every account the posting rules already name. Pure data; no database. */
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ACCOUNT_KEYS,
  accountClassOf,
  codeInGroupRange,
  financeTemplateAccount,
  financeTemplateGroup,
  financeTemplateJournal,
  financeTemplatePaymentTerm,
  financeTemplateTax,
  narrowestCoveringGroup,
} from '@salis/contract'
import * as T from '../../app/src/data/generated/tables'
import { CUSTOMER_REFUNDS_ACCOUNT } from '../src/accounting/credit-effects'
import { ACCOUNT, PROVISIONED_ACCOUNTS } from '../src/accounting/posting'
import {
  SA_GARAGE_ACCOUNTS,
  SA_GARAGE_DEFAULT_ACCOUNTS,
  SA_GARAGE_GROUPS,
  SA_GARAGE_JOURNALS,
  SA_GARAGE_PAYMENT_TERMS,
  SA_GARAGE_TAXES,
} from '../src/accounting/templates/sa-garage'

const byCode = new Map(SA_GARAGE_ACCOUNTS.map((a) => [a.code, a]))
const codes = new Set(byCode.keys())

describe('the template data matches its contract types', () => {
  it('parses every group, account, journal, tax and payment term', () => {
    for (const g of SA_GARAGE_GROUPS) financeTemplateGroup.parse(g)
    for (const a of SA_GARAGE_ACCOUNTS) financeTemplateAccount.parse(a)
    for (const j of SA_GARAGE_JOURNALS) financeTemplateJournal.parse(j)
    for (const t of SA_GARAGE_TAXES) financeTemplateTax.parse(t)
    for (const p of SA_GARAGE_PAYMENT_TERMS) financeTemplatePaymentTerm.parse(p)
  })
})

describe('accounts and groups', () => {
  it('has unique account codes and unique group ranges', () => {
    expect(codes.size).toBe(SA_GARAGE_ACCOUNTS.length)
    const ranges = SA_GARAGE_GROUPS.map((g) => `${g.codePrefixStart}|${g.codePrefixEnd}`)
    expect(new Set(ranges).size).toBe(ranges.length)
    expect(new Set(SA_GARAGE_GROUPS.map((g) => g.key)).size).toBe(SA_GARAGE_GROUPS.length)
  })

  it('lists parents before children and every parent exists', () => {
    const seen = new Set<string>()
    for (const g of SA_GARAGE_GROUPS) {
      if (g.parentKey) expect(seen.has(g.parentKey), `${g.key} parent ${g.parentKey}`).toBe(true)
      seen.add(g.key)
    }
  })

  it('gives every account an Arabic name', () => {
    for (const a of SA_GARAGE_ACCOUNTS) expect(a.nameAr.trim().length, a.code).toBeGreaterThan(0)
    for (const g of SA_GARAGE_GROUPS) expect(g.nameAr.trim().length, g.key).toBeGreaterThan(0)
  })

  it('places every account in exactly one narrowest group of its own class', () => {
    for (const a of SA_GARAGE_ACCOUNTS) {
      const covering = SA_GARAGE_GROUPS.filter((g) => codeInGroupRange(a.code, g.codePrefixStart, g.codePrefixEnd))
      const narrowest = narrowestCoveringGroup(SA_GARAGE_GROUPS, a.code)
      expect(narrowest, `${a.code} has no group`).toBeDefined()
      const longest = Math.max(...covering.map((g) => g.codePrefixStart.length))
      expect(covering.filter((g) => g.codePrefixStart.length === longest), `${a.code} is ambiguous`).toHaveLength(1)
      expect(accountClassOf(a.accountType), `${a.code} class vs group ${narrowest?.key}`).toBe(narrowest?.accountClass)
    }
  })

  it('nests a child group inside the range of its parent, in the same class', () => {
    const groups = new Map(SA_GARAGE_GROUPS.map((g) => [g.key, g]))
    for (const g of SA_GARAGE_GROUPS) {
      if (!g.parentKey) continue
      const parent = groups.get(g.parentKey)!
      expect(codeInGroupRange(g.codePrefixStart, parent.codePrefixStart, parent.codePrefixEnd), g.key).toBe(true)
      expect(g.accountClass).toBe(parent.accountClass)
    }
  })
})

describe('codes the code base already posts to', () => {
  const required: [string, string, string][] = [
    ...Object.entries(ACCOUNT).map(([name, code]): [string, string, string] => [`ACCOUNT.${name}`, code, '']),
    ...PROVISIONED_ACCOUNTS.map((p): [string, string, string] => [`PROVISIONED ${p.code}`, p.code, p.type]),
    ['CUSTOMER_REFUNDS_ACCOUNT', CUSTOMER_REFUNDS_ACCOUNT.code, CUSTOMER_REFUNDS_ACCOUNT.type],
    ...T.ACCOUNTS_COA.map((a): [string, string, string] => [`ACCOUNTS_COA ${a.code}`, a.code, a.type]),
  ]

  it.each(required)('%s (%s) is in the template', (_label, code, expectedClass) => {
    const found = byCode.get(code)
    expect(found, `template lacks ${code}`).toBeDefined()
    if (expectedClass) expect(accountClassOf(found!.accountType)).toBe(expectedClass)
  })

  it('keeps the receivable, revenue and cash accounts of ACCOUNT in their classes', () => {
    expect(accountClassOf(byCode.get(ACCOUNT.accountsReceivable)!.accountType)).toBe('Assets')
    expect(accountClassOf(byCode.get(ACCOUNT.revenue)!.accountType)).toBe('Revenue')
    expect(accountClassOf(byCode.get(ACCOUNT.vatPayable)!.accountType)).toBe('Liabilities')
    expect(accountClassOf(byCode.get(ACCOUNT.operatingExpenses)!.accountType)).toBe('Expense')
  })
})

describe('journals, taxes, terms and default accounts name template codes', () => {
  it('maps every default-account role to a template account, and names every role', () => {
    expect(Object.keys(SA_GARAGE_DEFAULT_ACCOUNTS).sort()).toEqual([...DEFAULT_ACCOUNT_KEYS].sort())
    for (const [role, code] of Object.entries(SA_GARAGE_DEFAULT_ACCOUNTS)) expect(codes.has(code), role).toBe(true)
  })

  it('gives each journal a unique code and a default account that exists', () => {
    expect(new Set(SA_GARAGE_JOURNALS.map((j) => j.code))).toEqual(new Set(['INV', 'BILL', 'BNK1', 'CSH1', 'MADA', 'MISC']))
    for (const j of SA_GARAGE_JOURNALS) if (j.defaultAccountCode) expect(codes.has(j.defaultAccountCode), j.code).toBe(true)
    expect(SA_GARAGE_JOURNALS.find((j) => j.code === 'CSH1')?.perBranch).toBe(true)
  })

  it('posts taxes to template accounts, with the 15% VAT rate in basis points', () => {
    for (const t of SA_GARAGE_TAXES) if (t.accountCode) expect(codes.has(t.accountCode), t.code).toBe(true)
    expect(SA_GARAGE_TAXES.filter((t) => t.rateBasisPoints === 1500).map((t) => t.use).sort()).toEqual(['purchase', 'sale'])
    expect(new Set(SA_GARAGE_TAXES.map((t) => t.treatment))).toEqual(new Set(['standard', 'zero_rated', 'exempt', 'out_of_scope']))
  })

  it('offers immediate, 15, 30, 60, 90 days and end of month', () => {
    expect(SA_GARAGE_PAYMENT_TERMS.map((p) => [p.netDays, p.endOfMonth])).toEqual([
      [0, false],
      [15, false],
      [30, false],
      [60, false],
      [90, false],
      [0, true],
    ])
  })
})
