/** Prices the parts of the catalogue that carry no cost (task 3.3.3).
 *
 *      npm run db:backfill-part-costs              # a dry run: it prints what it would price
 *      npm run db:backfill-part-costs -- --write   # and writes it
 *      npm run db:backfill-part-costs -- --org <id> # one organization only
 *
 *  **The number is the organization's own.** A part's cost is what that
 *  workshop paid for it, so the only source this script will use is the
 *  organization's own purchase history: the unit price of the most recent
 *  purchase-order line for that SKU that was actually received. A price on a
 *  draft order was never agreed with anybody, so it is not a cost; and a part
 *  with no received purchase history is left alone and reported, because a
 *  number this codebase invented would be a number nobody chose.
 *
 *  **A dry run is the default.** The script prints what it would write and
 *  writes nothing until `--write` is given, because the next step (the
 *  `parts.cost_halalas` NOT NULL migration, 0184) refuses to run while any
 *  part still has no cost. The parts this script cannot price therefore have
 *  to be set by a person first, and the report names them.
 *
 *  Listing the organizations is the one cross-tenant read, on the admin
 *  connection under the platform scope (as `backfill-finance-setup.ts` does).
 *  Each organization is then priced in its own transaction, with the tenant
 *  context set to that organization, so RLS refuses any row outside it. One
 *  organization failing does not stop the rest.
 */
import { sql } from 'drizzle-orm'
import { and, eq, isNull } from 'drizzle-orm'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parts } from '../src/db/schema'
import { createDb, type Database } from '../src/db/client'
import { applyTenantContext, type Tx } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'

export interface PartCostPlan {
  partId: string
  sku: string
  name: string
  /** What the organization's own purchase history says the part costs. */
  costHalalas: number | null
  /** Where that price came from, for the report. */
  source: string | null
  /** A part that was removed from the catalogue still holds a row. */
  deleted: boolean
}

export interface PartCostOrgResult {
  orgId: string
  orgName: string
  /** Every part that had no cost, with the price this run found for it. */
  plan: PartCostPlan[]
  /** How many of them this run could price. */
  priced: number
  /** The parts this run could not price: they need a person. */
  unpriceable: PartCostPlan[]
  /** The parts this run actually wrote (zero in a dry run). */
  written: number
}

export interface PartCostBackfillSummary {
  lines: PartCostOrgResult[]
  priced: number
  unpriceable: number
  written: number
  failed: number
}

export interface PartCostOptions {
  /** Write the prices. Without it the run is a dry run and writes nothing. */
  write?: boolean
  /** Price one organization only; without it every organization is priced. */
  orgId?: string
}

/** The price the organization itself paid for a part, if it ever bought one.
 *  The most recent received purchase-order line for that SKU wins: it is the
 *  price the workshop last agreed, which is closer to today's cost than an
 *  older order. Read inside the organization's own transaction, so the rows
 *  are the ones that organization's tenant context can see. */
async function purchasePriceOf(
  tx: Tx,
  orgId: string,
  sku: string,
): Promise<{ costHalalas: number; source: string } | null> {
  const rows = (await tx.execute(sql`
    select l.unit_price_halalas as cost, o.code as code
      from purchase_order_lines l
      join purchase_orders o on o.id = l.purchase_order_id and o.org_id = l.org_id
     where l.org_id = ${orgId}
       and l.part_sku = ${sku}
       and l.received_qty > 0
       and l.deleted_at is null
       and o.deleted_at is null
       and o.status <> 'draft'
     order by o.received_at desc nulls last, l.created_at desc
     limit 1
  `)) as unknown as { cost: string; code: string }[]
  const row = rows[0]
  if (!row) return null
  return { costHalalas: Number(row.cost), source: `purchase order ${row.code}` }
}

