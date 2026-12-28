/** Partners (finance F1-05, Odoo `res.partner`, `drizzle/0151`).
 *
 *   - the migration's backfill gives every customer and every supplier exactly
 *     one partner (re-run here against the seeded fixture, whose rows the sync
 *     triggers already mapped: the partners are dropped first);
 *   - `POST /customers` creates the customer's partner; renaming the customer
 *     renames it; soft-deleting it archives it (`active = false`); the same
 *     for a supplier;
 *   - another organization reads none of them (RLS);
 *   - the partner writer refuses a VAT number that is not 15 digits starting
 *     and ending in 3, an account override of the wrong type, an edit of a
 *     mirrored field, and a write without the module the kind needs;
 *   - the customers / suppliers presenters carry the partner's id, and a
 *     journal entry names its partner, F1-04's customer id included.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

interface PartnerRow {
  id: string
  kind: string
  name: string
  name_ar: string | null
  phone: string | null
  email: string | null
  active: boolean
  customer_id: string | null
  supplier_id: string | null
}

async function partnerOfCustomer(customerId: string): Promise<PartnerRow[]> {
  return rows<PartnerRow>(sql`select * from partners where customer_id = ${customerId}`)
}

let phoneSeq = 0
const phone = () => `+966 55 ${String(700_0000 + (phoneSeq += 1)).slice(0, 3)} ${String(1000 + phoneSeq)}`

describe('the 0151 backfill', () => {
  it('gives every customer and every supplier exactly one partner', async () => {
    const before = await rows<{ customers: number; suppliers: number }>(sql`
      select (select count(*)::int from customers) as customers, (select count(*)::int from suppliers) as suppliers`)
    expect(before[0]!.customers).toBeGreaterThan(0)
    expect(before[0]!.suppliers).toBeGreaterThan(0)

    /* The seed's customers and suppliers were mapped by the sync triggers as
     * they were inserted. Drop those partners and run the migration's own
     * backfill statements, under the platform scope as the migration does. */
    const migration = readFileSync(
      fileURLToPath(new URL('../drizzle/0151_partners_payment_terms.sql', import.meta.url)),
      'utf8',
    )
    const backfill = migration
      .split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter((statement) => statement.startsWith('INSERT INTO "partners"'))
    expect(backfill).toHaveLength(2)
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`delete from partners`)
      for (const statement of backfill) await tx.execute(sql.raw(statement))
    })

    const mapped = await rows<{ side: string; n: number; partners: number; most: number }>(sql`
      select 'customer' as side,
             (select count(*)::int from customers) as n,
             (select count(*)::int from partners where customer_id is not null) as partners,
             (select coalesce(max(c), 0)::int from (select count(*) as c from partners where customer_id is not null group by org_id, customer_id) x) as most
      union all
      select 'supplier',
             (select count(*)::int from suppliers),
             (select count(*)::int from partners where supplier_id is not null),
             (select coalesce(max(c), 0)::int from (select count(*) as c from partners where supplier_id is not null group by org_id, supplier_id) x)`)
    for (const side of mapped) {
      expect(side.partners, side.side).toBe(side.n)
      expect(side.most, side.side).toBe(1)
    }
    const orphans = await rows(sql`
      select c.id from customers c left join partners p on p.customer_id = c.id and p.org_id = c.org_id where p.id is null
      union all
      select s.id from suppliers s left join partners p on p.supplier_id = s.id and p.org_id = s.org_id where p.id is null`)
    expect(orphans).toEqual([])
    const kinds = await rows<{ kind: string; n: number }>(sql`
      select kind, count(*)::int as n from partners group by kind order by kind`)
    expect(kinds.map((k) => k.kind)).toEqual(['customer', 'vendor'])
    /* A live customer's partner is active, its name and phone copied. */
    const [sample] = await rows<{ same: boolean }>(sql`
      select bool_and(p.name = c.name and p.phone = c.phone and p.active = (c.deleted_at is null)) as same
        from customers c join partners p on p.customer_id = c.id`)
    expect(sample!.same).toBe(true)
  })
})

