/** The three self-service portals' own data (BLK-013 wave 2, pack AE).
 *
 *    customer     `portalcustomer`, scope `self`
 *    technician   `portaltech`,     scope `own`
 *    supplier     `portalsupplier`, scope `external`
 *    service desk the staff side of the customer thread (`crm`)
 *
 *  The HTTP side, including the persona gate, is `routes/portal.ts`; the
 *  queries are `portal.repository.ts`.
 *
 *  **Who a row belongs to is decided by the database, not here.** Every read
 *  selects from the table with no predicate naming the caller: which customer,
 *  employee, job card or supplier is "mine" is the `r_self` / `r_own` /
 *  `r_external` policy's answer (`drizzle/0014`, `0002`,
 *  `0069_portal_scopes.sql`). `tests/portal-*.test.ts` prove it twice — at the
 *  HTTP boundary, and with bare `select`s under each principal that no route
 *  wrote. Writes add the caller's own id as a second, redundant predicate: a
 *  write is where a policy mistake would do damage, so it gets both.
 *
 *  **What is derived, configured, or dropped.** Service-due dates are the last
 *  recorded service plus `portal.serviceIntervalDays` (D-050), unset → not
 *  shown. Mileage-based reminders are dropped: no reading of the odometer *at*
 *  the last service is recorded, so "due at N km" has nothing to count from.
 *  The technician's time clock and profile are BLK-013 pack T's
 *  (`routes/time-clock.ts`, `routes/technician-profile.ts`), not this file's. */
