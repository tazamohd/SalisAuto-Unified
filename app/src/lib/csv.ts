/** CSV in and out of the browser: RFC-4180 writing (`toCsv`), reading
 *  (`parseCsv`) and handing a document to the user as a download
 *  (`downloadCsv`). Shared by the reporting screens and `FinanceList`. */

/** A spreadsheet runs a cell that starts with `=`, `+`, `-`, `@`, a tab or a
 *  carriage return as a formula. Customer names, notes and reasons are typed
 *  by other people, so a text cell that starts with one of those characters is
 *  exported with a leading apostrophe, and the spreadsheet reads it as text. */
const FORMULA_START = /^[=+\-@\t\x0d]/

/** A cell that holds a number this code wrote itself, and is never made
 *  inert. A negative amount has to stay `-15.00`: a spreadsheet reads that as
 *  minus fifteen, and reads `'-15.00` as a piece of text. So a figure takes
 *  its own path rather than being guessed at from its shape — a customer
 *  called "-15.00" is a name, and a name is text.
 *
 *  Wrap the figure: `num(fromHalalas(money.totalHalalas).toFixed(2))`. */
export interface CsvNumber {
  readonly csvNumber: string
}

/** Marks a cell as a number, so `toCsv` writes it as written. */
export function num(value: string | number): CsvNumber {
  return { csvNumber: typeof value === 'number' ? String(value) : value }
}

/** One cell, escaped for RFC-4180 and made safe for a spreadsheet. A text cell
 *  that starts with `=`, `+`, `-`, `@`, a tab or a carriage return is run as a
 *  formula when the file is opened; so a single quote goes in front of it
 *  first and the cell reads as text. A figure is left exactly as written, and
 *  a figure is either marked with `num(...)` or is a plain JavaScript number:
 *  the type says it is a number, so its shape never has to be guessed at.
 *  Then the cell is quoted when it holds a comma, quote or newline, and any
 *  embedded quote is doubled. Everything is coerced to string first so a
 *  boolean cannot slip through unquoted-but-unsafe.
 *
 *  A plain number is a figure because nothing else can be one: a text cell
 *  reaches this function as a string, so `-15.00` typed as text keeps its
 *  apostrophe and a `-15` passed as a number keeps its sign. */
/** RFC-4180 quoting: quote when the cell holds a comma, a quote or a newline,
 *  and double an embedded quote. */
function quote(text: string): string {
  return /[",\n\x0d\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function csvCell(value: unknown): string {
  if (value != null && typeof value === 'object' && 'csvNumber' in value) {
    return quote(String((value as CsvNumber).csvNumber))
  }
  if (typeof value === 'number') return quote(String(value))
  const text = value == null ? '' : String(value)
  return quote(FORMULA_START.test(text) ? `'${text}` : text)
}

/** A CSV document from a header row and body rows. Pure — returns the text so a
 *  test can assert on it without a DOM. The rows passed in are the ones already
 *  on screen, so the export and the table can never disagree. */
export function toCsv(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const lines = [headers.map(csvCell).join(',')]
  for (const row of rows) lines.push(row.map(csvCell).join(','))
  return lines.join('\r\n')
}

/** The inverse of `toCsv` for a document another party wrote (the server's
 *  collection export): RFC-4180 quoting, `""` for an embedded quote, CRLF or
 *  LF line ends, a trailing newline tolerated. Returns the header row and the
 *  body rows as strings; the caller decides what each column means. */
export function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const records: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      quoted = true
    } else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      records.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    records.push(row)
  }
  const [headers = [], ...rows] = records
  return { headers, rows }
}

/** Hands a CSV to the browser as a download, or returns false where the
 *  platform cannot (a sandbox with no `createObjectURL`, a test in jsdom). The
 *  caller decides what to tell the user; this never throws. */
export function downloadCsv(filename: string, csv: string): boolean {
  if (typeof document === 'undefined') return false
  const url = globalThis.URL ?? window.URL
  if (typeof url?.createObjectURL !== 'function') return false
  try {
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' })
    const href = url.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = href
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    url.revokeObjectURL(href)
    return true
  } catch {
    return false
  }
}
