/** Database reads and idempotent inserts for the default service bays and
 *  message templates (audit tasks 6.2.1 and 6.2.2). The only file in this
 *  module that imports drizzle. */
import { and, count, eq, inArray, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { PART_REQUEST_APPROVER_ROLES_KEY } from '@salis/contract'
import { documentTemplates, orgDecisions, serviceBays } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import {
  DEFAULT_MESSAGE_KINDS,
  type DefaultMessageTemplate,
  type DefaultServiceBay,
  DEFAULT_PART_REQUEST_APPROVER_ROLES,
} from './org-defaults'

/** Live service bays of the organization, of any status. */
export async function countLiveBays(tx: Tx, orgId: string): Promise<number> {
  const rows = await tx
    .select({ value: count() })
    .from(serviceBays)
    .where(and(eq(serviceBays.orgId, orgId), isNull(serviceBays.deletedAt)))
  return Number(rows[0]?.value ?? 0)
}

/** Every bay code the organization has used, deleted bays included: the unique
 *  index on `(org_id, code)` covers them too. */
export async function listBayCodes(tx: Tx, orgId: string): Promise<string[]> {
  const rows = await tx.select({ code: serviceBays.code }).from(serviceBays).where(eq(serviceBays.orgId, orgId))
  return rows.map((row) => row.code)
}

/** Live message templates (SMS, WhatsApp, email) of the organization. Document
 *  templates of other kinds do not count: the defaults are message templates. */
export async function countLiveMessageTemplates(tx: Tx, orgId: string): Promise<number> {
  const rows = await tx
    .select({ value: count() })
    .from(documentTemplates)
    .where(
      and(
        eq(documentTemplates.orgId, orgId),
        isNull(documentTemplates.deletedAt),
        inArray(documentTemplates.kind, [...DEFAULT_MESSAGE_KINDS]),
      ),
    )
  return Number(rows[0]?.value ?? 0)
}

/** Inserts the default bays; a bay whose `(org_id, code)` is already taken is
 *  left alone. Returns how many rows were actually inserted. */
export async function insertDefaultBays(
  tx: Tx,
  input: { orgId: string; branchId: string | null; actorId: string | null },
  bays: readonly DefaultServiceBay[],
): Promise<number> {
  if (bays.length === 0) return 0
  const inserted = await tx
    .insert(serviceBays)
    .values(
      bays.map((bay) => ({
        id: ulid(),
        orgId: input.orgId,
        branchId: input.branchId,
        code: bay.code,
        name: bay.name,
        nameAr: bay.nameAr,
        kind: bay.kind,
        status: 'active',
        createdBy: input.actorId,
        updatedBy: input.actorId,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: serviceBays.id })
  return inserted.length
}

/** Inserts the default message templates; a template whose name for the same
 *  organization, kind and locale is already live is left alone. */
export async function insertDefaultMessageTemplates(
  tx: Tx,
  input: { orgId: string; actorId: string | null },
  templates: readonly DefaultMessageTemplate[],
): Promise<number> {
  if (templates.length === 0) return 0
  const inserted = await tx
    .insert(documentTemplates)
    .values(
      templates.map((template) => ({
        id: ulid(),
        orgId: input.orgId,
        branchId: null,
        name: template.name,
        kind: template.kind,
        locale: template.locale,
        subject: template.subject ?? null,
        body: template.body,
        status: 'active' as const,
        createdBy: input.actorId,
        updatedBy: input.actorId,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: documentTemplates.id })
  return inserted.length
}

/** Whether the organization has its own list of part-request approvers. */
export async function hasPartApproverRoles(tx: Tx, orgId: string): Promise<boolean> {
  const rows = await tx
    .select({ id: orgDecisions.id })
    .from(orgDecisions)
    .where(and(eq(orgDecisions.orgId, orgId), eq(orgDecisions.key, PART_REQUEST_APPROVER_ROLES_KEY)))
    .limit(1)
  return rows.length > 0
}

/** Records the default approver roles where the organization has set none; a
 *  value already there is left exactly as it is. Returns how many rows were
 *  inserted (0 or 1). */
export async function insertDefaultPartApproverRoles(
  tx: Tx,
  input: { orgId: string; actorId: string | null },
): Promise<number> {
  const inserted = await tx
    .insert(orgDecisions)
    .values({
      id: ulid(),
      orgId: input.orgId,
      key: PART_REQUEST_APPROVER_ROLES_KEY,
      value: [...DEFAULT_PART_REQUEST_APPROVER_ROLES],
      createdBy: input.actorId,
      updatedBy: input.actorId,
    })
    .onConflictDoNothing()
    .returning({ id: orgDecisions.id })
  return inserted.length
}
