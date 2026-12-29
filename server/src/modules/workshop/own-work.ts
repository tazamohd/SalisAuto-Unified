/** What a caller who sees only their own work — a technician — may not do to a
 *  job card. `jobcards:e` carries the technician's workflow (stages, timer,
 *  work lines); the matrix cannot say "but not the desk's fields", so this
 *  does. The scope test and the allowlist are the contract's, shared with the
 *  screens that hide the same controls. */
import { OWN_WORK_JOB_FIELDS, isOwnWorkScope } from '@salis/contract'
import type { Principal } from '../../db/tenant'
import { forbidden } from '../../http/errors'

/** Refuses a general edit that names any field outside the allowlist. The
 *  field's presence is enough: a value equal to the stored one is refused
 *  too, so the answer never depends on what the card holds. */
export function assertMayEditJobFields(principal: Principal, value: Record<string, unknown>): void {
  if (!isOwnWorkScope(principal.scope)) return
  const refused = Object.keys(value).some(
    (field) => value[field] !== undefined && !OWN_WORK_JOB_FIELDS.includes(field),
  )
  if (!refused) return
  throw forbidden({
    en: 'You can work on this job card but not change its details. Ask the service advisor or the manager.',
    ar: 'يمكنك العمل على بطاقة العمل هذه لكن لا يمكنك تغيير بياناتها. اطلب ذلك من مستشار الخدمة أو المدير.',
  })
}

/** Refuses putting a technician on a card, the caller included. */
export function assertMayAssignOthers(principal: Principal): void {
  if (!isOwnWorkScope(principal.scope)) return
  throw forbidden({
    en: 'You cannot assign job cards. To hand this one back, decline it or ask the service advisor or the manager.',
    ar: 'لا يمكنك إسناد بطاقات العمل. لإعادة هذه البطاقة ارفضها أو اطلب ذلك من مستشار الخدمة أو المدير.',
  })
}

/** Refuses telling the customer when the car will be ready. */
export function assertMayPromiseTime(principal: Principal): void {
  if (!isOwnWorkScope(principal.scope)) return
  throw forbidden({
    en: 'The time promised to the customer is set by the service desk, not by the technician.',
    ar: 'الموعد الذي يوعد به العميل يحدده مكتب الخدمة، لا الفني.',
  })
}

/** Refuses moving a car into or out of a service bay. */
export function assertMayMoveCar(principal: Principal): void {
  if (!isOwnWorkScope(principal.scope)) return
  throw forbidden({
    en: 'You cannot move a car between bays. Ask the service advisor or the manager.',
    ar: 'لا يمكنك نقل سيارة بين منصات الخدمة. اطلب ذلك من مستشار الخدمة أو المدير.',
  })
}

/** Refuses issuing the pass that lets a car leave the yard. */
export function assertMayReleaseCar(principal: Principal): void {
  if (!isOwnWorkScope(principal.scope)) return
  throw forbidden({
    en: 'You cannot issue a gate pass. Ask the service advisor or the manager.',
    ar: 'لا يمكنك إصدار تصريح خروج. اطلب ذلك من مستشار الخدمة أو المدير.',
  })
}
