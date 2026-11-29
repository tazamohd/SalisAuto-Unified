/** Import from Odoo (finance F1-08): the shapes of Odoo's own CSV exports of the
 *  chart of accounts and of contacts, how a row becomes a record of ours, and
 *  what a dry run says about it.
 *
 *  The importer reads an uploaded file and nothing else. It never calls an Odoo
 *  server and never reaches an authority: a VAT or commercial-registration
 *  number from a contact is stored by shape only (`vatNumber`, `crNumber`), and
 *  nothing here verifies it.
 *
 *  **Account types.** An Odoo export writes `Type` as the display label
 *  (`Bank and Cash`) or, in an export of technical fields, as the technical
 *  value (`asset_cash`); Odoo 16, 17 and 18 use the same eighteen (decision
 *  D3). Both are accepted, in English and in Arabic. Odoo 12 and earlier wrote
 *  `View` for an account that only groups others; it becomes an *account
 *  group* here (`account_groups`), never an account that could be posted to.
 *
 *  **Findings.** A dry run reports what it noticed per row, each with an
 *  `action`: `archive` (the row is imported as archived), `review` (imported as
 *  the file says, worth a person's look), `keep` (our existing value is kept
 *  and the file's is not applied), `skip` (the row is not imported). A finding
 *  never blocks an import; a row *error* (an unknown type, a missing name, an
 *  unreadable cell) does, as in every importer here.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_VALUES,
  accountClassOf,
  codeInGroupRange,
  narrowestCoveringGroup,
  type AccountClass,
  type AccountType,
} from './account'
import type { ImportRowError } from './data-import'
import { ibanChecksumValid } from './partner'

/* ──────────────────────────────────────────── external ids (odoo_external_ids) */

/** The Odoo models an external id can come from (`ir.model.data`). */
export const ODOO_MODELS = ['account.account', 'account.group', 'res.partner', 'account.payment.term'] as const
export type OdooModel = (typeof ODOO_MODELS)[number]

/** The tables of ours an external id can point at, one per Odoo model. */
export const ODOO_SALIS_TABLES = ['chart_of_accounts', 'account_groups', 'partners', 'payment_terms'] as const
export type OdooSalisTable = (typeof ODOO_SALIS_TABLES)[number]

export const ODOO_MODEL_TABLE: Readonly<Record<OdooModel, OdooSalisTable>> = {
  'account.account': 'chart_of_accounts',
  'account.group': 'account_groups',
  'res.partner': 'partners',
  'account.payment.term': 'payment_terms',
}

export const ODOO_IMPORT_ENTITIES = ['odoo-accounts', 'odoo-partners'] as const
export type OdooImportEntity = (typeof ODOO_IMPORT_ENTITIES)[number]
export const isOdooImportEntity = (value: string): value is OdooImportEntity =>
  (ODOO_IMPORT_ENTITIES as readonly string[]).includes(value)

/* ───────────────────────────────────────────────────────────────── headers */

export interface OdooColumn {
  /** The header exactly as Odoo writes it. */
  name: string
  required: boolean
  /** Where the value goes, in our words; `null` when the column is read but not
   *  stored (the screen says so). */
  target: { en: string; ar: string } | null
}

export const ODOO_ACCOUNT_COLUMNS: readonly OdooColumn[] = [
  { name: 'Code', required: true, target: { en: 'code', ar: 'الرمز' } },
  { name: 'Account Name', required: true, target: { en: 'name / name_ar', ar: 'الاسم / الاسم بالعربية' } },
  { name: 'Type', required: true, target: { en: 'account_type', ar: 'نوع الحساب' } },
  { name: 'Allow Reconciliation', required: false, target: { en: 'reconcile', ar: 'السماح بالتسوية' } },
  { name: 'Account Currency', required: false, target: { en: 'currency', ar: 'العملة' } },
  { name: 'id', required: false, target: { en: 'external id', ar: 'المعرّف الخارجي' } },
]

