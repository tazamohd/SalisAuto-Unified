/** Section 12 — the business-rules test pack (task V5-26).
 *
 *  Seven rules the platform is built around. Each is already relied on by
 *  routes, migrations and other suites; this file is the single place that
 *  states each rule in its own words and pins it at the layer that actually
 *  keeps it true — the database, not a handler that could forget the contract.
 *  A seed script, a repair query, or a future route all write to the same
 *  tables these assertions guard.
 *
 *  The rules, and where each is proved:
 *
 *    1. Money is an integer count of halalas, never a float   — schema scan
 *    2. A contract's eligibility is checked at transaction time — SKIPPED, see below
 *    3. A connection alone grants no access                   — RLS fail-closed
 *    4. Customer progress is derived from recorded events     — append-only ledger
 *    5. One inventory record across channels                  — single stock row
 *    6. The four distinct labour values stay distinct         — SKIPPED, see below
 *    7. A financial transaction links to its originating op    — FK + source keys
 *
 *  Two rules name a feature that is not built yet and are `it.skip`ped with the
 *  blocking task, so the skip is a tracked gap rather than a silent hole:
 *
 *    - Rule 2 (contract eligibility at transaction time) is blocked on
 *      V5-26-FOLLOWUP · FLEET-CONTRACT-ELIGIBILITY. The lifecycle of a fleet
 *      contract (status, dates, renew) exists, but no route refuses to invoice
 *      or open a job against an expired or suspended contract — nothing reads
 *      `fleets.contract_status` at transaction time.
 *
 *    - Rule 6 (the four distinct labour values) is blocked on
 *      V5-26-FOLLOWUP · LABOUR-VALUES. `diag_labour` carries a single `hours`
 *      and a single `rate_halalas`; the four labour magnitudes a repair should
 *      keep distinct — standard/book, estimated, actual and billed — are not
 *      modelled, so there is nothing yet to assert stays distinct.
 *
 *  Rules already covered in depth elsewhere are referenced rather than copied:
 *  the line-quantity exactness in `line-quantity.test.ts`, the money arithmetic
 *  in `rules.test.ts` / `estimate-money.test.ts`, one-posting-per-event in
 *  `journal-source-unique.test.ts`, inventory movement maths in
 *  `inventory-enforcement.test.ts`, and the loyalty earn/tier rules in
 *  `crm-loyalty-rules.test.ts` / `loyalty.test.ts`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { createDb, type DbHandle } from '../src/db/client'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle

beforeAll(async () => {
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_URL)
}, 120_000)

afterAll(async () => {
  if (handle) await handle.close()
})

/** A 26-character ULID-shaped id, unique per call. */
let n = 0
const id = () => `01S12R${String(++n).padStart(20, '0')}`

const ACTOR = '01S12RACTOR0000000000000AA'

/** drizzle-orm 0.45 wraps every query failure in a `DrizzleQueryError` and
 *  hangs the `PostgresError` — which carries `code` and `constraint_name` —
 *  off `.cause`. Reading `.code` from the top-level error yields `undefined`,
 *  so the SQLSTATE has to be looked for down the cause chain. (The same helper
 *  lives in `db-invariants.test.ts` and `line-quantity.test.ts`.) */
function pgError(error: unknown): { code?: string; constraint_name?: string; message?: string } {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate
    current = candidate.cause
  }
  return (error ?? {}) as { code?: string; constraint_name?: string; message?: string }
}

/** Runs `fn` under the seed org's own tenant context (`scope: all`), the
 *  natural plane a handler writes on — so cross-table RLS (a loyalty entry
 *  must see its customer) behaves as it would in production. */
function inOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(handle.db, systemPrincipal(SEED.orgId, ACTOR), fn)
}

/** The driver error a statement raised, or `null` if it was accepted. Returns
 *  the whole `pgError` so a caller can assert on SQLSTATE and constraint name
 *  both — a trigger that `RAISE`s with a chosen ERRCODE is as much the rule as
 *  a CHECK is. */
async function errorOf(statement: ReturnType<typeof sql>): Promise<ReturnType<typeof pgError> | null> {
  try {
    await inOrg((tx) => tx.execute(statement))
    return null
  } catch (error) {
    return pgError(error)
  }
}

