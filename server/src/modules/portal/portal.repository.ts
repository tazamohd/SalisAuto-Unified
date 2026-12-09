/** Portal data access: the only file in this module that builds queries.
 *
 *  Every function takes the caller's transaction (`tx`), so row-level security
 *  is whatever the caller opened with `withTenant`. That matters more here than
 *  anywhere: most reads below name no caller at all, because which customer,
 *  job card or supplier is "mine" is the `r_self` / `r_own` / `r_external`
 *  policy's answer, not a predicate. Nothing here decides anything; the rules
 *  live in `portal.service.ts`. */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { ulid } from 'ulid'
import { REVIEWABLE_JOB_STATUSES } from '@salis/contract'
import { branches, customerFeedback, customers, jobCards, portalContactPrefs, portalMessages } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Open jobs are the ones still in the workshop: documentation and tools are
 *  for work to be done, not for delivered cars. */
const OPEN_JOB_STATUSES = sql`('pending','in_progress','completed')`

/* ------------------------------------------------------ contact preferences */

export interface PrefsRow {
  phone: string | null
  preferred_language: string | null
  notify_sms: boolean
  notify_email: boolean
  notify_whatsapp: boolean
}

/** The caller's own preference row, by RLS alone: under every portal scope
 *  `portal_contact_prefs` narrows to `user_id = app_user()`. */
export async function findOwnPrefs(tx: Tx): Promise<PrefsRow | undefined> {
  const [row] = await rows<PrefsRow>(
    tx,
    sql`select phone, preferred_language, notify_sms, notify_email, notify_whatsapp
          from ${portalContactPrefs}
         where deleted_at is null
         limit 1`,
  )
  return row
}

/** Upserts the caller's own preference row. `user_id` is the principal's; the
 *  policies' `WITH CHECK` refuses any other. */
export async function upsertOwnPrefs(
  tx: Tx,
  principal: Principal,
  branchId: string | null,
  changes: Record<string, unknown>,
): Promise<void> {
  await tx
    .insert(portalContactPrefs)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId,
      userId: principal.userId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
      ...changes,
    })
    .onConflictDoUpdate({
      target: [portalContactPrefs.orgId, portalContactPrefs.userId],
      set: { ...changes, updatedBy: principal.userId, updatedAt: new Date() },
    })
}

/* ---------------------------------------------------------------- customer */

export interface OwnCustomer {
  id: string
  name: string
  phone: string
  email: string | null
  branch_id: string | null
}

/** Up to two `customers` rows the caller can see. Under `r_self` there is at
 *  most one; the service refuses two rather than pick. */
export async function listVisibleCustomers(tx: Tx): Promise<OwnCustomer[]> {
  return rows<OwnCustomer>(
    tx,
    sql`select id, name, phone, email, branch_id from ${customers} where deleted_at is null limit 2`,
  )
}

export async function findBranchName(tx: Tx, branchId: string): Promise<string | null> {
  const [branch] = await rows<{ name: string }>(
    tx,
    sql`select name from ${branches} where id = ${branchId} and deleted_at is null limit 1`,
  )
  return branch?.name ?? null
}

export async function updateCustomer(
  tx: Tx,
  principal: Principal,
  customerId: string,
  changes: Record<string, unknown>,
): Promise<void> {
  await tx
    .update(customers)
    .set({ ...changes, updatedBy: principal.userId, updatedAt: new Date() })
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
}

/** A live customer by id, as far as the caller's RLS lets them see it. */
export async function findCustomer(tx: Tx, id: string): Promise<{ id: string; branchId: string | null } | undefined> {
  const [customer] = await tx
    .select({ id: customers.id, branchId: customers.branchId })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  return customer
}

export interface UpcomingAppointmentRow {
  id: string
  scheduled_date: string
  time_label: string
  service_label: string | null
  vehicle_label: string | null
  plate: string | null
  status: string
}

export async function listUpcomingAppointments(tx: Tx): Promise<UpcomingAppointmentRow[]> {
  return rows<UpcomingAppointmentRow>(
    tx,
    sql`select id, to_char(scheduled_date, 'YYYY-MM-DD') as scheduled_date, time_label,
               service_label, vehicle_label, plate, status
          from appointments
         where deleted_at is null
           and scheduled_date >= current_date
           and status in ('confirmed','awaiting')
         order by scheduled_date, start_minute
         limit 50`,
  )
}

