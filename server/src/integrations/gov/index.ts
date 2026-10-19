/** Every government / regulated-provider port in one place, so the status
 *  surface and the register stay in step: a port added here appears on
 *  `GET /diagnostics/integrations` and `docs/gov-access/REGISTER.md` must carry
 *  its row (the gov-access test checks the register names each one). */
import type { IntegrationStatus } from '../obd'
import type { GovAuthority } from '../gov-access'
import { govAccessStatus } from '../gov-access'
import { MOJAZ } from './mojaz'
import { MOROOR } from './moroor'
import { NAJM } from './najm'
import { TAM } from './tam'
import { TAQDEER } from './taqdeer'

export const GOV_AUTHORITIES: readonly GovAuthority[] = [NAJM, TAQDEER, MOROOR, TAM, MOJAZ]

export function govAccessStatuses(): IntegrationStatus[] {
  return GOV_AUTHORITIES.map(govAccessStatus)
}

export { NAJM, TAQDEER, MOROOR, TAM, MOJAZ }
export { najmPort, type NajmPort } from './najm'
export { taqdeerPort, type TaqdeerPort } from './taqdeer'
export { moroorPort, type MoroorPort } from './moroor'
export { tamPort, type TamPort } from './tam'
export { mojazPort, type MojazPort } from './mojaz'
