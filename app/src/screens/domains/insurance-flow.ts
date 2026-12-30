/** Screens of the insurance payer flow (I1, I3, I4), HANDOFF §6: the garage's
 *  claim on the job card, the finance settlement of insurer invoices and
 *  remittances, and the policyholder's claim tracker. The insurer assessor's
 *  review (I2) belongs to the insurer portal and is declared in
 *  `domains/partner-insurance`.
 *
 *  Beside, not inside, `domains/insurance` — that barrel keeps the older
 *  claims workspace and the settlement list. */
import type { DomainScreens } from '../registry'
import { CustomerAppShell } from '@/components/shell/LazyCustomerAppShell'
import { InsuranceJobClaim } from '../insurance/InsuranceJobClaim'
import { InsuranceSettlement } from '../insurance/InsuranceSettlement'
import { CustomerClaimTracker } from '../insurance/CustomerClaimTracker'

export const SCREENS: DomainScreens = {
  'Insurance-Job-Claim': InsuranceJobClaim,
  'Insurance-Settlement': InsuranceSettlement,
  // The policyholder's tracker renders in the customer frame, not the operational shell.
  'Customer-Claim-Tracker': { component: CustomerClaimTracker, shell: CustomerAppShell },
}
