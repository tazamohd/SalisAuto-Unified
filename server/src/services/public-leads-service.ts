/**
 * Public leads — the data access behind the staff side of the website intake
 * (routes/public-leads.ts): loading an intake, reading the CRM lead it became,
 * and the two writes a promotion makes.
 *
 * The route keeps the permission checks, the rules (consent, idempotency) and
 * the audit row; this file holds the queries, so the route file does not build
 * Drizzle queries inline (`npm run check-layers`). Every function runs inside
 * the caller's `withTenant()` transaction, so row-level security is unchanged.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { leads, publicLeads } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { notFound } from '../http/errors'

type IntakeRow = typeof publicLeads.$inferSelect

/** The intake with this id, locked for the transaction when `forUpdate` is set.
 *  A missing or soft-deleted intake (or another tenant's, which RLS hides) is a
 *  404. */
export async function loadIntake(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<IntakeRow> {
  const base = tx
    .select()
    .from(publicLeads)
    .where(and(eq(publicLeads.id, id), isNull(publicLeads.deletedAt)))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Public lead')
  return row
}

/** The CRM lead with this id, unless it has been soft-deleted. */
export async function findLead(tx: Tx, id: string) {
  const [existing] = await tx
    .select()
    .from(leads)
    .where(and(eq(leads.id, id), isNull(leads.deletedAt)))
    .limit(1)
  return existing
}

/** Create the CRM lead an intake is promoted into, and return it. */
export async function insertLeadFromIntake(tx: Tx, intake: IntakeRow, principal: Principal) {
  const leadId = ulid()
  const [created] = await tx
    .insert(leads)
    .values({
      id: leadId,
      /* The intake's own organization, not the actor's: a platform operator
       * promoting a tenant's lead must not file it in their home tenant. */
      orgId: intake.orgId,
      branchId: principal.scope === 'platform' ? null : principal.branchId,
      name: intake.name,
      company: intake.company,
      /* No money from a web form — the pipeline's value is what the sales
       * team learns later, never a number a visitor typed. */
      valueHalalas: 0,
      source: intake.source ?? 'Website',
      stage: 'new',
      leadDate: new Date().toISOString().slice(0, 10),
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  return created
}

/** Mark the intake promoted into `leadId`, and return the updated row. */
export async function markIntakePromoted(tx: Tx, intakeId: string, leadId: string, principal: Principal) {
  const [updated] = await tx
    .update(publicLeads)
    .set({
      status: 'promoted',
      promotedLeadId: leadId,
      promotedAt: new Date(),
      updatedBy: principal.userId,
    })
    .where(eq(publicLeads.id, intakeId))
    .returning()
  return updated
}
