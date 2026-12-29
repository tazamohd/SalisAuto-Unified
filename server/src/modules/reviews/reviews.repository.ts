/** The queries behind the reviews page and the request for a rating. Each takes
 *  the caller's `tx` (opened by `withTenant()`); `org_id` is named as well,
 *  because a platform login's own policies read every organization. */
import { and, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm'
import { ulid } from 'ulid'
import { REVIEWABLE_JOB_STATUSES, type ReviewFilter } from '@salis/contract'
import { LOW_REVIEW_MAX } from '@salis/contract/rules'
import {
  crmTasks,
  customerFeedback,
  customers,
  invoices,
  jobCards,
  jobServiceMoves,
  portalContactPrefs,
  portalMessages,
  users,
} from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { ANONYMISED_PREFIX } from '../../retention/ports/eraser'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** An invoice that still asks for money. */
const OWED_STATUSES = ['pending_clearance', 'unpaid', 'partial', 'overdue']

export interface ReviewRow {
  id: string
  rating: number
  comment: string | null
  answerable: boolean
  customer_name: string | null
  phone: string | null
  language: string | null
  job_card_id: string | null
  job_code: string | null
  vehicle_label: string | null
  created_at: Date | string
  reply_body: string | null
  reply_author: string | null
  reply_at: Date | string | null
  call_assigned_to: string | null
  call_due: string | null
  call_status: string | null
}

const answered = sql`exists (
  select 1 from ${portalMessages} m
   where m.org_id = f.org_id and m.feedback_id = f.id and m.author_kind = 'staff' and m.deleted_at is null)`

/** The review, its job and its customer. */
const reviewed = sql`
  ${customerFeedback} f
  left join ${jobCards} j on j.org_id = f.org_id and j.id = f.job_card_id
  left join ${customers} c on c.org_id = f.org_id and c.id = coalesce(f.customer_id, j.customer_id)
                          and c.deleted_at is null`

/** Somebody is there to read an answer: the review names a customer, whose
 *  details have not been erased (`retention/erasers`). */
const answerable = sql`(c.id is not null and c.phone not like ${`${ANONYMISED_PREFIX}%`})`

/** A review nobody can read an answer to needs none. */
function matching(orgId: string, filter: ReviewFilter): SQL {
  const base = sql`f.org_id = ${orgId} and f.deleted_at is null`
  if (filter === 'low') return sql`${base} and f.rating <= ${LOW_REVIEW_MAX}`
  if (filter === 'needs-reply') {
    return sql`${base} and ${answerable} and not ${answered}`
  }
  return base
}

export async function countReviews(tx: Tx, orgId: string, filter: ReviewFilter): Promise<number> {
  const [row] = await rows<{ total: number }>(
    tx,
    sql`select count(*)::int as total
          from ${reviewed}
         where ${matching(orgId, filter)}`,
  )
  return row?.total ?? 0
}

export function listReviews(
  tx: Tx,
  orgId: string,
  filter: ReviewFilter,
  range: { limit: number; offset: number },
): Promise<ReviewRow[]> {
  return rows<ReviewRow>(
    tx,
    sql`select f.id, f.rating, f.comment, ${answerable} as answerable,
               coalesce(c.name, f.customer_name) as customer_name,
               case when ${answerable} then c.phone end as phone,
               (select p.preferred_language
                  from ${portalContactPrefs} p
                  join ${users} u on u.id = p.user_id
                 where u.org_id = f.org_id and u.customer_id = c.id and p.deleted_at is null
                 limit 1) as language,
               j.id as job_card_id, j.code as job_code, j.vehicle_label, f.created_at,
               r.body as reply_body, r.author_name as reply_author, r.created_at as reply_at,
               k.assigned_to as call_assigned_to, k.due_date::text as call_due, k.status as call_status
          from ${reviewed}
          left join lateral (
            select m.body, m.author_name, m.created_at
              from ${portalMessages} m
             where m.org_id = f.org_id and m.feedback_id = f.id and m.author_kind = 'staff' and m.deleted_at is null
             order by m.created_at desc, m.id desc
             limit 1) r on true
          left join ${crmTasks} k on k.org_id = f.org_id and k.feedback_id = f.id and k.deleted_at is null
         where ${matching(orgId, filter)}
         order by f.created_at desc, f.id desc
         limit ${range.limit} offset ${range.offset}`,
  )
}

export async function findReview(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select({
      id: customerFeedback.id,
      branchId: customerFeedback.branchId,
      rating: customerFeedback.rating,
      jobCode: jobCards.code,
    })
    .from(customerFeedback)
    .leftJoin(jobCards, and(eq(jobCards.orgId, customerFeedback.orgId), eq(jobCards.id, customerFeedback.jobCardId)))
    .where(and(eq(customerFeedback.orgId, orgId), eq(customerFeedback.id, id), isNull(customerFeedback.deletedAt)))
    .limit(1)
  return row
}

/* ------------------------------------------------------- who is to call */

/** Active staff who can read a task of this branch: the roles that read every
 *  branch, and the others when it is their own. A task of no branch is read by
 *  all of them. */
export function listCallers(
  tx: Tx,
  orgId: string,
  who: { everyBranch: readonly string[]; ownBranch: readonly string[]; branchId: string | null },
) {
  return tx
    .select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .where(
      and(
        eq(users.orgId, orgId),
        isNull(users.deletedAt),
        isNull(users.customerId),
        eq(users.status, 'active'),
        or(
          inArray(users.role, [...who.everyBranch]),
          and(
            inArray(users.role, [...who.ownBranch]),
            who.branchId === null ? undefined : eq(users.branchId, who.branchId),
          ),
        ),
      ),
    )
    .orderBy(users.name)
}

/** The call task, or nothing when the review already has one. */
export async function insertCallTask(
  tx: Tx,
  values: Omit<typeof crmTasks.$inferInsert, 'id'> & { feedbackId: string },
): Promise<typeof crmTasks.$inferSelect | undefined> {
  const [row] = await tx
    .insert(crmTasks)
    .values({ ...values, id: ulid() })
    .onConflictDoNothing()
    .returning()
  return row
}

/* ------------------------------------------------- asking for a rating */

/** The visit, if its customer can be asked now: the work is finished, an
 *  invoice for it is paid, none is still owed, and nobody has rated it. */
export async function findUnratedPaidVisit(tx: Tx, orgId: string, jobCardId: string) {
  const [row] = await rows<{ id: string; code: string; branch_id: string | null; customer_id: string; language: string | null }>(
    tx,
    sql`select j.id, j.code, j.branch_id, j.customer_id,
               (select p.preferred_language
                  from ${portalContactPrefs} p
                  join ${users} u on u.id = p.user_id
                 where u.org_id = j.org_id and u.customer_id = j.customer_id and p.deleted_at is null
                 limit 1) as language
          from ${jobCards} j
         where j.org_id = ${orgId} and j.id = ${jobCardId} and j.deleted_at is null
           and j.customer_id is not null
           and j.status in (${sql.join(REVIEWABLE_JOB_STATUSES.map((s) => sql`${s}`), sql`, `)})
           and exists (select 1 from ${invoices} i
                        where i.org_id = j.org_id and i.job_card_id = j.id and i.deleted_at is null and i.status = 'paid')
           and not exists (select 1 from ${invoices} i
                            where i.org_id = j.org_id and i.job_card_id = j.id and i.deleted_at is null
                              and i.status in (${sql.join(OWED_STATUSES.map((s) => sql`${s}`), sql`, `)}))
           and not exists (select 1 from ${customerFeedback} f
                            where f.org_id = j.org_id and f.job_card_id = j.id and f.deleted_at is null)`,
  )
  return row
}

/** Marks the visit as asked about. False when it already was. */
export async function markAsked(
  tx: Tx,
  principal: Principal,
  visit: { id: string; branchId: string | null; customerId: string },
): Promise<string | null> {
  const [row] = await tx
    .insert(jobServiceMoves)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: visit.branchId,
      jobCardId: visit.id,
      customerId: visit.customerId,
      event: 'rate_visit',
      sourceRef: 'paid',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .onConflictDoNothing()
    .returning({ id: jobServiceMoves.id })
  return row?.id ?? null
}

export async function linkNotice(tx: Tx, askId: string, notificationId: string): Promise<void> {
  await tx.update(jobServiceMoves).set({ notificationId }).where(eq(jobServiceMoves.id, askId))
}
