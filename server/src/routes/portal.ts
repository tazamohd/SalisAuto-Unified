/** The three self-service portals' own data (BLK-013 wave 2, pack AE).
 *
 *    /portal/customer/*     the customer    — `portalcustomer`, scope `self`
 *    /portal/technician/*   the technician  — `portaltech`,     scope `own`
 *    /portal/supplier/*     the supplier    — `portalsupplier`, scope `external`
 *    /crm/portal-messages   the service desk's side of the customer thread (`crm`)
 *
 *  **Who a row belongs to is decided by the database, not here.** Every read
 *  below selects from the table with no predicate naming the caller: which
 *  customer, employee, job card or supplier is "mine" is the `r_self` /
 *  `r_own` / `r_external` policy's answer (`drizzle/0014`, `0002`,
 *  `0044_portal_scopes.sql`). `tests/portal-*.test.ts` prove it twice — at the
 *  HTTP boundary, and with bare `select`s under each principal that no route
 *  wrote. Writes add the caller's own id as a second, redundant predicate: a
 *  write is where a policy mistake would do damage, so it gets both.
 *
 *  **The persona gate.** Each portal needs its module *and* its persona's
 *  scope. Owners, managers and advisors hold `v` on the portal modules so they
 *  can open the screens, but they are not a customer, a technician or a
 *  supplier: under their `all`/`branch` scope the same `select` would return
 *  the branch, not a person. So a staff principal is refused 403 here, however
 *  wide its grants — "my own" has no meaning for it.
 *
 *  **What is derived, configured, or dropped.** Service-due dates are the last
 *  recorded service plus `portal.serviceIntervalDays` (D-050), unset → not
 *  shown. Mileage-based reminders are dropped: no reading of the odometer *at*
 *  the last service is recorded, so "due at N km" has nothing to count from.
 *  The time clock needs `hr.timeZone` (D-051) to know which work date and
 *  `HH:MM` an instant is, and refuses to punch without it; overtime needs
 *  `hr.standardDailyMinutes` (D-052). Billable time is dropped: no timesheet
 *  row references a job. */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  REVIEWABLE_JOB_STATUSES,
  canTransitionTimesheet,
  portalMessageCreate,
  portalProfileUpdate,
  portalReviewCreate,
  portalStaffReply,
  type DataScope,
  type PortalProfileUpdate,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import {
  customerFeedback,
  customers,
  employees,
  jobCards,
  portalContactPrefs,
  portalMessages,
  timesheets,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission, type GrantAction } from '../security/permissions'
import { readOrgDecision } from './org-decisions'

export interface PortalDeps {
  db: Database
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

/* ------------------------------------------------------------ the personas */

export interface Persona {
  module: 'portalcustomer' | 'portaltech' | 'portalsupplier'
  scope: DataScope
  who: string
}

export const CUSTOMER: Persona = { module: 'portalcustomer', scope: 'self', who: 'customer' }
const TECHNICIAN: Persona = { module: 'portaltech', scope: 'own', who: 'technician' }
const SUPPLIER: Persona = { module: 'portalsupplier', scope: 'external', who: 'supplier' }

/** The module grant, then the persona. A role without the module is refused by
 *  `requirePermission` in the usual words; a role with it but the wrong scope
 *  is staff previewing a portal, and is told this data is somebody's own. */
export function requirePersona(principal: Principal, persona: Persona, action: GrantAction): void {
  requirePermission(principal, persona.module, action)
  if (principal.scope !== persona.scope) {
    throw forbidden(
      `This is the ${persona.who}'s own portal. The ${principal.role} role is not a ${persona.who}, so it has no rows of its own here.`,
    )
  }
}

/* ------------------------------------------------------ contact preferences */

interface PrefsRow {
  phone: string | null
  preferred_language: string | null
  notify_sms: boolean
  notify_email: boolean
  notify_whatsapp: boolean
}

/** The caller's own preference row, by RLS alone: under every portal scope
 *  `portal_contact_prefs` narrows to `user_id = app_user()`. */
async function readPrefs(tx: Tx) {
  const [row] = await rows<PrefsRow>(
    tx,
    sql`select phone, preferred_language, notify_sms, notify_email, notify_whatsapp
          from ${portalContactPrefs}
         where deleted_at is null
         limit 1`,
  )
  return {
    recorded: row !== undefined,
    phone: row?.phone ?? null,
    preferredLanguage: (row?.preferred_language ?? null) as 'ar' | 'en' | null,
    notifySms: row?.notify_sms ?? false,
    notifyEmail: row?.notify_email ?? false,
    notifyWhatsapp: row?.notify_whatsapp ?? false,
  }
}

/** Upserts the caller's own preference row. `user_id` is the principal's; the
 *  policies' `WITH CHECK` refuses any other. */
async function writePrefs(
  tx: Tx,
  principal: Principal,
  branchId: string | null,
  body: PortalProfileUpdate,
  includePhone: boolean,
) {
  const changes: Record<string, unknown> = {}
  if (includePhone && body.phone !== undefined) changes.phone = body.phone
  if (body.preferredLanguage !== undefined) changes.preferredLanguage = body.preferredLanguage
  if (body.notifySms !== undefined) changes.notifySms = body.notifySms
  if (body.notifyEmail !== undefined) changes.notifyEmail = body.notifyEmail
  if (body.notifyWhatsapp !== undefined) changes.notifyWhatsapp = body.notifyWhatsapp
  if (Object.keys(changes).length === 0) return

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

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } } }, body: unknown): T {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'The request failed validation.', issue?.path.map(String).join('.') || undefined)
  }
  return parsed.data
}

