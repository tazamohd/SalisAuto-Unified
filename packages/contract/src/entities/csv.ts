/** An RFC 4180 CSV reader, shared by the import endpoint and anything in the
 *  client that previews a file before it is sent (BLK-013, Data Import/Export).
 *
 *  Why a parser of our own rather than `split(',')`: every spreadsheet this
 *  product meets writes the awkward cases the naive approach gets wrong, and it
 *  gets them wrong silently — a customer name with a comma in it becomes two
 *  columns, a note with a line break becomes two rows, and the import then
 *  "succeeds" with the wrong data in the wrong fields. What this handles:
 *
 *   - quoted fields, with a doubled quote (`""`) as an escaped quote inside;
 *   - line breaks inside a quoted field, kept as part of the value;
 *   - CRLF, LF and lone CR record terminators, in any mixture;
 *   - a UTF-8 byte-order mark before the first header (Excel writes one on
 *     every "CSV UTF-8" save, and without stripping it the first header is
 *     `﻿name`, which matches no column);
 *   - a missing final terminator, and a trailing blank line.
 *
 *  What it refuses rather than guesses at: a quote appearing in the middle of an
 *  unquoted field, text after a closing quote, and an unterminated quoted field.
 *  Each is a malformed file, and reading one "leniently" is how a shifted column
 *  gets imported as if it were right. The error names the line.
 *
 *  Values are returned as strings, exactly as written. Nothing here coerces a
 *  number, a boolean or a money value — that is the importer's job, per column,
 *  against the contract schema (`data-import.ts`), because only the column knows
 *  whether `"0012"` is a number or a phone.
 */

export interface CsvParseOptions {
  /** Refuse a document with more data rows than this (the header excluded). */
  maxRows?: number
  /** Refuse a document longer than this many UTF-16 code units. */
  maxChars?: number
}

export interface CsvDocument {
  /** The header row, trimmed of surrounding whitespace. */
  headers: string[]
  /** Every data row, each exactly `headers.length` long. */
  rows: string[][]
  /** The 1-based physical line each data row *started* on, index-aligned with
   *  `rows` — so a per-row error can point at the line a person sees in their
   *  editor even when a quoted field spans several lines. */
  lines: number[]
}

export class CsvParseError extends Error {
  readonly line: number
  constructor(message: string, line: number) {
    super(`CSV line ${line}: ${message}`)
    this.name = 'CsvParseError'
    this.line = line
  }
}

const BOM = '﻿'

/** Parse a whole CSV document. Throws `CsvParseError` on a malformed file or a
 *  limit breach; never returns a partially read document. */
export function parseCsv(input: string, options: CsvParseOptions = {}): CsvDocument {
  if (options.maxChars !== undefined && input.length > options.maxChars) {
    throw new CsvParseError(`the file is larger than the ${options.maxChars}-character limit`, 1)
  }
  const text = input.startsWith(BOM) ? input.slice(1) : input

  const records: string[][] = []
  const starts: number[] = []
  let record: string[] = []
  let field = ''
  let line = 1
  let recordStart = 1
  /* `fieldStarted` separates "an empty field was read" from "nothing has been
   * read on this record yet", which is what lets a trailing blank line be
   * ignored rather than read as a one-column row. */
  let fieldStarted = false
  let i = 0

  const endField = () => {
    record.push(field)
    field = ''
    fieldStarted = false
  }
  const endRecord = () => {
    const blank = record.length === 0 && !fieldStarted && field === ''
    if (!blank) {
      endField()
      records.push(record)
      starts.push(recordStart)
      if (options.maxRows !== undefined && records.length - 1 > options.maxRows) {
        throw new CsvParseError(`the file has more than the ${options.maxRows}-row limit`, recordStart)
      }
    }
    record = []
    field = ''
    fieldStarted = false
  }

  while (i < text.length) {
    const ch = text[i]

    if (ch === '"') {
      if (fieldStarted && field !== '') {
        throw new CsvParseError('a quote may only open a field, not appear inside an unquoted one', line)
      }
      /* A quoted field: read to the closing quote, taking `""` as one quote and
       * any line break as part of the value. */
      fieldStarted = true
      const openedOn = line
      i += 1
      let closed = false
      while (i < text.length) {
        const c = text[i]
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"'
            i += 2
            continue
          }
          closed = true
          i += 1
          break
        }
        if (c === '\r' || c === '\n') {
          /* Normalise an embedded CRLF to one LF so a value reads the same
           * whichever editor saved it. */
          if (c === '\r' && text[i + 1] === '\n') i += 1
          field += '\n'
          line += 1
          i += 1
          continue
        }
        field += c
        i += 1
      }
      if (!closed) throw new CsvParseError('a quoted field is never closed', openedOn)
      const next = text[i]
      if (next !== undefined && next !== ',' && next !== '\r' && next !== '\n') {
        throw new CsvParseError('text follows a closing quote', line)
      }
      continue
    }

    if (ch === ',') {
      fieldStarted = true
      endField()
      fieldStarted = true
      i += 1
      continue
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      i += 1
      endRecord()
      line += 1
      recordStart = line
      continue
    }

    fieldStarted = true
    field += ch
    i += 1
  }
  endRecord()

  if (records.length === 0) throw new CsvParseError('the file is empty — a header row is required', 1)

  const headers = (records[0] ?? []).map((h) => h.trim())
  if (headers.some((h) => h === '')) throw new CsvParseError('a header cell is empty', starts[0] ?? 1)
  const seen = new Set<string>()
  for (const h of headers) {
    if (seen.has(h)) throw new CsvParseError(`the header "${h}" appears twice`, starts[0] ?? 1)
    seen.add(h)
  }

  const rows = records.slice(1)
  const lines = starts.slice(1)
  rows.forEach((row, index) => {
    if (row.length !== headers.length) {
      throw new CsvParseError(
        `expected ${headers.length} fields, found ${row.length}`,
        lines[index] ?? index + 2,
      )
    }
  })
  return { headers, rows, lines }
}
