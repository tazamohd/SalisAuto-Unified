/** Who may change a supplier's bank details without editing the supplier. */
import { PARTNER_FIELD_ACCESS, changesOnlyBankFields, fieldHidden } from '@salis/contract'
import type { Principal } from '../db/tenant'
import { holdsAny } from './permissions'

/** Whether `body` changes only bank details and the caller holds the grant for
 *  that alone (`PARTNER_FIELD_ACCESS.bank.alone`) and may see them. */
export function maySetBankAlone(principal: Principal, body: unknown): boolean {
  const { alone, unlessHidden } = PARTNER_FIELD_ACCESS.bank
  return changesOnlyBankFields(body) && holdsAny(principal, alone) && !fieldHidden(unlessHidden, principal.role)
}