async function rowsInOrg<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return inOrg(async (tx) => (await tx.execute(statement)) as unknown as T[])
}

/* ───────────────────────── Rule 1 — money is integer halalas, no floats ──── */

describe('Rule 1 — money is stored as integer halalas, never a float', () => {
  /** The convention `schema.ts` states: any column holding money is `bigint`
   *  and named `*_halalas`, so a `numeric` rounding surprise cannot reach a
   *  ledger. This scans the live columns the committed migrations actually
   *  built, not the schema file — the two can drift, and the money is in the
   *  database. */
  it('has every *_halalas column typed as an exact integer', async () => {
    const offenders = await rowsInOrg<{ table_name: string; column_name: string; data_type: string }>(sql`
      select table_name, column_name, data_type
      from information_schema.columns
      where table_schema = 'public'
        and column_name like '%\\_halalas'
        and data_type not in ('bigint', 'integer')
      order by table_name, column_name`)
    expect(offenders).toEqual([])
  })

  /** A scan that matched nothing would pass vacuously — the lesson
   *  `line-quantity.test.ts` records. Money is pervasive here, so pin a floor:
   *  if this number collapses, the naming convention has been abandoned and the
   *  scan above is no longer watching what it claims to. */
  it('is actually scanning money columns, not an empty set', async () => {
    const [{ count }] = await rowsInOrg<{ count: number }>(sql`
      select count(*)::int as count
      from information_schema.columns
      where table_schema = 'public' and column_name like '%\\_halalas'`)
    expect(count).toBeGreaterThan(100)
  })

  /** The counterpart that keeps the scan honest. A blanket "no float column"
   *  rule would be wrong: a quantity, an hours figure, a voltage reading are
   *  legitimately inexact and must stay that way. The rule is about *money*,
   *  which is why the scan keys on the `_halalas` name rather than the type.
   *  `diag_labour.hours` is the witness — a float that is not money. */
  it('still allows a non-money quantity to be a float', async () => {
    const [{ data_type }] = await rowsInOrg<{ data_type: string }>(sql`
      select data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'diag_labour' and column_name = 'hours'`)
    expect(data_type).toBe('double precision')
  })
})

/* ───────────────────────── Rule 3 — a connection alone grants no access ──── */

describe('Rule 3 — a database connection alone grants no access', () => {
  /** The application role is not a superuser and does not have BYPASSRLS —
   *  everything below depends on that, because a superuser DSN would silently
   *  read every tenant's rows while this suite still passed. */
  it('connects as a role that row-level security applies to', async () => {
    const [role] = (await handle.db.execute(sql`
      select rolsuper, rolbypassrls from pg_roles where rolname = current_user`)) as unknown as {
      rolsuper: boolean
      rolbypassrls: boolean
    }[]
    expect(role.rolsuper).toBe(false)
    expect(role.rolbypassrls).toBe(false)
  })

  /** The seed left real customers in the org — proved here so the empty read
   *  below is a denial, not an empty table. */
  it('has tenant rows to be denied', async () => {
    const [{ count }] = await rowsInOrg<{ count: number }>(sql`select count(*)::int as count from customers`)
    expect(count).toBeGreaterThan(0)
  })

  /** A bare connection — authenticated to the database, but with no tenant
   *  context set — reads nothing. `app_org()` is unset, so every tenant
   *  policy's predicate matches no row. Being connected is not being
   *  authorized; the authorization is the context a handler pins, and this
   *  query never pins one. */
  it('reads zero tenant rows with no tenant context pinned', async () => {
    const [row] = (await handle.db.execute(sql`
      select current_setting('app.org_id', true) as org,
             (select count(*)::int from customers) as visible`)) as unknown as {
      org: string | null
      visible: number
    }[]
    expect(row.org ?? '').toBe('')
    expect(row.visible).toBe(0)
  })

  /** The portal's fail-closed case. A customer token carries org and scope but,
   *  until it names a `customers` row, `app_customer()` is null and every
   *  `r_self` predicate matches nothing. A link to an organization — a login
   *  that is "connected" to the tenant — is not by itself a grant to read it. */
  it('reads zero rows for a customer scope that names no customer', async () => {
    const principal = {
      userId: 'public',
      orgId: SEED.orgId,
      branchId: null,
      role: 'customer' as const,
      scope: 'self' as const,
      customerId: null,
      name: 'connected, unidentified',
    }
    const [{ count }] = (await withTenant(handle.db, principal, async (tx) =>
      (await tx.execute(sql`select count(*)::int as count from customers`)) as unknown as { count: number }[],
    ))
    expect(count).toBe(0)
  })
})

