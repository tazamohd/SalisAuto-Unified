import { describe, expect, it } from 'vitest'
import { num, toCsv } from '@/lib/csv'

/** CSV writing, and the spreadsheet formula injection it has to stop.
 *
 *  A CSV cell is not a document: whoever opens it does so in a spreadsheet,
 *  and a cell whose first character is `=`, `+`, `-`, `@`, a tab or a
 *  carriage return is run as a formula when the file is opened. The customer
 *  names and the notes in these exports are typed by other people, so a cell
 *  that starts with one of those characters is made inert before it is
 *  quoted.
 *
 *  The money in these exports is not typed by other people: this code writes
 *  it, from halalas, as a plain decimal. A negative amount — a credit note, a
 *  refund — has to stay a number, because a spreadsheet reads `-15.00` as
 *  minus fifteen and reads `'-15.00` as a piece of text. So a figure takes
 *  its own path, marked with `num(...)`, and is never made inert. */

describe('toCsv — a formula in a cell is made inert', () => {
  it('prefixes a cell that starts with = so the spreadsheet reads text', () => {
    expect(toCsv(['Name'], [['=1+1']])).toBe("Name\r\n'=1+1")
  })

  it('prefixes a cell that starts with +', () => {
    expect(toCsv(['Name'], [['+1+1']])).toBe("Name\r\n'+1+1")
  })

  it('prefixes a cell that starts with -', () => {
    expect(toCsv(['Name'], [['-1+1']])).toBe("Name\r\n'-1+1")
  })

  it('prefixes a cell that starts with @', () => {
    expect(toCsv(['Name'], [['@SUM(A1:A9)']])).toBe("Name\r\n'@SUM(A1:A9)")
  })

  it('prefixes a cell that starts with a tab', () => {
    expect(toCsv(['Name'], [['\t=1+1']])).toBe("Name\r\n'\t=1+1")
  })

  it('prefixes a cell that starts with a carriage return', () => {
    /* The cell holds a carriage return, so RFC-4180 quotes it as well: a bare
     * one would end the row. The apostrophe still goes in first, so the
     * spreadsheet reads the cell as text. */
    expect(toCsv(['Name'], [['\x0d=1+1']])).toBe('Name\r\n"\'\x0d=1+1"')
  })

  it('quotes the cell when the escaped text holds a comma, and doubles a quote in it', () => {
    expect(toCsv(['Note'], [['=SUM(A1,A2)']])).toBe('Note\r\n"\'=SUM(A1,A2)"')
    expect(toCsv(['Note'], [['=A1&"x"']])).toBe('Note\r\n"\'=A1&""x"""')
  })

  it('leaves a cell that does not start with one of those characters alone', () => {
    expect(toCsv(['Name'], [['Al Rajhi Fleet']])).toBe('Name\r\nAl Rajhi Fleet')
    expect(toCsv(['Name'], [['INV-2025-0001']])).toBe('Name\r\nINV-2025-0001')
    /* The character only matters in first position. */
    expect(toCsv(['Name'], [['Acme = Ltd']])).toBe('Name\r\nAcme = Ltd')
  })

  it('escapes every cell of a row, not just the first', () => {
    expect(toCsv(['A', 'B'], [['plain', '=HYPERLINK("http://x")']])).toBe(
      'A,B\r\nplain,"\'=HYPERLINK(""http://x"")"',
    )
  })

  it('escapes a header cell too', () => {
    expect(toCsv(['=H1'], [[]])).toBe("'=H1\r\n")
  })
})

describe('toCsv — a figure stays a figure', () => {
  it('keeps a negative amount negative, so a spreadsheet reads it as a number', () => {
    /* A credit note and a refund are negative: the sign has to survive. */
    expect(toCsv(['Amount'], [[num('-15.00')]])).toBe('Amount\r\n-15.00')
    expect(toCsv(['Amount'], [[num('-1234.56')]])).toBe('Amount\r\n-1234.56')
    expect(toCsv(['Amount'], [[num('15.00')]])).toBe('Amount\r\n15.00')
    expect(toCsv(['Amount'], [[num(0)]])).toBe('Amount\r\n0')
    expect(toCsv(['Amount'], [[num(-1500)]])).toBe('Amount\r\n-1500')
  })

  it('keeps a figure that starts with + or = as a figure', () => {
    expect(toCsv(['Amount'], [[num('+15.00')]])).toBe('Amount\r\n+15.00')
    expect(toCsv(['Amount'], [[num('=15.00')]])).toBe('Amount\r\n=15.00')
  })

  it('treats a name that happens to look like a figure as a name', () => {
    /* The figure shape alone does not make a cell a number — a customer called
     * "-15.00" is a name, and a name is text. */
    expect(toCsv(['Note'], [['-15.00']])).toBe("Note\r\n'-15.00")
  })

  it('quotes a figure that holds a comma, so the columns do not shift', () => {
    expect(toCsv(['Amount'], [[num('1,234.56')]])).toBe('Amount\r\n"1,234.56"')
  })
})

describe('toCsv — a plain JavaScript number is a figure', () => {
  it('keeps a negative number negative, so a spreadsheet reads it as a number', () => {
    /* Not every export wraps its figures in `num(...)`: some hand a plain
     * number straight to `toCsv`. A negative one used to be made inert and
     * arrive as the text `'-15`, which no spreadsheet will sum. The type says
     * it is a number, so the sign has to survive. */
    expect(toCsv(['Amount'], [[-15]])).toBe('Amount\r\n-15')
    expect(toCsv(['Amount'], [[-1500]])).toBe('Amount\r\n-1500')
    expect(toCsv(['Amount'], [[-1234.56]])).toBe('Amount\r\n-1234.56')
  })

  it('keeps a positive number as it is', () => {
    expect(toCsv(['Amount'], [[15]])).toBe('Amount\r\n15')
    expect(toCsv(['Amount'], [[0]])).toBe('Amount\r\n0')
  })

  it('still makes a text cell that looks like a figure inert', () => {
    /* The type is what tells the two apart: a cell typed as text is a name,
     * and a name stays text. */
    expect(toCsv(['Amount'], [['-15.00']])).toBe("Amount\r\n'-15.00")
    expect(toCsv(['Amount'], [['-15']])).toBe("Amount\r\n'-15")
  })

  it('escapes every cell of a row, not just the first', () => {
    expect(toCsv(['A', 'B'], [[-15, '=HYPERLINK("http://x")']])).toBe(
      'A,B\r\n-15,"\'=HYPERLINK(""http://x"")"',
    )
  })
})
