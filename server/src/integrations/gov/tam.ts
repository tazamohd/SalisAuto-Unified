/** TAM — vehicle services (V5-22). Port and types only; see
 *  `docs/gov-access/tam.md` and `gov-access.ts`. Nothing here calls anything.
 *
 *  Which platform the brief's "TAM" designates — and so which entity grants
 *  access — is itself the first open question in the doc. The port is named
 *  after the brief and kept to the one operation every reading of it shares:
 *  confirming that a vehicle may be handled on a given customer's behalf. */
import { type GovAuthority, govAccessStatus, unconfiguredGovPort } from '../gov-access'

export const TAM: GovAuthority = {
  id: 'gov_tam',
  name: 'TAM',
  nameAr: 'تم',
  purpose: 'vehicle ownership and authorisation check for a workshop intake',
  doc: 'docs/gov-access/tam.md',
  source: 'server/src/integrations/gov/tam.ts',
}

/** The question an intake asks: is this plate held by, or authorised to, the
 *  person in front of us. The identity reference is whatever the customer
 *  presents; how it would be matched is an open question. */
export interface OwnershipCheck {
  plate: string
  customerIdentityReference?: string
}

export interface OwnershipCheckResult {
  plate: string
  /** `unknown` is the only honest value until an agreement says otherwise. */
  relationship: 'owner' | 'authorised' | 'none' | 'unknown'
  checkedAt?: string
  source: 'tam'
  retrievedAt: string
}

export interface TamPort {
  checkOwnership(check: OwnershipCheck): Promise<OwnershipCheckResult>
}

export const tamPort: TamPort = unconfiguredGovPort<TamPort>(TAM, ['checkOwnership'])

export const tamStatus = () => govAccessStatus(TAM)
