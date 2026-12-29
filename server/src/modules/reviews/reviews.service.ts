/** Customer reviews (BOARD-029): the staff page, the call to an unhappy
 *  customer, and asking for a rating once a finished visit is paid.
 *
 *  A review is answered through `postStaffReply` (`modules/portal`): the answer
 *  is a message in the customer's own thread, which they read in their app.
 *  Nothing here sends anything outside the app.
 */
import {
  ROLE_IDS,
  scopeOf,
  type DataScope,
  type ReviewCall,
  type ReviewCaller,
  type ReviewItem,
  type ReviewFilter,
  type ReviewList,
} from '@salis/contract'
import { rateVisitMessage, suggestedReviewReply } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { orgDay } from '../../db/org-timezone'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound } from '../../http/errors'
import { fileCustomerNotification } from '../../notifications/customer-inbox'
import { refusesEveryChannel } from '../../notifications/customer-preferences'
import { NOTIFIER_USER_ID } from '../../notifications/events'
import { hasPermission } from '../../security/permissions'
import * as repo from './reviews.repository'

const PAGE_SIZE = 25

const iso = (value: Date | string): string => new Date(value).toISOString()

/** Arabic unless the customer chose English, as every notice to them is. */
const languageOf = (stored: string | null): 'en' | 'ar' => (stored === 'en' ? 'en' : 'ar')

const callOf = (row: { assignedTo: string | null; dueDate: string | null; status: string }): ReviewCall => ({
  assignedTo: row.assignedTo ?? '',
  dueDate: row.dueDate,
  done: row.status === 'done',
})

function present(row: repo.ReviewRow, showPhone: boolean): ReviewItem {
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment || null,
    customerName: row.customer_name || null,
    phone: showPhone ? row.phone : null,
    jobCardId: row.job_card_id,
    jobCode: row.job_code,
    vehicle: row.vehicle_label,
    createdAt: iso(row.created_at),
    reply:
      row.reply_body !== null && row.reply_at !== null
        ? { body: row.reply_body, authorName: row.reply_author ?? '', sentAt: iso(row.reply_at) }
        : null,
    suggestedReply: row.answerable
      ? suggestedReviewReply(row.rating, row.customer_name, languageOf(row.language))
      : null,
    call:
      row.call_status === null
        ? null
        : callOf({ assignedTo: row.call_assigned_to, dueDate: row.call_due, status: row.call_status }),
  }
}

export async function listReviews(
  tx: Tx,
  principal: Principal,
  query: { filter: ReviewFilter; page: number },
): Promise<ReviewList> {
  const { orgId } = principal
  const showPhone = hasPermission(principal, 'customers', 'v')
  const total = await repo.countReviews(tx, orgId, query.filter)
  const all = query.filter === 'all' ? total : await repo.countReviews(tx, orgId, 'all')
  const found = await repo.listReviews(tx, orgId, query.filter, {
    limit: PAGE_SIZE,
    offset: (query.page - 1) * PAGE_SIZE,
  })
  const [latestLow] = await repo.listReviews(tx, orgId, 'low', { limit: 1, offset: 0 })
  return {
    rows: found.map((row) => present(row, showPhone)),
    page: { page: query.page, pageSize: PAGE_SIZE, total },
    all,
    latestLow: latestLow ? present(latestLow, showPhone) : null,
  }
}

/** Scopes that read every branch of the workshop; the others read a task only
 *  in their own (`r_branch`, `drizzle/0001_rls.sql`). */
const EVERY_BRANCH: readonly DataScope[] = ['all', 'org', 'platform']

/** The branch a call is filed under: where the visit was. */
const callBranch = (principal: Principal, review: { branchId: string | null }) => review.branchId ?? principal.branchId

/** Staff who may work on CRM tasks in the branch the call is filed under, so
 *  whoever is picked can open the call and close it. */
function callersFor(tx: Tx, principal: Principal, review: { branchId: string | null }): Promise<ReviewCaller[]> {
  const roles = ROLE_IDS.filter((role) => hasPermission({ ...principal, role }, 'crm', 'e'))
  return repo.listCallers(tx, principal.orgId, {
    everyBranch: roles.filter((role) => EVERY_BRANCH.includes(scopeOf(role))),
    ownBranch: roles.filter((role) => !EVERY_BRANCH.includes(scopeOf(role))),
    branchId: callBranch(principal, review),
  })
}

export async function reviewCallers(tx: Tx, principal: Principal, reviewId: string): Promise<ReviewCaller[]> {
  const review = await repo.findReview(tx, principal.orgId, reviewId)
  if (!review) throw notFound('Review')
  return callersFor(tx, principal, review)
}

/** Gives the call about a review to one person, due today. One call a review:
 *  the unique index on `crm_tasks.feedback_id` decides a race. */
export async function assignReviewCall(
  tx: Tx,
  principal: Principal,
  reviewId: string,
  assigneeId: string,
  meta: Partial<RequestMeta> = {},
): Promise<ReviewCall> {
  const review = await repo.findReview(tx, principal.orgId, reviewId)
  if (!review) throw notFound('Review')
  const caller = (await callersFor(tx, principal, review)).find((person) => person.id === assigneeId)
  if (!caller) {
    throw badRequest('Choose a member of staff who works with customers in this branch.', 'assigneeId')
  }
  /* The title carries the job and not the customer: a task outlives the
   * erasure of the person it is about. */
  const about = [`${review.rating}★`, review.jobCode].filter(Boolean).join(' · ')
  const task = await repo.insertCallTask(tx, {
    orgId: principal.orgId,
    branchId: callBranch(principal, review),
    title: `مكالمة بخصوص تقييم · Call about a review · ${about}`,
    assignedTo: caller.name,
    dueDate: await orgDay(tx, principal.orgId),
    priority: 'high',
    status: 'todo',
    type: 'call',
    feedbackId: review.id,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!task) {
    throw conflict('Someone has already been given the call about this review.', {
      en: 'Someone has already been given the call about this review.',
      ar: 'أُسندت المكالمة بخصوص هذا التقييم إلى شخص آخر بالفعل.',
    })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'crm_task',
    entityId: task.id,
    after: { type: 'call', feedbackId: review.id, assigneeId: caller.id, dueDate: task.dueDate },
    ...meta,
  })
  return callOf(task)
}

/** Asks the customer to rate a visit, once, in their app: when its last invoice
 *  is paid, or when the work finishes on a visit already paid for. A customer
 *  who turned service messages off on every channel is not asked.
 *
 *  Runs in the transaction that paid or moved the job, under the system's own
 *  context: the payer may be the customer, who may not write their own notices. */
export async function askForRating(tx: Tx, principal: Principal, jobCardId: string | null | undefined): Promise<void> {
  if (!jobCardId) return
  const system = systemPrincipal(principal.orgId, NOTIFIER_USER_ID)
  await applyTenantContext(tx, system)
  try {
    const visit = await repo.findUnratedPaidVisit(tx, principal.orgId, jobCardId)
    if (!visit || (await refusesEveryChannel(tx, visit.customer_id, 'service'))) return
    const askId = await repo.markAsked(tx, system, {
      id: visit.id,
      branchId: visit.branch_id,
      customerId: visit.customer_id,
    })
    if (!askId) return
    const text = rateVisitMessage(languageOf(visit.language), visit.code)
    const notice = await fileCustomerNotification(tx, system, {
      customerId: visit.customer_id,
      category: 'service',
      title: text.title,
      body: text.body,
      link: '/customer-app/orders',
    })
    await repo.linkNotice(tx, askId, notice.id)
  } finally {
    await applyTenantContext(tx, principal)
  }
}