describe('the sync triggers', () => {
  it('creates, renames and archives a customer’s partner as the customer changes', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/customers', owner, { name: 'Partner Sync Customer', phone: phone() })
    expect(created.statusCode, created.body).toBe(201)
    const customer = created.json() as { _id: string; partnerId: string | null }
    const [partner] = await partnerOfCustomer(customer._id)
    expect(partner).toMatchObject({ kind: 'customer', name: 'Partner Sync Customer', active: true, supplier_id: null })
    expect(customer.partnerId).toBe(partner!.id)

    const read = await call('GET', `/customers/${customer._id}`, owner)
    expect((read.json() as { partnerId: string }).partnerId).toBe(partner!.id)

    const renamed = await call('PATCH', `/customers/${customer._id}`, owner, { name: 'Partner Sync Renamed', email: 'sync@example.sa' })
    expect(renamed.statusCode, renamed.body).toBe(200)
    expect((await partnerOfCustomer(customer._id))[0]).toMatchObject({
      id: partner!.id,
      name: 'Partner Sync Renamed',
      email: 'sync@example.sa',
    })

    const deleted = await call('DELETE', `/customers/${customer._id}`, owner)
    expect(deleted.statusCode, deleted.body).toBe(204)
    const archived = await partnerOfCustomer(customer._id)
    expect(archived).toHaveLength(1)
    expect(archived[0]).toMatchObject({ id: partner!.id, active: false })
  })

  it('does the same for a supplier, Arabic name included', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/procurement/suppliers', owner, {
      name: 'Partner Sync Supplier',
      nameAr: 'مورد المزامنة',
      contactPhone: '+966 11 000 1234',
    })
    expect(created.statusCode, created.body).toBe(201)
    const supplier = created.json() as { _id: string; partnerId: string | null }
    const [partner] = await rows<PartnerRow>(sql`select * from partners where supplier_id = ${supplier._id}`)
    expect(partner).toMatchObject({ kind: 'vendor', name: 'Partner Sync Supplier', name_ar: 'مورد المزامنة', phone: '+966 11 000 1234' })
    expect(supplier.partnerId).toBe(partner!.id)

    const renamed = await call('PATCH', `/procurement/suppliers/${supplier._id}`, owner, { nameAr: 'مورد جديد' })
    expect(renamed.statusCode, renamed.body).toBe(200)
    const [after] = await rows<PartnerRow>(sql`select * from partners where supplier_id = ${supplier._id}`)
    expect(after!.name_ar).toBe('مورد جديد')
  })
})

