/** The customer portal profile shapes shared by the accessor and the screens
 *  that read it (D-CustomerApp.Profile, ClientPortalProfile). Split out of
 *  apis-finance-portal.ts, which crossed its 1000-line ceiling with them in
 *  it; re-exported from there, so the public surface of the barrel is
 *  unchanged. The wire shapes are transcribed from
 *  packages/contract/src/entities/portal.ts (portalCustomerProfileView).
 */

/** The self-service portals' own data (BLK-013 wave 2, pack AE), live only.
 *  `server/src/routes/portal.ts` answers every call with the caller's own rows
 *  — the customer, technician or supplier the login *is* — narrowed by the
 *  database's `r_self` / `r_own` / `r_external` policies. Staff who can open a
 *  portal screen to preview it are refused 403 there: they have no rows of
 *  their own in a portal. */
export interface PortalPrefs {
  recorded: boolean
  phone?: string | null
  preferredLanguage: 'ar' | 'en' | null
  notifySms: boolean
  notifyEmail: boolean
  notifyWhatsapp: boolean
}

export interface PortalProfilePatch {
  name?: string
  phone?: string
  email?: string | null
  preferredLanguage?: 'ar' | 'en' | null
  notifySms?: boolean
  notifyEmail?: boolean
  notifyWhatsapp?: boolean
}

export interface CustomerPortalProfile {
  customer: {
    id: string
    /** The record's own identifier — the customer number the workshop's
     *  documents cite. There is no separate code column. */
    customerNumber: string
    name: string
    phone: string
    email: string | null
    /** The branch the customer belongs to, named. Null when the record
     *  carries no branch or the policy refuses the row. */
    branchName: string | null
  } | null
  prefs: PortalPrefs
}