export const ODOO_PARTNER_COLUMNS: readonly OdooColumn[] = [
  { name: 'id', required: false, target: { en: 'external id', ar: 'المعرّف الخارجي' } },
  { name: 'Name', required: true, target: { en: 'name', ar: 'الاسم' } },
  { name: 'Company Name', required: false, target: null },
  { name: 'Is a Company', required: false, target: { en: 'is_company', ar: 'شركة' } },
  { name: 'VAT', required: false, target: { en: 'vat_number', ar: 'الرقم الضريبي' } },
  { name: 'Company Registry', required: false, target: { en: 'cr_number', ar: 'السجل التجاري' } },
  { name: 'Street', required: false, target: { en: 'building_number / street', ar: 'رقم المبنى / الشارع' } },
  { name: 'Street2', required: false, target: { en: 'district', ar: 'الحي' } },
  { name: 'City', required: false, target: { en: 'city', ar: 'المدينة' } },
  { name: 'Zip', required: false, target: { en: 'postal_code', ar: 'الرمز البريدي' } },
  { name: 'Country', required: false, target: null },
  { name: 'Phone', required: false, target: { en: 'phone', ar: 'الهاتف' } },
  { name: 'Mobile', required: false, target: { en: 'phone (when Phone is empty)', ar: 'الهاتف (عند خلو حقل الهاتف)' } },
  { name: 'Email', required: false, target: { en: 'email', ar: 'البريد الإلكتروني' } },
  { name: 'Tags', required: false, target: null },
  { name: 'Customer Payment Terms', required: false, target: { en: 'payment term', ar: 'شرط الدفع' } },
  { name: 'Vendor Payment Terms', required: false, target: { en: 'vendor payment term', ar: 'شرط دفع المورد' } },
  { name: 'Account Receivable', required: false, target: { en: 'receivable account', ar: 'حساب الذمم المدينة' } },
  { name: 'Account Payable', required: false, target: { en: 'payable account', ar: 'حساب الذمم الدائنة' } },
  { name: 'Bank Accounts/Account Number', required: false, target: { en: 'iban', ar: 'رقم الآيبان' } },
  { name: 'Customer Rank', required: false, target: { en: 'customer', ar: 'عميل' } },
  { name: 'Supplier Rank', required: false, target: { en: 'vendor', ar: 'مورد' } },
  { name: 'Language', required: false, target: { en: 'lang', ar: 'اللغة' } },
]

/** A header compared the way the importer matches it: case and the whitespace
 *  around and inside it do not count. */
export const normalizeOdooHeader = (header: string): string => header.trim().replace(/\s+/g, ' ').toLowerCase()

export interface OdooHeaderCheck {
  /** For each header of the file, the canonical Odoo column name, or `null`
   *  when the file's header matches none. */
  canonical: (string | null)[]
  problems: string[]
}

/** Matches a file's header row against the columns an Odoo export has. A
 *  column the importer does not know is refused ("unknown column"), as in the
 *  generic importer; so is a missing required column and a repeated one. */
export function checkOdooHeaders(columns: readonly OdooColumn[], headers: readonly string[]): OdooHeaderCheck {
  const byKey = new Map(columns.map((c) => [normalizeOdooHeader(c.name), c.name]))
  const problems: string[] = []
  const seen = new Set<string>()
  const canonical = headers.map((header) => {
    const name = byKey.get(normalizeOdooHeader(header)) ?? null
    if (name === null) {
      problems.push(`unknown column "${header}"`)
    } else if (seen.has(name)) {
      problems.push(`column "${name}" appears twice`)
    } else {
      seen.add(name)
    }
    return name
  })
  for (const column of columns) {
    if (column.required && !seen.has(column.name)) problems.push(`missing required column "${column.name}"`)
  }
  return { canonical, problems }
}

/* ──────────────────────────────────────────────────────────── cell readers */

const TRUE_CELLS = new Set(['true', 'yes', '1', 'نعم'])
const FALSE_CELLS = new Set(['false', 'no', '0', 'لا'])

/** A bool cell as Odoo or a spreadsheet writes it. Empty is `undefined`
 *  (absent); anything else that is not a known word is `null` (an error). */
export function parseOdooBool(raw: string): boolean | undefined | null {
  const text = raw.trim().toLowerCase()
  if (text === '') return undefined
  if (TRUE_CELLS.has(text)) return true
  if (FALSE_CELLS.has(text)) return false
  return null
}

const ARABIC_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/
const LATIN_LETTER = /[A-Za-z]/
export const hasArabicScript = (text: string): boolean => ARABIC_SCRIPT.test(text)
/** A name written only in Arabic script (no Latin letter): the Arabic name of
 *  an account, as an Odoo in Arabic exports it. */
export const isArabicOnly = (text: string): boolean => hasArabicScript(text) && !LATIN_LETTER.test(text)

/* ───────────────────────────────────────────────────────── account types */