export interface VehicleDueRow {
  id: string
  plate: string
  make_model: string
  last_service_on: string | null
  due_on: string | null
  overdue: boolean | null
}

/** Due date = last recorded service + the configured interval, in SQL so the
 *  arithmetic is on dates, not on a client clock. */
export async function listVehiclesWithDueDates(tx: Tx, intervalDays: number | null): Promise<VehicleDueRow[]> {
  return rows<VehicleDueRow>(
    tx,
    sql`select id, plate, make_model,
               to_char(last_service_at, 'YYYY-MM-DD') as last_service_on,
               case when last_service_at is null or ${intervalDays}::int is null then null
                    else to_char((last_service_at::date + ${intervalDays}::int), 'YYYY-MM-DD') end as due_on,
               case when last_service_at is null or ${intervalDays}::int is null then null
                    else (last_service_at::date + ${intervalDays}::int) < current_date end as overdue
          from vehicles
         where deleted_at is null
         order by plate`,
  )
}

export interface SummaryCountsRow {
  active_jobs: number
  ready_jobs: number
  estimates_awaiting: number
  estimates_awaiting_halalas: string | number
  invoices_outstanding: number
  outstanding_halalas: string | number
  upcoming_appointments: number
  invoices_total: number
  paid_halalas: string | number
  invoices_settled: number
}

export async function summaryCounts(tx: Tx): Promise<SummaryCountsRow | undefined> {
  const [counts] = await rows<SummaryCountsRow>(
    tx,
    sql`select
          (select count(*)::int from job_cards where deleted_at is null and status in ('pending','in_progress')) as active_jobs,
          (select count(*)::int from job_cards where deleted_at is null and status = 'completed') as ready_jobs,
          (select count(*)::int from estimates where deleted_at is null and status = 'sent') as estimates_awaiting,
          (select coalesce(sum(total_halalas), 0)::bigint from estimates where deleted_at is null and status = 'sent') as estimates_awaiting_halalas,
          (select count(*)::int from invoices where deleted_at is null and status in ('unpaid','partial','overdue')) as invoices_outstanding,
          -- Outstanding is total − paid − credit_applied (drizzle/0032), the
          -- balance the invoice, payment and finance-report routes all use;
          -- applied credit reduced the receivable just as a payment did.
          (select coalesce(sum(total_halalas - paid_halalas - credit_applied_halalas), 0)::bigint from invoices where deleted_at is null and status in ('unpaid','partial','overdue')) as outstanding_halalas,
          (select count(*)::int from appointments where deleted_at is null and scheduled_date >= current_date and status in ('confirmed','awaiting')) as upcoming_appointments,
          -- The Payments screen's tiles: every invoice the customer holds,
          -- what they have paid across all of them, and how many are paid
          -- in full. Summed here, not over the page of cards the screen
          -- shows (F-120). Settled is paid or credited: closed, with nothing
          -- left to pay, so a fully credited invoice is not dropped from both
          -- the outstanding and the settled tile. A draft, a ZATCA-pending or
          -- refused document and a cancelled draft are neither. Paid is what
          -- the customer actually paid; an applied credit note is not in it.
          (select count(*)::int from invoices where deleted_at is null) as invoices_total,
          (select coalesce(sum(paid_halalas), 0)::bigint from invoices where deleted_at is null) as paid_halalas,
          (select count(*)::int from invoices where deleted_at is null and status in ('paid','credited')) as invoices_settled`,
  )
  return counts
}

export interface RecentJobRow {
  id: string
  code: string
  vehicle_label: string
  status: string
  stage: string
  updated_at: Date
}

export async function listRecentJobs(tx: Tx): Promise<RecentJobRow[]> {
  return rows<RecentJobRow>(
    tx,
    sql`select id, code, vehicle_label, status, stage, updated_at
          from job_cards
         where deleted_at is null and status in ('pending','in_progress','completed')
         order by updated_at desc
         limit 5`,
  )
}

export async function findNextAppointment(
  tx: Tx,
): Promise<{ scheduled_date: string; time_label: string; service_label: string | null } | undefined> {
  const [next] = await rows<{ scheduled_date: string; time_label: string; service_label: string | null }>(
    tx,
    sql`select to_char(scheduled_date, 'YYYY-MM-DD') as scheduled_date, time_label, service_label
          from appointments
         where deleted_at is null and scheduled_date >= current_date and status in ('confirmed','awaiting')
         order by scheduled_date, start_minute
         limit 1`,
  )
  return next
}

