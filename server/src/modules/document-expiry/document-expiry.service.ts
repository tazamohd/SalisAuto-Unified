/** Document expiry rules (MM-02): filing, changing and retiring a vehicle's
 *  own papers, reading the outstanding alerts, changing the tenant's lead
 *  times and taking an alert on.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `document-expiry.repository.ts`. The route has already turned away
 *  non-staff callers and checked the `vehicles` grant before any of this runs.
 */
import { ulid } from 'ulid'
import type { FastifyBaseLogger } from 'fastify'
import {
  normaliseLeadTimes,
  type ExpiryLeadTime,
  type VehicleDocumentCreate,
  type VehicleDocumentUpdate,
  type VehicleExpiryDocumentKind,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import { ensureExpirySettings, type ExpiryTenantSettings } from '../../expiry/engine'
import type { RequestMeta } from '../../http/context'
import { ApiError, conflict, externalDependencyUnavailable, notFound, ruleViolated } from '../../http/errors'
import { MessagingUnavailable, type MessagingTransport } from '../../integrations/messaging'
import { renderPaperReminder } from '../../integrations/templates'
import { partitionRecipientsInTx } from '../../notifications/customer-preferences'
import { hasPermission } from '../../security/permissions'
import * as repo from './document-expiry.repository'
import type { AlertListRow, VehicleDocumentDbRow, VehicleDocumentListRow } from './document-expiry.repository'

export type { AlertListRow, VehicleDocumentDbRow, VehicleDocumentListRow } from './document-expiry.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'document_expiry_alert'

/* ─────────────────────────────────────────── the vehicle's own papers */

/** A car's papers, each with the text a reminder about it would carry, so the
 *  SMS and the WhatsApp message staff send themselves say the same. */
export async function vehicleDocuments(
  tx: Tx,
  principal: Principal,
  vehicleId: string,
): Promise<(VehicleDocumentListRow & { reminderText: string })[]> {
  const rows = await repo.listVehicleDocuments(tx, principal, vehicleId)
  if (rows.length === 0) return []
  const workshop = await repo.findWorkshopName(tx, principal.orgId)
  return rows.map((row) => ({ ...row, reminderText: paperText(workshop, row) }))
}

const paperText = (workshop: string, paper: { kind: string; plate: string; expiryDate: string }) =>
  renderPaperReminder({
    workshop,
    kind: paper.kind as VehicleExpiryDocumentKind,
    plate: paper.plate,
    expiresOn: paper.expiryDate,
  })

export async function fileVehicleDocument(
  tx: Tx,
  principal: Principal,
  input: VehicleDocumentCreate,
  meta: AuditMeta = {},
): Promise<VehicleDocumentDbRow> {
  /* The vehicle must be one the caller can see. Without this check a
   * caller could file a document against a vehicle id from another
   * tenant, and the row would sit in a folder nobody in that tenant
   * could open. */
  const vehicle = await repo.findLiveVehicle(tx, input.vehicleId)
  if (!vehicle) throw notFound('That vehicle does not exist.')

  /* One live document per vehicle per kind: a new registration replaces
   * the old one rather than sitting beside it, and the old row is kept
   * (soft-deleted) so the history of what the car carried survives. */
  await repo.retireVehicleDocuments(tx, input.vehicleId, input.kind)

  const row = await repo.insertVehicleDocument(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    vehicleId: input.vehicleId,
    kind: input.kind,
    reference: input.referenceNumber ?? null,
    issueDate: input.issuedOn ?? null,
    expiryDate: input.expiresOn,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('The document was not written.')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'vehicle_document',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

export async function updateVehicleDocument(
  tx: Tx,
  principal: Principal,
  id: string,
  input: VehicleDocumentUpdate,
  meta: AuditMeta = {},
): Promise<VehicleDocumentDbRow> {
  const before = await repo.findVehicleDocumentForUpdate(tx, id)
  const row = await repo.updateLiveVehicleDocument(tx, id, {
    ...(input.kind !== undefined ? { kind: input.kind } : {}),
    ...(input.referenceNumber !== undefined ? { reference: input.referenceNumber } : {}),
    ...(input.issuedOn !== undefined ? { issueDate: input.issuedOn } : {}),
    /* A new date is a new thing to tell the owner. */
    ...(input.expiresOn !== undefined && input.expiresOn !== before?.expiryDate
      ? { expiryDate: input.expiresOn, lastRemindedAt: null }
      : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('That document does not exist.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'vehicle_document',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

export async function deleteVehicleDocument(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<{ id: string }> {
  const row = await repo.softDeleteVehicleDocument(tx, id, principal.userId)
  if (!row) throw notFound('That document does not exist.')
  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: 'vehicle_document',
    entityId: row.id,
    ...meta,
  })
  return row
}

/* ─────────────────────────────────────────────── telling the owner by SMS */

/** One press sends one text; pressing again the same day is refused, so a car
 *  open on two desks does not text its owner twice. */
const REMIND_AGAIN_AFTER_MS = 24 * 60 * 60 * 1000

export type PaperReminderOutcome =
  | { kind: 'ok'; mock: boolean; lastRemindedAt: Date | null }
  | { kind: 'unavailable'; error: MessagingUnavailable }

/** Texts the owner of the car about one of its papers. `last_reminded_at` moves
 *  only when a provider accepted the text: the mock transport reaches nobody,
 *  so it leaves no "sent" behind. */
export async function remindOwner(
  tx: Tx,
  principal: Principal,
  id: string,
  messaging: MessagingTransport,
  log: FastifyBaseLogger,
  meta: AuditMeta = {},
): Promise<PaperReminderOutcome> {
  const paper = await repo.findVehicleDocumentForUpdate(tx, id)
  if (!paper) throw notFound('Vehicle document')
  const phone = paper.customerId ? await repo.findCustomerPhone(tx, paper.customerId) : null
  if (!paper.customerId || !phone) {
    const messages = {
      en: 'This vehicle is not linked to a customer with a phone number, so there is nobody to text.',
      ar: 'هذه المركبة غير مرتبطة بعميل له رقم جوال، فلا يوجد من تُرسل إليه الرسالة.',
    }
    throw ruleViolated(messages.en, undefined, messages)
  }
  if (paper.lastRemindedAt && Date.now() - paper.lastRemindedAt.getTime() < REMIND_AGAIN_AFTER_MS) {
    const messages = {
      en: 'The owner was already texted about this document in the last 24 hours.',
      ar: 'أُرسلت إلى المالك رسالة عن هذه الوثيقة خلال آخر 24 ساعة.',
    }
    throw conflict(messages.en, messages)
  }
  const { refused } = await partitionRecipientsInTx(tx, {
    customerIds: [paper.customerId],
    channel: 'sms',
    event: 'service',
  })
  if (refused.size > 0) {
    const messages = {
      en: 'The customer chose not to receive text messages about their car.',
      ar: 'اختار العميل عدم استلام رسائل نصية عن سيارته.',
    }
    throw ruleViolated(messages.en, undefined, messages)
  }

  let mock: boolean
  try {
    const result = await messaging.dispatch({
      kind: 'message',
      channel: 'sms',
      to: phone,
      body: paperText(await repo.findWorkshopName(tx, principal.orgId), paper),
      reference: { entity: 'vehicle_document', id: paper.id },
    })
    mock = result.mock
  } catch (error) {
    if (error instanceof MessagingUnavailable) return { kind: 'unavailable', error }
    if (error instanceof ApiError) throw error
    log.error({ err: error, documentId: paper.id }, 'paper reminder dispatch failed')
    throw externalDependencyUnavailable('The messaging provider did not take the message; nothing was sent.', {
      en: 'The message was not sent. Try again in a little while.',
      ar: 'لم تُرسل الرسالة. حاول مرة أخرى بعد قليل.',
    })
  }

  const lastRemindedAt = mock ? paper.lastRemindedAt : new Date()
  if (!mock) await repo.updateLiveVehicleDocument(tx, paper.id, { lastRemindedAt, updatedBy: principal.userId })
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'vehicle_document',
    entityId: paper.id,
    after: { command: 'remind_owner', channel: 'sms', mock },
    ...meta,
  })
  return { kind: 'ok', mock, lastRemindedAt }
}

/* ───────────────────────────────────────────────── the outstanding alerts */

export interface OpenAlerts {
  leadTimes: ExpiryTenantSettings['leadTimes']
  rows: AlertListRow[]
  truncated: boolean
}

/** Which people this caller may be told about: colleagues' certificates, and
 *  drivers' licences and iqamas. */
const visibilityOf = (principal: Principal): repo.AlertVisibility => ({
  staffRecords: hasPermission(principal, 'hr', 'v'),
  driverPapers: hasPermission(principal, 'vehicles', 'e'),
})

/** At most `limit` outstanding alerts, and whether there were more. A driver's
 *  licence and iqama alerts go only to a caller who may change vehicle
 *  documents (`vehicles:e`), who are the people the reminders are for; a
 *  caller who may only read vehicles gets the vehicles' own. */
export async function openAlerts(tx: Tx, principal: Principal, limit: number): Promise<OpenAlerts> {
  /* Reading the list registers this tenant with the daily job, so its
   * alerts start being raised even if nobody runs a sweep by hand. */
  const settings = await ensureExpirySettings(tx, principal.orgId)

  /* One more than asked for, so the list can say it was cut short rather
   * than quietly truncating. */
  const rows = await repo.listOpenAlerts(tx, principal, limit + 1, visibilityOf(principal))

  const truncated = rows.length > limit
  const visible = truncated ? rows.slice(0, limit) : rows
  return { leadTimes: settings.leadTimes, rows: visible, truncated }
}

/* ──────────────────────────────────────────────── the tenant's lead times */

export function settings(tx: Tx, principal: Principal): Promise<ExpiryTenantSettings> {
  return ensureExpirySettings(tx, principal.orgId)
}

export async function updateLeadTimes(
  tx: Tx,
  principal: Principal,
  requested: readonly number[],
  meta: AuditMeta = {},
): Promise<ExpiryLeadTime[]> {
  await ensureExpirySettings(tx, principal.orgId)
  const leadTimes = normaliseLeadTimes(requested)
  await repo.updateLeadTimes(tx, principal.orgId, leadTimes)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: principal.orgId,
    after: { leadTimes },
    ...meta,
  })
  return leadTimes
}

/* ──────────────────────────────────────────────────── take an alert on */

export async function acknowledgeAlert(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<{ id: string }> {
  const updated = await repo.acknowledgeAlert(tx, id, visibilityOf(principal))
  if (!updated) throw notFound('That alert does not exist.')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: id,
    ...meta,
  })
  return updated
}
