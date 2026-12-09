import { describe, expect, it } from 'vitest'
import { ACCOUNT_TYPES } from '../src/entities/account'
import {
  ODOO_ACCOUNT_COLUMNS,
  ODOO_PARTNER_COLUMNS,
  checkOdooHeaders,
  classifyOdooAccountRow,
  classOfCodeDigit,
  deriveTenantCodeClasses,
  looksLikeExcelUpload,
  mapOdooAccountType,
  odooIban,
  odooLanguage,
  odooTieOut,
  parseOdooAccountRow,
  parseOdooBool,
  parseOdooPartnerRow,
  splitOdooStreet,
  type OdooAccountRow,
} from '../src/entities/odoo-import'

const row = (patch: Partial<OdooAccountRow> = {}): OdooAccountRow => ({
  line: 2,
  code: '101001',
  name: 'Cash',
  kind: 'account',
  accountType: 'asset_cash',
  reconcile: false,
  currency: null,
  externalId: null,
  ...patch,
})
const group = (start: string, end = start) => ({ codePrefixStart: start, codePrefixEnd: end })

describe('mapOdooAccountType (finance F1-08)', () => {
  it('maps every display label, English and Arabic, and every technical value to the same type', () => {
    for (const type of ACCOUNT_TYPES) {
      expect(mapOdooAccountType(type.en)).toEqual({ kind: 'account', accountType: type.value })
      expect(mapOdooAccountType(type.ar)).toEqual({ kind: 'account', accountType: type.value })
      expect(mapOdooAccountType(type.value)).toEqual({ kind: 'account', accountType: type.value })
    }
  })

  it('ignores case and the spacing around and inside a label', () => {
    expect(mapOdooAccountType('  bank   AND cash ')).toEqual({ kind: 'account', accountType: 'asset_cash' })
    expect(mapOdooAccountType('Non-Current Assets')).toEqual({ kind: 'account', accountType: 'asset_non_current' })
  })

  it('turns the legacy View type into a group, never an account type', () => {
    expect(mapOdooAccountType('View')).toEqual({ kind: 'group' })
    expect(mapOdooAccountType('view')).toEqual({ kind: 'group' })
  })

  it('refuses a word that is none of Odoo’s types', () => {
    expect(mapOdooAccountType('Regular')).toBeNull()
    expect(mapOdooAccountType('')).toBeNull()
  })
})

describe('classOfCodeDigit', () => {
  it('reads the class off the first digit and has no opinion otherwise', () => {
    expect(['1', '2', '3', '4', '5', '6'].map((d) => classOfCodeDigit(`${d}00`))).toEqual([
      'Assets',
      'Liabilities',
      'Equity',
      'Revenue',
      'Expense',
      'Expense',
    ])
    expect(classOfCodeDigit('900')).toBeNull()
    expect(classOfCodeDigit('X10')).toBeNull()
  })
})

describe('deriveTenantCodeClasses (audit O3)', () => {
  /* A Saudi layout the digit map misreads: 2 holds liabilities and equity. */
  const groups = [group('1'), group('11'), group('2'), group('21'), group('25'), group('3')]
  const accounts = [
    { code: '1101', accountType: 'asset_cash' as const },
    { code: '2101', accountType: 'liability_payable' as const },
    { code: '2501', accountType: 'equity' as const },
    { code: '3101', accountType: 'expense' as const },
  ]
  const expected = deriveTenantCodeClasses(groups, accounts)

  it('judges a code by the narrowest populated covering group of the tenant’s own chart', () => {
    expect(expected('1102')).toEqual(['Assets'])
    expect(expected('2102')).toEqual(['Liabilities'])
    expect(expected('2502')).toEqual(['Equity'])
    expect(expected('3102')).toEqual(['Expense'])
  })

  it('a range holding two classes expects either, and an uncovered code gets no opinion, not the digit map’s', () => {
    expect(expected('2901')).toEqual(['Equity', 'Liabilities'])
    expect(expected('4101')).toBeNull()
  })

  it('classifyOdooAccountRow prefers it over the digit map and still catches a genuine mismatch', () => {
    const context = { groups, expectedClasses: expected }
    expect(classifyOdooAccountRow(row({ code: '3102', accountType: 'expense' }), context)).toEqual([])
    const found = classifyOdooAccountRow(row({ code: '1105001', accountType: 'liability_current' }), context)
    expect(found.map((f) => [f.kind, f.action])).toEqual([['type_mismatch', 'review']])
    expect(found[0]?.message.en).toContain('Assets')
  })
})