/* ------------------------------------------------------------------ reviews */

export interface ReviewRow {
  id: string
  rating: number
  comment: string | null
  job_card_id: string | null
  job_code: string | null
  vehicle_label: string | null
  created_at: Date
}

export async function listReviews(tx: Tx): Promise<ReviewRow[]> {
  return rows<ReviewRow>(
    tx,
    sql`select f.id, f.rating, f.comment, f.job_card_id, j.code as job_code, j.vehicle_label, f.created_at
          from ${customerFeedback} f
          left join job_cards j on j.id = f.job_card_id
         where f.deleted_at is null
         order by f.created_at desc`,
  )
}

/** Finished jobs the caller can see that nobody has reviewed yet. */
export async function listReviewableJobs(
  tx: Tx,
): Promise<Array<{ id: string; code: string; vehicle_label: string; status: string }>> {
  return rows<{ id: string; code: string; vehicle_label: string; status: string }>(
    tx,
    sql`select j.id, j.code, j.vehicle_label, j.status
          from job_cards j
         where j.deleted_at is null
           and j.status in (${sql.join(
             REVIEWABLE_JOB_STATUSES.map((s) => sql`${s}`),
             sql`, `,
           )})
           and not exists (
             select 1 from ${customerFeedback} f
              where f.job_card_id = j.id and f.deleted_at is null)
         order by j.updated_at desc`,
  )
}

export interface JobRef {
  id: string
  code: string
  status: string
  branchId: string | null
  customerId: string | null
}

/** A live job card by id, as far as the caller's RLS lets them see it. */
export async function findJob(tx: Tx, id: string): Promise<JobRef | undefined> {
  const [job] = await tx
    .select({
      id: jobCards.id,
      code: jobCards.code,
      status: jobCards.status,
      branchId: jobCards.branchId,
      customerId: jobCards.customerId,
    })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), isNull(jobCards.deletedAt)))
    .limit(1)
  return job
}

export async function findFeedbackForJob(tx: Tx, jobCardId: string): Promise<{ id: string } | undefined> {
  const [found] = await tx
    .select({ id: customerFeedback.id })
    .from(customerFeedback)
    .where(and(eq(customerFeedback.jobCardId, jobCardId), isNull(customerFeedback.deletedAt)))
    .limit(1)
  return found
}

export interface FeedbackRef {
  id: string
  jobCardId: string | null
  customerId: string | null
  branchId: string | null
}

export async function findFeedback(tx: Tx, id: string): Promise<FeedbackRef | undefined> {
  const [feedback] = await tx
    .select({
      id: customerFeedback.id,
      jobCardId: customerFeedback.jobCardId,
      customerId: customerFeedback.customerId,
      branchId: customerFeedback.branchId,
    })
    .from(customerFeedback)
    .where(and(eq(customerFeedback.id, id), isNull(customerFeedback.deletedAt)))
    .limit(1)
  return feedback
}

export type InsertedFeedback = typeof customerFeedback.$inferSelect

export async function insertFeedback(
  tx: Tx,
  values: Omit<typeof customerFeedback.$inferInsert, 'id'>,
): Promise<InsertedFeedback | undefined> {
  const [row] = await tx
    .insert(customerFeedback)
    .values({ id: ulid(), ...values })
    .returning()
  return row
}

/* ----------------------------------------------------------------- messages */

export interface MessageRow {
  id: string
  feedback_id: string | null
  job_card_id: string | null
  job_code: string | null
  author_kind: string
  author_name: string
  body: string
  created_at: Date | string
}

export async function listLatestStaffReplies(tx: Tx): Promise<MessageRow[]> {
  return rows<MessageRow>(
    tx,
    sql`select m.id, m.feedback_id, m.job_card_id, j.code as job_code, m.author_kind, m.author_name, m.body, m.created_at
          from ${portalMessages} m
          left join job_cards j on j.id = m.job_card_id
         where m.deleted_at is null and m.author_kind = 'staff'
         order by m.created_at desc
         limit 3`,
  )
}