/* ---------------------------------------------------------------- customer */

export interface OwnCustomer {
  id: string
  name: string
  phone: string
  email: string | null
  branch_id: string | null
}

/** The customer this principal is — the one `customers` row `r_self` leaves
 *  visible. Null for a portal account nobody linked. */
export async function ownCustomer(tx: Tx): Promise<OwnCustomer | null> {
  const found = await rows<OwnCustomer>(
    tx,
    sql`select id, name, phone, email, branch_id from ${customers} where deleted_at is null limit 2`,
  )
  /* Two rows would mean `r_self` is not narrowing — refuse rather than pick. */
  if (found.length > 1) throw forbidden('This portal account does not resolve to a single customer.')
  return found[0] ?? null
}

async function requireOwnCustomer(tx: Tx): Promise<OwnCustomer> {
  const customer = await ownCustomer(tx)
  if (!customer) throw forbidden('This portal account is not linked to a customer record.')
  return customer
}

interface MessageRow {
  id: string
  feedback_id: string | null
  job_card_id: string | null
  job_code: string | null
  author_kind: string
  author_name: string
  body: string
  created_at: Date | string
}

function presentMessage(row: MessageRow) {
  return {
    id: row.id,
    feedbackId: row.feedback_id,
    jobCardId: row.job_card_id,
    jobCode: row.job_code,
    authorKind: row.author_kind as 'customer' | 'staff',
    authorName: row.author_name,
    body: row.body,
    createdAt: iso(row.created_at),
  }
}

/** How many messages one read returns, newest first then put back in order.
 *  A conversation longer than this says so (`truncated`) rather than silently
 *  starting mid-thread. A page size, not a business value. */
const MESSAGE_PAGE = 200

function registerCustomerRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get('/portal/customer/profile', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const customer = await ownCustomer(tx)
      const prefs = await readPrefs(tx)
      return {
        customer: customer
          ? { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email }
          : null,
        prefs: {
          recorded: prefs.recorded,
          preferredLanguage: prefs.preferredLanguage,
          notifySms: prefs.notifySms,
          notifyEmail: prefs.notifyEmail,
          notifyWhatsapp: prefs.notifyWhatsapp,
        },
      }
    })
  })

  app.patch('/portal/customer/profile', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'e')
    const body = parse(portalProfileUpdate, request.body)
    return withTenant(deps.db, principal, async (tx) => {
      const customer = await requireOwnCustomer(tx)
      /* The phone is the customer record's own — the number the workshop
       * calls — so it is written there, not to the preference row. */
      if (body.phone !== undefined && body.phone !== customer.phone) {
        await tx
          .update(customers)
          .set({ phone: body.phone, updatedBy: principal.userId, updatedAt: new Date() })
          .where(and(eq(customers.id, customer.id), isNull(customers.deletedAt)))
      }
      await writePrefs(tx, principal, customer.branch_id, body, false)
      const prefs = await readPrefs(tx)
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'portal_profile',
        entityId: customer.id,
        before: { phone: customer.phone },
        after: { ...body },
        ...metaOf(request),
      })
      return {
        customer: { id: customer.id, name: customer.name, phone: body.phone ?? customer.phone, email: customer.email },
        prefs: {
          recorded: prefs.recorded,
          preferredLanguage: prefs.preferredLanguage,
          notifySms: prefs.notifySms,
          notifyEmail: prefs.notifyEmail,
          notifyWhatsapp: prefs.notifyWhatsapp,
        },
      }
    })
  })

  app.get('/portal/customer/reminders', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const intervalDays = await readOrgDecision(tx, principal.orgId, 'portal.serviceIntervalDays')

      const appointments = await rows<{
        id: string
        scheduled_date: string
        time_label: string
        service_label: string | null
        vehicle_label: string | null
        plate: string | null
        status: string
      }>(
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

      /* Due date = last recorded service + the configured interval, in SQL so
       * the arithmetic is on dates, not on a client clock. */
      const vehicles = await rows<{
        id: string
        plate: string
        make_model: string
        last_service_on: string | null
        due_on: string | null
        overdue: boolean | null
      }>(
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

      return {
        intervalDays,
        decision: 'D-050',
        /* No odometer reading is recorded at the last service, so a
         * "due at N km" reminder has nothing to count from. Said, not faked. */
        mileageTracked: false,
        appointments: appointments.map((a) => ({
          id: a.id,
          date: a.scheduled_date,
          time: a.time_label,
          service: a.service_label,
          vehicle: a.vehicle_label,
          plate: a.plate,
          status: a.status,
        })),
        vehicles: vehicles.map((v) => ({
          id: v.id,
          plate: v.plate,
          makeModel: v.make_model,
          lastServiceOn: v.last_service_on,
          dueOn: v.due_on,
          state:
            intervalDays === null
              ? 'not_configured'
              : v.last_service_on === null
                ? 'no_service_recorded'
                : v.overdue
                  ? 'overdue'
                  : 'upcoming',
        })),
      }
    })
  })

  app.get('/portal/customer/summary', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [counts] = await rows<{
        active_jobs: number
        ready_jobs: number
        estimates_awaiting: number
        estimates_awaiting_halalas: string | number
        invoices_outstanding: number
        outstanding_halalas: string | number
        upcoming_appointments: number
      }>(
        tx,
        sql`select
              (select count(*)::int from job_cards where deleted_at is null and status in ('pending','in_progress')) as active_jobs,
              (select count(*)::int from job_cards where deleted_at is null and status = 'completed') as ready_jobs,
              (select count(*)::int from estimates where deleted_at is null and status = 'sent') as estimates_awaiting,
              (select coalesce(sum(total_halalas), 0)::bigint from estimates where deleted_at is null and status = 'sent') as estimates_awaiting_halalas,
              (select count(*)::int from invoices where deleted_at is null and status in ('unpaid','partial','overdue')) as invoices_outstanding,
              (select coalesce(sum(total_halalas - paid_halalas), 0)::bigint from invoices where deleted_at is null and status in ('unpaid','partial','overdue')) as outstanding_halalas,
              (select count(*)::int from appointments where deleted_at is null and scheduled_date >= current_date and status in ('confirmed','awaiting')) as upcoming_appointments`,
      )

      const jobs = await rows<{ id: string; code: string; vehicle_label: string; status: string; stage: string; updated_at: Date }>(
        tx,
        sql`select id, code, vehicle_label, status, stage, updated_at
              from job_cards
             where deleted_at is null and status in ('pending','in_progress','completed')
             order by updated_at desc
             limit 5`,
      )
      const [nextAppointment] = await rows<{ scheduled_date: string; time_label: string; service_label: string | null }>(
        tx,
        sql`select to_char(scheduled_date, 'YYYY-MM-DD') as scheduled_date, time_label, service_label
              from appointments
             where deleted_at is null and scheduled_date >= current_date and status in ('confirmed','awaiting')
             order by scheduled_date, start_minute
             limit 1`,
      )
      const replies = await rows<MessageRow>(
        tx,
        sql`select m.id, m.feedback_id, m.job_card_id, j.code as job_code, m.author_kind, m.author_name, m.body, m.created_at
              from ${portalMessages} m
              left join job_cards j on j.id = m.job_card_id
             where m.deleted_at is null and m.author_kind = 'staff'
             order by m.created_at desc
             limit 3`,
      )

      return {
        counts: {
          activeJobs: num(counts?.active_jobs),
          readyJobs: num(counts?.ready_jobs),
          estimatesAwaiting: num(counts?.estimates_awaiting),
          estimatesAwaitingHalalas: num(counts?.estimates_awaiting_halalas),
          invoicesOutstanding: num(counts?.invoices_outstanding),
          outstandingHalalas: num(counts?.outstanding_halalas),
          upcomingAppointments: num(counts?.upcoming_appointments),
        },
        jobs: jobs.map((j) => ({
          id: j.id,
          code: j.code,
          vehicle: j.vehicle_label,
          status: j.status,
          stage: j.stage,
          updatedAt: iso(j.updated_at),
        })),
        nextAppointment: nextAppointment
          ? { date: nextAppointment.scheduled_date, time: nextAppointment.time_label, service: nextAppointment.service_label }
          : null,
        latestReplies: replies.map(presentMessage),
      }
    })
  })

  app.get('/portal/customer/reviews', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const reviews = await rows<{
        id: string
        rating: number
        comment: string | null
        job_card_id: string | null
        job_code: string | null
        vehicle_label: string | null
        created_at: Date
      }>(
        tx,
        sql`select f.id, f.rating, f.comment, f.job_card_id, j.code as job_code, j.vehicle_label, f.created_at
              from ${customerFeedback} f
              left join job_cards j on j.id = f.job_card_id
             where f.deleted_at is null
             order by f.created_at desc`,
      )
      const reviewable = await rows<{ id: string; code: string; vehicle_label: string; status: string }>(
        tx,
        sql`select j.id, j.code, j.vehicle_label, j.status
              from job_cards j
             where j.deleted_at is null
               and j.status in (${sql.join(REVIEWABLE_JOB_STATUSES.map((s) => sql`${s}`), sql`, `)})
               and not exists (
                 select 1 from ${customerFeedback} f
                  where f.job_card_id = j.id and f.deleted_at is null)
             order by j.updated_at desc`,
      )
      return {
        reviews: reviews.map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          jobCardId: r.job_card_id,
          jobCode: r.job_code,
          vehicle: r.vehicle_label,
          createdAt: iso(r.created_at),
        })),
        reviewable: reviewable.map((j) => ({ id: j.id, code: j.code, vehicle: j.vehicle_label, status: j.status })),
      }
    })
  })

  app.post('/portal/customer/reviews', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'c')
    const body = parse(portalReviewCreate, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      /* The job is looked up first, under the customer's RLS: another
       * customer's (or organization's) job is not there to find, which is a
       * 404 whoever asks — the answer never depends on whether it exists. */
      const [job] = await tx
        .select({ id: jobCards.id, code: jobCards.code, status: jobCards.status, branchId: jobCards.branchId })
        .from(jobCards)
        .where(and(eq(jobCards.id, body.jobCardId), isNull(jobCards.deletedAt)))
        .limit(1)
      if (!job) throw notFound('Job card')
      if (!(REVIEWABLE_JOB_STATUSES as readonly string[]).includes(job.status)) {
        throw ruleViolated(`Job ${job.code} is ${job.status}; it can be reviewed once the work is finished.`, 'jobCardId')
      }
      const [already] = await tx
        .select({ id: customerFeedback.id })
        .from(customerFeedback)
        .where(and(eq(customerFeedback.jobCardId, job.id), isNull(customerFeedback.deletedAt)))
        .limit(1)
      if (already) throw conflict(`Job ${job.code} has already been reviewed.`)
      const customer = await requireOwnCustomer(tx)

      const [row] = await tx
        .insert(customerFeedback)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: job.branchId,
          rating: body.rating,
          comment: body.comment || null,
          jobCardId: job.id,
          customerId: customer.id,
          customerName: customer.name,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Review')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'feedback',
        entityId: row.id,
        after: { rating: row.rating, jobCardId: job.id },
        ...metaOf(request),
      })
      return {
        id: row.id,
        rating: row.rating,
        comment: row.comment,
        jobCardId: job.id,
        jobCode: job.code,
        createdAt: iso(row.createdAt),
      }
    })
    reply.code(201)
    return created
  })

  app.get('/portal/customer/messages', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<MessageRow>(
        tx,
        sql`select m.id, m.feedback_id, m.job_card_id, j.code as job_code, m.author_kind, m.author_name, m.body, m.created_at
              from ${portalMessages} m
              left join job_cards j on j.id = m.job_card_id
             where m.deleted_at is null
             order by m.created_at desc, m.id desc
             limit ${MESSAGE_PAGE + 1}`,
      )
      const truncated = found.length > MESSAGE_PAGE
      return {
        messages: found.slice(0, MESSAGE_PAGE).reverse().map(presentMessage),
        truncated,
      }
    })
  })

  app.post('/portal/customer/messages', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, CUSTOMER, 'c')
    const body = parse(portalMessageCreate, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      const thread = await resolveThread(tx, body.feedbackId, body.jobCardId)
      const customer = await requireOwnCustomer(tx)
      const [row] = await tx
        .insert(portalMessages)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: thread.branchId ?? customer.branch_id,
          customerId: customer.id,
          feedbackId: thread.feedbackId,
          jobCardId: thread.jobCardId,
          authorKind: 'customer',
          authorUserId: principal.userId,
          authorName: customer.name,
          body: body.body,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Message')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'portal_message',
        entityId: row.id,
        after: { feedbackId: row.feedbackId, jobCardId: row.jobCardId },
        ...metaOf(request),
      })
      return presentMessage({
        id: row.id,
        feedback_id: row.feedbackId,
        job_card_id: row.jobCardId,
        job_code: thread.jobCode,
        author_kind: row.authorKind,
        author_name: row.authorName,
        body: row.body,
        created_at: row.createdAt,
      })
    })
    reply.code(201)
    return created
  })
}

