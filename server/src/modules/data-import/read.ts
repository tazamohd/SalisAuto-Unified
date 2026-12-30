/** What the generic judge (`data-import.service.ts`) and the service-package
 *  judge (`canned-jobs.ts`) share: reading the file — the contract's RFC 4180
 *  reader, then the header check — and the refusal of a real run whose file
 *  has problems. One copy, so both answer in the same words.
 */
import {
  CsvParseError,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  checkImportHeaders,
  parseCsv,
  type CsvDocument,
  type ImportSpec,
} from '@salis/contract'
import { ApiError, badRequest } from '../../http/errors'

export function readImportFile(spec: ImportSpec, csv: string): CsvDocument {
  let doc: CsvDocument
  try {
    doc = parseCsv(csv, { maxRows: IMPORT_MAX_ROWS, maxChars: IMPORT_MAX_CHARS })
  } catch (error) {
    if (error instanceof CsvParseError) throw badRequest(error.message, 'csv')
    throw error
  }
  const headerProblems = checkImportHeaders(spec, doc.headers)
  if (headerProblems.length > 0) {
    throw badRequest(
      `${headerProblems.join('; ')}. Accepted columns: ${spec.columns.map((c) => c.name).join(', ')}.`,
      'csv',
    )
  }
  return doc
}

/** The 422 a real run answers with when any row has a problem. */
export function validationFailed(errorCount: number, rows: number): ApiError {
  return new ApiError(
    'validation_failed',
    `${errorCount} problem(s) in ${rows} row(s); nothing was imported. Run a dry run to see each one.`,
  )
}
