/** React-query keys shared across layers, so a component and the screens that
 *  read the same server row share one cache entry. */

/** The organization row (`GET /organization`): its name, CR and VAT numbers.
 *  Read by the three tax-compliance screens, the settings hub and
 *  `PrintLayout`, which all want the one cached copy. */
export const ORG_TAX_PROFILE_KEY = ['organization'] as const