describe('looksLikeExcelUpload (audit O2)', () => {
  it('recognises the XLSX ZIP magic and NUL bytes, and nothing about a real CSV', () => {
    expect(looksLikeExcelUpload('PK\u0003\u0004rest-of-a-zip')).toBe(true)
    expect(looksLikeExcelUpload('Code,Account Name\n1,\u0000binary\n')).toBe(true)
    expect(looksLikeExcelUpload('Code,Account Name,Type\n101001,Cash,Bank and Cash\n')).toBe(false)
    /* A ZIP always *starts* with the magic; the sequence inside a field is just
     * text and stays importable. */
    expect(looksLikeExcelUpload('Code\n"PK\u0003\u0004 mentioned mid-file"\n')).toBe(false)
  })
})

describe('classifyOdooAccountRow', () => {
  const groups = [group('1'), group('10'), group('101')]

  it('says nothing about an ordinary account', () => {
    expect(classifyOdooAccountRow(row(), { groups })).toEqual([])
  })

  it('offers a zzzz account for archiving', () => {
    const [finding] = classifyOdooAccountRow(row({ name: 'zzzz Unused default' }), { groups })
    expect(finding?.kind).toBe('archive_candidate')
    expect(finding?.action).toBe('archive')
    expect(finding?.message.en).toMatch(/archived/)
    expect(finding?.message.ar).toMatch(/مؤرشف/)
  })

  it('flags a liability sitting under an assets code, imported as the file says', () => {
    const found = classifyOdooAccountRow(row({ accountType: 'liability_current' }), { groups })
    expect(found.map((f) => [f.kind, f.action])).toEqual([['type_mismatch', 'review']])
  })

  it('does not second-guess an off-balance account', () => {
    expect(classifyOdooAccountRow(row({ accountType: 'off_balance' }), { groups })).toEqual([])
  })

  it('flags a code no group covers, and one outside the group the account already sits in', () => {
    expect(classifyOdooAccountRow(row({ code: '101001' }), { groups: [] }).map((f) => f.kind)).toEqual(['parent_mismatch'])
    const held = classifyOdooAccountRow(row({ code: '101001' }), {
      groups,
      existing: { code: '101001', accountType: 'asset_cash', group: group('20'), locked: false },
    })
    expect(held.map((f) => [f.kind, f.action])).toEqual([['parent_mismatch', 'review']])
  })

  it('flags a posting account whose code is also a group prefix', () => {
    const found = classifyOdooAccountRow(row({ code: '101' }), { groups })
    expect(found.map((f) => f.kind)).toEqual(['group_level'])
  })

  it('skips a repeated code and says nothing else about it', () => {
    const found = classifyOdooAccountRow(row({ accountType: 'liability_current', name: 'zzzz' }), { groups, firstLine: 5 })
    expect(found.map((f) => [f.kind, f.action])).toEqual([['duplicate', 'skip']])
    expect(found[0]?.message.en).toContain('line 5')
  })

  it('keeps the code and the class of an account that has entries', () => {
    const found = classifyOdooAccountRow(row({ code: '101002', accountType: 'liability_current' }), {
      groups,
      existing: { code: '101001', accountType: 'asset_cash', group: group('101'), locked: true },
    })
    expect(found.map((f) => [f.kind, f.action]).sort()).toEqual([
      ['code_locked', 'keep'],
      ['type_locked', 'keep'],
      ['type_mismatch', 'review'],
    ])
  })

  it('does not check a group row against the code classes', () => {
    expect(classifyOdooAccountRow(row({ kind: 'group', accountType: null, code: '2' }), { groups: [] })).toEqual([])
  })
})

