/** Screens owned by the partner-portals foundation.
 *
 *  Insurer, fleet and supplier organisations: the public entry (sign-in,
 *  registration, team invitation) and the shared signed-in pages (overview,
 *  two-step setup). Each portal's own screens belong to that portal's agent,
 *  in a barrel of its own — `partner-insurer.ts`, `partner-fleet.ts`,
 *  `partner-supplier.ts` — so no two agents edit the same file.
 *
 *  `PartnerShell` is declared here, per the registry's rule that the domain
 *  that builds a shell imports it. The three entry screens render bare: a
 *  person who has no session yet has no navigation to show. */
import type { DomainScreens } from '../registry'
import { PartnerShell } from '@/components/shell/PartnerShell'
import { PartnerHome } from '../partner/PartnerHome'
import { PartnerInvite } from '../partner/PartnerInvite'
import { PartnerJoin } from '../partner/PartnerJoin'
import { PartnerSecurity } from '../partner/PartnerSecurity'
import { PartnerSignIn } from '../partner/PartnerSignIn'

export const SCREENS: DomainScreens = {
  PartnerSignIn: { component: PartnerSignIn, shell: null, ungated: true },
  PartnerJoin: { component: PartnerJoin, shell: null, ungated: true },
  PartnerInvite: { component: PartnerInvite, shell: null, ungated: true },
  'Partner-Home': { component: PartnerHome, shell: PartnerShell },
  'Partner-Security': { component: PartnerSecurity, shell: PartnerShell },
}
