/** The contract's RFC 4180 reader and the import row validator (BLK-013,
 *  Data Import/Export). Pure functions — no database. They live in
 *  `packages/contract` because the client previews a file with the same code
 *  the server judges it with; the contract has no test runner of its own, so
 *  its rules are tested here the way `rules.test.ts` tests `contract/rules`.
 */
import { describe, expect, it } from 'vitest'
import {
  CsvParseError,
  IMPORT_SPECS,
  checkImportHeaders,
  coerceCell,
  containsPanLikeDigits,
  cardDataKeysIn,
  groupCannedJobImportRows,
  parseCsv,
  validateImportRow,
  type CannedJobImportRow,
} from '@salis/contract'

describe('parseCsv', () => {
  it('reads a plain document', () => {
    const doc = parseCsv('name,phone\nAhmed,0551112222\nSara,0553334444\n')
    expect(doc.headers).toEqual(['name', 'phone'])
    expect(doc.rows).toEqual([
      ['Ahmed', '0551112222'],
      ['Sara', '0553334444'],
    ])
    expect(doc.lines).toEqual([2, 3])
  })

  it('handles CRLF, lone CR, and a missing final terminator', () => {
    expect(parseCsv('a,b\r\n1,2\r\n3,4').rows).toEqual([
      ['1', '2'],
      ['3', '4'],
    ])
    expect(parseCsv('a,b\r1,2\r').rows).toEqual([['1', '2']])
  })

  it('strips a UTF-8 byte-order mark so the first header matches', () => {
    const doc = parseCsv('﻿name,phone\r\nAhmed,055\r\n')
    expect(doc.headers[0]).toBe('name')
  })

  it('keeps commas, escaped quotes and line breaks inside a quoted field', () => {
    const doc = parseCsv('name,notes\r\n"Al-Rashid, Ahmed","He said ""call after 5""\r\nSecond line"\r\nSara,\r\n')
    expect(doc.rows[0]).toEqual(['Al-Rashid, Ahmed', 'He said "call after 5"\nSecond line'])
    /* The second record started on line 4, not 3: the quoted break counts. */
    expect(doc.lines).toEqual([2, 4])
    expect(doc.rows[1]).toEqual(['Sara', ''])
  })

  it('reads an empty quoted field and trailing empty fields', () => {
    expect(parseCsv('a,b,c\n"",x,\n').rows).toEqual([['', 'x', '']])
  })

  it('ignores a trailing blank line', () => {
    expect(parseCsv('a\n1\n\n').rows).toEqual([['1']])
  })

  it.each([
    ['a,b\n"unterminated,1\n', /never closed/],
    ['a,b\nab"c,1\n', /quote may only open a field/],
    ['a,b\n"x"y,1\n', /text follows a closing quote/],
    ['a,b\n1,2,3\n', /expected 2 fields, found 3/],
    ['a,a\n1,2\n', /appears twice/],
    ['a,\n1,2\n', /header cell is empty/],
    ['', /empty/],
  ])('refuses a malformed file: %j', (input, message) => {
    expect(() => parseCsv(input)).toThrow(message)
  })

  it('names the line of the problem', () => {
    try {
      parseCsv('a,b\n1,2\n3\n')
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(CsvParseError)
      expect((error as CsvParseError).line).toBe(3)
    }
  })

  it('enforces the row and size limits', () => {
    expect(() => parseCsv('a\n1\n2\n3\n', { maxRows: 2 })).toThrow(/2-row limit/)
    expect(parseCsv('a\n1\n2\n', { maxRows: 2 }).rows).toHaveLength(2)
    expect(() => parseCsv('a\n1234567890\n', { maxChars: 5 })).toThrow(/character limit/)
  })
})

describe('import row validation', () => {
  const customers = IMPORT_SPECS.customers
  const parts = IMPORT_SPECS.parts

  it('coerces strictly: whole numbers only, and money in halalas', () => {
    expect(coerceCell('int', '1840')).toEqual({ value: 1840 })
    expect(coerceCell('int', '')).toEqual({ value: undefined })
    expect(coerceCell('int', '18.40')).toMatchObject({ error: expect.stringContaining('halalas') })
    expect(coerceCell('int', '12abc')).toHaveProperty('error')
    expect(coerceCell('bool', 'yes')).toEqual({ value: true })
    expect(coerceCell('bool', 'FALSE')).toEqual({ value: false })
    expect(coerceCell('bool', 'maybe')).toHaveProperty('error')
  })

  it('refuses an unknown column rather than dropping it', () => {
    expect(checkImportHeaders(customers, ['name', 'phnoe'])).toEqual(['unknown column "phnoe"'])
    expect(checkImportHeaders(customers, ['name', 'phone'])).toEqual([])
    /* The export's presented keys are not import columns. */
    expect(checkImportHeaders(customers, ['name', 'phone', 'spent'])).toEqual(['unknown column "spent"'])
  })

  it('validates against the same contract schema a single create uses', () => {
    const ok = validateImportRow(customers, ['name', 'phone'], ['Ahmed', '+966 55 111 2222'], 2)
    expect(ok.errors).toEqual([])
    expect(ok.input).toMatchObject({ name: 'Ahmed', type: 'individual' })

    const bad = validateImportRow(customers, ['name', 'phone', 'email'], ['', 'x', 'not-an-email'], 7)
    expect(bad.input).toBeNull()
    const columns = bad.errors.map((e) => e.column)
    expect(columns).toEqual(expect.arrayContaining(['name', 'phone', 'email']))
    expect(bad.errors.every((e) => e.line === 7)).toBe(true)
  })

  it('refuses a negative price and a decimal one', () => {
    const negative = validateImportRow(parts, ['name', 'sku', 'priceHalalas'], ['Filter', 'F-1', '-5'], 2)
    expect(negative.errors[0]?.column).toBe('priceHalalas')
    const decimal = validateImportRow(parts, ['name', 'sku', 'priceHalalas'], ['Filter', 'F-1', '18.40'], 2)
    expect(decimal.errors[0]?.message).toContain('halalas')
  })
})

