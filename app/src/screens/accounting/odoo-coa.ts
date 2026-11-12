import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_VALUES,
  CsvParseError,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  accountCreate,
  accountGroupCreate,
  parseCsv,
  type AccountType,
} from '@contract'

/** The dry run of an Odoo chart-of-accounts export (finance F1-08, screen 09).
 *
 *  Odoo is a third-party system and nothing here talks to it: the reader
 *  exports `account.account` from their own Odoo as CSV and picks the file;
 *  this module reads that text and nothing else. It writes nothing.
 *
 *  Every row is judged by the same contract schema the account form submits
 *  (`accountCreate`, or `accountGroupCreate` for a legacy "View" row, which
 *  Odoo 16+ models as an `account.group` — DECISIONS D3), so the dry run can
 *  never accept a row a single create would refuse. Findings that are not
 *  errors (a duplicate name, an account other accounts' codes start with) are
 *  reported for a decision and kept as they are, as the board draws them. */

export type OdooField = 'code' | 'name' | 'accountType' | 'reconcile' | 'currency' | 'externalId'

export interface OdooColumn {
  field: OdooField
  required: boolean
  /** The SALIS field the column lands in, as the board prints it. */
  salis: string
  /** The headers that name this column: the label of Odoo's own CSV export
   *  first, then the technical field name an import-compatible export uses. */
  headers: readonly string[]
}

/** The columns read from the export. The labels are Odoo's English field
 *  strings for `account.account` as the board lists them; an export taken in
 *  another interface language must be re-exported with "import-compatible"
 *  ticked, which writes the technical names instead. */
export const ODOO_COLUMNS: readonly OdooColumn[] = [
  { field: 'code', required: true, salis: 'code', headers: ['Code', 'code'] },
  { field: 'name', required: true, salis: 'name_ar · name', headers: ['Account Name', 'name'] },
  { field: 'accountType', required: true, salis: 'account_type', headers: ['Type', 'account_type', 'user_type_id'] },
  { field: 'reconcile', required: false, salis: 'reconcile', headers: ['Allow Reconciliation', 'reconcile'] },
  { field: 'currency', required: false, salis: 'currency', headers: ['Account Currency', 'currency_id'] },
  { field: 'externalId', required: false, salis: 'odoo_external_id', headers: ['ID', 'id', 'External ID'] },
]

export interface ColumnMatch {
  column: OdooColumn
  /** The header found in the file, or null when the file has none of them. */
  header: string | null
  index: number
}

export function matchColumns(headers: readonly string[]): ColumnMatch[] {
  const lowered = headers.map((header) => header.trim().toLowerCase())
  return ODOO_COLUMNS.map((column) => {
    for (const candidate of column.headers) {
      const index = lowered.indexOf(candidate.toLowerCase())
      if (index >= 0) return { column, header: headers[index] ?? candidate, index }
    }
    return { column, header: null, index: -1 }
  })
}

/** Odoo's legacy (≤ 15) "View" type: a heading, which is an account group. */
export const VIEW_TYPE = 'group'

/** An Odoo type, as exported, to a SALIS account type — the technical value
 *  as-is, or Odoo's English or Arabic display label (`ACCOUNT_TYPES`); "View"
 *  to a group; anything else is unknown (null). */
export function odooTypeOf(raw: string): AccountType | typeof VIEW_TYPE | null {
  const value = raw.trim()
  if (value === '') return null
  if (value.toLowerCase() === 'view') return VIEW_TYPE
  if ((ACCOUNT_TYPE_VALUES as readonly string[]).includes(value)) return value as AccountType
  const lowered = value.toLowerCase()
  const known = ACCOUNT_TYPES.find((type) => type.en.toLowerCase() === lowered || type.ar === value)
  return known ? known.value : null
}

/** Odoo writes a boolean as `True`/`False` (or `1`/`0` in some exports). */
function parseBoolean(raw: string): boolean | null {
  const value = raw.trim().toLowerCase()
  if (value === '' || value === 'false' || value === '0') return false
  if (value === 'true' || value === '1') return true
  return null
}

