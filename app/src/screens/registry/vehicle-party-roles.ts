import type { VehiclePartyRole } from '@/data/repository/rows-blk013'

/** The English label for each vehicle party role (V5-05). Translated at the
 *  point of use through `t(...)`; the Arabic lives in `ar-supplement.ts`. Kept
 *  in one place so the Add/Edit form and the Vehicle screen agree. */
export const ROLE_LABELS: Record<VehiclePartyRole, string> = {
  legal_owner: 'Legal owner',
  registered_operator: 'Registered operator',
  authorized_driver: 'Authorised driver',
  company: 'Company',
  responsible_payer: 'Responsible payer',
  beneficiary: 'Beneficiary',
  approval_authority: 'Approval authority',
  warranty_provider: 'Warranty provider',
  insurance_provider: 'Insurance provider',
}
