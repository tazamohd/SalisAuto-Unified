/** What every customer signature on an estimate has to pass, whichever way it
 *  is given: the texted code, a passkey, a PIN, or staff recording it. Rules
 *  over a row the caller has already loaded; nothing here reads or writes. */
import { checkEstimateFresh } from '@salis/contract/rules'
import { ruleViolated, versionConflict } from '../../http/errors'
import type { EstimateRow } from './estimate-otp.repository'

/** The revision and total a customer was looking at when they signed. */
export interface ShownEstimate {
  version?: number
  totalHalalas: number
}

const CLOSED = {
  rejected: {
    en: 'This estimate is rejected and can no longer be signed.',
    ar: 'عرض السعر هذا مرفوض ولم يعد من الممكن توقيعه.',
  },
  expired: {
    en: 'This estimate has expired and can no longer be signed.',
    ar: 'انتهت صلاحية عرض السعر هذا ولم يعد من الممكن توقيعه.',
  },
}

const MOVED = {
  en: 'This estimate changed since the customer saw it. Reload it and sign again.',
  ar: 'تغيّر عرض السعر هذا بعد أن اطّلع عليه العميل. أعد تحميله ثم وقّع من جديد.',
}

/** A rejected or expired estimate, or one past its validity date, is no longer
 *  on offer, so there is nothing for the customer to accept. */
export function assertStillOpen(row: Pick<EstimateRow, 'status' | 'validUntil'>): void {
  if (row.status === 'rejected') throw ruleViolated(CLOSED.rejected.en, undefined, CLOSED.rejected)
  const lapsed = checkEstimateFresh({ validUntil: row.validUntil ? row.validUntil.toISOString() : null })
  if (row.status === 'expired' || lapsed) throw ruleViolated(CLOSED.expired.en, undefined, CLOSED.expired)
}

/** Consent is to a revision and a total, so an estimate that moved since the
 *  customer saw it is refused rather than signed unseen. */
export function assertAsShown(shown: ShownEstimate, row: Pick<EstimateRow, 'version' | 'totalHalalas'>): void {
  const moved = (shown.version !== undefined && shown.version !== row.version) || shown.totalHalalas !== row.totalHalalas
  if (moved) throw versionConflict(MOVED.en, MOVED)
}
