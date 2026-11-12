/** Screens of the insurer portal (module `partnerinsurer`).
 *
 *  Owned by the insurer portal agent, in a barrel of its own so the foundation's
 *  `partner.ts` is not edited. The insurer overview is not a screen here: it is
 *  registered in `screens/partner/kind-homes.ts` and shown on `/partner`. */
import type { DomainScreens } from '../registry'
import { PartnerShell } from '@/components/shell/PartnerShell'
import { InsurerClaim } from '../partner/insurer/InsurerClaim'
import { InsurerClaims } from '../partner/insurer/InsurerClaims'
import { InsurerNetwork } from '../partner/insurer/InsurerNetwork'
import { InsurerPayments } from '../partner/insurer/InsurerPayments'
import { InsurerSettings } from '../partner/insurer/InsurerSettings'
import { InsurerSurvey } from '../partner/insurer/InsurerSurvey'
import { InsurerSurveys } from '../partner/insurer/InsurerSurveys'

export const SCREENS: DomainScreens = {
  'Partner-Insurer-Claims': { component: InsurerClaims, shell: PartnerShell },
  'Partner-Insurer-Claim': { component: InsurerClaim, shell: PartnerShell },
  'Partner-Insurer-Surveys': { component: InsurerSurveys, shell: PartnerShell },
  'Partner-Insurer-Survey': { component: InsurerSurvey, shell: PartnerShell },
  'Partner-Insurer-Payments': { component: InsurerPayments, shell: PartnerShell },
  'Partner-Insurer-Network': { component: InsurerNetwork, shell: PartnerShell },
  'Partner-Insurer-Settings': { component: InsurerSettings, shell: PartnerShell },
}