import {
  REVIEWABLE_JOB_STATUSES,
  formatPhone,
  normalizePhone,
  type PortalCustomerSummaryCounts,
  type PortalMessageCreate,
  type PortalProfileUpdate,
  type PortalReviewCreate,
  type PortalStaffReply,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { readOrgDecision } from '../../services/org-decisions'
import { replied } from '../inbox/inbox.service'
import * as repo from './portal.repository'
import type { MessageRow, OwnCustomer } from './portal.repository'

export type { OwnCustomer } from './portal.repository'

/** The request details an audit row records (ip, user agent, request id). */
export type AuditMeta = Partial<RequestMeta>

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

/** How many messages one read returns, newest first then put back in order.
 *  A conversation longer than this says so (`truncated`) rather than silently
 *  starting mid-thread. A page size, not a business value. */
const MESSAGE_PAGE = 200

/* ------------------------------------------------------ contact preferences */

async function readPrefs(tx: Tx) {
  const row = await repo.findOwnPrefs(tx)
  return {
    recorded: row !== undefined,
    phone: row?.phone ?? null,
    preferredLanguage: (row?.preferred_language ?? null) as 'ar' | 'en' | null,
    notifySms: row?.notify_sms ?? false,
    notifyEmail: row?.notify_email ?? false,
    notifyWhatsapp: row?.notify_whatsapp ?? false,
  }
}

/** Writes the fields the body carried to the caller's own preference row. */
async function writePrefs(
  tx: Tx,
  principal: Principal,
  branchId: string | null,
  body: PortalProfileUpdate,
  includePhone: boolean,
): Promise<void> {
  const changes: Record<string, unknown> = {}
  if (includePhone && body.phone !== undefined) changes.phone = body.phone
  if (body.preferredLanguage !== undefined) changes.preferredLanguage = body.preferredLanguage
  if (body.notifySms !== undefined) changes.notifySms = body.notifySms
  if (body.notifyEmail !== undefined) changes.notifyEmail = body.notifyEmail
  if (body.notifyWhatsapp !== undefined) changes.notifyWhatsapp = body.notifyWhatsapp
  if (Object.keys(changes).length === 0) return
  await repo.upsertOwnPrefs(tx, principal, branchId, changes)
}

function presentPrefs(prefs: Awaited<ReturnType<typeof readPrefs>>) {
  return {
    recorded: prefs.recorded,
    preferredLanguage: prefs.preferredLanguage,
    notifySms: prefs.notifySms,
    notifyEmail: prefs.notifyEmail,
    notifyWhatsapp: prefs.notifyWhatsapp,
  }
}

/* ---------------------------------------------------------------- customer */

/** The customer this principal is — the one `customers` row `r_self` leaves
 *  visible. Null for a portal account nobody linked. */
export async function ownCustomer(tx: Tx): Promise<OwnCustomer | null> {
  const found = await repo.listVisibleCustomers(tx)
  /* Two rows would mean `r_self` is not narrowing — refuse rather than pick. */
  if (found.length > 1) throw forbidden({
    en: 'This portal account does not resolve to a single customer.',
    ar: 'حساب البوابة هذا مرتبط بأكثر من عميل.',
  })
  return found[0] ?? null
}

async function requireOwnCustomer(tx: Tx): Promise<OwnCustomer> {
  const customer = await ownCustomer(tx)
  if (!customer) throw forbidden({
    en: 'This portal account is not linked to a customer record.',
    ar: 'حساب البوابة هذا غير مرتبط بسجل عميل.',
  })
  return customer
}

/** Is this error — however drizzle wrapped it — the unique violation of the
 *  one-portal-review-per-job index? The cause-chain walk mirrors `app.ts`'s
 *  `driverErrorOf`; any other 23505 is left to the global handler. */
function isPortalReviewDuplicate(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const candidate = current as { code?: unknown; constraint_name?: unknown }
    if (candidate.code === '23505') return candidate.constraint_name === 'customer_feedback_portal_job_idx'
    current = (current as { cause?: unknown }).cause
  }
  return false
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

export async function customerProfile(tx: Tx) {
  const customer = await ownCustomer(tx)
  /* The branch the customer belongs to, named: the account section the
   * profile screen renders answers "which garage am I registered with".
   * Read under the caller's own RLS like everything else — a branch the
   * policy refuses would simply not resolve, and the screen says the
   * branch is unstated rather than inventing a name. */
  const branchName = customer?.branch_id ? await repo.findBranchName(tx, customer.branch_id) : null
  const prefs = await readPrefs(tx)
  return {
    customer: customer
      ? {
          id: customer.id,
          /* The record's own identifier is the customer number: there is
           * no separate code column, and the documents the workshop
           * issues cite this id. */
          customerNumber: customer.id,
          name: customer.name,
          /* Stored in E.164 (drizzle/0185); shown as the design writes it. */
          phone: formatPhone(customer.phone),
          email: customer.email,
          branchName,
        }
      : null,
    prefs: presentPrefs(prefs),
  }
}

export async function updateCustomerProfile(tx: Tx, principal: Principal, body: PortalProfileUpdate, meta: AuditMeta) {
  const customer = await requireOwnCustomer(tx)
  /* The name, phone and email are the customer record's own — the name the
   * workshop writes on its documents and the number it calls — so they are
   * written there, not to the preference row. Each only when the body
   * carried it and it differs from what is stored. */
  const changes: Record<string, unknown> = {}
  if (body.name !== undefined && body.name !== customer.name) changes.name = body.name
  if (body.phone !== undefined && body.phone !== customer.phone) changes.phone = body.phone
  if (body.email !== undefined && body.email !== customer.email) changes.email = body.email
  if (Object.keys(changes).length > 0) await repo.updateCustomer(tx, principal, customer.id, changes)
  /* Filed at the login's branch: the customer's record may be kept at another
   * one, and this row is the account's own, not the record's. */
  await writePrefs(tx, principal, principal.branchId, body, false)
  const prefs = await readPrefs(tx)
  const branchName = customer.branch_id ? await repo.findBranchName(tx, customer.branch_id) : null
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'portal_profile',
    entityId: customer.id,
    before: { name: customer.name, phone: customer.phone, email: customer.email },
    after: { ...body },
    ...meta,
  })
  return {
    customer: {
      id: customer.id,
      customerNumber: customer.id,
      name: body.name ?? customer.name,
      phone: formatPhone(normalizePhone(body.phone ?? customer.phone) ?? body.phone ?? customer.phone),
      email: body.email !== undefined ? body.email : customer.email,
      branchName,
    },
    prefs: presentPrefs(prefs),
  }
}

export async function customerReminders(tx: Tx, principal: Principal) {
  const intervalDays = await readOrgDecision(tx, principal.orgId, 'portal.serviceIntervalDays')
  const appointments = await repo.listUpcomingAppointments(tx)
  const vehicles = await repo.listVehiclesWithDueDates(tx, intervalDays)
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
}