export type OdooMappedType = { kind: 'account'; accountType: AccountType } | { kind: 'group' }

const collapse = (text: string) => text.trim().replace(/\s+/g, ' ')

const TYPE_BY_KEY: ReadonlyMap<string, AccountType> = new Map(
  ACCOUNT_TYPES.flatMap((t) => [
    [t.value, t.value],
    [collapse(t.en).toLowerCase(), t.value],
    [collapse(t.ar), t.value],
  ]),
)

/** One display label of an Odoo account type ↔ its technical value, in English
 *  and Arabic: what the screen's type-mapping table shows. */
export const ODOO_ACCOUNT_TYPE_LABELS = ACCOUNT_TYPES

/** The legacy (Odoo 12 and earlier) type of an account that only groups. */
export const ODOO_VIEW_TYPE = 'view'

/** An Odoo `Type` cell → what it makes here, or `null` for a word that is none
 *  of Odoo's types. Case and the spacing do not count; the Arabic labels are
 *  matched as written. `View` is a group, not an account type. */
export function mapOdooAccountType(label: string): OdooMappedType | null {
  const text = collapse(label)
  if (text === '') return null
  const key = text.toLowerCase()
  if (key === ODOO_VIEW_TYPE) return { kind: 'group' }
  const accountType = TYPE_BY_KEY.get(key) ?? TYPE_BY_KEY.get(text)
  return accountType ? { kind: 'account', accountType } : null
}

/** An upload that is an Excel workbook, not CSV: an `.xlsx` is a ZIP (the
 *  `PK\x03\x04` magic), and a legacy `.xls` read as text carries NUL bytes. A
 *  CSV can contain neither, so either one means the user exported the default
 *  XLSX from Odoo instead of choosing CSV. */
export const looksLikeExcelUpload = (text: string): boolean =>
  text.startsWith('PK\u0003\u0004') || text.includes('\u0000')

/** The refusal an Excel upload gets, in both languages: the fix is in Odoo
 *  (export as CSV), not here, so the message says exactly that. */
export const EXCEL_UPLOAD_REFUSAL: Readonly<{ en: string; ar: string }> = {
  en: 'This file is an Excel workbook, not CSV. Odoo exports Excel (.xlsx) by default — in Odoo choose Export, pick CSV, and upload that file instead.',
  ar: 'هذا الملف مصنّف إكسل وليس CSV. يصدّر أودو ملفات إكسل (xlsx.) افتراضياً — في أودو اختر «تصدير» ثم صيغة CSV، وارفع ذلك الملف بدلاً منه.',
}

/** The class a code's first digit stands for in a chart laid out the way Odoo's
 *  Saudi localisation is: 1 assets, 2 liabilities, 3 equity, 4 income, 5 and 6
 *  cost and expenses. Any other first character gives no opinion. This is the
 *  *fallback* opinion, used only when the organization has no chart of its own
 *  to derive one from (`deriveTenantCodeClasses`): real Saudi charts routinely
 *  lay the digits out differently (2 = liabilities *and* equity, 3 = expenses,
 *  4 = revenue), and judging them by this map buries the one real mismatch
 *  under dozens of false ones. */
export function classOfCodeDigit(code: string): AccountClass | null {
  switch (code.charAt(0)) {
    case '1':
      return 'Assets'
    case '2':
      return 'Liabilities'
    case '3':
      return 'Equity'
    case '4':
      return 'Revenue'
    case '5':
    case '6':
      return 'Expense'
    default:
      return null
  }
}

/** The classes a code is expected to have, read from the organization's *own*
 *  chart rather than from Odoo's digit conventions: each existing account
 *  group's range is given the set of classes of the live accounts whose codes
 *  it covers, and a code is judged by the narrowest covering group that has an
 *  opinion. A range that holds both liabilities and equity (the common Saudi
 *  `2`) expects either, so neither is a mismatch; a code no populated group
 *  covers gets `null` — no opinion, not the generic map's guess. */