/* ──────────────── Rule 4 — customer progress is derived from events ──────── */

describe('Rule 4 — customer progress is derived from recorded events', () => {
  /** There is no running total to corrupt. The customers table holds no stored
   *  points, tier or loyalty balance — a balance is `SUM(points)` over the
   *  loyalty ledger and lives nowhere else, so progress is always the events
   *  and never a cached number that could disagree with them. */
  it('stores no points, tier or balance column on the customer', async () => {
    const stored = await rowsInOrg<{ column_name: string }>(sql`
      select column_name from information_schema.columns
      where table_schema = 'public' and table_name = 'customers'
        and (column_name ilike '%point%' or column_name ilike '%tier%'
             or column_name ilike '%loyal%' or column_name ilike '%balance%')`)
    expect(stored).toEqual([])
  })

  /** The ledger is append-only in the database, not merely by convention: an
   *  UPDATE is rejected by a trigger (SQLSTATE 42501), so a recorded event
   *  cannot be quietly edited after the fact. */
  it('refuses to update a recorded loyalty event', async () => {
    const customerId = id()
    const entryId = id()
    await inOrg(async (tx) => {
      await tx.execute(sql`
        insert into customers (id, org_id, name, phone)
        values (${customerId}, ${SEED.orgId}, 'Loyalty subject', ${'+96650' + id().slice(-7)})`)
      await tx.execute(sql`
        insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
        values (${entryId}, ${SEED.orgId}, ${customerId}, 'adjust', 100, 'staff')`)
    })
    const error = await errorOf(sql`update loyalty_entries set points = 999 where id = ${entryId}`)
    expect(error?.code).toBe('42501')
  })

  /** The same append-only rule for deletes — a progress event, once recorded,
   *  stays recorded. */
  it('refuses to delete a recorded loyalty event', async () => {
    const customerId = id()
    const entryId = id()
    await inOrg(async (tx) => {
      await tx.execute(sql`
        insert into customers (id, org_id, name, phone)
        values (${customerId}, ${SEED.orgId}, 'Loyalty subject', ${'+96650' + id().slice(-7)})`)
      await tx.execute(sql`
        insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
        values (${entryId}, ${SEED.orgId}, ${customerId}, 'adjust', 100, 'staff')`)
    })
    const error = await errorOf(sql`delete from loyalty_entries where id = ${entryId}`)
    expect(error?.code).toBe('42501')
  })

  /** Because the balance is the sum of events, an event that would drive it
   *  below zero is the one the ledger must refuse — a customer cannot redeem
   *  progress they never earned. The guard reconstructs the balance from the
   *  recorded entries and rejects the redemption rather than letting a stored
   *  total go negative. */
  it('refuses a redemption the recorded events do not cover', async () => {
    const customerId = id()
    await inOrg(async (tx) => {
      await tx.execute(sql`
        insert into customers (id, org_id, name, phone)
        values (${customerId}, ${SEED.orgId}, 'Redeemer', ${'+96650' + id().slice(-7)})`)
      await tx.execute(sql`
        insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
        values (${id()}, ${SEED.orgId}, ${customerId}, 'adjust', 100, 'staff')`)
    })
    const error = await errorOf(sql`
      insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
      values (${id()}, ${SEED.orgId}, ${customerId}, 'redeem', -150, 'staff')`)
    expect(error?.code).toBe('23514')
    expect(error?.constraint_name).toBe('loyalty_entries_balance_non_negative')
  })

  /** And the positive case, so the rule is not "refuse everything": a
   *  redemption within the recorded balance is accepted, and the balance read
   *  back is exactly the sum of the events. */
  it('accepts a redemption within balance and reports the summed progress', async () => {
    const customerId = id()
    await inOrg(async (tx) => {
      await tx.execute(sql`
        insert into customers (id, org_id, name, phone)
        values (${customerId}, ${SEED.orgId}, 'Earner', ${'+96650' + id().slice(-7)})`)
      await tx.execute(sql`
        insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
        values (${id()}, ${SEED.orgId}, ${customerId}, 'adjust', 100, 'staff')`)
      await tx.execute(sql`
        insert into loyalty_entries (id, org_id, customer_id, kind, points, source)
        values (${id()}, ${SEED.orgId}, ${customerId}, 'redeem', -40, 'staff')`)
    })
    const [{ balance }] = await rowsInOrg<{ balance: number }>(sql`
      select coalesce(sum(points), 0)::int as balance
      from loyalty_entries where customer_id = ${customerId}`)
    expect(balance).toBe(60)
  })
})

