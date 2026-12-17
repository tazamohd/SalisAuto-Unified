/** Reads an import file for one entity: the contract's RFC 4180 reader, then
 *  the header check. Shared by the generic judge (`routes/data-import.ts`) and
 *  the service-package judge (`./canned-jobs.ts`), so both refuse a malformed
 *  file and an unknown column in the same words.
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
import { badRequest } from '../../http/errors'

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
