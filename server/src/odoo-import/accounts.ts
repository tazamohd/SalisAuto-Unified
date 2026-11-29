/** The `odoo-accounts` import (finance F1-08, G2): Odoo's chart-of-accounts
 *  CSV export → `chart_of_accounts` and `account_groups`.
 *
 *  The file is judged first (headers, every row, the findings a dry run
 *  reports), a plan of inserts and updates is made in memory against what the
 *  organization already has, and only a real run without row errors writes it,
 *  in the caller's one transaction. Nothing is ever deleted.
 *
 *  **Matching.** A row finds the record of an earlier run by its external id
 *  (`odoo_external_ids`, then the record's own `odoo_external_id` column, so an
 *  id written before this table existed is seen), else by `code`. A match is
 *  updated — and only if something differs, so a second run of the same file
 *  changes no row, not even `updated_at`. A new row is inserted.
 *
 *  **What an update never does.** It does not rename or re-class an account the
 *  ledger has used (the F1-01 lock: journal lines, or a live budget naming the
 *  code); the row is updated without them and the dry run says so (`keep`). It
 *  does not un-archive or archive an existing account, move it to another group
 *  or touch the role mapping of F1-03.
 *
 *  **Renames are opt-in (audit O1).** A file whose names differ from an
 *  existing group's or account's never renames it silently: every such row gets
 *  a `group_renamed`/`account_renamed` finding, and a real run keeps the
 *  existing name, Arabic name, code and type — while still linking the Odoo
 *  external id so later runs match — unless the request carries
 *  `applyRenames: true`. New rows are unaffected.
 *
 *  **The code↔type check is the tenant's (audit O3).** When the organization
 *  already has a chart, a row's type is judged against what *its own* group
 *  ranges hold (`deriveTenantCodeClasses`), not against Odoo's generic digit
 *  conventions — a Saudi chart with equity under 2 and expenses under 3 is not
 *  66 false warnings. The generic digit map judges only a first import into an
 *  empty chart.
 *
 *  **Account groups.** An Odoo ≤ 12 `View` row becomes a group whose prefix
 *  range is its own code, nested under the narrowest group whose range covers
 *  it. Groups are written before accounts so an account lands in the group the
 *  file just made.
 *
 *  **Arabic names.** `name_ar` is filled only from what exists: an Arabic-only
 *  name in the file, or the Saudi template's Arabic name for the same code. It
 *  is never transliterated and never invented; an account with neither keeps
 *  only its English name.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  ACCOUNT_TYPES,
  ODOO_ACCOUNT_COLUMNS,
  accountClassOf,
  classifyOdooAccountRow,
  deriveTenantCodeClasses,
  isArabicOnly,
  makeOdooFinding,
  narrowestCoveringGroup,
  parseOdooAccountRow,
  type AccountType,
  type OdooAccountRow,
  type OdooFindingDraft,
  type OdooImportFinding,
  type OdooImportResult,
  type ImportRowError,
} from '@salis/contract'
import { SA_GARAGE_ACCOUNTS } from '../accounting/templates/sa-garage'
import { accountGroups, budgets, chartOfAccounts, journalLines } from '../db/schema'
import { env } from '../env'
import type { Principal, Tx } from '../db/tenant'
import { auditImported, ensureExternalId, loadExternalIds, readOdooFile, type RequestMeta } from './common'

type AccountRecord = typeof chartOfAccounts.$inferSelect
type GroupRecord = typeof accountGroups.$inferSelect

interface GroupRef {
  id: string
  codePrefixStart: string
  codePrefixEnd: string
}

type Bucket = 'skipped' | 'groupCreated' | 'created' | 'archived' | 'updated' | 'unchanged'

interface Planned {
  row: OdooAccountRow
  bucket: Bucket
  findings: OdooFindingDraft[]
  /** Written on a real run. */
  write:
    | { kind: 'insert-group'; id: string; values: Record<string, unknown> }
    | { kind: 'update-group'; id: string; before: GroupRecord; patch: Record<string, unknown> }
    | { kind: 'insert-account'; id: string; values: Record<string, unknown> }
    | { kind: 'update-account'; id: string; before: AccountRecord; patch: Record<string, unknown>; lockRecheck: boolean }
    | null
  /** The record this row's external id belongs to, when the row carries one. */
  externalFor: string | null
}