/* ──────────────── Rule 5 — one inventory record across channels ──────────── */

describe('Rule 5 — one inventory record, shared across channels', () => {
  /** On-hand lives on exactly one table. There is no second stock column on a
   *  per-channel table that could drift from this one — the customer
   *  marketplace is a flag on the same row, not a separate stock book. */
  it('keeps on-hand stock on a single table', async () => {
    const tables = await rowsInOrg<{ table_name: string }>(sql`
      select table_name from information_schema.columns
      where table_schema = 'public' and column_name = 'on_hand'
      order by table_name`)
    expect(tables.map((t) => t.table_name)).toEqual(['parts'])
  })

  /** One record per part, per org: a second row with the same SKU is refused
   *  by the unique index, so a channel cannot quietly open a parallel stock
   *  record for the same part. */
  it('refuses a second stock record for the same SKU', async () => {
    const sku = 'SKU-' + id()
    await inOrg((tx) =>
      tx.execute(sql`
        insert into parts (id, org_id, name, sku, price_halalas, on_hand)
        values (${id()}, ${SEED.orgId}, 'Brake pad', ${sku}, 9000, 7)`),
    )
    const error = await errorOf(sql`
      insert into parts (id, org_id, name, sku, price_halalas, on_hand)
      values (${id()}, ${SEED.orgId}, 'Brake pad (duplicate SKU)', ${sku}, 9000, 3)`)
    expect(error?.code).toBe('23505')
    expect(error?.constraint_name).toBe('parts_org_sku_idx')
  })

  /** Making a part visible to the customer channel does not fork its stock:
   *  the marketplace reads the same `on_hand` the workshop does, because it is
   *  the same row. Flipping `customer_visible` leaves the one quantity
   *  untouched. */
  it('serves the same on-hand to the customer channel and the workshop', async () => {
    const partId = id()
    await inOrg((tx) =>
      tx.execute(sql`
        insert into parts (id, org_id, name, sku, price_halalas, on_hand, customer_visible)
        values (${partId}, ${SEED.orgId}, 'Oil filter', ${'SKU-' + id()}, 4500, 12, false)`),
    )
    await inOrg((tx) => tx.execute(sql`update parts set customer_visible = true where id = ${partId}`))
    const [part] = await rowsInOrg<{ on_hand: number; customer_visible: boolean }>(sql`
      select on_hand, customer_visible from parts where id = ${partId}`)
    expect(part.customer_visible).toBe(true)
    expect(part.on_hand).toBe(12)
  })
})

/* ──────────── Rule 7 — a financial transaction links to its origin ───────── */