/** Prices every part of one organization that carries no cost. */
export async function backfillPartCostsForOrg(
  db: Database,
  org: { orgId: string; orgName: string; ownerId: string | null },
  options: PartCostOptions,
  log: (line: string) => void = () => {},
): Promise<PartCostOrgResult> {
  const result = await db.transaction(async (tx) => {
    await applyTenantContext(tx, {
      userId: org.ownerId ?? 'system',
      orgId: org.orgId,
      branchId: null,
      role: 'owner',
      scope: 'all',
      name: 'part-cost-backfill',
    })

    /* Every part without a cost, removed from the catalogue included: the
     * NOT NULL migration covers every row, so a soft-deleted part with no
     * cost would stop it. */
    const unpriced = await tx
      .select({
        id: parts.id,
        sku: parts.sku,
        name: parts.name,
        deletedAt: parts.deletedAt,
      })
      .from(parts)
      .where(and(eq(parts.orgId, org.orgId), isNull(parts.costHalalas)))

    const plan: PartCostPlan[] = []
    for (const row of unpriced) {
      const price = await purchasePriceOf(tx, org.orgId, row.sku)
      plan.push({
        partId: row.id,
        sku: row.sku,
        name: row.name,
        costHalalas: price?.costHalalas ?? null,
        source: price?.source ?? null,
        deleted: row.deletedAt !== null,
      })
    }

    let written = 0
    if (options.write) {
      for (const entry of plan) {
        if (entry.costHalalas === null) continue
        const updated = await tx
          .update(parts)
          .set({ costHalalas: entry.costHalalas, updatedBy: org.ownerId ?? 'system' })
          .where(and(eq(parts.id, entry.partId), eq(parts.orgId, org.orgId), isNull(parts.costHalalas)))
          .returning({ id: parts.id })
        if (updated.length > 0) written += 1
      }
    }

    return { plan, written }
  })

  const priced = result.plan.filter((entry) => entry.costHalalas !== null)
  const unpriceable = result.plan.filter((entry) => entry.costHalalas === null)
  for (const entry of priced) {
    log(
      `org ${org.orgId} ${org.orgName}: ${entry.sku} — ${entry.costHalalas} halalas (${entry.source})` +
        (options.write ? ' written' : ' (dry run)'),
    )
  }
  for (const entry of unpriceable) {
    log(
      `org ${org.orgId} ${org.orgName}: ${entry.sku} — no purchase history; set the cost by hand` +
        (entry.deleted ? ' (removed from the catalogue)' : ''),
    )
  }

  return {
    orgId: org.orgId,
    orgName: org.orgName,
    plan: result.plan,
    priced: priced.length,
    unpriceable,
    written: result.written,
  }
}

/** Prices the parts of every organization (or of one, with `options.orgId`). */
export async function backfillPartCosts(
  db: Database,
  options: PartCostOptions = {},
  log: (line: string) => void = () => {},
): Promise<PartCostBackfillSummary> {
  const orgs = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    const scoped = options.orgId
      ? sql`and o.id = ${options.orgId}`
      : sql``
    return (await tx.execute(sql`
      select o.id as org_id, o.name as name,
             (select u.id from users u
               where u.org_id = o.id and u.role = 'owner' and u.deleted_at is null
               order by u.created_at limit 1) as owner_id
        from organizations o
       where o.deleted_at is null
         ${scoped}
       order by o.created_at, o.id
    `)) as unknown as { org_id: string; name: string; owner_id: string | null }[]
  })

  const summary: PartCostBackfillSummary = { lines: [], priced: 0, unpriceable: 0, written: 0, failed: 0 }
  for (const org of orgs) {
    try {
      const line = await backfillPartCostsForOrg(
        db,
        { orgId: org.org_id, orgName: org.name, ownerId: org.owner_id },
        options,
        log,
      )
      summary.lines.push(line)
      summary.priced += line.priced
      summary.unpriceable += line.unpriceable.length
      summary.written += line.written
    } catch (err) {
      summary.failed += 1
      log(`org ${org.org_id} ${org.name}: FAILED ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  log(
    `total: ${summary.lines.length} organization(s), ${summary.priced} part(s) priced, ` +
      `${summary.unpriceable} without a price, ${summary.written} written` +
      (options.write ? '' : ' (dry run — nothing was written)') +
      `, ${summary.failed} failed`,
  )
  return summary
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) {
  loadDotEnvFile()
  const env = loadEnv()
  /* Only the admin role may take the platform scope; the application DSN
   * would quietly run the runtime role cross-tenant. */
  if (!env.DATABASE_ADMIN_URL) {
    console.error('DATABASE_ADMIN_URL is required: only the admin connection lists the organizations.')
    process.exit(1)
  }
  const write = process.argv.includes('--write')
  const orgFlag = process.argv.indexOf('--org')
  const orgId = orgFlag >= 0 ? process.argv[orgFlag + 1] : undefined
  const admin = createDb(env.DATABASE_ADMIN_URL, 1)
  try {
    const summary = await backfillPartCosts(admin.db, { write, orgId }, (line) => console.log(line))
    /* Parts this run could not price stop the NOT NULL migration, so the run
     * says so in its exit code. */
    if (summary.unpriceable > 0) process.exitCode = 1
  } finally {
    await admin.close()
  }
}