/** The caller's thread, newest first, `limit` rows. */
export async function listOwnMessages(tx: Tx, limit: number): Promise<MessageRow[]> {
  return rows<MessageRow>(
    tx,
    sql`select m.id, m.feedback_id, m.job_card_id, j.code as job_code, m.author_kind, m.author_name, m.body, m.created_at
          from ${portalMessages} m
          left join job_cards j on j.id = m.job_card_id
         where m.deleted_at is null
         order by m.created_at desc, m.id desc
         limit ${limit}`,
  )
}

export type StaffMessageRow = MessageRow & { customer_id: string; customer_name: string | null }

/** Every thread the member of staff can see, or one customer's, newest first. */
export async function listMessagesForStaff(
  tx: Tx,
  customerId: string | undefined,
  limit: number,
): Promise<StaffMessageRow[]> {
  return rows<StaffMessageRow>(
    tx,
    sql`select m.id, m.customer_id, c.name as customer_name, m.feedback_id, m.job_card_id, j.code as job_code,
               m.author_kind, m.author_name, m.body, m.created_at
          from ${portalMessages} m
          left join customers c on c.id = m.customer_id
          left join job_cards j on j.id = m.job_card_id
         where m.deleted_at is null
           ${customerId ? sql`and m.customer_id = ${customerId}` : sql``}
         order by m.created_at desc, m.id desc
         limit ${limit}`,
  )
}

export type PortalMessageRow = typeof portalMessages.$inferSelect

export async function insertMessage(
  tx: Tx,
  values: Omit<typeof portalMessages.$inferInsert, 'id'>,
): Promise<PortalMessageRow | undefined> {
  const [row] = await tx
    .insert(portalMessages)
    .values({ id: ulid(), ...values })
    .returning()
  return row
}

/* -------------------------------------------------------------- technician */

export interface PartLineRow {
  source: 'estimate' | 'invoice'
  document_code: string
  document_status: string
  job_id: string
  job_code: string
  vehicle_label: string
  job_status: string
  description: string
  part_sku: string | null
  qty: number
}

/** Part lines quoted or billed on the jobs the caller can see. Every row is
 *  reached through `job_cards`, which `r_own` narrows to the technician's own
 *  jobs. No price column is selected. */
export async function listPartLinesOnVisibleJobs(tx: Tx): Promise<PartLineRow[]> {
  return rows<PartLineRow>(
    tx,
    sql`select 'estimate' as source, e.code as document_code, e.status as document_status,
               j.id as job_id, j.code as job_code, j.vehicle_label, j.status as job_status,
               l.description, l.part_sku, l.qty
          from estimate_lines l
          join estimates e on e.id = l.estimate_id and e.deleted_at is null
          join job_cards j on j.id = e.job_card_id and j.deleted_at is null
         where l.deleted_at is null and l.kind = 'part'
        union all
        select 'invoice' as source, i.code, i.status,
               j.id, j.code, j.vehicle_label, j.status,
               l.description, l.part_sku, l.qty
          from invoice_lines l
          join invoices i on i.id = l.invoice_id and i.deleted_at is null
          join job_cards j on j.id = i.job_card_id and j.deleted_at is null
         where l.deleted_at is null and l.kind = 'part'
         order by 5, 1, 2`,
  )
}

export interface NetworkRequestOnJobRow {
  code: string
  status: string
  part_name: string
  part_sku: string | null
  qty: number
  job_code: string
  vehicle_label: string
}

export async function listNetworkRequestsOnVisibleJobs(tx: Tx): Promise<NetworkRequestOnJobRow[]> {
  return rows<NetworkRequestOnJobRow>(
    tx,
    sql`select r.code, r.status, r.part_name, r.part_sku, r.qty, j.code as job_code, j.vehicle_label
          from parts_network_requests r
          join job_cards j on j.code = r.job_code and j.deleted_at is null
         where r.deleted_at is null
         order by r.created_at desc`,
  )
}

export interface OpenJobRow {
  id: string
  code: string
  vehicle_label: string
  service: string
  status: string
}

export async function listOpenJobs(tx: Tx): Promise<OpenJobRow[]> {
  return rows<OpenJobRow>(
    tx,
    sql`select id, code, vehicle_label, service, status from job_cards
         where deleted_at is null and status in ${OPEN_JOB_STATUSES}
         order by updated_at desc`,
  )
}

export interface ProcedureRow {
  id: string
  code: string
  title: string
  title_ar: string | null
  category: string | null
  make: string | null
  mins: number | null
  steps: number | null
  tsb: boolean
  media: string | null
}

