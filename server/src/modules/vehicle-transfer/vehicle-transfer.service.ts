/** Moving a car to a new owner, in the caller's one transaction.
 *
 *  What changes: the owner of record on the vehicle, and its party roles. Every
 *  live `legal_owner` ends on the day of the transfer, and so does the previous
 *  owner's own `responsible_payer` role, or the next invoice would still go to
 *  them. A payer who is somebody else (an insurer, an employer) and every other
 *  role stay: a transfer says nothing about them.
 *
 *  What does not: job cards, invoices and estimates carry the customer they were
 *  raised for, so past work stays with the previous owner.
 */
import { ulid } from 'ulid'
import type { VehicleTransferOwner } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, conflict, notFound } from '../../http/errors'
import * as repo from './vehicle-transfer.repository'

export { forgetPaperReminders } from './vehicle-transfer.repository'

const badDate = (messages: { en: string; ar: string }) =>
  new ApiError('bad_request', messages.en, { field: 'date', messages })

export async function transferOwner(
  tx: Tx,
  principal: Principal,
  vehicleId: string,
  input: VehicleTransferOwner,
  meta: Partial<RequestMeta> = {},
): Promise<{ _id: string; customerId: string; owner: string; date: string }> {
  const vehicle = await repo.findVehicleForUpdate(tx, vehicleId)
  if (!vehicle) throw notFound('Vehicle')
  const next = await repo.findCustomer(tx, vehicle.orgId, input.customerId)
  if (!next) throw notFound('Customer')
  if (vehicle.customerId === next.id) {
    throw conflict('This customer already owns the vehicle.', {
      en: 'This customer already owns the vehicle.',
      ar: 'هذا العميل هو مالك المركبة بالفعل.',
    })
  }
  /* The move happens now, so a later date would end a role that is still
   * running. */
  if (input.date > (await orgDay(tx, vehicle.orgId))) {
    throw badDate({ en: 'The transfer date cannot be in the future.', ar: 'لا يمكن أن يكون تاريخ النقل في المستقبل.' })
  }

  const live = await repo.livePartiesForUpdate(tx, vehicle.id)
  const previous = vehicle.customerId
  const isNext = (party: repo.PartyRow) => party.partyType === 'customer' && party.partyId === next.id
  const ending = live.filter(
    (party) =>
      (party.role === 'legal_owner' && !isNext(party)) ||
      (party.role === 'responsible_payer' && party.partyType === 'customer' && party.partyId === previous),
  )
  if (ending.some((party) => party.startDate !== null && party.startDate > input.date)) {
    throw badDate({
      en: 'The current owner’s role began after this date. Pick a later one.',
      ar: 'بدأ دور المالك الحالي بعد هذا التاريخ. اختر تاريخًا لاحقًا.',
    })
  }
  for (const party of ending) await repo.endParty(tx, party.id, input.date, principal.userId)

  const role = {
    orgId: vehicle.orgId,
    branchId: vehicle.branchId,
    vehicleId: vehicle.id,
    role: 'legal_owner',
    partyType: 'customer',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }
  /* A car registered since 0109 has no owner role, only the owner on the
   * vehicle. That row is about to be overwritten, so who owned it before is
   * written down here. */
  if (previous && !live.some((party) => party.role === 'legal_owner' && party.partyId === previous)) {
    await repo.insertParty(tx, {
      ...role,
      id: ulid(),
      partyId: previous,
      partyName: vehicle.ownerName,
      endDate: input.date,
      active: false,
    })
  }
  if (!live.some((party) => party.role === 'legal_owner' && isNext(party))) {
    await repo.insertParty(tx, { ...role, id: ulid(), partyId: next.id, partyName: next.name, startDate: input.date })
  }
  await repo.setOwner(tx, vehicle.id, { customerId: next.id, ownerName: next.name, updatedBy: principal.userId })
  await repo.forgetPaperReminders(tx, vehicle.id, principal.userId)

  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'vehicle',
    entityId: vehicle.id,
    before: { customerId: previous },
    after: {
      command: 'transfer_owner',
      customerId: next.id,
      date: input.date,
      endedRoles: ending.map((party) => party.id),
    },
    ...meta,
  })
  return { _id: vehicle.id, customerId: next.id, owner: next.name, date: input.date }
}