const ARABIC = /[؀-ۿ]/

export type FindingKind =
  | 'invalid'
  | 'bad-boolean'
  | 'unknown-type'
  | 'duplicate-code'
  | 'in-chart'
  | 'duplicate-name'
  | 'posting-at-group-level'

/** `fix` blocks an import until the file is changed; `review` needs a
 *  person's decision; `keep` is imported as it is. */
export type FindingAction = 'fix' | 'review' | 'keep'

export const FINDING_ACTION: Readonly<Record<FindingKind, FindingAction>> = {
  invalid: 'fix',
  'bad-boolean': 'fix',
  'unknown-type': 'fix',
  'duplicate-code': 'fix',
  'in-chart': 'review',
  'duplicate-name': 'keep',
  'posting-at-group-level': 'keep',
}

export interface Finding {
  kind: FindingKind
  /** The account codes the finding is about. */
  codes: string[]
  /** The file lines, 1-based, as an editor shows them. */
  lines: number[]
  /** The contract's own message for an `invalid` row; the cell as written
   *  for a `bad-boolean` one. Shown as data, left to right. */
  detail?: string
}

export interface TypeCount {
  /** The type as the file spells it. */
  odoo: string
  mapped: AccountType | typeof VIEW_TYPE | null
  count: number
}

export interface DryRun {
  rows: number
  accounts: number
  groups: number
  columns: ColumnMatch[]
  missing: OdooColumn[]
  types: TypeCount[]
  findings: Finding[]
  /** Rows a finding asks someone to fix or decide on. */
  needDecision: number
  /** Rows the contract accepts and nothing blocks. */
  importable: number
}

export class OdooFileError extends Error {}

/** The chart already held, for the "already in your chart" check. */
export interface ExistingAccount {
  code: string
  odooExternalId?: string
}