const TEMPLATE_AR = new Map(SA_GARAGE_ACCOUNTS.map((a) => [a.code, a.nameAr]))

const TYPE_ORDER: string[] = [...ACCOUNT_TYPES.map((t) => t.value), 'view']

/** Which of the two names a file's `Account Name` fills, given what exists. */
function namesFor(
  fileName: string,
  existing: { name: string; nameAr: string | null } | null,
  templateAr: string | undefined,
): { name: string; nameAr: string | null } {
  const arabic = isArabicOnly(fileName)
  if (!existing) return { name: fileName, nameAr: arabic ? fileName : (templateAr ?? null) }
  return arabic ? { name: existing.name, nameAr: fileName } : { name: fileName, nameAr: existing.nameAr }
}

const differs = (patch: Record<string, unknown>, before: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(patch).filter(([key, value]) => (before[key] ?? null) !== (value ?? null)))

/* ── renames of existing rows (audit O1) ─────────────────────────────────────
 * The fields whose overwrite is a *rename* — never applied silently. */
const GROUP_RENAME_FIELDS = ['name', 'nameAr'] as const
const ACCOUNT_RENAME_FIELDS = ['name', 'nameAr', 'code', 'accountType'] as const
type RenameField = (typeof ACCOUNT_RENAME_FIELDS)[number]

const RENAME_FIELD_LABELS: Readonly<Record<RenameField, { en: string; ar: string }>> = {
  name: { en: 'name', ar: 'الاسم' },
  nameAr: { en: 'Arabic name', ar: 'الاسم بالعربية' },
  code: { en: 'code', ar: 'الرمز' },
  accountType: { en: 'type', ar: 'النوع' },
}

const renameValue = (field: RenameField, value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—'
  if (field === 'accountType') {
    const type = ACCOUNT_TYPES.find((t) => t.value === value)
    return type ? `${type.en} / ${type.ar}` : String(value)
  }
  return String(value)
}

/** The finding a rename of an existing group or account gets: current →
 *  incoming per field, with what the run did (kept them, or applied them). */
function renameFinding(
  kind: 'group_renamed' | 'account_renamed',
  before: Record<string, unknown>,
  patch: Record<string, unknown>,
  fields: readonly RenameField[],
  applied: boolean,
): OdooFindingDraft {
  const en = fields.map((f) => `${RENAME_FIELD_LABELS[f].en} "${renameValue(f, before[f])}" → "${renameValue(f, patch[f])}"`).join(', ')
  const ar = fields.map((f) => `${RENAME_FIELD_LABELS[f].ar}: «${renameValue(f, before[f])}» ← «${renameValue(f, patch[f])}»`).join('؛ ')
  const what = kind === 'group_renamed' ? { en: 'group', ar: 'مجموعة' } : { en: 'account', ar: 'حساب' }
  return {
    kind,
    action: 'review',
    message: applied
      ? {
          en: `An existing ${what.en} is renamed by the file: ${en}.`,
          ar: `يعيد الملف تسمية ${what.ar} موجودة لدينا: ${ar}.`,
        }
      : {
          en: `The file renames an existing ${what.en} (${en}); the current values are kept. Import with "Apply renames" to accept the file's.`,
          ar: `يعيد الملف تسمية ${what.ar} موجودة لدينا (${ar})؛ تبقى القيم الحالية. أعد الاستيراد مع «تطبيق إعادة التسمية» لقبول قيم الملف.`,
        },
  }
}

/** Reports the rename (if any) among `fields` and, unless `applyRenames`,
 *  strips those fields from the patch so the existing row keeps them. The
 *  external-id link and every non-rename field still apply. */
