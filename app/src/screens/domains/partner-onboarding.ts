/** Screens owned by the partner-onboarding lane.
 *
 *  The unauthenticated partner flows — sign-in, establishment registration and
 *  invite acceptance — plus the partner-portal states reference board.
 *
 *  Nobody else edits this file. `screens/registry.ts` composes it with the
 *  other domains and refuses to let two of them claim the same screen name.
 *
 *  The three flows render bare (`shell: null`) and skip the permission check
 *  (`ungated`), the way the auth chain does: nobody who reaches them has an
 *  account yet. The states board is an internal reference and keeps the
 *  operational shell and its gate. */
import type { DomainScreens } from '../registry'
import { PartnerSignIn } from '../partner/onboarding/PartnerSignIn'
import { PartnerJoin } from '../partner/onboarding/PartnerJoin'
import { PartnerInvite } from '../partner/onboarding/PartnerInvite'
import { PartnerPortalStates } from '../partner/onboarding/PartnerPortalStates'

export const SCREENS: DomainScreens = {
  'Partner-Sign-In': { component: PartnerSignIn, shell: null, ungated: true },
  'Partner-Join': { component: PartnerJoin, shell: null, ungated: true },
  'Partner-Invite': { component: PartnerInvite, shell: null, ungated: true },
  'Partner-Portal-States': { component: PartnerPortalStates },
}