export function deriveTenantCodeClasses(
  groups: readonly { codePrefixStart: string; codePrefixEnd: string }[],
  accounts: readonly { code: string; accountType: AccountType }[],
): (code: string) => AccountClass[] | null {
  const populated = groups
    .map((group) => {
      const classes = new Set<AccountClass>()
      for (const account of accounts) {
        /* Odoo keeps off-balance accounts out of the layout; they say nothing
         * about what class a range holds. */
        if (account.accountType === 'off_balance') continue
        if (codeInGroupRange(account.code, group.codePrefixStart, group.codePrefixEnd)) {
          classes.add(accountClassOf(account.accountType))
        }
      }
      return { group, classes: [...classes].sort() }
    })
    .filter((entry) => entry.classes.length > 0)
  return (code) => {
    const covering = populated
      .filter((entry) => codeInGroupRange(code, entry.group.codePrefixStart, entry.group.codePrefixEnd))
      .sort(
        (a, b) =>
          b.group.codePrefixStart.length - a.group.codePrefixStart.length ||
          a.group.codePrefixEnd.localeCompare(b.group.codePrefixEnd) ||
          b.group.codePrefixStart.localeCompare(a.group.codePrefixStart),
      )
    return covering[0]?.classes ?? null
  }
}

/* ──────────────────────────────────────────────────────────── findings */

export const ODOO_FINDING_ACTIONS = ['archive', 'review', 'keep', 'skip'] as const
export type OdooFindingAction = (typeof ODOO_FINDING_ACTIONS)[number]

/** What a finding labels, in both languages — the screen's chip and filter. */
export const ODOO_FINDING_ACTION_LABELS: Readonly<Record<OdooFindingAction, { en: string; ar: string }>> = {
  archive: { en: 'Archive', ar: 'أرشفة' },
  review: { en: 'Review', ar: 'مراجعة' },
  keep: { en: 'Keep ours', ar: 'إبقاء الحالي' },
  skip: { en: 'Skip', ar: 'تخطي' },
}

export const ODOO_FINDING_KINDS = [
  'archive_candidate',
  'type_mismatch',
  'parent_mismatch',
  'duplicate',
  'group_level',
  'group_renamed',
  'account_renamed',
  'code_locked',
  'type_locked',
  'code_taken',
  'term_unmatched',
  'account_unmatched',
  'vat_invalid',
  'cr_invalid',
  'iban_invalid',
  'zip_invalid',
  'email_invalid',
  'lang_unmapped',
  'tags_not_stored',
  'extra_bank_account',
  'mirror_kept',
] as const
export type OdooFindingKind = (typeof ODOO_FINDING_KINDS)[number]

export const ODOO_FINDING_KIND_LABELS: Readonly<Record<OdooFindingKind, { en: string; ar: string }>> = {
  archive_candidate: { en: 'Unused default account (zzzz)', ar: 'حساب افتراضي غير مستخدم (zzzz)' },
  type_mismatch: { en: 'Type does not match the code', ar: 'النوع لا يطابق الرمز' },
  parent_mismatch: { en: 'Outside its group', ar: 'خارج مجموعته' },
  duplicate: { en: 'Duplicate code in the file', ar: 'رمز مكرر في الملف' },
  group_level: { en: 'Posting account at group level', ar: 'حساب قيد على مستوى المجموعة' },
  group_renamed: { en: 'The file renames an existing group', ar: 'الملف يعيد تسمية مجموعة قائمة' },
  account_renamed: { en: 'The file renames an existing account', ar: 'الملف يعيد تسمية حساب قائم' },
  code_locked: { en: 'Code kept (account has entries)', ar: 'الرمز محفوظ (للحساب قيود)' },
  type_locked: { en: 'Type kept (account has entries)', ar: 'النوع محفوظ (للحساب قيود)' },
  code_taken: { en: 'Code belongs to another account', ar: 'الرمز لحساب آخر' },
  term_unmatched: { en: 'Payment term not found', ar: 'شرط الدفع غير موجود' },
  account_unmatched: { en: 'Account code not found', ar: 'رمز الحساب غير موجود' },
  vat_invalid: { en: 'VAT number not valid', ar: 'الرقم الضريبي غير صالح' },
  cr_invalid: { en: 'Commercial registration not valid', ar: 'السجل التجاري غير صالح' },
  iban_invalid: { en: 'IBAN not valid', ar: 'رقم الآيبان غير صالح' },
  zip_invalid: { en: 'Postal code not valid', ar: 'الرمز البريدي غير صالح' },
  email_invalid: { en: 'E-mail not valid', ar: 'البريد الإلكتروني غير صالح' },
  lang_unmapped: { en: 'Language not recognised', ar: 'اللغة غير معروفة' },
  tags_not_stored: { en: 'Tags are not stored', ar: 'الوسوم غير محفوظة' },
  extra_bank_account: { en: 'Second bank account not stored', ar: 'الحساب البنكي الثاني غير محفوظ' },
  mirror_kept: { en: 'Name, phone and e-mail kept (customer or supplier record)', ar: 'الاسم والهاتف والبريد محفوظة (سجل عميل أو مورد)' },
}

