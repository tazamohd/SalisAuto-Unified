/** Screens of the insurer claims portal («لوحة المطالبات») — the partner
 *  surface an insurance company's claims staff use. Separate from the
 *  workshop-side insurance screens in `domains/insurance`.
 *
 *  The portal's side rail and tab bar (`InsurerShell`) are bound in the route
 *  table, not here. */
import type { DomainScreens } from '../registry'
import { InsurerClaimDetail } from '../partner/insurance/InsurerClaimDetail'
import { InsurerClaims } from '../partner/insurance/InsurerClaims'
import { InsurerHome } from '../partner/insurance/InsurerHome'
import { InsurerNetwork } from '../partner/insurance/InsurerNetwork'
import { InsurerPayments } from '../partner/insurance/InsurerPayments'
import { InsurerSettings } from '../partner/insurance/InsurerSettings'
import { InsurerSurvey } from '../partner/insurance/InsurerSurvey'
// ── Insurance payer flow (I2) ──
import { InsurerReview } from '../insurance/InsurerReview'

export const SCREENS: DomainScreens = {
  'Insurer-Home': { component: InsurerHome },
  'Insurer-Claims': { component: InsurerClaims },
  'Insurer-Claim-Detail': { component: InsurerClaimDetail },
  'Insurer-Network': { component: InsurerNetwork },
  'Insurer-Payments': { component: InsurerPayments },
  'Insurer-Settings': { component: InsurerSettings },
  'Insurer-Survey': { component: InsurerSurvey },
  // I2 · the assessor's queue and line-by-line review (insurer_assessor only)
  'Insurer-Review': { component: InsurerReview },
}