describe('Odoo headers and rows', () => {
  it('matches headers regardless of case and spacing, and refuses the rest', () => {
    const ok = checkOdooHeaders(ODOO_ACCOUNT_COLUMNS, ['code', ' Account  Name', 'TYPE', 'id'])
    expect(ok.problems).toEqual([])
    expect(ok.canonical).toEqual(['Code', 'Account Name', 'Type', 'id'])
    expect(checkOdooHeaders(ODOO_ACCOUNT_COLUMNS, ['Code', 'Account Name', 'Type', 'Colour']).problems).toEqual(['unknown column "Colour"'])
    expect(checkOdooHeaders(ODOO_ACCOUNT_COLUMNS, ['Code', 'Type']).problems).toEqual(['missing required column "Account Name"'])
    expect(checkOdooHeaders(ODOO_PARTNER_COLUMNS, ['Name', 'name']).problems).toEqual(['column "Name" appears twice'])
  })

  it('reads a bool cell in English, digits and Arabic', () => {
    expect(['True', 'yes', '1', 'نعم'].map(parseOdooBool)).toEqual([true, true, true, true])
    expect(['False', 'no', '0', 'لا'].map(parseOdooBool)).toEqual([false, false, false, false])
    expect(parseOdooBool('')).toBeUndefined()
    expect(parseOdooBool('maybe')).toBeNull()
  })

  it('tells an empty cell or an absent column from a stated value, so a thinner file changes nothing', () => {
    const full = ['Code', 'Account Name', 'Type', 'Allow Reconciliation', 'Account Currency']
    expect(parseOdooAccountRow(full, ['101', 'A', 'Equity', 'False', ''], 2).row).toMatchObject({ reconcile: false, currency: null })
    expect(parseOdooAccountRow(full, ['101', 'A', 'Equity', '', ''], 2).row).toMatchObject({ reconcile: null, currency: null })
    const thin = parseOdooAccountRow(['Code', 'Account Name', 'Type'], ['101', 'A', 'Equity'], 2).row
    expect(thin).toMatchObject({ reconcile: null })
    expect(thin?.currency).toBeUndefined()
  })

  it('refuses a contact cell longer than its column, and does not cut an Odoo id', () => {
    const headers = ['id', 'Name', 'Mobile']
    const long = parseOdooPartnerRow(headers, ['x'.repeat(129), 'Name', '1'.repeat(33)], 2)
    expect(long.row).toBeNull()
    expect(long.errors.map((e) => e.column).sort()).toEqual(['Mobile', 'id'])
  })

  it('parses an account row and reports what is wrong with a bad one', () => {
    const headers = ['Code', 'Account Name', 'Type', 'Allow Reconciliation', 'Account Currency', 'id']
    const good = parseOdooAccountRow(headers, ['121001', 'Receivable', 'Receivable', 'True', 'sar', '__export__.account_account_1_a'], 3)
    expect(good.row).toMatchObject({ code: '121001', accountType: 'asset_receivable', reconcile: true, currency: 'SAR' })
    const view = parseOdooAccountRow(headers, ['1', 'Assets', 'View', '', '', ''], 4)
    expect(view.row).toMatchObject({ kind: 'group', accountType: null })
    const bad = parseOdooAccountRow(headers, ['', 'x', 'Imaginary', 'perhaps', '', ''], 5)
    expect(bad.row).toBeNull()
    expect(bad.errors.map((e) => e.column).sort()).toEqual(['Allow Reconciliation', 'Code', 'Type'])
  })

  it('parses a contact row, refusing only a missing name or an unreadable bool or rank', () => {
    const headers = ['id', 'Name', 'Is a Company', 'Tags', 'Customer Rank']
    const good = parseOdooPartnerRow(headers, ['x.1', 'Acme', 'نعم', 'VIP, Fleet ,', '2'], 2)
    expect(good.row).toMatchObject({ name: 'Acme', isCompany: true, tags: ['VIP', 'Fleet'], customerRank: 2, supplierRank: 0 })
    expect(parseOdooPartnerRow(headers, ['', '', '', '', ''], 3).errors[0]?.column).toBe('Name')
    expect(parseOdooPartnerRow(headers, ['', 'A', '', '', 'x'], 3).errors[0]?.column).toBe('Customer Rank')
  })
})

describe('contact cell readers', () => {
  it('splits a street that starts with a four-digit building number', () => {
    expect(splitOdooStreet('1234 King Fahd Road')).toEqual({ buildingNumber: '1234', street: 'King Fahd Road' })
    expect(splitOdooStreet('King Fahd Road')).toEqual({ buildingNumber: null, street: 'King Fahd Road' })
    expect(splitOdooStreet('12345 Road')).toEqual({ buildingNumber: null, street: '12345 Road' })
    expect(splitOdooStreet(' ')).toEqual({ buildingNumber: null, street: null })
  })

  it('reads Odoo language cells', () => {
    expect(['ar_001', 'Arabic / الواجهة العربية', 'English (US)', 'en_US', 'French', ''].map(odooLanguage)).toEqual([
      'ar',
      'ar',
      'en',
      'en',
      null,
      null,
    ])
  })

  it('accepts a Saudi IBAN with a valid checksum and nothing else', () => {
    expect(odooIban('SA03 8000 0000 6080 1016 7519')).toBe('SA0380000000608010167519')
    expect(odooIban('SA0380000000608010167518')).toBeNull()
    expect(odooIban('GB82WEST12345698765432')).toBeNull()
  })
})

describe('odooTieOut', () => {
  it('balances when every row is in exactly one bucket', () => {
    const base = { rows: 186, created: 133, groupsCreated: 48, updated: 0, unchanged: 0, skipped: 0, archived: 5 }
    expect(odooTieOut(base)).toEqual({ accounted: 186, balanced: true })
    expect(odooTieOut({ ...base, skipped: 1 }).balanced).toBe(false)
  })
})