const finding = (kind: OdooFindingKind, action: OdooFindingAction, en: string, ar: string): OdooFindingDraft => ({
  kind,
  action,
  message: { en, ar },
})

export interface OdooFindingDraft {
  kind: OdooFindingKind
  action: OdooFindingAction
  message: { en: string; ar: string }
}

/** A finding on one line of the file. */
export const odooImportFinding = z.object({
  line: z.number().int().min(1),
  /** The row's code (accounts) or name (contacts). */
  ref: z.string(),
  kind: z.enum(ODOO_FINDING_KINDS),
  action: z.enum(ODOO_FINDING_ACTIONS),
  message: z.object({ en: z.string(), ar: z.string() }),
})
export type OdooImportFinding = z.infer<typeof odooImportFinding>

export const makeOdooFinding = (line: number, ref: string, draft: OdooFindingDraft): OdooImportFinding => ({
  line,
  ref,
  ...draft,
})

/* ───────────────────────────────────────────────────────── account rows */

const accountCode = nonEmpty.max(24).regex(/^[0-9A-Za-z.\-_]+$/, 'An account code is letters, digits, dots, dashes or underscores.')

export const odooAccountRow = z.object({
  line: z.number().int().min(1),
  code: accountCode,
  name: nonEmpty.max(200),
  kind: z.enum(['account', 'group']),
  /** `null` exactly for a group. */
  accountType: z.enum(ACCOUNT_TYPE_VALUES).nullable(),
  /** `null`: the cell is empty or the column absent, so a re-run leaves the
   *  account's setting alone (a new account gets `false`). */
  reconcile: z.boolean().nullable(),
  /** `undefined`: the column is absent, so a re-run leaves the account's
   *  currency alone. `null`: the cell is empty, which in Odoo is the company's
   *  own currency. */
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/, 'A currency is a three-letter ISO code, e.g. SAR.')
    .nullable()
    .optional(),
  externalId: z.string().trim().min(1).max(128).nullable(),
})
export type OdooAccountRow = z.infer<typeof odooAccountRow>

export type OdooRowParse<T> = { row: T; errors: [] } | { row: null; errors: ImportRowError[] }

/** One data row of an account export → a typed row, or the problems with it.
 *  `canonical` is `checkOdooHeaders(...).canonical`. */
export function parseOdooAccountRow(
  canonical: readonly (string | null)[],
  cells: readonly string[],
  line: number,
): OdooRowParse<OdooAccountRow> {
  const cell = (name: string) => {
    const index = canonical.indexOf(name)
    return index < 0 ? '' : (cells[index] ?? '').trim()
  }
  const errors: ImportRowError[] = []
  const mapped = mapOdooAccountType(cell('Type'))
  if (!mapped) {
    errors.push({
      line,
      column: 'Type',
      message: cell('Type') === '' ? 'the type is empty' : `"${cell('Type')}" is not an Odoo account type`,
    })
  }
  const reconcile = parseOdooBool(cell('Allow Reconciliation'))
  if (reconcile === null) errors.push({ line, column: 'Allow Reconciliation', message: `"${cell('Allow Reconciliation')}" is not true or false` })

  const candidate = {
    line,
    code: cell('Code'),
    name: cell('Account Name'),
    kind: mapped?.kind ?? 'account',
    accountType: mapped?.kind === 'account' ? mapped.accountType : null,
    reconcile: reconcile === undefined ? null : reconcile,
    currency: !canonical.includes('Account Currency') ? undefined : cell('Account Currency') === '' ? null : cell('Account Currency').toUpperCase(),
    externalId: cell('id') === '' ? null : cell('id'),
  }
  const parsed = odooAccountRow.safeParse(candidate)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? '')
      const column =
        field === 'code' ? 'Code' : field === 'name' ? 'Account Name' : field === 'currency' ? 'Account Currency' : field === 'externalId' ? 'id' : null
      if (!errors.some((e) => e.column === column)) errors.push({ line, column, message: issue.message })
    }
  }
  if (errors.length > 0 || !parsed.success) return { row: null, errors }
  return { row: parsed.data, errors: [] }
}

