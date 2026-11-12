/** The supplier's home board - SUPHome.
 *
 *    GET /partner/supplier/overview
 *
 *  Every figure is a count or a sum over rows the supplier can already read
 *  (its own tables, plus the workshop rows its policies open); nothing is
 *  estimated. A measure with nothing to measure is `null`, not zero: «no
 *  answered requests yet» is not «answered in 0 minutes».
 */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { SupplierOverview } from '@salis/contract'
import type { Database } from '../../db/client'
import { forbidFieldRole, num, supplierRoute } from './common'

export function registerSupplierOverviewRoutes(app: FastifyInstance, deps: { db: Database }): void {
  const { db } = deps

  app.get('/partner/supplier/overview', async (request) => {
    return supplierRoute(db, request, 'v', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const me = ctx.partnerOrgId
      const [row] = (await tx.execute(sql`
        select
          (select count(*) from partner_workshop_links
            where partner_org_id = ${me} and status = 'active' and deleted_at is null) as linked,
          (select count(*) from parts_network_requests r
            where r.deleted_at is null and r.status in ('open', 'quoted')
              and not exists (select 1 from supplier_quotations q
                               where q.request_id = r.id and q.supplier_partner_id = ${me}
                                 and q.deleted_at is null and q.status <> 'withdrawn')) as open_requests,
          (select count(*) from parts_network_requests r
            where r.deleted_at is null and r.status in ('open', 'quoted') and r.urgency = 'urgent'
              and not exists (select 1 from supplier_quotations q
                               where q.request_id = r.id and q.supplier_partner_id = ${me}
                                 and q.deleted_at is null and q.status <> 'withdrawn')) as urgent_requests,
          (select count(*) from purchase_orders po
            where po.deleted_at is null and po.status = 'sent'
              and not exists (select 1 from supplier_fulfilments f
                               where f.purchase_order_id = po.id and f.supplier_partner_id = ${me}
                                 and f.deleted_at is null)) as to_confirm,
          (select count(*) from supplier_fulfilments f
            where f.supplier_partner_id = ${me} and f.deleted_at is null
              and f.status in ('confirmed', 'dispatched')) as to_deliver,
          (select count(*) from supplier_catalog_items i
            where i.org_id = ${principal.orgId} and i.deleted_at is null and i.status = 'active'
              and i.stock_qty > 0 and i.stock_qty <= i.low_stock_threshold) as low_stock,
          (select count(*) from supplier_catalog_items i
            where i.org_id = ${principal.orgId} and i.deleted_at is null and i.status = 'active'
              and i.stock_qty = 0) as out_stock,
          (select coalesce(sum(total_halalas - paid_halalas), 0) from supplier_invoices
            where supplier_partner_id = ${me} and deleted_at is null
              and status in ('issued', 'partially_paid')) as receivables,
          (select coalesce(sum(total_halalas - paid_halalas), 0) from supplier_invoices
            where supplier_partner_id = ${me} and deleted_at is null
              and status in ('issued', 'partially_paid') and due_date < current_date) as overdue,
          (select coalesce(sum(total_halalas), 0) from supplier_invoices
            where supplier_partner_id = ${me} and deleted_at is null
              and status in ('issued', 'partially_paid', 'paid')
              and issue_date >= date_trunc('month', current_date)) as sales_month,
          (select round(avg(extract(epoch from (first_q.at - r.created_at)) / 60))
             from parts_network_requests r
             join lateral (select min(q.created_at) as at from supplier_quotations q
                            where q.request_id = r.id and q.supplier_partner_id = ${me}
                              and q.deleted_at is null) first_q on first_q.at is not null
            where r.deleted_at is null) as avg_response,
          (select round(100.0 * count(*) filter (where f.delivered_at <= po.expected_at) / nullif(count(*), 0))
             from supplier_fulfilments f
             join purchase_orders po on po.id = f.purchase_order_id and po.expected_at is not null
            where f.supplier_partner_id = ${me} and f.deleted_at is null and f.status = 'delivered') as on_time
      `)) as unknown as Array<Record<string, string | number | null>>

      const r = row ?? {}
      const overview: SupplierOverview = {
        linkedWorkshops: num(r.linked),
        openRequests: num(r.open_requests),
        urgentRequests: num(r.urgent_requests),
        ordersToConfirm: num(r.to_confirm),
        ordersToDeliver: num(r.to_deliver),
        lowStockItems: num(r.low_stock),
        outOfStockItems: num(r.out_stock),
        receivablesHalalas: num(r.receivables),
        overdueHalalas: num(r.overdue),
        salesThisMonthHalalas: num(r.sales_month),
        averageResponseMinutes: r.avg_response === null || r.avg_response === undefined ? null : Math.max(0, num(r.avg_response)),
        onTimeDeliveryPercent: r.on_time === null || r.on_time === undefined ? null : num(r.on_time),
      }
      return { overview }
    })
  })
}
