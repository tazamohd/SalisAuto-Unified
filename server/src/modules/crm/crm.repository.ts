/** CRM actions: every query behind converting a lead and sending a campaign —
 *  the lead and campaign locks, the opportunity a conversion creates or finds
 *  again, the segment a send names, and the writes back to the lead and the
 *  campaign.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  already narrows the caller to the rows they may see) and returns rows, or
 *  `undefined` when nothing matched. The audience a segment resolves to is
 *  computed by `crm/segments.ts`, not here.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { campaigns, leads, opportunities, segments } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type LeadRow = typeof leads.$inferSelect
export type CampaignRow = typeof campaigns.$inferSelect
export type OpportunityRow = typeof opportunities.$inferSelect
export type SegmentRow = typeof segments.$inferSelect

/* ─────────────────────────────────────────────────────────────── leads */

/** SELECT … FOR UPDATE on a live lead. */
export async function lockLead(tx: Tx, id: string): Promise<LeadRow | undefined> {
  const rows = await tx
    .select()
    .from(leads)
    .where(and(eq(leads.id, id), isNull(leads.deletedAt)))
    .limit(1)
    .for('update')
  return rows[0]
}

/** Marks the lead converted, guarded by the version it was read at. */
export async function markLeadConverted(
  tx: Tx,
  id: string,
  version: number,
  values: { stage: string; convertedOpportunityId: string; updatedBy: string },
): Promise<LeadRow | undefined> {
  const [row] = await tx
    .update(leads)
    .set(values)
    .where(and(eq(leads.id, id), eq(leads.version, version)))
    .returning()
  return row
}

/* ──────────────────────────────────────────────────────── opportunities */

export async function findOpportunity(tx: Tx, id: string): Promise<OpportunityRow | undefined> {
  const [row] = await tx
    .select()
    .from(opportunities)
    .where(and(eq(opportunities.id, id), isNull(opportunities.deletedAt)))
    .limit(1)
  return row
}

export async function insertOpportunity(
  tx: Tx,
  values: typeof opportunities.$inferInsert,
): Promise<OpportunityRow | undefined> {
  const [row] = await tx.insert(opportunities).values(values).returning()
  return row
}

/* ─────────────────────────────────────────────────────────── campaigns */

/** SELECT … FOR UPDATE on a live campaign. */
export async function lockCampaign(tx: Tx, id: string): Promise<CampaignRow | undefined> {
  const rows = await tx
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, id), isNull(campaigns.deletedAt)))
    .limit(1)
    .for('update')
  return rows[0]
}

export async function updateCampaign(
  tx: Tx,
  id: string,
  values: Partial<Pick<CampaignRow, 'status' | 'lastDispatchedAt' | 'lastDispatchMock'>> & { updatedBy: string },
): Promise<CampaignRow | undefined> {
  const [row] = await tx.update(campaigns).set(values).where(eq(campaigns.id, id)).returning()
  return row
}

/* ──────────────────────────────────────────────────────────── segments */

export async function findSegment(tx: Tx, id: string, orgId: string): Promise<SegmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(segments)
    .where(and(eq(segments.id, id), eq(segments.orgId, orgId), isNull(segments.deletedAt)))
    .limit(1)
  return row
}