export interface OdooAccountClassifyContext {
  /** The prefix ranges of every group that exists or comes in this file. */
  groups: readonly { codePrefixStart: string; codePrefixEnd: string }[]
  /** The classes a code is expected to have, derived from the organization's
   *  own chart (`deriveTenantCodeClasses`); `null` is no opinion. Absent when
   *  the organization has no chart yet — then, and only then, the generic
   *  Odoo digit map (`classOfCodeDigit`) judges the code. */
  expectedClasses?: (code: string) => AccountClass[] | null
  /** The line this code first appeared on in the file, when an earlier row
   *  already used it. */
  firstLine?: number
  /** The account of ours this row matches (by external id, else by code). */
  existing?: {
    code: string
    accountType: AccountType
    /** The range of the group it sits in now; `null` when it has none. */
    group: { codePrefixStart: string; codePrefixEnd: string } | null
    /** It has journal lines or a budget names it: its code and class do not
     *  change (F1-01). */
    locked: boolean
  } | null
}

/** What a dry run notices about one account row. Pure: the caller supplies the
 *  groups and the matching account. A row that repeats an earlier code is
 *  skipped and gets no other finding. */
export function classifyOdooAccountRow(row: OdooAccountRow, context: OdooAccountClassifyContext): OdooFindingDraft[] {
  if (context.firstLine !== undefined) {
    return [
      finding(
        'duplicate',
        'skip',
        `Code ${row.code} already appears on line ${context.firstLine}; the first row is kept and this one is skipped.`,
        `الرمز ${row.code} ورد في السطر ${context.firstLine}؛ يُبقى الصف الأول ويُتخطى هذا الصف.`,
      ),
    ]
  }
  const out: OdooFindingDraft[] = []

  if (/zzzz/i.test(row.name)) {
    out.push(
      finding(
        'archive_candidate',
        'archive',
        `"${row.name}" is one of Odoo's unused default accounts; it is imported as archived.`,
        `«${row.name}» من حسابات أودو الافتراضية غير المستخدمة؛ يُستورد مؤرشفاً.`,
      ),
    )
  }

  if (row.kind === 'account' && row.accountType) {
    const digit = classOfCodeDigit(row.code)
    const expected = context.expectedClasses ? context.expectedClasses(row.code) : digit ? [digit] : null
    if (expected && row.accountType !== 'off_balance' && !expected.includes(accountClassOf(row.accountType))) {
      const rangeEn = expected.join(' / ')
      const rangeAr = expected.map((c) => CLASS_AR[c]).join(' / ')
      out.push(
        finding(
          'type_mismatch',
          'review',
          `Code ${row.code} sits in the ${rangeEn} range but the type is ${typeLabel(row.accountType).en}; imported as the file says.`,
          `الرمز ${row.code} ضمن نطاق ${rangeAr} لكن النوع ${typeLabel(row.accountType).ar}؛ يُستورد كما في الملف.`,
        ),
      )
    }
    if (context.groups.some((g) => g.codePrefixStart === row.code || g.codePrefixEnd === row.code)) {
      out.push(
        finding(
          'group_level',
          'review',
          `Code ${row.code} is also a group prefix, so this posting account sits at group level.`,
          `الرمز ${row.code} هو أيضاً بادئة مجموعة، فهذا حساب قيد على مستوى المجموعة.`,
        ),
      )
    }
    const covering = narrowestCoveringGroup(context.groups, row.code)
    const held = context.existing?.group
    if (!covering) {
      out.push(
        finding(
          'parent_mismatch',
          'review',
          `No account group covers code ${row.code}.`,
          `لا توجد مجموعة حسابات تشمل الرمز ${row.code}.`,
        ),
      )
    } else if (held && !codeInGroupRange(row.code, held.codePrefixStart, held.codePrefixEnd)) {
      out.push(
        finding(
          'parent_mismatch',
          'review',
          `Code ${row.code} is outside the range ${held.codePrefixStart}–${held.codePrefixEnd} of the group the account sits in.`,
          `الرمز ${row.code} خارج النطاق ${held.codePrefixStart}–${held.codePrefixEnd} للمجموعة التي يقع فيها الحساب.`,
        ),
      )
    }
  }

  const existing = context.existing
  if (existing?.locked) {
    if (existing.code !== row.code) {
      out.push(
        finding(
          'code_locked',
          'keep',
          `The account has journal entries, so it keeps code ${existing.code}; the file's code ${row.code} is not applied.`,
          `للحساب قيود في دفتر اليومية، فيبقى برمزه ${existing.code} ولا يُطبَّق رمز الملف ${row.code}.`,
        ),
      )
    }
    if (row.accountType && accountClassOf(row.accountType) !== accountClassOf(existing.accountType)) {
      out.push(
        finding(
          'type_locked',
          'keep',
          `The account has journal entries, so it keeps its type ${typeLabel(existing.accountType).en}.`,
          `للحساب قيود في دفتر اليومية، فيبقى بنوعه ${typeLabel(existing.accountType).ar}.`,
        ),
      )
    }
  }
  return out
}