export async function customerSummary(tx: Tx) {
  const counts = await repo.summaryCounts(tx)
  const jobs = await repo.listRecentJobs(tx)
  const nextAppointment = await repo.findNextAppointment(tx)
  const replies = await repo.listLatestStaffReplies(tx)
  return {
    counts: {
      activeJobs: num(counts?.active_jobs),
      readyJobs: num(counts?.ready_jobs),
      estimatesAwaiting: num(counts?.estimates_awaiting),
      estimatesAwaitingHalalas: num(counts?.estimates_awaiting_halalas),
      invoicesOutstanding: num(counts?.invoices_outstanding),
      outstandingHalalas: num(counts?.outstanding_halalas),
      upcomingAppointments: num(counts?.upcoming_appointments),
      invoicesTotal: num(counts?.invoices_total),
      paidHalalas: num(counts?.paid_halalas),
      invoicesSettled: num(counts?.invoices_settled),
    } satisfies PortalCustomerSummaryCounts,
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
}

export async function customerReviews(tx: Tx) {
  const reviews = await repo.listReviews(tx)
  const reviewable = await repo.listReviewableJobs(tx)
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
}

export async function createReview(tx: Tx, principal: Principal, body: PortalReviewCreate, meta: AuditMeta) {
  /* The job is looked up first, under the customer's RLS: another
   * customer's (or organization's) job is not there to find, which is a
   * 404 whoever asks — the answer never depends on whether it exists. */
  const job = await repo.findJob(tx, body.jobCardId)
  if (!job) throw notFound('Job card')
  if (!(REVIEWABLE_JOB_STATUSES as readonly string[]).includes(job.status)) {
    throw ruleViolated(`Job ${job.code} is ${job.status}; it can be reviewed once the work is finished.`, 'jobCardId')
  }
  /* This check answers the ordinary repeat, and also refuses a review
   * where staff already captured feedback on the job. It cannot stop two
   * simultaneous submissions — both pass it before either commits — so
   * `customer_feedback_portal_job_idx` (drizzle/0074) is the guarantee,
   * and its violation is mapped to this same 409 below. */
  const already = await repo.findFeedbackForJob(tx, job.id)
  if (already) throw conflict(`Job ${job.code} has already been reviewed.`)
  const customer = await requireOwnCustomer(tx)

  let row: repo.InsertedFeedback | undefined
  try {
    row = await repo.insertFeedback(tx, {
      orgId: principal.orgId,
      branchId: job.branchId,
      rating: body.rating,
      comment: body.comment || null,
      jobCardId: job.id,
      customerId: customer.id,
      customerName: customer.name,
      source: 'portal',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  } catch (error) {
    /* The lost race: the transaction is aborted either way, so this only
     * chooses the words — the same 409 the sequential repeat gets. */
    if (isPortalReviewDuplicate(error)) throw conflict(`Job ${job.code} has already been reviewed.`)
    throw error
  }
  if (!row) throw notFound('Review')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'feedback',
    entityId: row.id,
    after: { rating: row.rating, jobCardId: job.id },
    ...meta,
  })
  return {
    branchId: job.branchId,
    review: {
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      jobCardId: job.id,
      jobCode: job.code,
      createdAt: iso(row.createdAt),
    },
  }
}

/* ----------------------------------------------------------------- messages */

/** What a message is about, resolved under the caller's own RLS. A review or
 *  job the caller cannot see is a 404; a review about a different job from the
 *  one named is a 400. The customer the thread belongs to is returned for the
 *  staff reply path, which has to derive it. */
async function resolveThread(
  tx: Tx,
  feedbackId: string | undefined,
  jobCardId: string | undefined,
): Promise<{
  feedbackId: string | null
  jobCardId: string | null
  jobCode: string | null
  branchId: string | null
  customerId: string | null
}> {
  let feedback: repo.FeedbackRef | undefined
  if (feedbackId) {
    feedback = await repo.findFeedback(tx, feedbackId)
    if (!feedback) throw notFound('Review')
  }
  const jobId = jobCardId ?? feedback?.jobCardId ?? undefined
  if (jobCardId && feedback?.jobCardId && feedback.jobCardId !== jobCardId) {
    throw badRequest('That review is about a different job card.', 'jobCardId')
  }
  let job: repo.JobRef | undefined
  if (jobId) {
    job = await repo.findJob(tx, jobId)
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

function presentInserted(row: repo.PortalMessageRow, jobCode: string | null) {
  return presentMessage({
    id: row.id,
    feedback_id: row.feedbackId,
    job_card_id: row.jobCardId,
    job_code: jobCode,
    author_kind: row.authorKind,
    author_name: row.authorName,
    body: row.body,
    created_at: row.createdAt,
  })
}

export async function customerMessages(tx: Tx) {
  const found = await repo.listOwnMessages(tx, MESSAGE_PAGE + 1)
  return {
    messages: found.slice(0, MESSAGE_PAGE).reverse().map(presentMessage),
    truncated: found.length > MESSAGE_PAGE,
  }
}

export async function postCustomerMessage(tx: Tx, principal: Principal, body: PortalMessageCreate, meta: AuditMeta) {
  const thread = await resolveThread(tx, body.feedbackId, body.jobCardId)
  const customer = await requireOwnCustomer(tx)
  const row = await repo.insertMessage(tx, {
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
  if (!row) throw notFound('Message')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'portal_message',
    entityId: row.id,
    after: { feedbackId: row.feedbackId, jobCardId: row.jobCardId },
    ...meta,
  })
  return presentInserted(row, thread.jobCode)
}

/** The service desk's view: every thread it can see, or one customer's. */
export async function staffMessages(tx: Tx, customerId: string | undefined) {
  const found = await repo.listMessagesForStaff(tx, customerId, MESSAGE_PAGE + 1)
  return {
    messages: found.slice(0, MESSAGE_PAGE).map((row) => ({
      ...presentMessage(row),
      customerId: row.customer_id,
      customerName: row.customer_name,
    })),
    truncated: found.length > MESSAGE_PAGE,
  }
}

export async function postStaffReply(tx: Tx, principal: Principal, body: PortalStaffReply, meta: AuditMeta) {
  const thread = await resolveThread(tx, body.feedbackId, body.jobCardId)
  if (body.customerId && thread.customerId && body.customerId !== thread.customerId) {
    throw badRequest('That customer is not the one the review or job card belongs to.', 'customerId')
  }
  const customerId = thread.customerId ?? body.customerId
  if (!customerId) throw badRequest('That review or job card names no customer to reply to.', 'customerId')
  /* The customer must be one this member of staff can see — RLS again. */
  const customer = await repo.findCustomer(tx, customerId)
  if (!customer) throw notFound('Customer')

  const row = await repo.insertMessage(tx, {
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
  if (!row) throw notFound('Message')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'portal_message',
    entityId: row.id,
    after: { customerId: row.customerId, feedbackId: row.feedbackId, jobCardId: row.jobCardId },
    ...meta,
  })
  await replied(tx, principal, { channel: 'portal', subjectId: customer.id, customerId: customer.id })
  return presentInserted(row, thread.jobCode)
}

/* -------------------------------------------------------------- technician */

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

/** Parts on the technician's own jobs. Every row is reached through
 *  `job_cards`, which `r_own` narrows to the jobs assigned to this technician:
 *  a line on anybody else's job has no visible job card to join to. No prices —
 *  a technician fits parts; what they cost or sell for is not theirs to see
 *  (`FIELD_RULES`). The technician's own part requests (GL-05) are the route's
 *  to add: they belong to `routes/part-requests.ts`. */
export async function technicianParts(tx: Tx) {
  const lines = await repo.listPartLinesOnVisibleJobs(tx)
  const network = await repo.listNetworkRequestsOnVisibleJobs(tx)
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
}

export async function technicianDocumentation(tx: Tx) {
  const jobs = await repo.listOpenJobs(tx)
  const procedures = await repo.listProcedures(tx)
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
}

export async function technicianSoftware(tx: Tx) {
  const tools = await repo.listOemTools(tx)
  const jobs = await repo.listOpenJobVehicles(tx)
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
}

/* ---------------------------------------------------------------- supplier */

/** Each read is bare: `r_external` leaves the supplier's own directory row, the
 *  purchase orders sent to it, and its own network activity — and nothing else
 *  in the workshop. */
export async function supplierOverview(tx: Tx) {
  const found = await repo.listVisibleSuppliers(tx)
  if (found.length > 1) throw forbidden({
    en: 'This login does not resolve to a single supplier.',
    ar: 'حساب الدخول هذا مرتبط بأكثر من مورّد.',
  })
  const supplier = found[0] ?? null
  const orders = await repo.listSupplierOrders(tx)
  const byStatus = await repo.supplierOrdersByStatus(tx)
  const requests = await repo.listOpenNetworkRequests(tx)
  const quotations = await repo.listSupplierQuotations(tx)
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
}