describe('the partners collection', () => {
  async function aCustomerPartner(): Promise<{ customerId: string; partnerId: string }> {
    const owner = await harness.token('owner')
    const created = await call('POST', '/customers', owner, { name: 'Partner Writer Customer', phone: phone() })
    expect(created.statusCode, created.body).toBe(201)
    const customer = created.json() as { _id: string; partnerId: string }
    return { customerId: customer._id, partnerId: customer.partnerId }
  }

  it('is invisible to another organization', async () => {
    const { partnerId } = await aCustomerPartner()
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const list = await call('GET', '/partners?pageSize=200', other)
    expect(list.statusCode, list.body).toBe(200)
    const listed = (list.json() as { rows: { _id: string; orgId?: string }[] }).rows
    expect(listed.some((row) => row._id === partnerId)).toBe(false)
    const [ours] = await rows<{ n: number }>(sql`select count(*)::int as n from partners where org_id = ${SEED.orgId}`)
    expect(listed.length).toBeLessThan(ours!.n)
    expect((await call('GET', `/partners/${partnerId}`, other)).statusCode).toBe(404)
    const refused = await call('PATCH', `/partners/${partnerId}`, other, { vatNumber: '300000000000003' })
    expect(refused.statusCode).toBe(404)
  })

  it('stores identification and the National Address, and refuses a VAT number that fails the 15-digit rule', async () => {
    const { partnerId } = await aCustomerPartner()
    const accountant = await harness.token('owner')
    const bad = await call('PATCH', `/partners/${partnerId}`, accountant, { vatNumber: '30000000000003' })
    expect(bad.statusCode, bad.body).toBe(400)
    const notThree = await call('PATCH', `/partners/${partnerId}`, accountant, { vatNumber: '200000000000002' })
    expect(notThree.statusCode, notThree.body).toBe(400)

    const ok = await call('PATCH', `/partners/${partnerId}`, accountant, {
      vatNumber: '310123456700003',
      crNumber: '1010123456',
      buildingNumber: '2929',
      street: 'King Fahd Road',
      streetAr: 'طريق الملك فهد',
      district: 'Al Olaya',
      districtAr: 'العليا',
      city: 'Riyadh',
      cityAr: 'الرياض',
      postalCode: '12271',
      additionalNumber: '7788',
      shortAddress: 'RRRD2929',
      customerKind: 'fleet',
      creditLimitHalalas: 5_000_000,
    })
    expect(ok.statusCode, ok.body).toBe(200)
    expect(ok.json()).toMatchObject({
      vatNumber: '310123456700003',
      cityAr: 'الرياض',
      customerKind: 'fleet',
      creditLimitHalalas: 5_000_000,
      customerRank: 1,
    })
  })

  it('stores a VAT and a CR number typed in Arabic digits as ASCII', async () => {
    const { partnerId } = await aCustomerPartner()
    const saved = await call('PATCH', `/partners/${partnerId}`, await harness.token('owner'), {
      vatNumber: '٣٠٠٠٠٠٢٢٢٠٠٠٠٠٣',
      crNumber: ' ۱۰۱۰۰۰۰۰۰۲ ',
    })
    expect(saved.statusCode, saved.body).toBe(200)
    const stored = await rows<{ vat_number: string; cr_number: string }>(
      sql`select vat_number, cr_number from partners where id = ${partnerId}`,
    )
    expect(stored).toEqual([{ vat_number: '300000222000003', cr_number: '1010000002' }])
  })

  it('refuses an override account of the wrong type and an edit of a mirrored field', async () => {
    const { partnerId } = await aCustomerPartner()
    const owner = await harness.token('owner')
    const [income] = await rows<{ id: string }>(
      sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and account_type = 'income' and deleted_at is null limit 1`,
    )
    const wrong = await call('PATCH', `/partners/${partnerId}`, owner, { receivableAccountId: income!.id })
    expect(wrong.statusCode, wrong.body).toBe(400)
    expect(wrong.json()).toMatchObject({ error: { field: 'receivableAccountId' } })

    const renamed = await call('PATCH', `/partners/${partnerId}`, owner, { name: 'Not here' })
    expect(renamed.statusCode, renamed.body).toBe(400)
    const vendor = await call('PATCH', `/partners/${partnerId}`, owner, { kind: 'vendor' })
    expect(vendor.statusCode, vendor.body).toBe(400)
  })

  it('needs the module of each side its kind covers', async () => {
    const { partnerId } = await aCustomerPartner()
    /* Procurement reads partners (the supplier directory's module) but holds
     * no grant on customers, so it may not edit a customer's partner. */
    const procurement = await harness.token('procurement')
    expect((await call('GET', `/partners/${partnerId}`, procurement)).statusCode).toBe(200)
    expect((await call('PATCH', `/partners/${partnerId}`, procurement, { crNumber: '1010123456' })).statusCode).toBe(403)
    /* A technician holds neither customers:e nor procurement:e. */
    const technician = await harness.token('technician')
    expect((await call('PATCH', `/partners/${partnerId}`, technician, { crNumber: '1010123456' })).statusCode).toBe(403)
    /* And a partner that is not a customer's needs procurement:c to create. */
    const advisor = await harness.token('advisor')
    const vendor = await call('POST', '/partners', advisor, { kind: 'vendor', name: 'Advisor Vendor' })
    expect(vendor.statusCode, vendor.body).toBe(403)
    const created = await call('POST', '/partners', await harness.token('owner'), {
      kind: 'both',
      name: 'Standalone Partner',
      isCompany: true,
      iban: 'SA03 8000 0000 6080 1016 7519',
    })
    expect(created.statusCode, created.body).toBe(201)
    expect(created.json()).toMatchObject({ kind: 'both', customerRank: 1, supplierRank: 1, iban: 'SA0380000000608010167519' })
  })
})

describe('journal entries name their partner', () => {
  it('resolves a partner id and an F1-04 customer id alike', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/customers', owner, { name: 'Ledger Partner Customer', phone: phone() })
    const customer = created.json() as { _id: string; partnerId: string }
    const draft = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/invoices',
      headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() },
      payload: {
        customerId: customer._id,
        customerName: 'Ledger Partner Customer',
        dueDate: '2031-12-31',
        lines: [{ description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
      },
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const invoiceId = (draft.json() as { _id: string })._id
    expect((await call('POST', `/invoices/${invoiceId}/issue`, owner, {})).statusCode).toBe(200)
    const [entry] = await rows<{ id: string; code: string; partner_id: string }>(
      sql`select id, code, partner_id from journal_entries where source = 'invoice' and source_id = ${invoiceId}`,
    )
    expect(entry!.partner_id).toBe(customer.partnerId)
    const lines = await rows<{ partner_id: string | null }>(
      sql`select partner_id from journal_lines where journal_entry_id = ${entry!.id} and partner_id is not null`,
    )
    expect(lines.map((l) => l.partner_id)).toEqual([customer.partnerId])

    const accountant = await harness.token('accountant')
    const presented = await call('GET', `/accounting/journal-entries/${encodeURIComponent(entry!.code)}`, accountant)
    expect(presented.statusCode, presented.body).toBe(200)
    expect(presented.json()).toMatchObject({
      partnerId: customer.partnerId,
      resolvedPartnerId: customer.partnerId,
      partnerName: 'Ledger Partner Customer',
    })

    /* An entry F1-04 posted names the customers id; the presenter resolves it
     * through the partner's back-reference. Written as a draft, then posted,
     * as `postJournalEntry` does. */
    const [account] = await rows<{ id: string; code: string }>(
      sql`select id, code from chart_of_accounts where org_id = ${SEED.orgId} and code = '1100'`,
    )
    const [cash] = await rows<{ id: string; code: string }>(
      sql`select id, code from chart_of_accounts where org_id = ${SEED.orgId} and code = '1000'`,
    )
    const legacyId = '01JLEGACYPARTNERENTRY00001'
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`insert into journal_entries (id, org_id, branch_id, code, entry_date, status, partner_id, debit_halalas, credit_halalas)
        values (${legacyId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'JE-LEGACY-PARTNER', '2026-01-02', 'draft', ${customer._id}, 100, 100)`)
      await tx.execute(sql`insert into journal_lines (id, org_id, branch_id, journal_entry_id, account_id, account_code, debit_halalas, credit_halalas, sort)
        values ('01JLEGACYPARTNERLINE000001', ${SEED.orgId}, ${SEED.mainBranchId}, ${legacyId}, ${account!.id}, ${account!.code}, 100, 0, 0),
               ('01JLEGACYPARTNERLINE000002', ${SEED.orgId}, ${SEED.mainBranchId}, ${legacyId}, ${cash!.id}, ${cash!.code}, 0, 100, 1)`)
      await tx.execute(sql`update journal_entries set status = 'posted' where id = ${legacyId}`)
    })
    const legacy = await call('GET', '/accounting/journal-entries/JE-LEGACY-PARTNER', accountant)
    expect(legacy.statusCode, legacy.body).toBe(200)
    expect(legacy.json()).toMatchObject({
      partnerId: customer._id,
      resolvedPartnerId: customer.partnerId,
      partnerName: 'Ledger Partner Customer',
    })
  })
})