const CLASS_AR: Readonly<Record<AccountClass, string>> = {
  Assets: 'الأصول',
  Liabilities: 'الخصوم',
  Equity: 'حقوق الملكية',
  Revenue: 'الإيرادات',
  Expense: 'المصروفات',
}

function typeLabel(type: AccountType): { en: string; ar: string } {
  const found = ACCOUNT_TYPES.find((t) => t.value === type)
  return { en: found?.en ?? type, ar: found?.ar ?? type }
}

/* ─────────────────────────────────────────────────────────── partner rows */

export interface OdooPartnerRow {
  line: number
  externalId: string | null
  name: string
  isCompany: boolean
  vat: string
  companyRegistry: string
  street: string
  street2: string
  city: string
  zip: string
  phone: string
  mobile: string
  email: string
  tags: string[]
  customerTerm: string
  vendorTerm: string
  receivableCode: string
  payableCode: string
  bankAccount: string
  customerRank: number
  supplierRank: number
  language: string
}

const INT = /^\d{1,9}$/

/** The typed contact row as a schema, so `IMPORT_SPECS` has one for it. */
export const odooPartnerRowSchema = z.object({
  line: z.number().int().min(1),
  externalId: z.string().max(128).nullable(),
  name: nonEmpty.max(200),
  isCompany: z.boolean(),
  vat: z.string(),
  companyRegistry: z.string(),
  street: z.string(),
  street2: z.string(),
  city: z.string(),
  zip: z.string(),
  phone: z.string(),
  mobile: z.string(),
  email: z.string(),
  tags: z.array(z.string()),
  customerTerm: z.string(),
  vendorTerm: z.string(),
  receivableCode: z.string(),
  payableCode: z.string(),
  bankAccount: z.string(),
  customerRank: z.number().int().min(0),
  supplierRank: z.number().int().min(0),
  language: z.string(),
})

/** One data row of a contacts export → a typed row, or the problems with it.
 *  Only a structural problem is an error (no name, an unreadable bool or
 *  rank); a value of the wrong shape is a *finding* later and is left empty. */
export function parseOdooPartnerRow(
  canonical: readonly (string | null)[],
  cells: readonly string[],
  line: number,
): OdooRowParse<OdooPartnerRow> {
  const cell = (name: string) => {
    const index = canonical.indexOf(name)
    return index < 0 ? '' : (cells[index] ?? '').trim()
  }
  const errors: ImportRowError[] = []
  if (cell('Name') === '') errors.push({ line, column: 'Name', message: 'the name is empty' })
  /* A cell longer than its column would fail in the database after a clean
   * dry run, so it is a row error here, in the dry run too. */
  const caps: readonly (readonly [string, number])[] = [
    ['Name', 200],
    ['id', 128],
    ['Phone', 32],
    ['Mobile', 32],
    ['Street', 200],
    ['Street2', 200],
    ['City', 200],
  ]
  for (const [column, max] of caps) {
    if (cell(column).length > max) errors.push({ line, column, message: `the value is longer than ${max} characters` })
  }
  const isCompany = parseOdooBool(cell('Is a Company'))
  if (isCompany === null) errors.push({ line, column: 'Is a Company', message: `"${cell('Is a Company')}" is not true or false` })
  const ranks = (['Customer Rank', 'Supplier Rank'] as const).map((column) => {
    const text = cell(column)
    if (text === '') return 0
    if (!INT.test(text)) {
      errors.push({ line, column, message: `"${text}" is not a whole number` })
      return 0
    }
    return Number(text)
  })
  if (errors.length > 0) return { row: null, errors }
  return {
    row: {
      line,
      externalId: cell('id') === '' ? null : cell('id'),
      name: cell('Name'),
      isCompany: isCompany === true,
      vat: cell('VAT'),
      companyRegistry: cell('Company Registry'),
      street: cell('Street'),
      street2: cell('Street2'),
      city: cell('City'),
      zip: cell('Zip'),
      phone: cell('Phone'),
      mobile: cell('Mobile'),
      email: cell('Email'),
      tags: cell('Tags')
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag !== ''),
      customerTerm: cell('Customer Payment Terms'),
      vendorTerm: cell('Vendor Payment Terms'),
      receivableCode: cell('Account Receivable'),
      payableCode: cell('Account Payable'),
      bankAccount: cell('Bank Accounts/Account Number'),
      customerRank: ranks[0] ?? 0,
      supplierRank: ranks[1] ?? 0,
      language: cell('Language'),
    },
    errors: [],
  }
}

