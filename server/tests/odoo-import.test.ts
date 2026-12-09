/** `POST /data-import/odoo-accounts` and `odoo-partners` (finance F1-08) — the
 *  Odoo importer on the real database.
 *
 *  What is pinned: the 186-row chart fixture (133 accounts, 48 groups, 5
 *  archived) imports once and a second run changes nothing, not even
 *  `updated_at`; every record carries its Odoo id in `odoo_external_ids` and on
 *  its own row; the dry-run findings each carry an action; an account the
 *  ledger or a budget uses keeps its code; a contact is matched by external id,
 *  then VAT, then name and phone, and never duplicated; the index is
 *  tenant-isolated; and who may check a file and who may commit it.
 *
 *  Every organization here is new, so the chart and groups under test are the
 *  file's own and not the Saudi template's. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { OdooImportResult, RoleId } from '@salis/contract'
import { env, setEnv } from '../src/env'
import { withAuthPlane } from '../src/auth/context'
import { seedPaymentTerms } from '../src/accounting/templates/seed-finance-setup'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { startHarness, type Harness } from './harness'

let harness: Harness
const CHART = readFileSync(join(__dirname, 'fixtures', 'odoo-chart-186.csv'), 'utf8')
const CONTACTS = readFileSync(join(__dirname, 'fixtures', 'odoo-contacts-20.csv'), 'utf8')
const ACTOR = '01S09RACTOR0000000000000AA'

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** A new organization with one main branch, no books, and the six template payment terms. */
async function freshOrg(): Promise<{ orgId: string; branchId: string }> {
  const orgId = ulid()
  const branchId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status)
      values (${orgId}, ${'Odoo import ' + orgId}, ${`odoo-${orgId.toLowerCase()}`}, 'garage', 'starter', 'active')`)
    await tx.execute(sql`insert into branches (id, org_id, branch_id, name, is_main)
      values (${branchId}, ${orgId}, ${branchId}, 'Main', true)`)
  })
  await withTenant(harness.handle.db, systemPrincipal(orgId, ACTOR), (tx) => seedPaymentTerms(tx, { orgId, userId: null }))
  return { orgId, branchId }
}

type Org = Awaited<ReturnType<typeof freshOrg>>

async function odoo(
  org: Org,
  entity: 'odoo-accounts' | 'odoo-partners',
  csv: string,
  opts: { role?: RoleId; dryRun?: boolean; applyRenames?: boolean } = {},
) {
  const bearer = await harness.token(opts.role ?? 'owner', { orgId: org.orgId, branchId: org.branchId })
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/data-import/${entity}?dryRun=${opts.dryRun === false ? 'false' : 'true'}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: { csv, ...(opts.applyRenames === undefined ? {} : { applyRenames: opts.applyRenames }) },
  })
}

/** A real run as the owner (`admin:c`). `applyRenames` opts in to the file's
 *  renames of existing rows (audit O1); without it they are kept and reported. */
async function run(
  org: Org,
  entity: 'odoo-accounts' | 'odoo-partners',
  csv: string,
  opts: { applyRenames?: boolean } = {},
): Promise<OdooImportResult> {
  const res = await odoo(org, entity, csv, { dryRun: false, ...opts })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as OdooImportResult
}

/* P0-1 (O1): the suite's real runs need the flag the production default
 * refuses. The one describe that proves the refusal sets the flag off itself;
 * everything else runs with it on, and afterAll puts the default back. */
beforeEach(() => {
  setEnv({ ...env(), ODOO_IMPORT_ENABLED: true })
})
afterAll(() => {
  setEnv({ ...env(), ODOO_IMPORT_ENABLED: false })
})

describe('ODOO_IMPORT_ENABLED (P0-1): a real run is refused until it is set', () => {
  let org: Org

  beforeAll(async () => {
    org = await freshOrg()
  })

  it('the default (off) refuses the owner a real run, with the message in both languages', async () => {
    setEnv({ ...env(), ODOO_IMPORT_ENABLED: false })
    const res = await odoo(org, 'odoo-accounts', CHART.split('\n').slice(0, 3).join('\n') + '\n', { dryRun: false })
    expect(res.statusCode).toBe(403)
    const body = res.json() as { error: { message: string; messages?: { en: string; ar: string } } }
    expect(body.error.message).toBe('Import is temporarily disabled while we improve it.')
    expect(body.error.messages?.ar).toBe('الاستيراد معطّل مؤقتًا أثناء تحسينه.')
  })

  it('the dry run stays open with the flag off, and says the commit is not available', async () => {
    setEnv({ ...env(), ODOO_IMPORT_ENABLED: false })
    const res = await odoo(org, 'odoo-accounts', CHART, { dryRun: true })
    expect(res.statusCode, res.body).toBe(200)
    const result = res.json() as OdooImportResult
    expect(result.commitAvailable).toBe(false)
    expect(result.dryRun).toBe(true)
  })

  it('with the flag on, a dry run reports the commit as available', async () => {
    const res = await odoo(org, 'odoo-accounts', CHART, { dryRun: true })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as OdooImportResult).commitAvailable).toBe(true)
  })
})

async function check(org: Org, entity: 'odoo-accounts' | 'odoo-partners', csv: string): Promise<OdooImportResult> {
  const res = await odoo(org, entity, csv, { dryRun: true })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as OdooImportResult
}

function inOrg<T>(org: Org, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(org.orgId, ACTOR), fn)
}

async function rows<T>(org: Org, statement: ReturnType<typeof sql>): Promise<T[]> {
  return inOrg(org, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

const counts = (r: OdooImportResult) => ({
  rows: r.rows,
  created: r.created,
  groupsCreated: r.groupsCreated,
  updated: r.updated,
  unchanged: r.unchanged,
  skipped: r.skipped,
  archived: r.archived,
})

describe('the 186-row chart (Odoo 17, Saudi localisation layout)', () => {
  let org: Org

  beforeAll(async () => {
    org = await freshOrg()
  })

  it('a dry run reports 133 accounts, 48 groups and 5 archive candidates, and writes nothing', async () => {
    const result = await check(org, 'odoo-accounts', CHART)
    expect(counts(result)).toEqual({ rows: 186, created: 133, groupsCreated: 48, updated: 0, unchanged: 0, skipped: 0, archived: 5 })
    expect(result.errors).toEqual([])
    const archive = result.findings.filter((f) => f.kind === 'archive_candidate')
    expect(archive).toHaveLength(5)
    expect(archive.every((f) => f.action === 'archive' && f.message.ar !== '')).toBe(true)
    expect(archive.map((f) => f.ref).sort()).toEqual(['102991', '112993', '121992', '202994', '611995'])
    expect(result.findings).toHaveLength(5)
    expect(result.typeCounts.find((t) => t.type === 'view')?.count).toBe(48)
    expect(result.typeCounts.reduce((sum, t) => sum + t.count, 0)).toBe(186)

    const [{ n }] = await rows<{ n: number }>(org, sql`select count(*)::int as n from chart_of_accounts where org_id = ${org.orgId}`)
    expect(n).toBe(0)
  })

  it('the real run imports 133 accounts and 48 groups and archives 5, each with its Odoo id on the row and in the index', async () => {
    const result = await run(org, 'odoo-accounts', CHART)
    expect(counts(result)).toEqual({ rows: 186, created: 133, groupsCreated: 48, updated: 0, unchanged: 0, skipped: 0, archived: 5 })

    const [accounts] = await rows<{ total: number; archived: number; with_id: number; grouped: number }>(
      org,
      sql`select count(*)::int as total, count(*) filter (where deprecated)::int as archived,
                 count(odoo_external_id)::int as with_id, count(group_id)::int as grouped
          from chart_of_accounts where org_id = ${org.orgId}`,
    )
    expect(accounts).toEqual({ total: 138, archived: 5, with_id: 138, grouped: 138 })
    const [groups] = await rows<{ total: number; with_id: number; nested: number }>(
      org,
      sql`select count(*)::int as total, count(odoo_external_id)::int as with_id, count(parent_id)::int as nested
          from account_groups where org_id = ${org.orgId}`,
    )
    expect(groups).toEqual({ total: 48, with_id: 48, nested: 42 })

    const index = await rows<{ model: string; n: number }>(
      org,
      sql`select model, count(*)::int as n from odoo_external_ids where org_id = ${org.orgId} group by model order by model`,
    )
    expect(index).toEqual([
      { model: 'account.account', n: 138 },
      { model: 'account.group', n: 48 },
    ])
    const [mismatch] = await rows<{ n: number }>(
      org,
      sql`select count(*)::int as n from chart_of_accounts c
          join odoo_external_ids x on x.org_id = c.org_id and x.salis_table = 'chart_of_accounts' and x.salis_id = c.id
          where c.org_id = ${org.orgId} and x.odoo_xml_id <> c.odoo_external_id`,
    )
    expect(mismatch?.n).toBe(0)
  })

  it('maps display types to Odoo’s technical types, nests groups, and fills no Arabic name it was not given', async () => {
    const [cash] = await rows<{ account_type: string; type: string; reconcile: boolean; name_ar: string | null; group_code: string }>(
      org,
      sql`select c.account_type, c.type, c.reconcile, c.name_ar, g.code_prefix_start as group_code
          from chart_of_accounts c join account_groups g on g.id = c.group_id
          where c.org_id = ${org.orgId} and c.code = '101001'`,
    )
    expect(cash).toEqual({ account_type: 'asset_cash', type: 'Assets', reconcile: false, name_ar: null, group_code: '101' })
    const [receivable] = await rows<{ account_type: string; reconcile: boolean }>(
      org,
      sql`select account_type, reconcile from chart_of_accounts where org_id = ${org.orgId} and code = '111001'`,
    )
    expect(receivable).toEqual({ account_type: 'asset_receivable', reconcile: true })
    const [usd] = await rows<{ currency: string }>(org, sql`select currency from chart_of_accounts where org_id = ${org.orgId} and code = '102004'`)
    expect(usd?.currency).toBe('USD')
    const [parent] = await rows<{ parent: string }>(
      org,
      sql`select p.code_prefix_start as parent from account_groups g join account_groups p on p.id = g.parent_id
          where g.org_id = ${org.orgId} and g.code_prefix_start = '101'`,
    )
    expect(parent?.parent).toBe('10')
  })

  it('a second run changes 0 rows: counts say so, and no row’s updated_at or version moves', async () => {
    const snapshot = () =>
      rows<{ t: string; id: string; updated_at: string; version: number }>(
        org,
        sql`select 'a' as t, id, updated_at::text, version from chart_of_accounts where org_id = ${org.orgId}
            union all select 'g', id, updated_at::text, version from account_groups where org_id = ${org.orgId}
            union all select 'x', id, updated_at::text, version from odoo_external_ids where org_id = ${org.orgId}
            order by 1, 2`,
      )
    const before = await snapshot()
    const dry = await check(org, 'odoo-accounts', CHART)
    expect(counts(dry)).toEqual({ rows: 186, created: 0, groupsCreated: 0, updated: 0, unchanged: 186, skipped: 0, archived: 0 })
    const second = await run(org, 'odoo-accounts', CHART)
    expect(counts(second)).toEqual({ rows: 186, created: 0, groupsCreated: 0, updated: 0, unchanged: 186, skipped: 0, archived: 0 })
    expect(await snapshot()).toEqual(before)
    expect(before).toHaveLength(138 + 48 + 186)
  })

  it('a re-run with a changed name updates that one row (with applyRenames) and leaves the archive choice alone', async () => {
    const edited = CHART.replace('101001,Cash Box,', '101001,Cash Box Renamed,')
    const result = await run(org, 'odoo-accounts', edited, { applyRenames: true })
    expect(counts(result)).toMatchObject({ created: 0, groupsCreated: 0, updated: 1, unchanged: 185, archived: 0 })
    expect(result.findings.filter((f) => f.kind === 'account_renamed').map((f) => [f.ref, f.action])).toEqual([['101001', 'review']])
    const [account] = await rows<{ name: string }>(org, sql`select name from chart_of_accounts where org_id = ${org.orgId} and code = '101001'`)
    expect(account?.name).toBe('Cash Box Renamed')
    const [{ n }] = await rows<{ n: number }>(org, sql`select count(*)::int as n from chart_of_accounts where org_id = ${org.orgId}`)
    expect(n).toBe(138)
    const [{ archived }] = await rows<{ archived: number }>(
      org,
      sql`select count(*) filter (where deprecated)::int as archived from chart_of_accounts where org_id = ${org.orgId}`,
    )
    expect(archived).toBe(5)
  })

  it('a thinner file does not reset what the accounts already carry', async () => {
    /* Three columns only: no Allow Reconciliation, no Account Currency. */
    const thin = 'Code,Account Name,Type\n111001,Trade Receivable - Individuals,Receivable\n102004,Foreign Currency Account,Bank and Cash\n'
    const before = await rows<{ code: string; reconcile: boolean; currency: string | null }>(
      org,
      sql`select code, reconcile, currency from chart_of_accounts where org_id = ${org.orgId} and code in ('111001','102004') order by code`,
    )
    expect(before).toEqual([
      { code: '102004', reconcile: true, currency: 'USD' },
      { code: '111001', reconcile: true, currency: null },
    ])
    const result = await run(org, 'odoo-accounts', thin)
    expect(counts(result)).toMatchObject({ created: 0, updated: 0, unchanged: 2 })
    const after = await rows<{ code: string; reconcile: boolean; currency: string | null }>(
      org,
      sql`select code, reconcile, currency from chart_of_accounts where org_id = ${org.orgId} and code in ('111001','102004') order by code`,
    )
    expect(after).toEqual(before)
  })

  it('fills the Arabic name from the template for a code it has, and leaves one it does not have empty', async () => {
    const fresh = await freshOrg()
    await run(fresh, 'odoo-accounts', 'Code,Account Name,Type\n1000,Cash,Bank and Cash\n990001,Some Account,Bank and Cash\n')
    const names = await rows<{ code: string; name_ar: string | null }>(
      fresh,
      sql`select code, name_ar from chart_of_accounts where org_id = ${fresh.orgId} order by code`,
    )
    expect(names).toEqual([
      { code: '1000', name_ar: 'صندوق النقد' },
      { code: '990001', name_ar: null },
    ])
  })
})

describe('the findings a dry run reports, each with an action', () => {
  let org: Org
  const HEADER = 'Code,Account Name,Type,Allow Reconciliation,Account Currency,id\n'

  beforeAll(async () => {
    org = await freshOrg()
    await run(org, 'odoo-accounts', `${HEADER}1,Assets,View,,,g.1\n10,Cash and Bank,View,,,g.10\n`)
  })

  it('reports a type mismatch, a parent mismatch, a duplicate and a group-level posting account', async () => {
    const csv =
      HEADER +
      [
        '101001,Cash Box,Current Liabilities,False,,a.1', // asset range, liability type
        '101001,Cash Box Again,Bank and Cash,False,,a.2', // the same code twice
        '201001,Orphan Payable,Payable,True,,a.3', // no group covers a 2xxxxx code
        '10,Cash and Bank Posting,Bank and Cash,False,,a.4', // 10 is also a group prefix
        '101002,zzzz Unused,Bank and Cash,False,,a.5',
      ].join('\n') +
      '\n'
    const result = await check(org, 'odoo-accounts', csv)
    const byKind = (kind: string) => result.findings.filter((f) => f.kind === kind)
    expect(byKind('type_mismatch').map((f) => [f.line, f.action])).toEqual([[2, 'review']])
    expect(byKind('duplicate').map((f) => [f.line, f.action])).toEqual([[3, 'skip']])
    expect(byKind('parent_mismatch').map((f) => [f.line, f.action])).toEqual([[4, 'review']])
    expect(byKind('group_level').map((f) => [f.line, f.action])).toEqual([[5, 'review']])
    expect(byKind('archive_candidate').map((f) => [f.line, f.action])).toEqual([[6, 'archive']])
    for (const f of result.findings) {
      expect(f.message.en).not.toBe('')
      expect(f.message.ar).toMatch(/[؀-ۿ]/)
    }
    expect(counts(result)).toMatchObject({ rows: 5, skipped: 1, archived: 1, created: 3 })
  })

  it('imports the flagged rows as the file says, skipping only the repeat', async () => {
    const csv = `${HEADER}101001,Cash Box,Current Liabilities,False,,a.1\n101001,Again,Bank and Cash,False,,a.2\n`
    const result = await run(org, 'odoo-accounts', csv)
    expect(counts(result)).toMatchObject({ created: 1, skipped: 1 })
    const [account] = await rows<{ account_type: string; type: string; name: string }>(
      org,
      sql`select account_type, type, name from chart_of_accounts where org_id = ${org.orgId} and code = '101001'`,
    )
    expect(account).toEqual({ account_type: 'liability_current', type: 'Liabilities', name: 'Cash Box' })
  })

  it('keeps the code of an account a live budget names, and says so', async () => {
    const [account] = await rows<{ id: string }>(org, sql`select id from chart_of_accounts where org_id = ${org.orgId} and code = '101001'`)
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`insert into budgets (id, org_id, branch_id, code, account_id, account_code, period_start, period_end, amount_halalas, status)
        values (${ulid()}, ${org.orgId}, null, 'B-LOCK', ${account!.id}, '101001', '2026-01-01', '2026-12-31', 1000, 'draft')`)
    })
    const csv = `${HEADER}101099,Cash Box Moved,Current Liabilities,False,,a.1\n`
    const dry = await check(org, 'odoo-accounts', csv)
    expect(dry.findings.filter((f) => f.kind === 'code_locked').map((f) => f.action)).toEqual(['keep'])
    const result = await run(org, 'odoo-accounts', csv, { applyRenames: true })
    expect(result.updated).toBe(1)
    const [after] = await rows<{ code: string; name: string }>(org, sql`select code, name from chart_of_accounts where id = ${account!.id}`)
    expect(after).toEqual({ code: '101001', name: 'Cash Box Moved' })
  })

  it('skips a repeated Odoo id with a duplicate finding instead of taking the index from the first row', async () => {
    const csv = `${HEADER}401001,First,Income,False,,dup.1\n401002,Second,Income,False,,dup.1\n`
    const dry = await check(org, 'odoo-accounts', csv)
    expect(dry.findings.filter((f) => f.kind === 'duplicate').map((f) => [f.line, f.action])).toEqual([[3, 'skip']])
    const result = await run(org, 'odoo-accounts', csv)
    expect(counts(result)).toMatchObject({ created: 1, skipped: 1 })
    const index = await rows<{ salis_id: string; col: string }>(
      org,
      sql`select x.salis_id, c.odoo_external_id as col from odoo_external_ids x join chart_of_accounts c on c.id = x.salis_id
          where x.org_id = ${org.orgId} and x.odoo_xml_id = 'dup.1'`,
    )
    expect(index).toHaveLength(1)
    expect(index[0]?.col).toBe('dup.1')
  })

  it('does not let another Odoo database’s id take over an account matched by code', async () => {
    await run(org, 'odoo-accounts', `${HEADER}402001,Own Account,Income,False,,own.1\n`)
    const foreign = `${HEADER}402001,Foreign Name,Income,False,,other.company.1\n`
    const dry = await check(org, 'odoo-accounts', foreign)
    expect(dry.findings.filter((f) => f.kind === 'code_taken').map((f) => f.action)).toEqual(['skip'])
    const result = await run(org, 'odoo-accounts', foreign)
    expect(counts(result)).toMatchObject({ updated: 0, skipped: 1 })
    const [account] = await rows<{ name: string; odoo_external_id: string }>(
      org,
      sql`select name, odoo_external_id from chart_of_accounts where org_id = ${org.orgId} and code = '402001'`,
    )
    expect(account).toEqual({ name: 'Own Account', odoo_external_id: 'own.1' })
  })

  it('refuses a contact cell longer than its column in the dry run, not with a 500 at the write', async () => {
    const long = 'x'.repeat(33)
    const result = await check(org, 'odoo-partners', `id,Name,Mobile\nlong.1,Long Phone,${long}\n`)
    expect(result.errors).toEqual([{ line: 2, column: 'Mobile', message: 'the value is longer than 32 characters' }])
    const real = await odoo(org, 'odoo-partners', `id,Name,Mobile\nlong.1,Long Phone,${long}\n`, { dryRun: false })
    expect(real.statusCode).toBe(422)
  })

  it('refuses an unknown column, a missing required one and an unknown type, and nothing lands', async () => {
    const unknown = await odoo(org, 'odoo-accounts', 'Code,Account Name,Type,Colour\n1,A,Equity,red\n')
    expect(unknown.statusCode).toBe(400)
    expect(unknown.body).toContain('unknown column')
    const missing = await odoo(org, 'odoo-accounts', 'Code,Type\n1,Equity\n')
    expect(missing.statusCode).toBe(400)
    const badType = await check(org, 'odoo-accounts', `${HEADER}301001,Capital,Imaginary,False,,\n`)
    expect(badType.errors).toEqual([{ line: 2, column: 'Type', message: '"Imaginary" is not an Odoo account type' }])
    const real = await odoo(org, 'odoo-accounts', `${HEADER}301001,Capital,Imaginary,False,,\n`, { dryRun: false })
    expect(real.statusCode).toBe(422)
    const [{ n }] = await rows<{ n: number }>(org, sql`select count(*)::int as n from chart_of_accounts where org_id = ${org.orgId} and code = '301001'`)
    expect(n).toBe(0)
  })

  it('reads headers regardless of case and spacing, technical types and Arabic labels', async () => {
    const csv = ' code ,ACCOUNT  NAME,type,allow reconciliation\n302001,Statutory Reserve,equity,لا\n302002,Reserve Two,حقوق الملكية,no\n'
    const result = await run(org, 'odoo-accounts', csv)
    expect(result.errors).toEqual([])
    expect(result.created).toBe(2)
  })
})

describe('contacts', () => {
  let org: Org

  beforeAll(async () => {
    org = await freshOrg()
    await run(org, 'odoo-accounts', CHART)
  })

  it('a dry run reads 20 contacts, flags the one invalid IBAN and the tags, and writes nothing', async () => {
    const result = await check(org, 'odoo-partners', CONTACTS)
    expect(result.errors).toEqual([])
    expect(counts(result)).toEqual({ rows: 20, created: 20, groupsCreated: 0, updated: 0, unchanged: 0, skipped: 0, archived: 0 })
    expect(result.findings.filter((f) => f.kind === 'iban_invalid').map((f) => [f.line, f.action])).toEqual([[8, 'review']])
    expect(result.findings.filter((f) => f.kind === 'tags_not_stored').length).toBe(12)
    expect(result.findings.filter((f) => f.kind === 'term_unmatched' || f.kind === 'account_unmatched')).toEqual([])
    const [{ n }] = await rows<{ n: number }>(org, sql`select count(*)::int as n from partners where org_id = ${org.orgId}`)
    expect(n).toBe(0)
  })

  it('imports standalone partners with VAT, CR, address, payment terms by name, accounts by code and the IBAN', async () => {
    const result = await run(org, 'odoo-partners', CONTACTS)
    expect(counts(result)).toEqual({ rows: 20, created: 20, groupsCreated: 0, updated: 0, unchanged: 0, skipped: 0, archived: 0 })

    const [totals] = await rows<{ n: number; standalone: number; with_id: number; vat: number; cr: number; iban: number; terms: number; ar: number; ap: number }>(
      org,
      sql`select count(*)::int as n,
                 count(*) filter (where customer_id is null and supplier_id is null)::int as standalone,
                 count(odoo_external_id)::int as with_id, count(vat_number)::int as vat, count(cr_number)::int as cr,
                 count(iban)::int as iban, count(payment_term_id)::int as terms,
                 count(receivable_account_id)::int as ar, count(payable_account_id)::int as ap
          from partners where org_id = ${org.orgId}`,
    )
    expect(totals).toEqual({ n: 20, standalone: 20, with_id: 20, vat: 15, cr: 15, iban: 19, terms: 15, ar: 15, ap: 8 })

    const [first] = await rows<Record<string, unknown>>(
      org,
      sql`select p.kind, p.is_company, p.vat_number, p.cr_number, p.building_number, p.street, p.district, p.city, p.postal_code,
                 p.phone, p.lang, p.customer_kind, p.customer_rank, p.supplier_rank, t.name as term, a.code as receivable
          from partners p left join payment_terms t on t.id = p.payment_term_id left join chart_of_accounts a on a.id = p.receivable_account_id
          where p.org_id = ${org.orgId} and p.name = 'Al Noor Fleet Services'`,
    )
    expect(first).toEqual({
      kind: 'customer',
      is_company: true,
      vat_number: '301000000000003',
      cr_number: '1010000000',
      building_number: '1000',
      street: 'King Fahd Road',
      district: 'Al Malaz District',
      city: 'Riyadh',
      postal_code: '11564',
      phone: '+966 11 4000000',
      lang: 'ar',
      customer_kind: 'corporate',
      customer_rank: 1,
      supplier_rank: 0,
      term: 'Immediate Payment',
      receivable: '111002',
    })
    const [invalid] = await rows<{ iban: string | null }>(org, sql`select iban from partners where org_id = ${org.orgId} and name = 'Faisal Al Ghamdi'`)
    expect(invalid?.iban).toBeNull()
    const kinds = await rows<{ kind: string; n: number }>(org, sql`select kind, count(*)::int as n from partners where org_id = ${org.orgId} group by kind order by kind`)
    expect(kinds).toEqual([
      { kind: 'both', n: 3 },
      { kind: 'customer', n: 12 },
      { kind: 'vendor', n: 5 },
    ])

    const [mismatch] = await rows<{ n: number }>(
      org,
      sql`select count(*)::int as n from partners p join odoo_external_ids x on x.org_id = p.org_id and x.salis_table = 'partners' and x.salis_id = p.id
          where p.org_id = ${org.orgId} and x.model = 'res.partner' and x.odoo_xml_id = p.odoo_external_id`,
    )
    expect(mismatch?.n).toBe(20)
  })

  it('a second run changes 0 rows', async () => {
    const snapshot = () =>
      rows<{ id: string; updated_at: string; version: number }>(
        org,
        sql`select id, updated_at::text, version from partners where org_id = ${org.orgId}
            union all select id, updated_at::text, version from odoo_external_ids where org_id = ${org.orgId} order by 1`,
      )
    const before = await snapshot()
    const second = await run(org, 'odoo-partners', CONTACTS)
    expect(counts(second)).toEqual({ rows: 20, created: 0, groupsCreated: 0, updated: 0, unchanged: 20, skipped: 0, archived: 0 })
    expect(await snapshot()).toEqual(before)
  })

  it('matches by VAT number when the file has no Odoo id, and never duplicates', async () => {
    const header = 'id,Name,VAT,Phone,Customer Rank\n'
    const csv = `${header},Al Noor Fleet Services Renamed,301000000000003,+966 11 4000000,1\n`
    const result = await run(org, 'odoo-partners', csv)
    expect(counts(result)).toMatchObject({ created: 0, updated: 1 })
    const [{ n }] = await rows<{ n: number }>(org, sql`select count(*)::int as n from partners where org_id = ${org.orgId}`)
    expect(n).toBe(20)
    const [renamed] = await rows<{ name: string; odoo_external_id: string }>(
      org,
      sql`select name, odoo_external_id from partners where org_id = ${org.orgId} and vat_number = '301000000000003'`,
    )
    expect(renamed?.name).toBe('Al Noor Fleet Services Renamed')
    expect(renamed?.odoo_external_id).toMatch(/res_partner_200/)
  })

  it('matches by name and phone when there is neither an id nor a VAT number', async () => {
    const csv = 'Name,Phone,Email\nSara Al Harbi,+966 11 4005555,sara@example.sa\n'
    const result = await run(org, 'odoo-partners', csv)
    expect(counts(result)).toMatchObject({ created: 0, updated: 1 })
    const [row] = await rows<{ email: string }>(org, sql`select email from partners where org_id = ${org.orgId} and name = 'Sara Al Harbi'`)
    expect(row?.email).toBe('sara@example.sa')
  })

  it('flags a payment term and an account it cannot find, and leaves them empty', async () => {
    const csv =
      'id,Name,Customer Payment Terms,Account Receivable,VAT,Zip\n' +
      'x.new,Brand New Partner,45 Days Special,999999 Missing,12345,123\n'
    const dry = await check(org, 'odoo-partners', csv)
    expect(dry.findings.map((f) => f.kind).sort()).toEqual(['account_unmatched', 'term_unmatched', 'vat_invalid', 'zip_invalid'])
    expect(dry.findings.every((f) => f.action === 'review')).toBe(true)
    const result = await run(org, 'odoo-partners', csv)
    expect(result.created).toBe(1)
    const [row] = await rows<{ payment_term_id: string | null; receivable_account_id: string | null; vat_number: string | null }>(
      org,
      sql`select payment_term_id, receivable_account_id, vat_number from partners where org_id = ${org.orgId} and name = 'Brand New Partner'`,
    )
    expect(row).toEqual({ payment_term_id: null, receivable_account_id: null, vat_number: null })
  })

  it('keeps the mirrored name of a partner that is a customer’s, and still enriches it', async () => {
    const customerId = ulid()
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`insert into customers (id, org_id, branch_id, name, phone, type) values (${customerId}, ${org.orgId}, ${org.branchId}, 'Mirror Customer', '+966 55 5000001', 'individual')`)
    })
    const [mirror] = await rows<{ id: string }>(org, sql`select id from partners where org_id = ${org.orgId} and customer_id = ${customerId}`)
    expect(mirror).toBeDefined()
    const csv = 'id,Name,Phone,VAT\nm.1,Mirror Customer Odoo Name,+966 55 5000001,\n'
    const csvMatch = 'id,Name,Phone,VAT\nm.1,Mirror Customer,+966 55 5000001,300000000000013\n'
    const result = await run(org, 'odoo-partners', csvMatch)
    expect(counts(result)).toMatchObject({ created: 0, updated: 1 })
    expect(result.findings.map((f) => f.kind)).toEqual(['mirror_kept'])
    const dry = await check(org, 'odoo-partners', csv)
    expect(dry.findings.map((f) => f.kind)).toEqual(['mirror_kept'])
    const [row] = await rows<{ name: string; vat_number: string; odoo_external_id: string }>(
      org,
      sql`select name, vat_number, odoo_external_id from partners where id = ${mirror!.id}`,
    )
    expect(row).toEqual({ name: 'Mirror Customer', vat_number: '300000000000013', odoo_external_id: 'm.1' })
  })

  it('re-imports a partner that was deleted since, instead of failing on its stale index row', async () => {
    const csv = 'id,Name,Phone\nstale.1,Stale Partner,+966 55 5000002\n'
    await run(org, 'odoo-partners', csv)
    const [gone] = await rows<{ id: string }>(org, sql`select id from partners where org_id = ${org.orgId} and odoo_external_id = 'stale.1'`)
    await rows(org, sql`update partners set deleted_at = now() where id = ${gone!.id}`)
    const again = await run(org, 'odoo-partners', csv)
    expect(counts(again)).toMatchObject({ created: 1, skipped: 0 })
    const live = await rows<{ id: string }>(
      org,
      sql`select x.salis_id as id from odoo_external_ids x where x.org_id = ${org.orgId} and x.odoo_xml_id = 'stale.1' and x.deleted_at is null`,
    )
    expect(live).toHaveLength(1)
    expect(live[0]?.id).not.toBe(gone!.id)
  })
})

describe('odoo_external_ids', () => {
  let a: Org
  let b: Org

  beforeAll(async () => {
    a = await freshOrg()
    b = await freshOrg()
    await run(a, 'odoo-accounts', 'Code,Account Name,Type,id\n1,Assets,View,iso.1\n101001,Cash,Bank and Cash,iso.2\n')
  })

  it('is invisible to another organization, which can use the same Odoo ids independently', async () => {
    expect(await rows(b, sql`select 1 from odoo_external_ids`)).toHaveLength(0)
    const result = await run(b, 'odoo-accounts', 'Code,Account Name,Type,id\n1,Assets,View,iso.1\n101001,Cash,Bank and Cash,iso.2\n')
    expect(result.created + result.groupsCreated).toBe(2)
    expect(await rows(a, sql`select 1 from odoo_external_ids`)).toHaveLength(2)
    expect(await rows(b, sql`select 1 from odoo_external_ids`)).toHaveLength(2)
  })

  it('refuses a row for another organization, a branch-level row, a model/table pair that does not match and a repeated id', async () => {
    const insert = (values: { org?: string; branch?: string | null; model?: string; table?: string; xml?: string; id?: string }) =>
      inOrg(a, (tx) =>
        tx.execute(sql`insert into odoo_external_ids (id, org_id, branch_id, model, odoo_xml_id, salis_table, salis_id)
          values (${ulid()}, ${values.org ?? a.orgId}, ${values.branch ?? null}, ${values.model ?? 'res.partner'}, ${values.xml ?? 'x.' + ulid()},
                  ${values.table ?? 'partners'}, ${values.id ?? ulid()})`),
      )
    /** The SQLSTATE of a refused insert, so each refusal is the rule it is named for. */
    const refusal = async (attempt: Promise<unknown>): Promise<string> => {
      try {
        await attempt
      } catch (error) {
        const e = error as { code?: string; cause?: { code?: string } }
        return e.cause?.code ?? e.code ?? 'unknown'
      }
      return 'accepted'
    }
    const sharedId = ulid()
    await expect(insert({})).resolves.toBeDefined()
    expect(await refusal(insert({ org: b.orgId }))).toBe('42501') // row-level security
    expect(await refusal(insert({ branch: a.branchId }))).toBe('23514') // org-level check
    expect(await refusal(insert({ model: 'account.group', table: 'partners' }))).toBe('23514') // pair check
    expect(await refusal(insert({ model: 'sale.order', table: 'partners' }))).toBe('23514') // model check
    expect(await refusal(insert({ xml: 'iso.1', model: 'account.group', table: 'account_groups' }))).toBe('23505') // one Odoo id, one record
    await expect(insert({ id: sharedId, xml: 'one.1' })).resolves.toBeDefined()
    expect(await refusal(insert({ id: sharedId, xml: 'one.2' }))).toBe('23505') // one record, one Odoo id
  })
})

describe('who may check a file and who may commit it', () => {
  let org: Org
  const csv = 'Code,Account Name,Type\n301001,Capital,Equity\n'

  beforeAll(async () => {
    org = await freshOrg()
  })

  it('a dry run needs accounting:c (the accountant) or admin:c (the owner); nobody else', async () => {
    expect((await odoo(org, 'odoo-accounts', csv, { role: 'accountant' })).statusCode).toBe(200)
    expect((await odoo(org, 'odoo-accounts', csv, { role: 'owner' })).statusCode).toBe(200)
    for (const role of ['manager', 'advisor', 'technician', 'customer'] as RoleId[]) {
      expect((await odoo(org, 'odoo-accounts', csv, { role })).statusCode, role).toBe(403)
    }
  })

  /* Audit O4, deliberately: the old gate required admin:c to commit, which left
   * the accountant unable to finish the migration only they could judge. A real
   * run now takes the same grants as the dry run — accounting:c or admin:c. */
  it('a real run takes accounting:c or admin:c: the accountant completes the migration; nobody else commits', async () => {
    for (const role of ['manager', 'advisor', 'technician', 'customer'] as RoleId[]) {
      expect((await odoo(org, 'odoo-accounts', csv, { role, dryRun: false })).statusCode, role).toBe(403)
    }
    const [{ n }] = await rows<{ n: number }>(org, sql`select count(*)::int as n from chart_of_accounts where org_id = ${org.orgId}`)
    expect(n).toBe(0)
    expect((await odoo(org, 'odoo-accounts', csv, { role: 'accountant', dryRun: false })).statusCode).toBe(200)
    const [after] = await rows<{ n: number }>(org, sql`select count(*)::int as n from chart_of_accounts where org_id = ${org.orgId}`)
    expect(after?.n).toBe(1)
    expect((await odoo(org, 'odoo-accounts', csv, { role: 'owner', dryRun: false })).statusCode).toBe(200)
  })

  it('writes an audit row per record, tagged as an import, and one for the batch', async () => {
    org = await freshOrg()
    await run(org, 'odoo-accounts', csv)
    const audit = await rows<{ action: string; source: string; n: number }>(
      org,
      sql`select action, source, count(*)::int as n from audit_log where org_id = ${org.orgId} and entity in ('account','account_group') group by action, source order by action`,
    )
    expect(audit).toEqual([
      { action: 'create', source: 'import', n: 1 },
      { action: 'import', source: 'import', n: 1 },
    ])
  })
})

describe('audit O1: renaming an existing group or account is never silent', () => {
  let org: Org
  /* Seeded without Odoo ids, so the later file can match by code and bring its
   * own ids (an id already held would make the row a `code_taken` skip). */
  const SEEDED = 'Code,Account Name,Type\n10,Cash and Bank,View\n101001,Cash Box,Bank and Cash\n'
  const RENAMING = 'Code,Account Name,Type,id\n10,تكاليف النشاط,View,g.ren\n101001,Petty Cash,Bank and Cash,a.ren\n'

  beforeAll(async () => {
    org = await freshOrg()
    await run(org, 'odoo-accounts', SEEDED)
  })

  const names = () =>
    rows<{ kind: string; name: string; name_ar: string | null; odoo_external_id: string | null }>(
      org,
      sql`select 'group' as kind, name, name_ar, odoo_external_id from account_groups where org_id = ${org.orgId}
          union all select 'account', name, name_ar, odoo_external_id from chart_of_accounts where org_id = ${org.orgId}
          order by 1, 2`,
    )

  it('the dry run reports each rename as its own finding, current → incoming, action review', async () => {
    const dry = await check(org, 'odoo-accounts', RENAMING)
    const group = dry.findings.filter((f) => f.kind === 'group_renamed')
    const account = dry.findings.filter((f) => f.kind === 'account_renamed')
    expect(group.map((f) => [f.ref, f.action])).toEqual([['10', 'review']])
    expect(account.map((f) => [f.ref, f.action])).toEqual([['101001', 'review']])
    /* The Arabic-only file name lands on name_ar, so the group's rename is of
     * the Arabic name; the account's is of the English one. Both show current
     * and incoming. */
    expect(group[0]?.message.en).toContain('تكاليف النشاط')
    expect(group[0]?.message.ar).toContain('تكاليف النشاط')
    expect(account[0]?.message.en).toContain('"Cash Box"')
    expect(account[0]?.message.en).toContain('"Petty Cash"')
    expect(account[0]?.message.ar).toContain('Petty Cash')
    const after = await names()
    expect(after).toEqual([
      { kind: 'account', name: 'Cash Box', name_ar: null, odoo_external_id: null },
      { kind: 'group', name: 'Cash and Bank', name_ar: null, odoo_external_id: null },
    ])
  })

  it('a real run without the flag keeps every existing name, still links the Odoo ids, and says the names were kept', async () => {
    const result = await run(org, 'odoo-accounts', RENAMING)
    expect(result.findings.filter((f) => f.kind === 'group_renamed' || f.kind === 'account_renamed')).toHaveLength(2)
    expect(result.findings.find((f) => f.kind === 'account_renamed')?.message.en).toContain('kept')
    expect(await names()).toEqual([
      { kind: 'account', name: 'Cash Box', name_ar: null, odoo_external_id: 'a.ren' },
      { kind: 'group', name: 'Cash and Bank', name_ar: null, odoo_external_id: 'g.ren' },
    ])
    const index = await rows<{ odoo_xml_id: string }>(
      org,
      sql`select odoo_xml_id from odoo_external_ids where org_id = ${org.orgId} and deleted_at is null order by odoo_xml_id`,
    )
    expect(index.map((r) => r.odoo_xml_id)).toEqual(['a.ren', 'g.ren'])
  })

  it('a real run with applyRenames applies them — and new rows never needed the flag', async () => {
    const withNew = RENAMING + '101002,Brand New Account,Bank and Cash,a.new\n'
    const result = await run(org, 'odoo-accounts', withNew, { applyRenames: true })
    expect(counts(result)).toMatchObject({ created: 1, updated: 2 })
    expect(await names()).toEqual([
      { kind: 'account', name: 'Brand New Account', name_ar: null, odoo_external_id: 'a.new' },
      { kind: 'account', name: 'Petty Cash', name_ar: null, odoo_external_id: 'a.ren' },
      { kind: 'group', name: 'Cash and Bank', name_ar: 'تكاليف النشاط', odoo_external_id: 'g.ren' },
    ])
  })
})

describe('audit O2: an Excel upload is refused by what it is', () => {
  let org: Org

  beforeAll(async () => {
    org = await freshOrg()
  })

  it('a PK-prefixed body (an .xlsx is a ZIP) gets a 400 with the bilingual export-as-CSV message, for the dry run and the real run', async () => {
    const xlsx = 'PK\u0003\u0004 not a csv at all'
    for (const dryRun of [true, false]) {
      const res = await odoo(org, 'odoo-accounts', xlsx, { dryRun })
      expect(res.statusCode, res.body).toBe(400)
      const body = res.json() as { error: { message: string; field: string; messages: { en: string; ar: string } } }
      expect(body.error.field).toBe('csv')
      expect(body.error.message).toContain('Excel')
      expect(body.error.messages.en).toContain('pick CSV')
      expect(body.error.messages.ar).toContain('CSV')
      expect(body.error.messages.ar).toMatch(/[؀-ۿ]/)
    }
  })

  it('NUL bytes (a legacy .xls read as text) are refused the same way, on the generic entities too', async () => {
    const res = await odoo(org, 'odoo-accounts', 'Code,Account Name,Type\n1,\u0000\u0001Cash,Bank and Cash\n', { dryRun: true })
    expect(res.statusCode).toBe(400)
    expect(res.body).toContain('Excel')
    const generic = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/data-import/customers?dryRun=true',
      headers: { authorization: `Bearer ${await harness.token('owner', { orgId: org.orgId, branchId: org.branchId })}`, 'content-type': 'application/json' },
      payload: { csv: 'PK\u0003\u0004zipbytes' },
    })
    expect(generic.statusCode).toBe(400)
    expect(generic.body).toContain('Excel')
  })
})

describe('audit O3: the code↔type check follows the tenant’s own chart, not Odoo’s digit conventions', () => {
  let org: Org
  /* A Saudi-style layout: 1 assets, 2 liabilities AND equity, 3 expenses,
   * 4 revenue — exactly the chart the generic digit map misjudges. */
  const SAUDI =
    'Code,Account Name,Type\n' +
    '1,الأصول,View\n11,الأصول المتداولة,View\n' +
    '2,الخصوم وحقوق الملكية,View\n21,الخصوم,View\n25,حقوق الملكية,View\n' +
    '3,المصروفات,View\n4,الإيرادات,View\n' +
    '1101,Cash,Bank and Cash\n2101,Trade Payables,Payable\n2501,Capital,Equity\n' +
    '3101,Rent Expense,Expenses\n4101,Sales,Income\n'

  beforeAll(async () => {
    org = await freshOrg()
    await run(org, 'odoo-accounts', SAUDI)
  })

  it('rows that follow the tenant’s layout raise no type_mismatch, and the one genuine mismatch still does', async () => {
    const csv =
      'Code,Account Name,Type\n' +
      '1102,Bank,Bank and Cash\n' +
      '2102,VAT Payable,Current Liabilities\n' +
      '2502,Retained Earnings,Equity\n' + // digit map would call 2 Liabilities: false warning
      '3102,Salaries,Expenses\n' + // digit map would call 3 Equity: false warning
      '4102,Service Revenue,Income\n' + // digit map would call 4 Revenue — true here too
      '1105001,Related Party Balances,Current Liabilities\n' // a liability sitting under assets: real
    const dry = await check(org, 'odoo-accounts', csv)
    const mismatches = dry.findings.filter((f) => f.kind === 'type_mismatch')
    expect(mismatches.map((f) => [f.ref, f.action])).toEqual([['1105001', 'review']])
    expect(mismatches[0]?.message.en).toContain('Assets')
    expect(dry.errors).toEqual([])
  })

  it('a range that holds two classes (the Saudi 2) expects either, and an empty chart still gets the generic map', async () => {
    /* Directly under 2 — covered by no populated subgroup narrower than 2,
     * whose accounts are both liability and equity: neither is a mismatch. */
    const dry = await check(org, 'odoo-accounts', 'Code,Account Name,Type\n2901,Deferred Item,Equity\n2902,Other Deferred,Current Liabilities\n')
    expect(dry.findings.filter((f) => f.kind === 'type_mismatch')).toEqual([])

    const empty = await freshOrg()
    const fallback = await check(empty, 'odoo-accounts', 'Code,Account Name,Type\n101001,Cash Box,Current Liabilities\n')
    expect(fallback.findings.filter((f) => f.kind === 'type_mismatch').map((f) => f.ref)).toEqual(['101001'])
  })
})