function gateRenames(
  kind: 'group_renamed' | 'account_renamed',
  before: Record<string, unknown>,
  patch: Record<string, unknown>,
  fields: readonly RenameField[],
  applyRenames: boolean,
): OdooFindingDraft | null {
  const renamed = fields.filter((f) => f in patch)
  if (renamed.length === 0) return null
  const draft = renameFinding(kind, before, patch, renamed, applyRenames)
  if (!applyRenames) for (const f of renamed) delete patch[f]
  return draft
}

export async function importOdooAccounts(
  tx: Tx,
  principal: Principal,
  meta: RequestMeta,
  csv: string,
  dryRun: boolean,
  options: { applyRenames?: boolean } = {},
): Promise<OdooImportResult> {
  const orgId = principal.orgId
  const applyRenames = options.applyRenames === true
  const file = readOdooFile(csv, ODOO_ACCOUNT_COLUMNS)

  const errors: ImportRowError[] = []
  const rows: OdooAccountRow[] = []
  file.rows.forEach((cells, index) => {
    const line = file.lines[index] ?? index + 2
    const parsed = parseOdooAccountRow(file.canonical, cells, line)
    if (parsed.row) rows.push(parsed.row)
    else errors.push(...parsed.errors)
  })

  /* Two real runs of one organization's chart must not both plan inserts for
   * the same codes: the second waits here and then plans against the first. */
  if (!dryRun) await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'odoo-import:accounts:' + orgId}, 0))`)

  /* ── what the organization has ── */
  const accounts = await tx.select().from(chartOfAccounts).where(eq(chartOfAccounts.orgId, orgId))
  const groups = await tx
    .select()
    .from(accountGroups)
    .where(and(eq(accountGroups.orgId, orgId), isNull(accountGroups.deletedAt)))
  const accountIds = await loadExternalIds(tx, orgId, 'account.account')
  const groupIds = await loadExternalIds(tx, orgId, 'account.group')

  const accountById = new Map(accounts.map((a) => [a.id, a]))
  const accountByCode = new Map(accounts.map((a) => [a.code, a]))
  const accountByColumn = new Map(accounts.filter((a) => a.odooExternalId).map((a) => [a.odooExternalId as string, a]))
  const groupById = new Map(groups.map((g) => [g.id, g]))
  accountIds.isLive = (id) => accountById.get(id)?.deletedAt === null
  groupIds.isLive = (id) => groupById.has(id)
  const groupByColumn = new Map(groups.filter((g) => g.odooExternalId).map((g) => [g.odooExternalId as string, g]))
  const liveGroups: GroupRef[] = groups.map((g) => ({
    id: g.id,
    codePrefixStart: g.codePrefixStart,
    codePrefixEnd: g.codePrefixEnd,
  }))

  const fileGroupRanges = rows.filter((r) => r.kind === 'group').map((r) => ({ codePrefixStart: r.code, codePrefixEnd: r.code }))

  /* Audit O3: when this organization already has a chart, a row's type is
   * judged against what the tenant's own group ranges hold, not against Odoo's
   * generic digit conventions. Only an empty chart falls back to the digit map
   * (expectedClasses stays undefined). */
  const liveAccounts = accounts.filter((a) => a.deletedAt === null)
  const expectedClasses =
    liveGroups.length > 0 && liveAccounts.length > 0
      ? deriveTenantCodeClasses(
          liveGroups,
          liveAccounts.map((a) => ({ code: a.code, accountType: a.accountType as AccountType })),
        )
      : undefined

  /* ── which matched accounts are locked: journal lines, or a live budget ── */
  const matchedIds = new Set<string>()
  for (const row of rows) {
    if (row.kind !== 'account') continue
    const hit = (row.externalId && (accountIds.byXml.get(row.externalId) ?? accountByColumn.get(row.externalId)?.id)) || accountByCode.get(row.code)?.id
    if (hit) matchedIds.add(typeof hit === 'string' ? hit : String(hit))
  }
  const locked = new Set<string>()
  if (matchedIds.size > 0) {
    const ids = [...matchedIds]
    const withLines = await tx.selectDistinct({ id: journalLines.accountId }).from(journalLines).where(and(eq(journalLines.orgId, orgId), inArray(journalLines.accountId, ids)))
    for (const r of withLines) locked.add(r.id)
    const withBudget = await tx
      .selectDistinct({ id: budgets.accountId })
      .from(budgets)
      .where(and(eq(budgets.orgId, orgId), inArray(budgets.accountId, ids), isNull(budgets.deletedAt)))
    for (const r of withBudget) locked.add(r.id)
  }

  /* ── the plan ── */
  const firstLineOfCode = new Map<string, number>()
  const claimedAccounts = new Set<string>()
  const seenExternal = new Map<string, number>()
  const claimedGroups = new Set<string>()
  const planned: Planned[] = []
  const plannedGroups: GroupRef[] = []

  const sorted = [...rows].sort((a, b) => {
    const ga = a.kind === 'group' ? 0 : 1
    const gb = b.kind === 'group' ? 0 : 1
    if (ga !== gb) return ga - gb
    return ga === 0 ? a.code.length - b.code.length || a.line - b.line : a.line - b.line
  })

  /* A code repeated in the file: the first row, in file order, keeps it. */
  for (const row of [...rows].sort((a, b) => a.line - b.line)) {
    if (!firstLineOfCode.has(row.code)) firstLineOfCode.set(row.code, row.line)
  }

  const coverageGroups = () => [...liveGroups, ...plannedGroups]

  for (const row of sorted) {
    const first = firstLineOfCode.get(row.code)
    const duplicateOf = first !== undefined && first !== row.line ? first : undefined
    if (duplicateOf !== undefined) {
      planned.push({
        row,
        bucket: 'skipped',
        findings: classifyOdooAccountRow(row, { groups: [], firstLine: duplicateOf }),
        write: null,
        externalFor: null,
      })
      continue
    }

    if (row.externalId) {
      const key = `${row.kind}:${row.externalId}`
      const firstOfId = seenExternal.get(key)
      if (firstOfId !== undefined) {
        planned.push({
          row,
          bucket: 'skipped',
          findings: [
            {
              kind: 'duplicate',
              action: 'skip',
              message: {
                en: `The Odoo id ${row.externalId} already appears on line ${firstOfId}; this row is skipped.`,
                ar: `معرّف أودو ${row.externalId} ورد في السطر ${firstOfId}؛ يُتخطى هذا الصف.`,
              },
            },
          ],
          write: null,
          externalFor: null,
        })
        continue
      }
      seenExternal.set(key, row.line)
    }

    if (row.kind === 'group') {
      const match =
        (row.externalId && (groupById.get(groupIds.byXml.get(row.externalId) ?? '') ?? groupByColumn.get(row.externalId))) ||
        groups.find((g) => g.codePrefixStart === row.code && g.codePrefixEnd === row.code) ||
        null
      const findings = classifyOdooAccountRow(row, { groups: [...fileGroupRanges, ...liveGroups], expectedClasses })
      if (match && !claimedGroups.has(match.id)) {
        claimedGroups.add(match.id)
        const names = namesFor(row.name, match, undefined)
        const patch = differs(
          { name: names.name, nameAr: names.nameAr, odooExternalId: row.externalId ?? match.odooExternalId },
          match as unknown as Record<string, unknown>,
        )
        /* Audit O1: a name the file would overwrite on a group that already
         * exists is reported, and applied only when the run opted in. */
        const rename = gateRenames('group_renamed', match as unknown as Record<string, unknown>, patch, GROUP_RENAME_FIELDS, applyRenames)
        if (rename) findings.push(rename)
        if (match.codePrefixStart !== row.code || match.codePrefixEnd !== row.code) {
          findings.push({
            kind: 'code_locked',
            action: 'keep',
            message: {
              en: `The group keeps its range ${match.codePrefixStart}–${match.codePrefixEnd}; the file's code ${row.code} is not applied.`,
              ar: `تبقى المجموعة بنطاقها ${match.codePrefixStart}–${match.codePrefixEnd} ولا يُطبَّق رمز الملف ${row.code}.`,
            },
          })
        }
        const changed = Object.keys(patch).length > 0
        planned.push({
          row,
          bucket: changed ? 'updated' : 'unchanged',
          findings,
          write: changed ? { kind: 'update-group', id: match.id, before: match, patch } : null,
          externalFor: row.externalId ? match.id : null,
        })
        continue
      }
      if (match) {
        planned.push({
          row,
          bucket: 'skipped',
          findings: [
            ...findings,
            {
              kind: 'code_taken',
              action: 'skip',
              message: {
                en: `The group for code ${row.code} was already matched by an earlier row.`,
                ar: `سبق مطابقة مجموعة الرمز ${row.code} بصف سابق.`,
              },
            },
          ],
          write: null,
          externalFor: null,
        })
        continue
      }
      const parent = narrowestCoveringGroup(
        coverageGroups().filter((g) => !(g.codePrefixStart === row.code && g.codePrefixEnd === row.code)),
        row.code,
      )
      const names = namesFor(row.name, null, undefined)
      const id = ulid()
      plannedGroups.push({ id, codePrefixStart: row.code, codePrefixEnd: row.code })
      planned.push({
        row,
        bucket: 'groupCreated',
        findings,
        write: {
          kind: 'insert-group',
          id,
          values: {
            codePrefixStart: row.code,
            codePrefixEnd: row.code,
            name: names.name,
            nameAr: names.nameAr,
            parentId: parent?.id ?? null,
            odooExternalId: row.externalId,
          },
        },
        externalFor: row.externalId ? id : null,
      })
      continue
    }

    /* ── an account ── */
    const byExternal = row.externalId ? (accountById.get(accountIds.byXml.get(row.externalId) ?? '') ?? accountByColumn.get(row.externalId)) : undefined
    const byCode = accountByCode.get(row.code)
    const match = byExternal ?? byCode ?? null
    const context = { groups: [...fileGroupRanges, ...coverageGroups()], expectedClasses }

    if (match && (match.deletedAt || claimedAccounts.has(match.id))) {
      planned.push({
        row,
        bucket: 'skipped',
        findings: [
          ...classifyOdooAccountRow(row, { ...context }),
          {
            kind: 'code_taken',
            action: 'skip',
            message: match.deletedAt
              ? { en: `Code ${row.code} belongs to a deleted account; the row is skipped.`, ar: `الرمز ${row.code} لحساب محذوف؛ يُتخطى الصف.` }
              : { en: `The account for code ${row.code} was already matched by an earlier row.`, ar: `سبق مطابقة حساب الرمز ${row.code} بصف سابق.` },
          },
        ],
        write: null,
        externalFor: null,
      })
      continue
    }

    if (!match) {
      const archive = /zzzz/i.test(row.name)
      const names = namesFor(row.name, null, TEMPLATE_AR.get(row.code))
      const id = ulid()
      planned.push({
        row,
        bucket: archive ? 'archived' : 'created',
        findings: classifyOdooAccountRow(row, context),
        write: {
          kind: 'insert-account',
          id,
          values: {
            code: row.code,
            name: names.name,
            nameAr: names.nameAr,
            accountType: row.accountType,
            reconcile: row.reconcile ?? false,
            currency: row.currency ?? null,
            deprecated: archive,
            groupId: narrowestCoveringGroup(coverageGroups(), row.code)?.id ?? null,
            odooExternalId: row.externalId,
          },
        },
        externalFor: row.externalId ? id : null,
      })
      continue
    }

    /* Matched by code, but the account already carries another Odoo id: it is
     * another Odoo database's account (a second company's chart), and the
     * file does not get to take its mapping. */
    const ownId = accountIds.byRecord.get(match.id) ?? match.odooExternalId
    if (row.externalId && ownId && ownId !== row.externalId) {
      planned.push({
        row,
        bucket: 'skipped',
        findings: [
          ...classifyOdooAccountRow(row, { ...context }),
          {
            kind: 'code_taken',
            action: 'skip',
            message: {
              en: `Code ${row.code} already belongs to the account Odoo knows as ${ownId}; this row (${row.externalId}) is skipped.`,
              ar: `الرمز ${row.code} لحساب يعرفه أودو بالمعرّف ${ownId}؛ يُتخطى هذا الصف (${row.externalId}).`,
            },
          },
        ],
        write: null,
        externalFor: null,
      })
      continue
    }
    claimedAccounts.add(match.id)
    const isLocked = locked.has(match.id)
    const held = match.groupId ? groupById.get(match.groupId) : undefined
    const drafts = classifyOdooAccountRow(row, {
      ...context,
      existing: {
        code: match.code,
        accountType: match.accountType as AccountType,
        group: held ? { codePrefixStart: held.codePrefixStart, codePrefixEnd: held.codePrefixEnd } : null,
        locked: isLocked,
      },
    }).map((draft): OdooFindingDraft =>
      draft.kind === 'archive_candidate'
        ? {
            kind: 'archive_candidate',
            action: 'review',
            message: {
              en: `"${row.name}" is one of Odoo's unused default accounts; the account already exists here and is left as it is.`,
              ar: `«${row.name}» من حسابات أودو الافتراضية غير المستخدمة؛ الحساب موجود هنا ويُترك كما هو.`,
            },
          }
        : draft,
    )

    let code = row.code
    if (match.code !== row.code) {
      const holder = accountByCode.get(row.code)
      if (holder && holder.id !== match.id) {
        planned.push({
          row,
          bucket: 'skipped',
          findings: [
            ...drafts,
            {
              kind: 'code_taken',
              action: 'skip',
              message: {
                en: `Code ${row.code} belongs to another account; this row is skipped.`,
                ar: `الرمز ${row.code} لحساب آخر؛ يُتخطى هذا الصف.`,
              },
            },
          ],
          write: null,
          externalFor: null,
        })
        continue
      }
      if (isLocked) code = match.code
    }
    const classChange = row.accountType !== null && accountClassOf(row.accountType) !== accountClassOf(match.accountType as AccountType)
    const accountType = isLocked && classChange ? match.accountType : (row.accountType ?? match.accountType)
    const names = namesFor(row.name, match, undefined)
    const patch = differs(
      {
        code,
        name: names.name,
        nameAr: names.nameAr,
        accountType,
        /* An empty cell or an absent column states nothing: the account keeps
         * what it has rather than being reset by a thinner file. */
        reconcile: row.reconcile ?? match.reconcile,
        currency: row.currency === undefined ? match.currency : row.currency,
        odooExternalId: row.externalId ?? match.odooExternalId,
      },
      match as unknown as Record<string, unknown>,
    )
    /* Audit O1: a name, Arabic name, code or type the file would overwrite on
     * an account that already exists is reported, and applied only when the
     * run opted in. The external-id link and the other fields still apply. */
    const rename = gateRenames('account_renamed', match as unknown as Record<string, unknown>, patch, ACCOUNT_RENAME_FIELDS, applyRenames)
    if (rename) drafts.push(rename)
    const changed = Object.keys(patch).length > 0
    planned.push({
      row,
      bucket: changed ? 'updated' : 'unchanged',
      findings: drafts,
      write: changed
        ? { kind: 'update-account', id: match.id, before: match, patch, lockRecheck: 'code' in patch || 'accountType' in patch }
        : null,
      externalFor: row.externalId ? match.id : null,
    })
  }

  /* ── the result ── */
  const count = (bucket: Bucket) => planned.filter((p) => p.bucket === bucket).length
  const typeCounts = new Map<string, number>()
  for (const row of rows) {
    const key = row.kind === 'group' ? 'view' : (row.accountType ?? 'view')
    typeCounts.set(key, (typeCounts.get(key) ?? 0) + 1)
  }
  const findings: OdooImportFinding[] = planned
    .flatMap((p) => p.findings.map((draft) => makeOdooFinding(p.row.line, p.row.code, draft)))
    .sort((a, b) => a.line - b.line)
  errors.sort((a, b) => a.line - b.line)

  const result: OdooImportResult = {
    entity: 'odoo-accounts',
    dryRun,
    commitAvailable: env().ODOO_IMPORT_ENABLED,
    rows: file.rows.length,
    created: count('created'),
    groupsCreated: count('groupCreated'),
    updated: count('updated'),
    unchanged: count('unchanged'),
    skipped: count('skipped'),
    archived: count('archived'),
    typeCounts: [...typeCounts.entries()]
      .sort((a, b) => TYPE_ORDER.indexOf(a[0]) - TYPE_ORDER.indexOf(b[0]))
      .map(([type, n]) => ({ type, count: n })),
    findings,
    errors,
  }
  if (dryRun || errors.length > 0) return result

  /* ── a real run, in the caller's transaction: groups first (the plan is
   *    already ordered that way), then accounts in file order ── */
  for (const item of planned) {
    const write = item.write
    if (write?.kind === 'insert-group') {
      await tx.insert(accountGroups).values({
        id: write.id,
        orgId,
        branchId: null,
        ...write.values,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as never)
      await auditImported(tx, principal, meta, 'create', 'account_group', write.id, null, write.values)
    } else if (write?.kind === 'update-group') {
      await tx
        .update(accountGroups)
        .set({ ...write.patch, updatedBy: principal.userId, updatedAt: new Date() } as never)
        .where(and(eq(accountGroups.orgId, orgId), eq(accountGroups.id, write.id)))
      await auditImported(tx, principal, meta, 'update', 'account_group', write.id, write.before, write.patch)
    } else if (write?.kind === 'insert-account') {
      await tx.insert(chartOfAccounts).values({
        id: write.id,
        orgId,
        branchId: null,
        ...write.values,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as never)
      await auditImported(tx, principal, meta, 'create', 'account', write.id, null, write.values)
    } else if (write?.kind === 'update-account') {
      if (write.lockRecheck) await assertStillUnused(tx, orgId, write.id, write.patch)
      if (Object.keys(write.patch).length > 0) {
        await tx
          .update(chartOfAccounts)
          .set({ ...write.patch, updatedBy: principal.userId, updatedAt: new Date() } as never)
          .where(and(eq(chartOfAccounts.orgId, orgId), eq(chartOfAccounts.id, write.id)))
        await auditImported(tx, principal, meta, 'update', 'account', write.id, write.before, write.patch)
      }
    }
    if (item.externalFor && item.row.externalId) {
      await ensureExternalId(
        tx,
        principal,
        item.row.kind === 'group' ? groupIds : accountIds,
        item.row.kind === 'group' ? 'account.group' : 'account.account',
        item.row.externalId,
        item.externalFor,
      )
    }
  }
  return result
}

/** Takes the row lock `postJournalEntry` holds while it posts to an account and
 *  checks again that nothing posted to it since the plan was made — the plan
 *  said "unlocked", and a code or class change must not race a first posting
 *  (the F1-01 rule, enforced there by `coa-writers.ts`). */
async function assertStillUnused(tx: Tx, orgId: string, accountId: string, patch: Record<string, unknown>): Promise<void> {
  await tx
    .select({ id: chartOfAccounts.id })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.orgId, orgId), eq(chartOfAccounts.id, accountId)))
    .for('update')
  const [line] = await tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .where(and(eq(journalLines.orgId, orgId), eq(journalLines.accountId, accountId)))
    .limit(1)
  const [budget] = await tx
    .select({ id: budgets.id })
    .from(budgets)
    .where(and(eq(budgets.orgId, orgId), eq(budgets.accountId, accountId), isNull(budgets.deletedAt)))
    .limit(1)
  if (line || budget) {
    delete patch.code
    delete patch.accountType
  }
}
