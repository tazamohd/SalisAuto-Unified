/** English display strings for insurance values that reach `t()` by variable.
 *
 *  `t(row.status)` / `t(incidentType.replace(/_/g, ' '))` never shows up as a
 *  string literal at the call site, so `ar-supplement.ts` cannot stay honest
 *  without these keys appearing somewhere in src (ar-coverage.test.ts).
 *  Arabic lives in AR_SUPPLEMENT keyed by these exact English strings.
 */

export const INSURANCE_EN: Record<string, string> = {
  // incident types
  collision: 'collision',
  theft: 'theft',
  vandalism: 'vandalism',
  fire: 'fire',
  flood: 'flood',
  glass: 'glass',
  animal: 'animal',
  debris: 'debris',
  breakdown: 'breakdown',
  property_damage: 'property damage',
  // fault
  own_fault: 'own fault',
  no_fault: 'no fault',
  shared: 'shared',
  disputed: 'disputed',
  unknown: 'unknown',
  // report sources
  manual: 'manual',
  najm: 'najm',
  moroor: 'moroor',
  insurer: 'insurer',
  garage: 'garage',
  // liability / coverage
  confirmed: 'confirmed',
  pending: 'pending',
  not_applicable: 'not applicable',
  covered: 'covered',
  partial: 'partial',
  denied: 'denied',
  review_required: 'review required',
  // party roles
  insured_vehicle: 'insured vehicle',
  other_vehicle: 'other vehicle',
  claimant: 'claimant',
  driver: 'driver',
  witness: 'witness',
  beneficiary: 'beneficiary',
  policyholder: 'policyholder',
  third_party: 'third party',
  representative: 'representative',
  // case-layer statuses and events
  authorized: 'authorized',
  revoked: 'revoked',
  exhausted: 'exhausted',
  expired: 'expired',
  superseded: 'superseded',
  submitted: 'submitted',
  approved: 'approved',
  rejected: 'rejected',
  withdrawn: 'withdrawn',
  'claim submitted': 'claim submitted',
  'incident recorded': 'incident recorded',
  'party added': 'party added',
  'repair authorized': 'repair authorized',
  'supplement submitted': 'supplement submitted',
  'supplement responded': 'supplement responded',
  // provider categories
  broker: 'broker',
  taqdeer: 'taqdeer',
  elm_ertah: 'elm ertah',
  mojaz: 'mojaz',
  payment: 'payment',
  parts: 'parts',
  towing: 'towing',
  rental: 'rental',
  financier: 'financier',
  dispute_committee: 'dispute committee',
  other: 'other',
  siren: 'siren',
  // readiness
  UNVERIFIED: 'UNVERIFIED',
  BLOCKED: 'BLOCKED',
  SANDBOX: 'SANDBOX',
  LIVE: 'LIVE',
}

/** Role-authority copy used when a case-layer action is gated. */
export const INSURANCE_ROLE_DENIAL = {
  authorizeRepairs: 'Your role cannot authorize repairs',
  requestSupplements: 'Your role cannot request supplements',
  respondToSupplements: 'Your role cannot respond to supplements',
} as const

export function insuranceEn(value: unknown): string {
  const key = String(value ?? '')
  return INSURANCE_EN[key] ?? key.replace(/_/g, ' ')
}