/** What a message is about, resolved under the caller's own RLS. A review or
 *  job the caller cannot see is a 404; a review about a different job from the
 *  one named is a 400. The customer the thread belongs to is returned for the
 *  staff reply path, which has to derive it. */
async function resolveThread(
  tx: Tx,
  feedbackId: string | undefined,
  jobCardId: string | undefined,
): Promise<{ feedbackId: string | null; jobCardId: string | null; jobCode: string | null; branchId: string | null; customerId: string | null }> {
  let feedback: { id: string; jobCardId: string | null; customerId: string | null; branchId: string | null } | undefined
  if (feedbackId) {
    ;[feedback] = await tx
      .select({
        id: customerFeedback.id,
        jobCardId: customerFeedback.jobCardId,
        customerId: customerFeedback.customerId,
        branchId: customerFeedback.branchId,
      })
      .from(customerFeedback)
      .where(and(eq(customerFeedback.id, feedbackId), isNull(customerFeedback.deletedAt)))
      .limit(1)
    if (!feedback) throw notFound('Review')
  }
  const jobId = jobCardId ?? feedback?.jobCardId ?? undefined
  if (jobCardId && feedback?.jobCardId && feedback.jobCardId !== jobCardId) {
    throw badRequest('That review is about a different job card.', 'jobCardId')
  }
  let job: { id: string; code: string; customerId: string | null; branchId: string | null } | undefined
  if (jobId) {
    ;[job] = await tx
      .select({ id: jobCards.id, code: jobCards.code, customerId: jobCards.customerId, branchId: jobCards.branchId })
      .from(jobCards)
      .where(and(eq(jobCards.id, jobId), isNull(jobCards.deletedAt)))
      .limit(1)
    if (!job) throw notFound('Job card')
  }
  if (feedback?.customerId && job?.customerId && feedback.customerId !== job.customerId) {
    throw badRequest('That review and that job card belong to different customers.', 'jobCardId')
  }
  return {
    feedbackId: feedback?.id ?? null,
    jobCardId: job?.id ?? null,
    jobCode: job?.code ?? null,
    branchId: job?.branchId ?? feedback?.branchId ?? null,
    customerId: feedback?.customerId ?? job?.customerId ?? null,
  }
}

/* ---------------------------------------------------- staff side of a thread */

function registerStaffReplyRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get<{ Querystring: { customerId?: string } }>('/crm/portal-messages', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const customerId = typeof request.query.customerId === 'string' ? request.query.customerId : undefined
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<MessageRow & { customer_id: string; customer_name: string | null }>(
        tx,
        sql`select m.id, m.customer_id, c.name as customer_name, m.feedback_id, m.job_card_id, j.code as job_code,
                   m.author_kind, m.author_name, m.body, m.created_at
              from ${portalMessages} m
              left join customers c on c.id = m.customer_id
              left join job_cards j on j.id = m.job_card_id
             where m.deleted_at is null
               ${customerId ? sql`and m.customer_id = ${customerId}` : sql``}
             order by m.created_at desc, m.id desc
             limit ${MESSAGE_PAGE + 1}`,
      )
      return {
        messages: found.slice(0, MESSAGE_PAGE).map((row) => ({
          ...presentMessage(row),
          customerId: row.customer_id,
          customerName: row.customer_name,
        })),
        truncated: found.length > MESSAGE_PAGE,
      }
    })
  })

  app.post('/crm/portal-messages', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const body = parse(portalStaffReply, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      const thread = await resolveThread(tx, body.feedbackId, body.jobCardId)
      if (body.customerId && thread.customerId && body.customerId !== thread.customerId) {
        throw badRequest('That customer is not the one the review or job card belongs to.', 'customerId')
      }
      const customerId = thread.customerId ?? body.customerId
      if (!customerId) throw badRequest('That review or job card names no customer to reply to.', 'customerId')
      /* The customer must be one this member of staff can see — RLS again. */
      const [customer] = await tx
        .select({ id: customers.id, branchId: customers.branchId })
        .from(customers)
        .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
        .limit(1)
      if (!customer) throw notFound('Customer')

      const [row] = await tx
        .insert(portalMessages)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: thread.branchId ?? customer.branchId,
          customerId: customer.id,
          feedbackId: thread.feedbackId,
          jobCardId: thread.jobCardId,
          authorKind: 'staff',
          authorUserId: principal.userId,
          authorName: principal.name ?? principal.role,
          body: body.body,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Message')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'portal_message',
        entityId: row.id,
        after: { customerId: row.customerId, feedbackId: row.feedbackId, jobCardId: row.jobCardId },
        ...metaOf(request),
      })
      return presentMessage({
        id: row.id,
        feedback_id: row.feedbackId,
        job_card_id: row.jobCardId,
        job_code: thread.jobCode,
        author_kind: row.authorKind,
        author_name: row.authorName,
        body: row.body,
        created_at: row.createdAt,
      })
    })
    reply.code(201)
    return created
  })
}

/* -------------------------------------------------------------- technician */

interface OwnEmployee {
  id: string
  name: string
  branch_id: string | null
}

/** The employee record this technician is — the one `employees` row `r_own`
 *  leaves visible. Null when HR has not linked the login to a record. */
async function ownEmployee(tx: Tx): Promise<OwnEmployee | null> {
  const found = await rows<OwnEmployee>(
    tx,
    sql`select id, name, branch_id from ${employees} where deleted_at is null limit 2`,
  )
  if (found.length > 1) throw forbidden('This login does not resolve to a single employee record.')
  return found[0] ?? null
}

/** The organization's time zone and the current instant rendered in it. */
async function localNow(tx: Tx, orgId: string) {
  const zone = await readOrgDecision(tx, orgId, 'hr.timeZone')
  if (zone === null) return null
  const [row] = await rows<{ today: string; hhmm: string }>(
    tx,
    sql`select to_char(now() at time zone ${zone}, 'YYYY-MM-DD') as today,
               to_char(now() at time zone ${zone}, 'HH24:MI') as hhmm`,
  )
  return { zone, today: row!.today, hhmm: row!.hhmm }
}

interface TimesheetRow {
  id: string
  work_date: string
  clock_in: string | null
  clock_out: string | null
  clock_in_at: Date | null
  clock_out_at: Date | null
  minutes: number
  status: string
}

function presentTimesheet(row: TimesheetRow) {
  return {
    id: row.id,
    workDate: row.work_date,
    clockIn: row.clock_in,
    clockOut: row.clock_out,
    clockInAt: iso(row.clock_in_at),
    clockOutAt: iso(row.clock_out_at),
    minutes: num(row.minutes),
    status: row.status,
  }
}

/** A vehicle label's make-and-model words and year: `Toyota Camry 2022` →
 *  `toyota camry`, 2022. A knowledge-base `make` is the same shape with an
 *  optional year range: `Toyota Camry 2018-2024`. */