/** Odoo's `Street` of a Saudi contact is often "1234 King Fahd Road": a four
 *  digit building number, then the street. When it is, the number and the
 *  street are split; otherwise the whole text is the street. */
export function splitOdooStreet(street: string): { buildingNumber: string | null; street: string | null } {
  const text = street.trim()
  if (text === '') return { buildingNumber: null, street: null }
  const match = /^(\d{4})\s+(\S.*)$/.exec(text)
  return match ? { buildingNumber: match[1] ?? null, street: match[2] ?? null } : { buildingNumber: null, street: text }
}

/** Odoo's language cell (`Arabic / الواجهة العربية`, `ar_001`, `English (US)`,
 *  `en_US`) → the partner's two languages, `null` for anything else. */
export function odooLanguage(raw: string): 'ar' | 'en' | null {
  const text = raw.trim().toLowerCase()
  if (text === '') return null
  if (/^ar([_\-\s(/]|$)/.test(text) || text.startsWith('arabic') || hasArabicScript(text)) return 'ar'
  if (/^en([_\-\s(/]|$)/.test(text) || text.startsWith('english')) return 'en'
  return null
}

/** An IBAN cell → a Saudi IBAN in the shape F1-05 stores, or `null` when it is
 *  not one or its check digits fail. Checked by shape and checksum only. */
export function odooIban(raw: string): string | null {
  const iban = raw.replace(/\s/g, '').toUpperCase()
  return /^SA\d{2}[0-9A-Z]{20}$/.test(iban) && ibanChecksumValid(iban) ? iban : null
}

/* ─────────────────────────────────────────────────────────────── result */

export const odooImportResult = z.object({
  entity: z.enum(ODOO_IMPORT_ENTITIES),
  dryRun: z.boolean(),
  /** P0-1 (O1): whether the server will commit a real run right now. Renames
   *  of existing rows are gated behind `applyRenames` and the type checks run
   *  against the tenant's own chart, but committing stays behind the
   *  operational switch `ODOO_IMPORT_ENABLED` until the owner turns it on; a
   *  dry run reports this so the screen can say so before Import is clicked. */
  commitAvailable: z.boolean(),
  /** Data rows read from the file. */
  rows: z.number().int().min(0),
  /** New accounts (or contacts) that are not archived. */
  created: z.number().int().min(0),
  /** New account groups (accounts import only). */
  groupsCreated: z.number().int().min(0),
  /** Existing rows the file changed. */
  updated: z.number().int().min(0),
  /** Existing rows the file matched and left exactly as they were. */
  unchanged: z.number().int().min(0),
  /** Rows not imported (a repeated code, a code another account holds). */
  skipped: z.number().int().min(0),
  /** Accounts imported as archived (`zzzz`). */
  archived: z.number().int().min(0),
  /** How many rows had each Odoo type (`view` for a group), accounts import only. */
  typeCounts: z.array(z.object({ type: z.string(), count: z.number().int().min(0) })),
  findings: z.array(odooImportFinding),
  errors: z.array(z.object({ line: z.number().int(), column: z.string().nullable(), message: z.string() })),
})
export type OdooImportResult = z.infer<typeof odooImportResult>

/** The tie-out the screen shows: every row of the file is in exactly one of
 *  these buckets, so they add up to `rows`. */
export function odooTieOut(result: Pick<OdooImportResult, 'rows' | 'created' | 'groupsCreated' | 'updated' | 'unchanged' | 'skipped' | 'archived'>): {
  accounted: number
  balanced: boolean
} {
  const accounted = result.created + result.groupsCreated + result.updated + result.unchanged + result.skipped + result.archived
  return { accounted, balanced: accounted === result.rows }
}