export async function listProcedures(tx: Tx): Promise<ProcedureRow[]> {
  return rows<ProcedureRow>(
    tx,
    sql`select id, code, title, title_ar, category, make, mins, steps, tsb, media
          from kb_procedures where deleted_at is null order by code`,
  )
}

export interface OemToolRow {
  id: string
  brand: string
  tool: string
  status: string
  protocol: string | null
  licence: string | null
  expires_on: string | null
  expired: boolean | null
}

export async function listOemTools(tx: Tx): Promise<OemToolRow[]> {
  return rows<OemToolRow>(
    tx,
    sql`select id, brand, tool, status, protocol, licence,
               to_char(expires_on, 'YYYY-MM-DD') as expires_on,
               case when expires_on is null then null else expires_on < current_date end as expired
          from oem_tools where deleted_at is null order by brand, tool`,
  )
}

export async function listOpenJobVehicles(tx: Tx): Promise<Array<{ code: string; vehicle_label: string }>> {
  return rows<{ code: string; vehicle_label: string }>(
    tx,
    sql`select code, vehicle_label from job_cards
         where deleted_at is null and status in ${OPEN_JOB_STATUSES}`,
  )
}

/* ---------------------------------------------------------------- supplier */

export interface SupplierRow {
  id: string
  code: string
  name: string
  name_ar: string | null
  status: string
}

/** Up to two `suppliers` rows the caller can see; `r_external` leaves one. */
export async function listVisibleSuppliers(tx: Tx): Promise<SupplierRow[]> {
  return rows<SupplierRow>(tx, sql`select id, code, name, name_ar, status from suppliers where deleted_at is null limit 2`)
}

export interface SupplierOrderRow {
  id: string
  code: string
  status: string
  total_halalas: string | number
  ordered_at: Date | null
  expected_at: Date | null
  lines: number
  qty: number
  received_qty: number
}

export async function listSupplierOrders(tx: Tx): Promise<SupplierOrderRow[]> {
  return rows<SupplierOrderRow>(
    tx,
    sql`select o.id, o.code, o.status, o.total_halalas, o.ordered_at, o.expected_at,
               count(l.id)::int as lines,
               coalesce(sum(l.qty), 0)::int as qty,
               coalesce(sum(l.received_qty), 0)::int as received_qty
          from purchase_orders o
          left join purchase_order_lines l on l.purchase_order_id = o.id and l.deleted_at is null
         where o.deleted_at is null
         group by o.id
         order by o.ordered_at desc nulls last, o.code desc
         limit 100`,
  )
}

export async function supplierOrdersByStatus(
  tx: Tx,
): Promise<Array<{ status: string; orders: number; total_halalas: string | number }>> {
  return rows<{ status: string; orders: number; total_halalas: string | number }>(
    tx,
    sql`select status, count(*)::int as orders, coalesce(sum(total_halalas), 0)::bigint as total_halalas
          from purchase_orders where deleted_at is null group by status order by status`,
  )
}

export interface OpenNetworkRequestRow {
  id: string
  code: string
  part_name: string
  part_number: string | null
  qty: number
  urgency: string
  status: string
  needed_by: string | null
  addressed: boolean
}

export async function listOpenNetworkRequests(tx: Tx): Promise<OpenNetworkRequestRow[]> {
  return rows<OpenNetworkRequestRow>(
    tx,
    sql`select id, code, part_name, part_number, qty, urgency, status,
               to_char(needed_by, 'YYYY-MM-DD') as needed_by,
               (member_id is not null) as addressed
          from parts_network_requests
         where deleted_at is null and status in ('open','quoted')
         order by needed_by nulls last, code`,
  )
}

export interface QuotationRow {
  id: string
  code: string
  request_code: string | null
  part_name: string | null
  unit_price_halalas: string | number
  qty_available: number
  status: string
  created_at: Date
}

export async function listSupplierQuotations(tx: Tx): Promise<QuotationRow[]> {
  return rows<QuotationRow>(
    tx,
    sql`select q.id, q.code, r.code as request_code, r.part_name, q.unit_price_halalas, q.qty_available,
               q.status, q.created_at
          from parts_network_quotations q
          left join parts_network_requests r on r.id = q.request_id
         where q.deleted_at is null
         order by q.created_at desc
         limit 100`,
  )
}
