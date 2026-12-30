/** The service bay a booking is linked to (`appointments.bay_id`, 0196).
 *
 *  `appointments.bay` is the bay's name, and it is what the overlap rule and
 *  the bay board compare. The link says which `service_bays` row that name is,
 *  so the two may never disagree. One rule keeps them together, for a single
 *  booking (`writers.ts`) and for a recurring one (`appointment-series`):
 *
 *   - the caller names a bay by id: it must be one of the organization's own
 *     bays, in service, and answer to the name on the booking;
 *   - the caller sends only a name: the bay is looked up by that name, and a
 *     name no bay answers to leaves the booking unlinked;
 *   - neither changes: the link stays as it is. A bay blocked or renamed after
 *     the booking was made must not stop anyone moving or cancelling it. */
import type { Tx } from '../../db/tenant'
import { ApiError } from '../../http/errors'
import * as repo from './appointment-bays.repository'

export interface BayChoice {
  bay?: string
  /** Absent: not mentioned. Null: no linked bay. */
  bayId?: string | null
}

/** The refusal a person reads, in both languages. */
function refusal(en: string, ar: string): ApiError {
  return new ApiError('bad_request', en, { field: 'bayId', messages: { en, ar } })
}

/** The `bay_id` to store, or undefined to leave the stored one alone. */
export async function resolveBayLink(
  tx: Tx,
  orgId: string,
  input: BayChoice,
  existing?: BayChoice,
): Promise<string | null | undefined> {
  const bay = input.bay ?? existing?.bay
  const nameChanged = bay !== undefined && bay !== existing?.bay

  if (input.bayId === undefined) {
    if (!nameChanged) return undefined
    return (await repo.findBayByName(tx, orgId, bay))?.id ?? null
  }
  if (input.bayId === null) return null
  if (input.bayId === existing?.bayId && !nameChanged) return undefined

  const linked = await repo.findBay(tx, orgId, input.bayId, bay ?? '')
  if (!linked) {
    throw refusal(
      "That bay is not one of this organization's service bays. Pick one of your own bays.",
      'مسار الخدمة هذا ليس أحد مسارات الخدمة في منشأتك. اختر أحد مسارات الخدمة الخاصة بك.',
    )
  }
  if (linked.status !== 'active') {
    throw refusal(
      'That service bay is not active, so it cannot take a booking. Pick an active bay.',
      'مسار الخدمة هذا غير نشط، لذا لا يمكن حجز موعد فيه. اختر مسار خدمة نشطًا.',
    )
  }
  if (!linked.named) {
    throw refusal(
      "That service bay's name does not match the bay name on the booking. Send the bay name exactly as it is stored.",
      'اسم مسار الخدمة لا يطابق اسم المسار المسجّل في الموعد. أرسل اسم المسار كما هو مخزّن تمامًا.',
    )
  }
  return input.bayId
}