function vehicleKey(label: string): { words: string; from: number | null; to: number | null } {
  const range = /\b(\d{4})\s*[-–]\s*(\d{4})\b/.exec(label)
  const single = range ? null : /\b(\d{4})\b/.exec(label)
  const words = label
    .replace(/\b\d{4}\s*[-–]\s*\d{4}\b/, '')
    .replace(/\b\d{4}\b/, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
  if (range) return { words, from: Number(range[1]), to: Number(range[2]) }
  if (single) return { words, from: Number(single[1]), to: Number(single[1]) }
  return { words, from: null, to: null }
}

/** Does a procedure written for `make` apply to the vehicle on a job? The job's
 *  vehicle must start with the procedure's make-and-model words, and when both
 *  carry a year the vehicle's must fall in the procedure's range. A matching
 *  rule over recorded text, not a guess: a procedure with no make applies to
 *  no job in particular and is left out of this list. */
function procedureApplies(make: string | null, vehicleLabel: string): boolean {
  if (!make) return false
  const proc = vehicleKey(make)
  const vehicle = vehicleKey(vehicleLabel)
  if (!proc.words || !vehicle.words.startsWith(proc.words)) return false
  if (proc.from !== null && proc.to !== null && vehicle.from !== null) {
    return vehicle.from >= proc.from && vehicle.from <= proc.to
  }
  return true
}

/** The makes an OEM tool covers: `Toyota / Lexus` → toyota, lexus. */
function toolMakes(brand: string): string[] {
  return brand
    .split(/[/,&]/)
    .map((make) => make.trim().toLowerCase())
    .filter(Boolean)
}

/** Open jobs are the ones still in the workshop: documentation and tools are
 *  for work to be done, not for delivered cars. */
const OPEN_JOB_STATUSES = sql`('pending','in_progress','completed')`

function registerTechnicianRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get('/portal/technician/profile', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      /* The technician roster is team directory data every technician already
       * reads (`technicians: v`), so finding one's own entry in it is a lookup
       * and not an access decision. Everything personal below — the HR record,
       * the preferences, the job figures — is narrowed by RLS. */
      const [technician] = await rows<{ name: string; specialty: string | null; rating: number | null }>(
        tx,
        sql`select name, specialty, rating from technicians
             where deleted_at is null and user_id = app_user()
             limit 1`,
      )
      const [employee] = await rows<{
        employee_number: string
        title: string | null
        hire_date: string | null
        status: string
        department: string | null
      }>(
        tx,
        sql`select e.employee_number, e.title, to_char(e.hire_date, 'YYYY-MM-DD') as hire_date, e.status,
                   d.name as department
              from ${employees} e
              left join departments d on d.id = e.department_id
             where e.deleted_at is null
             limit 2`,
      )
      const [stats] = await rows<{ open_jobs: number; finished_jobs: number; reviews: number; rating_sum: number | string }>(
        tx,
        sql`select
              (select count(*)::int from job_cards where deleted_at is null and status in ('pending','in_progress')) as open_jobs,
              (select count(*)::int from job_cards where deleted_at is null and status in ('completed','delivered')) as finished_jobs,
              (select count(*)::int from customer_feedback f join job_cards j on j.id = f.job_card_id
                 where f.deleted_at is null and j.deleted_at is null) as reviews,
              (select coalesce(sum(f.rating), 0)::bigint from customer_feedback f join job_cards j on j.id = f.job_card_id
                 where f.deleted_at is null and j.deleted_at is null) as rating_sum`,
      )
      const prefs = await readPrefs(tx)
      const reviews = num(stats?.reviews)
      return {
        technician: technician
          ? { name: technician.name, specialty: technician.specialty, rating: technician.rating }
          : null,
        /* Title, number, department and hire date: the technician's own HR
         * record, minus the salary it also carries. */
        employee: employee
          ? {
              employeeNumber: employee.employee_number,
              title: employee.title,
              department: employee.department,
              hireDate: employee.hire_date,
              status: employee.status,
            }
          : null,
        stats: {
          openJobs: num(stats?.open_jobs),
          finishedJobs: num(stats?.finished_jobs),
          reviews,
          /* Tenths, an integer: the one division happens at the screen. Null
           * with no reviews rather than a rating of zero. */
          averageRatingTenths: reviews > 0 ? Math.round((num(stats?.rating_sum) * 10) / reviews) : null,
        },
        prefs,
      }
    })
  })

  app.patch('/portal/technician/profile', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'e')
    const body = parse(portalProfileUpdate, request.body)
    return withTenant(deps.db, principal, async (tx) => {
      await writePrefs(tx, principal, principal.branchId, body, true)
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'portal_profile',
        entityId: principal.userId,
        after: { ...body },
        ...metaOf(request),
      })
      return { prefs: await readPrefs(tx) }
    })
  })

  app.get('/portal/technician/timesheets', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const employee = await ownEmployee(tx)
      const now = await localNow(tx, principal.orgId)
      const standard = await readOrgDecision(tx, principal.orgId, 'hr.standardDailyMinutes')

      /* No predicate names the employee: `r_own` returns this technician's
       * rows and no one else's. */
      const recent = await rows<TimesheetRow>(
        tx,
        sql`select id, to_char(work_date, 'YYYY-MM-DD') as work_date, clock_in, clock_out,
                   clock_in_at, clock_out_at, minutes, status
              from ${timesheets}
             where deleted_at is null
             order by work_date desc, clock_in_at desc nulls last, created_at desc
             limit 90`,
      )

      let totals: {
        todayMinutes: number
        last7DaysMinutes: number
        last7DaysDays: number
        overtimeMinutesLast7Days: number | null
      } | null = null
      if (now) {
        const [row] = await rows<{ today: number | string; week: number | string; days: number; overtime: number | string | null }>(
          tx,
          sql`with per_day as (
                select work_date, sum(minutes)::int as minutes
                  from ${timesheets}
                 where deleted_at is null and status <> 'open'
                   and work_date > (${now.today}::date - 7) and work_date <= ${now.today}::date
                 group by work_date)
              select
                coalesce((select minutes from per_day where work_date = ${now.today}::date), 0) as today,
                coalesce((select sum(minutes) from per_day), 0)::bigint as week,
                (select count(*)::int from per_day) as days,
                case when ${standard}::int is null then null
                     else coalesce((select sum(greatest(minutes - ${standard}::int, 0)) from per_day), 0)::bigint end as overtime`,
        )
        totals = {
          todayMinutes: num(row?.today),
          last7DaysMinutes: num(row?.week),
          last7DaysDays: num(row?.days),
          overtimeMinutesLast7Days: row?.overtime == null ? null : num(row.overtime),
        }
      }

      const open = recent.find((r) => r.status === 'open') ?? null
      return {
        employeeLinked: employee !== null,
        timeZone: now?.zone ?? null,
        timeZoneDecision: 'D-051',
        today: now?.today ?? null,
        standardDailyMinutes: standard,
        standardDailyMinutesDecision: 'D-052',
        open: open ? presentTimesheet(open) : null,
        totals,
        rows: recent.map(presentTimesheet),
        /* No timesheet row references a job, so billable time is not measured. */
        billableTracked: false,
      }
    })
  })

  app.post('/portal/technician/clock-in', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'c')
    const created = await withTenant(deps.db, principal, async (tx) => {
      const employee = await ownEmployee(tx)
      if (!employee) {
        throw ruleViolated('Your login is not linked to an employee record, so there is no timesheet to clock into. HR links it.')
      }
      const now = await localNow(tx, principal.orgId)
      if (!now) {
        throw ruleViolated('The workshop time zone is not configured (D-051), so the clock cannot tell which work date this is.')
      }
      const [open] = await tx
        .select({ id: timesheets.id })
        .from(timesheets)
        .where(and(eq(timesheets.status, 'open'), isNull(timesheets.deletedAt)))
        .limit(1)
      if (open) throw conflict('You are already clocked in.')

      const [row] = await tx
        .insert(timesheets)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: employee.branch_id,
          employeeId: employee.id,
          employeeName: employee.name,
          workDate: now.today,
          clockIn: now.hhmm,
          clockInAt: sql`now()`,
          minutes: 0,
          status: 'open',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Timesheet')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'timesheet',
        entityId: row.id,
        after: { status: 'open', workDate: row.workDate, clockIn: row.clockIn },
        ...metaOf(request),
      })
      return presentTimesheet({
        id: row.id,
        work_date: row.workDate,
        clock_in: row.clockIn,
        clock_out: row.clockOut,
        clock_in_at: row.clockInAt,
        clock_out_at: row.clockOutAt,
        minutes: row.minutes,
        status: row.status,
      })
    })
    reply.code(201)
    return created
  })

  app.post('/portal/technician/clock-out', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'e')
    return withTenant(deps.db, principal, async (tx) => {
      const now = await localNow(tx, principal.orgId)
      if (!now) {
        throw ruleViolated('The workshop time zone is not configured (D-051), so the clock cannot record the time.')
      }
      const [open] = await rows<{ id: string; elapsed: number }>(
        tx,
        sql`select id, floor(extract(epoch from (now() - clock_in_at)) / 60)::int as elapsed
              from ${timesheets}
             where deleted_at is null and status = 'open'
             limit 1`,
      )
      if (!open) throw conflict('You are not clocked in.')
      if (!canTransitionTimesheet('open', 'submitted')) throw ruleViolated('An open timesheet cannot be submitted.')
      /* The contract bounds a timesheet row at one day's minutes. A shift left
       * open longer than that is not closed from the clock with an invented
       * figure: HR closes it with the hours actually worked. */
      if (num(open.elapsed) > 24 * 60) {
        throw ruleViolated('This shift has been open for more than 24 hours. Ask HR to close it with the hours you actually worked.')
      }

      const [row] = await tx
        .update(timesheets)
        .set({
          clockOut: now.hhmm,
          clockOutAt: sql`now()`,
          minutes: Math.max(0, num(open.elapsed)),
          status: 'submitted',
          updatedBy: principal.userId,
        })
        .where(and(eq(timesheets.id, open.id), eq(timesheets.status, 'open')))
        .returning()
      if (!row) throw conflict('You are not clocked in.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'timesheet',
        entityId: row.id,
        before: { status: 'open' },
        after: { status: 'submitted', clockOut: row.clockOut, minutes: row.minutes },
        ...metaOf(request),
      })
      return presentTimesheet({
        id: row.id,
        work_date: row.workDate,
        clock_in: row.clockIn,
        clock_out: row.clockOut,
        clock_in_at: row.clockInAt,
        clock_out_at: row.clockOutAt,
        minutes: row.minutes,
        status: row.status,
      })
    })
  })

  app.get('/portal/technician/parts', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      /* Every row is reached through `job_cards`, which `r_own` narrows to the
       * jobs assigned to this technician: a line on anybody else's job has no
       * visible job card to join to. No prices — a technician fits parts; what
       * they cost or sell for is not theirs to see (`FIELD_RULES`). */
      const lines = await rows<{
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
      }>(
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
      const network = await rows<{
        code: string
        status: string
        part_name: string
        part_sku: string | null
        qty: number
        job_code: string
        vehicle_label: string
      }>(
        tx,
        sql`select r.code, r.status, r.part_name, r.part_sku, r.qty, j.code as job_code, j.vehicle_label
              from parts_network_requests r
              join job_cards j on j.code = r.job_code and j.deleted_at is null
             where r.deleted_at is null
             order by r.created_at desc`,
      )
      return {
        /* Quoted on an estimate for the job = requested; billed on the job's
         * invoice = fitted. */
        lines: lines.map((l) => ({
          source: l.source,
          documentCode: l.document_code,
          documentStatus: l.document_status,
          jobId: l.job_id,
          jobCode: l.job_code,
          vehicle: l.vehicle_label,
          jobStatus: l.job_status,
          description: l.description,
          partSku: l.part_sku,
          qty: Number(l.qty),
        })),
        networkRequests: network.map((r) => ({
          code: r.code,
          status: r.status,
          partName: r.part_name,
          partSku: r.part_sku,
          qty: num(r.qty),
          jobCode: r.job_code,
          vehicle: r.vehicle_label,
        })),
      }
    })
  })

  app.get('/portal/technician/documentation', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const jobs = await rows<{ id: string; code: string; vehicle_label: string; service: string; status: string }>(
        tx,
        sql`select id, code, vehicle_label, service, status from job_cards
             where deleted_at is null and status in ${OPEN_JOB_STATUSES}
             order by updated_at desc`,
      )
      const procedures = await rows<{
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
      }>(
        tx,
        sql`select id, code, title, title_ar, category, make, mins, steps, tsb, media
              from kb_procedures where deleted_at is null order by code`,
      )
      return {
        jobs: jobs.map((job) => ({
          id: job.id,
          code: job.code,
          vehicle: job.vehicle_label,
          service: job.service,
          status: job.status,
          procedures: procedures
            .filter((p) => procedureApplies(p.make, job.vehicle_label))
            .map((p) => ({
              id: p.id,
              code: p.code,
              title: p.title,
              titleAr: p.title_ar,
              category: p.category,
              make: p.make,
              mins: p.mins,
              steps: p.steps,
              tsb: p.tsb,
              media: p.media,
            })),
        })),
        procedureCount: procedures.length,
      }
    })
  })

  app.get('/portal/technician/software', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const tools = await rows<{
        id: string
        brand: string
        tool: string
        status: string
        protocol: string | null
        licence: string | null
        expires_on: string | null
        expired: boolean | null
      }>(
        tx,
        sql`select id, brand, tool, status, protocol, licence,
                   to_char(expires_on, 'YYYY-MM-DD') as expires_on,
                   case when expires_on is null then null else expires_on < current_date end as expired
              from oem_tools where deleted_at is null order by brand, tool`,
      )
      const jobs = await rows<{ code: string; vehicle_label: string }>(
        tx,
        sql`select code, vehicle_label from job_cards
             where deleted_at is null and status in ${OPEN_JOB_STATUSES}`,
      )
      return {
        tools: tools.map((tool) => {
          const makes = toolMakes(tool.brand)
          const forJobs = jobs
            .filter((job) => makes.some((make) => job.vehicle_label.toLowerCase().startsWith(make)))
            .map((job) => job.code)
          return {
            id: tool.id,
            brand: tool.brand,
            tool: tool.tool,
            status: tool.status,
            protocol: tool.protocol,
            licence: tool.licence,
            expiresOn: tool.expires_on,
            expired: tool.expired,
            forMyJobs: forJobs,
          }
        }),
      }
    })
  })
}