describe('service-package rows', () => {
  const spec = IMPORT_SPECS['canned-jobs']
  const headers = ['name', 'category', 'service', 'standardMinutes', 'lineDescription', 'lineKind', 'qty', 'unitPriceHalalas']
  const read = (rows: string[][]) =>
    rows.map((cells, index) => {
      const judged = validateImportRow(spec, headers, cells, index + 2)
      if (!judged.input) throw new Error(JSON.stringify(judged.errors))
      return { line: index + 2, row: judged.input as CannedJobImportRow }
    })

  it('reads a fee as hours at an hourly rate, labour unless the row says otherwise', () => {
    const row = validateImportRow(spec, headers, ['Oil change', '', '', '', 'Labour', '', '0.5', '12000'], 2)
    expect(row.input).toMatchObject({ lineKind: 'labour', qty: 0.5, unitPriceHalalas: 12000 })
    const bad = validateImportRow(spec, headers, ['Oil change', '', 'valet', '', 'Labour', 'fee', '0', '120.5'], 3)
    expect(bad.errors.map((e) => e.column)).toEqual(['unitPriceHalalas'])
    const enums = validateImportRow(spec, headers, ['Oil change', '', 'valet', '', '', 'fee', '0', '12000'], 4)
    expect(enums.errors.map((e) => e.column).sort()).toEqual(['lineDescription', 'lineKind', 'qty', 'service'])
  })

  it('groups the rows of one name into one package, in file order', () => {
    const { groups, errors } = groupCannedJobImportRows(
      read([
        ['Major', 'Maintenance', 'maintenance', '90', 'Labour A', '', '3', '12000'],
        ['Scan', '', '', '', 'Labour scan', '', '0.75', '20000'],
        ['Major', '', '', '', 'Filter', 'part', '1', '4500'],
        ['Major', 'Maintenance', '', '', 'Labour B', '', '1', '15000'],
      ]),
    )
    expect(errors).toEqual([])
    expect(groups.map((g) => [g.line, g.input.name, g.input.lines.length])).toEqual([
      [2, 'Major', 3],
      [3, 'Scan', 1],
    ])
    expect(groups[0]?.input).toMatchObject({ category: 'Maintenance', service: 'maintenance', standardMinutes: 90 })
    expect(groups[0]?.input.lines.map((l) => l.kind)).toEqual(['labour', 'part', 'labour'])
  })

  it('refuses a later row that contradicts the package, and a standard time with no service', () => {
    const { groups, errors } = groupCannedJobImportRows(
      read([
        ['Brakes', 'Brakes', '', '', 'Pads', '', '1', '15000'],
        ['Brakes', 'Tyres', '', '', 'Discs', '', '1', '15000'],
        ['Timed', '', '', '45', 'Labour', '', '1', '10000'],
      ]),
    )
    expect(groups).toEqual([])
    expect(errors).toEqual([
      { line: 3, column: 'category', message: 'differs from line 2 for the same service ("Brakes")' },
      expect.objectContaining({ line: 4, column: 'service' }),
    ])
  })

  it('reports a package with more lines than a canned job may carry on its first row', () => {
    const many = Array.from({ length: 51 }, (_, i) => ['Huge', '', '', '', `Line ${i}`, '', '1', '100'])
    const { groups, errors } = groupCannedJobImportRows(read(many))
    expect(groups).toEqual([])
    expect(errors).toEqual([expect.objectContaining({ line: 2, column: null })])
  })
})

describe('card-data guards', () => {
  it.each(['4111111111111111', '4111 1111 1111 1111', '4111-1111-1111-1111', 'x 5500 0000 0000 0004 y', '123456789012'])(
    'flags a PAN-like digit run: %s',
    (value) => expect(containsPanLikeDigits(value)).toBe(true),
  )

  it.each(['tok_abc123', 'mock_ref_abcdefghijkl', '12345678901', 'Visa', '4242', '2026-09-20'])(
    'does not flag an ordinary value: %s',
    (value) => expect(containsPanLikeDigits(value)).toBe(false),
  )

  it('names card-data keys whatever their casing or separators', () => {
    expect(cardDataKeysIn({ sessionToken: 's', CardNumber: 'x', card_holder_name: 'y', 'exp-month': 1 })).toEqual([
      'CardNumber',
      'card_holder_name',
      'exp-month',
    ])
    expect(cardDataKeysIn({ sessionToken: 's', label: 'Work' })).toEqual([])
    expect(cardDataKeysIn(null)).toEqual([])
  })
})
