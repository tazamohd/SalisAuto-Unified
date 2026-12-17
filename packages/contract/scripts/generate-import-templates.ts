/** Writes the bulk-import template pack to `docs/data-import/templates/` from
 *  the contract (`src/entities/import-templates.ts`), so the files a workshop
 *  downloads can never drift from what the importer accepts.
 *
 *  For each importable entity, three files:
 *    - `NN-<entity>.csv`          the header only: the file to fill and upload;
 *    - `NN-<entity>.example.csv`  the header and example rows, to read;
 *    - `NN-<entity>.xlsx`         an Excel workbook: a `Data` sheet to fill
 *                                 (every column formatted as Text, so a phone
 *                                 keeps its + and a code its leading zero), a
 *                                 `Columns` sheet explaining each column in
 *                                 English and Arabic, and an `Example` sheet.
 *
 *  The workbook is written by hand (Office Open XML in a stored zip) because
 *  the repository adds no dependencies; the format used is the small, stable
 *  subset every spreadsheet program reads. `test/import-templates.test.ts`
 *  regenerates the CSVs in memory and refuses a committed file that differs.
 *
 *  Run from the repository root, with the server's tsx:
 *    server/node_modules/.bin/tsx packages/contract/scripts/generate-import-templates.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32 } from 'node:zlib'
import {
  IMPORT_SPECS,
  importTemplateCsv,
  importTemplatesInOrder,
  type ImportTemplate,
} from '../src/entities'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(here, '../../../docs/data-import/templates')

export function templateFileStem(template: ImportTemplate): string {
  return `${String(template.order).padStart(2, '0')}-${template.entity}`
}

/* ---------- a minimal .xlsx writer ---------- */

function xml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function columnLetter(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

interface Sheet {
  name: string
  rows: string[][]
  /** Format every column as Text (style 1) so Excel keeps what is typed. */
  textColumns: boolean
  widths: number[]
  rtlColumns?: number[]
}

function sheetXml(sheet: Sheet): string {
  const cols = sheet.widths
    .map((w, i) => {
      const style = sheet.textColumns ? ' style="1"' : sheet.rtlColumns?.includes(i) ? ' style="3"' : ''
      return `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${style}/>`
    })
    .join('')
  const rows = sheet.rows
    .map((row, r) => {
      const cells = row
        .map((value, c) => {
          if (value === '') return ''
          const style = r === 0 ? 2 : sheet.textColumns ? 1 : sheet.rtlColumns?.includes(c) ? 3 : 0
          return `<c r="${columnLetter(c)}${r + 1}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xml(value)}</t></is></c>`
        })
        .join('')
      return `<row r="${r + 1}">${cells}</row>`
    })
    .join('')
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    `<cols>${cols}</cols><sheetData>${rows}</sheetData></worksheet>`
  )
}

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="4">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' +
  '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top" readingOrder="2"/></xf>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>'

function workbookFiles(sheets: Sheet[]): [string, string][] {
  const ct =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join('') +
    '</Types>'
  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>'
  const workbook =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
    '</sheets></workbook>'
  const workbookRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
      )
      .join('') +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>'
  return [
    ['[Content_Types].xml', ct],
    ['_rels/.rels', rootRels],
    ['xl/workbook.xml', workbook],
    ['xl/_rels/workbook.xml.rels', workbookRels],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]
}

/** A zip with every entry stored (no compression): valid, and needs nothing
 *  but `crc32`. A fixed timestamp keeps the output byte-identical per run. */
function zip(files: [string, string][]): Buffer {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  const DOS_TIME = 0
  const DOS_DATE = (2026 - 1980) << 9 | 1 << 5 | 1
  for (const [name, text] of files) {
    const data = Buffer.from(text, 'utf8')
    const nameBuf = Buffer.from(name, 'utf8')
    const crc = crc32(data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt16LE(DOS_TIME, 10)
    local.writeUInt16LE(DOS_DATE, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    locals.push(local, nameBuf, data)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(0, 10)
    central.writeUInt16LE(DOS_TIME, 12)
    central.writeUInt16LE(DOS_DATE, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    centrals.push(central, nameBuf)
    offset += local.length + nameBuf.length + data.length
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(centralSize, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, ...centrals, end])
}

export function templateWorkbook(template: ImportTemplate): Buffer {
  const headers = IMPORT_SPECS[template.entity].columns.map((c) => c.name)
  const widths = headers.map((h) => Math.max(14, h.length + 4))
  const data: Sheet = { name: 'Data', rows: [headers], textColumns: true, widths }
  const columns: Sheet = {
    name: 'Columns',
    textColumns: false,
    widths: [22, 12, 30, 60, 60],
    rtlColumns: [4],
    rows: [
      ['Column', 'Required', 'Allowed values', 'What to enter', 'ماذا تكتب'],
      ...template.columns.map((c) => [c.name, c.required ? 'yes' : 'no', (c.allowed ?? []).join(', '), c.en, c.ar]),
      [],
      ['How to upload', '', '', 'Fill the Data sheet, then File > Save As > CSV UTF-8 (Comma delimited) (*.csv). Upload the CSV in SALIS > Data Import / Export, run "Check file (dry run)", fix every listed problem, then Import.', 'املأ ورقة Data ثم احفظها بصيغة CSV UTF-8 وارفعها في شاشة استيراد/تصدير البيانات، ثم شغّل الفحص وصحّح الأخطاء ثم استورد.'],
    ],
  }
  const example: Sheet = {
    name: 'Example',
    textColumns: true,
    widths,
    rows: [headers, ...template.examples.map((row) => headers.map((h) => row[h] ?? ''))],
  }
  return zip(workbookFiles([data, columns, example]))
}

function main() {
  mkdirSync(outDir, { recursive: true })
  for (const template of importTemplatesInOrder()) {
    const stem = templateFileStem(template)
    writeFileSync(join(outDir, `${stem}.csv`), importTemplateCsv(template.entity))
    writeFileSync(join(outDir, `${stem}.example.csv`), importTemplateCsv(template.entity, { examples: true }))
    writeFileSync(join(outDir, `${stem}.xlsx`), templateWorkbook(template))
  }
  console.log(`wrote ${importTemplatesInOrder().length * 3} files to ${outDir}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