/* ---------------------------------------------------------------- supplier */

function registerSupplierRoutes(app: FastifyInstance, deps: PortalDeps): void {
  app.get('/portal/supplier/overview', async (request) => {
    const principal = principalOf(request)
    requirePersona(principal, SUPPLIER, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      /* Each select below is bare: `r_external` leaves the supplier's own
       * directory row, the purchase orders sent to it, and its own network
       * activity — and nothing else in the workshop. */
      const found = await rows<{ id: string; code: string; name: string; name_ar: string | null; status: string }>(
        tx,
        sql`select id, code, name, name_ar, status from suppliers where deleted_at is null limit 2`,
      )
      if (found.length > 1) throw forbidden('This login does not resolve to a single supplier.')
      const supplier = found[0] ?? null

      const orders = await rows<{
        id: string
        code: string
        status: string
        total_halalas: string | number
        ordered_at: Date | null
        expected_at: Date | null
        lines: number
        qty: number
        received_qty: number
      }>(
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
      const byStatus = await rows<{ status: string; orders: number; total_halalas: string | number }>(
        tx,
        sql`select status, count(*)::int as orders, coalesce(sum(total_halalas), 0)::bigint as total_halalas
              from purchase_orders where deleted_at is null group by status order by status`,
      )
      const requests = await rows<{
        id: string
        code: string
        part_name: string
        part_number: string | null
        qty: number
        urgency: string
        status: string
        needed_by: string | null
        addressed: boolean
      }>(
        tx,
        sql`select id, code, part_name, part_number, qty, urgency, status,
                   to_char(needed_by, 'YYYY-MM-DD') as needed_by,
                   (member_id is not null) as addressed
              from parts_network_requests
             where deleted_at is null and status in ('open','quoted')
             order by needed_by nulls last, code`,
      )
      const quotations = await rows<{
        id: string
        code: string
        request_code: string | null
        part_name: string | null
        unit_price_halalas: string | number
        qty_available: number
        status: string
        created_at: Date
      }>(
        tx,
        sql`select q.id, q.code, r.code as request_code, r.part_name, q.unit_price_halalas, q.qty_available,
                   q.status, q.created_at
              from parts_network_quotations q
              left join parts_network_requests r on r.id = q.request_id
             where q.deleted_at is null
             order by q.created_at desc
             limit 100`,
      )
      return {
        supplier: supplier
          ? { id: supplier.id, code: supplier.code, name: supplier.name, nameAr: supplier.name_ar, status: supplier.status }
          : null,
        purchaseOrders: orders.map((o) => ({
          id: o.id,
          code: o.code,
          status: o.status,
          totalHalalas: num(o.total_halalas),
          orderedAt: iso(o.ordered_at),
          expectedAt: iso(o.expected_at),
          lines: num(o.lines),
          qty: num(o.qty),
          receivedQty: num(o.received_qty),
        })),
        ordersByStatus: byStatus.map((s) => ({ status: s.status, orders: num(s.orders), totalHalalas: num(s.total_halalas) })),
        openRequests: requests.map((r) => ({
          id: r.id,
          code: r.code,
          partName: r.part_name,
          partNumber: r.part_number,
          qty: num(r.qty),
          urgency: r.urgency,
          status: r.status,
          neededBy: r.needed_by,
          addressedToYou: r.addressed,
        })),
        quotations: quotations.map((q) => ({
          id: q.id,
          code: q.code,
          requestCode: q.request_code,
          partName: q.part_name,
          unitPriceHalalas: num(q.unit_price_halalas),
          qtyAvailable: num(q.qty_available),
          status: q.status,
          createdAt: iso(q.created_at),
        })),
      }
    })
  })
}

export function registerPortalRoutes(app: FastifyInstance, deps: PortalDeps): void {
  registerCustomerRoutes(app, deps)
  registerStaffReplyRoutes(app, deps)
  registerTechnicianRoutes(app, deps)
  registerSupplierRoutes(app, deps)
}

