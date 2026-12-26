/** The technicians list: adding, editing and removing someone on it.
 *
 *  One person is one row. A technician without a login is added here; one with
 *  a login comes from `POST /admin/staff`, which takes over the row of the same
 *  name in the same branch if there is one (`linkTechnicianAccount`). So a
 *  second row under a name already on the list is refused, and two people who
 *  share a name are told apart in it. */
import { and, count, eq, gte, inArray, isNull, notInArray, or, sql, type SQL } from 'drizzle-orm'
import { technicianCreate, technicianUpdate } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { appointments, jobAssignmentOffers, jobCards, jobTimeEntries, technicians, timeClockEntries } from '../db/schema'
import { orgDay } from '../db/org-timezone'
import { lockTechnicianForRemoval } from '../db/technician-lock'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../db/tenant'
import { conflict, ruleViolated } from '../http/errors'
import { NOT_OPEN_STATUSES } from '../modules/technician-jobs/technician-jobs.repository'
import type { Writer } from './writers'

const NAME_TAKEN = {
  en: 'This name is already on the technicians list. If this is someone else, add something that tells them apart.',
  ar: 'هذا الاسم موجود بالفعل في قائمة الفنيين. إذا كان شخصًا آخر، فأضف ما يميّزه.',
}

const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()
const sameName = (name: string) =>
  sql`lower(regexp_replace(btrim(${technicians.name}), '\\s+', ' ', 'g')) = ${nameKey(name)}`

/** Holds the name until the transaction ends, so two people adding the same
 *  technician at once do not both find the list without them. */
const lockName = (tx: Tx, orgId: string, name: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`technician-name:${orgId}:${nameKey(name)}`}, 0))`)

async function assertNameFree(tx: Tx, orgId: string, name: string, branchId: string | null): Promise<void> {
  await lockName(tx, orgId, name)
  /* A row without a branch is on every branch's list. */
  const near = branchId ? or(eq(technicians.branchId, branchId), isNull(technicians.branchId)) : undefined
  const [taken] = await tx
    .select({ id: technicians.id })
    .from(technicians)
    .where(and(eq(technicians.orgId, orgId), sameName(name), near, isNull(technicians.deletedAt)))
    .limit(1)
  if (taken) throw ruleViolated(NAME_TAKEN.en, 'name', NAME_TAKEN)
}

/** What this technician still has in hand, at every branch: the caller may see
 *  only one of them, and a technician without a branch can work at any. */
async function liveWork(tx: Tx, principal: Principal, id: string) {
  await applyTenantContext(tx, systemPrincipal(principal.orgId, principal.userId))
  try {
    const today = await orgDay(tx, principal.orgId)
    const holding = async (table: typeof jobCards | typeof appointments | typeof jobAssignmentOffers | typeof jobTimeEntries | typeof timeClockEntries, ...where: SQL[]) =>
      (await tx.select({ n: count() }).from(table).where(and(eq(table.orgId, principal.orgId), isNull(table.deletedAt), ...where)))[0]?.n ?? 0
    return [
      {
        en: 'open job cards',
        ar: 'بطاقات عمل مفتوحة',
        n: await holding(jobCards, eq(jobCards.assignedTechId, id), notInArray(jobCards.status, [...NOT_OPEN_STATUSES])),
      },
      {
        en: 'job offers waiting for an answer',
        ar: 'عروض عمل بانتظار الرد',
        n: await holding(jobAssignmentOffers, eq(jobAssignmentOffers.technicianId, id), eq(jobAssignmentOffers.status, 'offered')),
      },
      {
        en: 'bookings to come',
        ar: 'حجوزات قادمة',
        n: await holding(
          appointments,
          eq(appointments.technicianId, id),
          inArray(appointments.status, ['awaiting', 'confirmed']),
          gte(appointments.scheduledDate, today),
        ),
      },
      {
        en: 'job timers running',
        ar: 'مؤقتات عمل قيد التشغيل',
        n: await holding(jobTimeEntries, eq(jobTimeEntries.technicianId, id), inArray(jobTimeEntries.status, ['running', 'paused'])),
      },
      {
        en: 'shifts not clocked out',
        ar: 'ورديات لم يُسجَّل انصرافها',
        n: await holding(timeClockEntries, eq(timeClockEntries.technicianId, id), inArray(timeClockEntries.status, ['open', 'on_break'])),
      },
    ].filter((kind) => kind.n > 0)
  } finally {
    await applyTenantContext(tx, principal)
  }
}

export const TECHNICIAN_WRITERS: Record<string, Writer> = {
  technicians: {
    create: technicianCreate,
    update: technicianUpdate,
    async toColumns(input, { tx, principal }, existing) {
      const value = { ...input } as Record<string, unknown>
      if (value.specialty === '') value.specialty = null
      if (typeof value.name === 'string' && (!existing || nameKey(value.name) !== nameKey(String(existing.name)))) {
        const branchId = existing ? (existing.branchId as string | null) : principal.branchId
        await assertNameFree(tx, principal.orgId, value.name, branchId)
      }
      return value
    },
    async beforeDelete({ tx, principal }, existing) {
      await lockTechnicianForRemoval(tx, String(existing.id))
      const work = await liveWork(tx, principal, String(existing.id))
      if (work.length === 0) return
      const list = (lang: 'en' | 'ar') => work.map((kind) => `${kind[lang]}: ${kind.n}`).join(lang === 'ar' ? '، ' : ', ')
      const messages = {
        en: `This technician still has work in hand (${list('en')}). Finish it or give it to someone else first.`,
        ar: `لا يزال لدى هذا الفني عمل قائم (${list('ar')}). أنهِه أو أسنده إلى شخص آخر أولًا.`,
      }
      throw conflict(messages.en, messages)
    },
  },
}

/** Gives a new technician account the row that is already theirs: the only one
 *  in that branch with their name and no account. `false` when there is none,
 *  or more than one to choose from, and the caller adds a row. */
export async function linkTechnicianAccount(
  tx: Tx,
  principal: Principal,
  account: { userId: string; name: string; branchId: string | null },
): Promise<boolean> {
  await lockName(tx, principal.orgId, account.name)
  const rows = await tx
    .select({ id: technicians.id })
    .from(technicians)
    .where(
      and(
        eq(technicians.orgId, principal.orgId),
        sameName(account.name),
        account.branchId ? eq(technicians.branchId, account.branchId) : isNull(technicians.branchId),
        isNull(technicians.userId),
        isNull(technicians.deletedAt),
      ),
    )
    .limit(2)
  const [row] = rows
  if (!row || rows.length > 1) return false
  const linked = await tx
    .update(technicians)
    .set({ userId: account.userId, updatedBy: principal.userId })
    .where(eq(technicians.id, row.id))
    .returning({ id: technicians.id })
  if (linked.length === 0) return false
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'technician',
    entityId: row.id,
    before: { userId: null },
    after: { userId: account.userId },
  })
  return true
}