describe('Rule 7 — a financial transaction links to its originating operation', () => {
  /** A credit note is a financial document that exists only because an invoice
   *  did. The foreign key makes that non-negotiable: a credit note naming an
   *  invoice that does not exist is rejected (SQLSTATE 23503), so a financial
   *  transaction cannot point at an origin that is not there. */
  it('refuses a credit note whose originating invoice does not exist', async () => {
    const error = await errorOf(sql`
      insert into credit_notes
        (id, org_id, code, customer_name, reason_code, reason,
         invoice_id, invoice_code, invoice_issued_at)
      values (${id()}, ${SEED.orgId}, ${'CN-' + id()}, 'Ghost customer', 'correction',
              'wrong amount billed', ${id()}, 'INV-does-not-exist', now())`)
    expect(error?.code).toBe('23503')
  })

  /** And the link cannot be severed after the fact: an invoice with a credit
   *  note against it cannot be deleted (ON DELETE RESTRICT), so the financial
   *  transaction stays attached to the operation it came from. */
  it('refuses to delete an invoice a credit note is linked to', async () => {
    const invoiceId = id()
    await inOrg(async (tx) => {
      await tx.execute(sql`
        insert into invoices (id, org_id, code, customer_name, due_date)
        values (${invoiceId}, ${SEED.orgId}, ${'INV-' + id()}, 'Fleet Co', current_date)`)
      await tx.execute(sql`
        insert into credit_notes
          (id, org_id, code, customer_name, reason_code, reason,
           invoice_id, invoice_code, invoice_issued_at)
        values (${id()}, ${SEED.orgId}, ${'CN-' + id()}, 'Fleet Co', 'correction',
                'partial refund', ${invoiceId}, 'INV-linked', now())`)
    })
    const error = await errorOf(sql`delete from invoices where id = ${invoiceId}`)
    expect(error?.code).toBe('23503')
  })

  /** A journal posting carries the operation that produced it — `source` names
   *  the kind (`invoice`, `payment`, `goods_receipt`) and `source_id` the
   *  document — so a posting is traceable back to its business event. Here the
   *  columns and their index are asserted present; the one-posting-per-event
   *  uniqueness is proved in `journal-source-unique.test.ts`. */
  it('carries source and source_id on every journal entry, indexed for lookup', async () => {
    const columns = await rowsInOrg<{ column_name: string }>(sql`
      select column_name from information_schema.columns
      where table_schema = 'public' and table_name = 'journal_entries'
        and column_name in ('source', 'source_id')
      order by column_name`)
    expect(columns.map((c) => c.column_name)).toEqual(['source', 'source_id'])

    const [index] = await rowsInOrg<{ indexdef: string }>(sql`
      select indexdef from pg_indexes
      where tablename = 'journal_entries' and indexname = 'journal_entries_source_idx'`)
    expect(index?.indexdef).toMatch(/\(org_id, source, source_id\)/)
  })
})

/* ──────────────────────── Rules not yet built — tracked skips ────────────── */

describe('Rule 2 — a contract is eligible only at transaction time', () => {
  /** Blocked on V5-26-FOLLOWUP · FLEET-CONTRACT-ELIGIBILITY.
   *
   *  The fleet contract lifecycle is built — `fleets.contract_status`,
   *  `contract_start_date`/`contract_end_date`, and the status machine with its
   *  renew action (`routes/fleets.ts`, `FLEET_CONTRACT_STATUS_TRANSITIONS`).
   *  What does not exist is the gate the rule names: no invoice, estimate or
   *  job-card route reads the contract's status or dates before letting a
   *  transaction be created against it, so an expired or suspended contract can
   *  still be billed. There is no server behaviour to assert against yet.
   *
   *  When built, this proves the gate: a fleet whose contract_end_date is past
   *  (or whose contract_status is 'expired'/'suspended') is refused at the
   *  point a transaction is raised against it, and an active one is accepted. */
  it.skip('[blocked: V5-26-FOLLOWUP · FLEET-CONTRACT-ELIGIBILITY] refuses a transaction against an expired or suspended contract', () => {
    // Pending the transaction-time eligibility gate on fleet contracts.
  })
})

describe('Rule 6 — the four distinct labour values stay distinct', () => {
  /** Blocked on V5-26-FOLLOWUP · LABOUR-VALUES.
   *
   *  The rule is that a repair's labour is four distinct magnitudes that must
   *  not be collapsed into one: the standard/book time, the estimated time
   *  quoted, the actual time clocked, and the time finally billed. The only
   *  labour table today, `diag_labour`, carries a single `hours` and a single
   *  `rate_halalas` — one value, not four — and nothing joins a standard,
   *  estimated, actual and billed figure for the same job. The feature that
   *  would keep the four distinct does not exist, so there is nothing to
   *  assert stays distinct.
   *
   *  When built, this proves the four are stored and reported separately and
   *  that none is silently derived from (or overwritten by) another. */
  it.skip('[blocked: V5-26-FOLLOWUP · LABOUR-VALUES] keeps standard, estimated, actual and billed labour as four distinct values', () => {
    // Pending the job-costing labour model that records all four magnitudes.
  })
})
