/** The supplier's parts catalogue - SUPCatalog.
 *
 *    GET    /partner/supplier/catalog?filter=all|low|out&q=
 *    POST   /partner/supplier/catalog
 *    PATCH  /partner/supplier/catalog/:id
 *    DELETE /partner/supplier/catalog/:id
 *
 *  The catalogue is the supplier's own data in its HOME organization
 *  (`supplier_catalog_items`, 0156: `p_tenant` only), so there is no
 *  cross-tenant read in this file at all. Prices are halalas.
 */
import { and, asc, eq, ilike, isNull, or, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  supplierCatalogFilter,
  supplierCatalogItemCreate,
  supplierCatalogItemUpdate,
  type SupplierCatalogItemView,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { supplierCatalogItems } from '../../db/schema'
import { conflict, notFound } from '../../http/errors'
import { metaOf } from '../../http/context'
import { forbidFieldRole, idOf, parse, supplierRoute } from './common'

type Row = typeof supplierCatalogItems.$inferSelect

function view(row: Row): SupplierCatalogItemView {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    nameAr: row.nameAr,
    brand: row.brand,
    oemNumber: row.oemNumber,
    condition: row.condition as SupplierCatalogItemView['condition'],
    unitPriceHalalas: row.unitPriceHalalas,
    stockQty: row.stockQty,
    lowStockThreshold: row.lowStockThreshold,
    leadTimeDays: row.leadTimeDays,
    warrantyMonths: row.warrantyMonths,
    status: row.status as SupplierCatalogItemView['status'],
    updatedAt: row.updatedAt.toISOString(),
  }
}

const isOut = sql`${supplierCatalogItems.stockQty} = 0`
const isLow = sql`${supplierCatalogItems.stockQty} > 0 and ${supplierCatalogItems.stockQty} <= ${supplierCatalogItems.lowStockThreshold}`
const LIST_LIMIT = 500

/** A unique violation on the SKU index is a conflict, not a server error. */
function isUniqueViolation(cause: unknown): boolean {
  const e = cause as { code?: string; cause?: { code?: string } }
  return (e.code ?? e.cause?.code) === '23505'
}

export function registerSupplierCatalogRoutes(app: FastifyInstance, deps: { db: Database }): void {
  const { db } = deps

  app.get('/partner/supplier/catalog', async (request) => {
    const query = request.query as { filter?: string; q?: string }
    const filter = supplierCatalogFilter.catch('all').parse(query.filter)
    const q = (query.q ?? '').trim().slice(0, 80)
    return supplierRoute(db, request, 'v', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const live = and(eq(supplierCatalogItems.orgId, principal.orgId), isNull(supplierCatalogItems.deletedAt))
      const search = q
        ? or(
            ilike(supplierCatalogItems.name, `%${q}%`),
            ilike(supplierCatalogItems.nameAr, `%${q}%`),
            ilike(supplierCatalogItems.sku, `%${q}%`),
            ilike(supplierCatalogItems.oemNumber, `%${q}%`),
          )
        : undefined
      const rows = await tx
        .select()
        .from(supplierCatalogItems)
        .where(and(live, search, filter === 'low' ? isLow : filter === 'out' ? isOut : undefined))
        .orderBy(asc(supplierCatalogItems.name))
        .limit(LIST_LIMIT)
      const [counts] = await tx
        .select({
          all: sql<number>`count(*)::int`,
          low: sql<number>`count(*) filter (where ${isLow})::int`,
          out: sql<number>`count(*) filter (where ${isOut})::int`,
        })
        .from(supplierCatalogItems)
        .where(live)
      return { items: rows.map(view), counts: counts ?? { all: 0, low: 0, out: 0 } }
    })
  })

  app.post('/partner/supplier/catalog', async (request, reply) => {
    const input = parse(supplierCatalogItemCreate, request.body)
    const created = await supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      try {
        const [row] = await tx
          .insert(supplierCatalogItems)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            sku: input.sku,
            name: input.name,
            nameAr: input.nameAr || null,
            brand: input.brand || null,
            oemNumber: input.oemNumber || null,
            condition: input.condition,
            unitPriceHalalas: input.unitPriceHalalas,
            stockQty: input.stockQty,
            lowStockThreshold: input.lowStockThreshold ?? 10,
            leadTimeDays: input.leadTimeDays ?? null,
            warrantyMonths: input.warrantyMonths ?? null,
            createdBy: principal.userId,
          })
          .returning()
        await writeAudit(tx, { actor: principal, action: 'create', entity: 'supplier_catalog_item', entityId: row!.id, after: { sku: input.sku }, ...metaOf(request) })
        return view(row!)
      } catch (cause) {
        if (isUniqueViolation(cause)) throw conflict('This SKU already exists in your catalogue for that condition.')
        throw cause
      }
    })
    return reply.code(201).send({ item: created })
  })

  app.patch('/partner/supplier/catalog/:id', async (request) => {
    const id = idOf(request.params, 'Item')
    const input = parse(supplierCatalogItemUpdate, request.body)
    return supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const [row] = await tx
        .update(supplierCatalogItems)
        .set({ ...input, updatedBy: principal.userId })
        .where(and(eq(supplierCatalogItems.id, id), eq(supplierCatalogItems.orgId, principal.orgId), isNull(supplierCatalogItems.deletedAt)))
        .returning()
      if (!row) throw notFound('Item')
      await writeAudit(tx, { actor: principal, action: 'update', entity: 'supplier_catalog_item', entityId: id, after: input, ...metaOf(request) })
      return { item: view(row) }
    })
  })

  app.delete('/partner/supplier/catalog/:id', async (request) => {
    const id = idOf(request.params, 'Item')
    return supplierRoute(db, request, 'd', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const [row] = await tx
        .update(supplierCatalogItems)
        .set({ deletedAt: new Date(), updatedBy: principal.userId })
        .where(and(eq(supplierCatalogItems.id, id), eq(supplierCatalogItems.orgId, principal.orgId), isNull(supplierCatalogItems.deletedAt)))
        .returning({ id: supplierCatalogItems.id })
      if (!row) throw notFound('Item')
      await writeAudit(tx, { actor: principal, action: 'delete', entity: 'supplier_catalog_item', entityId: id, ...metaOf(request) })
      return { id }
    })
  })
}
