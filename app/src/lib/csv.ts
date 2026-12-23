/** CSV in and out of the browser: RFC-4180 writing (`toCsv`), reading
 *  (`parseCsv`) and handing a document to the user as a download
 *  (`downloadCsv`). Shared by the reporting screens and `FinanceList`. */

/** One cell, escaped for RFC-4180: quote when it holds a comma, quote or
 *  newline, and double any embedded quote. Everything is coerced to string
 *  first so a number or a boolean cannot slip through unquoted-but-unsafe. */
function csvCell(value: unknown): string {
  const raw = value == null ? '' : String(value)
  /* A spreadsheet runs a cell that opens with one of these as a formula, and a
   * customer's name is text somebody typed. An apostrophe makes it text; a
   * number or a phone keeps its sign. */
  const text = /^[=+\-@\t\r]/.test(raw) && !/^[+-]?\d[\d ,.]*%?$/.test(raw) ? `'${raw}` : raw
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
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