export function dryRunOdooChart(csv: string, existing: readonly ExistingAccount[]): DryRun {
  let doc
  try {
    doc = parseCsv(csv, { maxRows: IMPORT_MAX_ROWS, maxChars: IMPORT_MAX_CHARS })
  } catch (error) {
    if (error instanceof CsvParseError) throw new OdooFileError(error.message)
    throw error
  }
  const columns = matchColumns(doc.headers)
  const missing = columns.filter((match) => match.column.required && match.header === null).map((m) => m.column)
  if (missing.length > 0) {
    return { rows: doc.rows.length, accounts: 0, groups: 0, columns, missing, types: [], findings: [], needDecision: 0, importable: 0 }
  }
  const at = (cells: readonly string[], field: OdooField) => {
    const match = columns.find((m) => m.column.field === field)
    return match && match.index >= 0 ? (cells[match.index] ?? '').trim() : ''
  }

  const findings: Finding[] = []
  const flagged = new Map<number, FindingAction>()
  const flag = (line: number, kind: FindingKind) => {
    const action = FINDING_ACTION[kind]
    const prior = flagged.get(line)
    if (prior === 'fix' || (prior === 'review' && action === 'keep')) return
    flagged.set(line, action)
  }
  const typeCounts = new Map<string, TypeCount>()

  interface Parsed {
    line: number
    code: string
    name: string
    group: boolean
    externalId: string
  }
  const parsed: Parsed[] = []
  const unknownType: { code: string; line: number }[] = []
  let accounts = 0
  let groups = 0

  doc.rows.forEach((cells, index) => {
    const line = doc.lines[index] ?? index + 2
    const code = at(cells, 'code')
    const name = at(cells, 'name')
    const rawType = at(cells, 'accountType')
    const mapped = odooTypeOf(rawType)
    const typeKey = rawType || '—'
    const count = typeCounts.get(typeKey) ?? { odoo: typeKey, mapped, count: 0 }
    count.count += 1
    typeCounts.set(typeKey, count)

    if (mapped === null) {
      unknownType.push({ code, line })
      flag(line, 'unknown-type')
      return
    }
    const nameAr = ARABIC.test(name) ? name : null
    if (mapped === VIEW_TYPE) {
      groups += 1
      const judged = accountGroupCreate.safeParse({ codePrefixStart: code, codePrefixEnd: code, name, nameAr })
      if (!judged.success) {
        findings.push({ kind: 'invalid', codes: [code], lines: [line], detail: judged.error.issues[0]?.message })
        flag(line, 'invalid')
        return
      }
      parsed.push({ line, code, name, group: true, externalId: at(cells, 'externalId') })
      return
    }
    accounts += 1
    const reconcile = parseBoolean(at(cells, 'reconcile'))
    const currency = at(cells, 'currency')
    const judged = accountCreate.safeParse({
      code,
      name,
      nameAr,
      accountType: mapped,
      reconcile: reconcile ?? undefined,
      currency: currency === '' ? null : currency,
    })
    if (!judged.success) {
      const issue = judged.error.issues[0]
      findings.push({ kind: 'invalid', codes: [code], lines: [line], detail: issue ? `${issue.path.join('.')}: ${issue.message}` : undefined })
      flag(line, 'invalid')
      return
    }
    if (reconcile === null) {
      findings.push({ kind: 'bad-boolean', codes: [code], lines: [line], detail: at(cells, 'reconcile') })
      flag(line, 'bad-boolean')
      return
    }
    parsed.push({ line, code, name, group: false, externalId: at(cells, 'externalId') })
  })

  if (unknownType.length > 0) {
    findings.push({ kind: 'unknown-type', codes: unknownType.map((u) => u.code), lines: unknownType.map((u) => u.line) })
  }

  /* The same code twice in one file: accounts and groups each keep codes
   * unique, so either copy would be refused. */
  const byCode = groupBy(parsed.filter((p) => !p.group), (p) => p.code)
  for (const [code, same] of byCode) {
    if (same.length < 2) continue
    findings.push({ kind: 'duplicate-code', codes: [code], lines: same.map((p) => p.line) })
    for (const p of same) flag(p.line, 'duplicate-code')
  }

  /* Already in this organization's chart. The same Odoo external ID is the
   * same account met again, not a clash, so it is not reported. */
  const held = new Map(existing.map((account) => [account.code, account.odooExternalId ?? '']))
  const clashes = parsed.filter(
    (p) => !p.group && held.has(p.code) && !(p.externalId !== '' && held.get(p.code) === p.externalId),
  )
  if (clashes.length > 0) {
    findings.push({ kind: 'in-chart', codes: clashes.map((p) => p.code), lines: clashes.map((p) => p.line) })
    for (const p of clashes) flag(p.line, 'in-chart')
  }

  const byName = groupBy(parsed.filter((p) => !p.group), (p) => p.name.trim().toLowerCase())
  for (const same of byName.values()) {
    if (same.length < 2) continue
    findings.push({ kind: 'duplicate-name', codes: same.map((p) => p.code), lines: same.map((p) => p.line) })
    for (const p of same) flag(p.line, 'duplicate-name')
  }

  /* An account whose code other accounts' codes start with: in Odoo it was a
   * posting account standing where a heading would be. */
  const accountCodes = parsed.filter((p) => !p.group).map((p) => p.code)
  const heading = parsed.filter(
    (p) => !p.group && accountCodes.some((other) => other !== p.code && other.startsWith(p.code)),
  )
  if (heading.length > 0) {
    findings.push({
      kind: 'posting-at-group-level',
      codes: heading.map((p) => p.code),
      lines: heading.map((p) => p.line),
    })
    for (const p of heading) flag(p.line, 'posting-at-group-level')
  }

  let needDecision = 0
  let blocked = 0
  for (const action of flagged.values()) {
    if (action !== 'keep') needDecision += 1
    if (action === 'fix') blocked += 1
  }
  const types = [...typeCounts.values()].sort((a, b) => b.count - a.count || a.odoo.localeCompare(b.odoo))
  return {
    rows: doc.rows.length,
    accounts,
    groups,
    columns,
    missing,
    types,
    findings,
    needDecision,
    importable: doc.rows.length - blocked,
  }
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const item of items) {
    const k = key(item)
    const list = out.get(k)
    if (list) list.push(item)
    else out.set(k, [item])
  }
  return out
}
