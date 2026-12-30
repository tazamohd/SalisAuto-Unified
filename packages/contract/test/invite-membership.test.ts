import { describe, expect, it } from 'vitest'
import { inviteAcceptance, inviteMembership, invitePreview } from '../src'

describe('invitation membership contract', () => {
  const membership = { organizationName: 'Salis Auto Workshop', organizationNameAr: 'ورشة سيلس أوتو', role: 'advisor' }

  it('carries the organization name and the assigned role, in both languages', () => {
    expect(inviteMembership.parse(membership)).toEqual(membership)
    /* An organization that recorded no Arabic name says so with null rather
     * than an empty string the screen would have to interpret. */
    expect(inviteMembership.parse({ ...membership, organizationNameAr: null }).organizationNameAr).toBeNull()
    expect(inviteMembership.safeParse({ ...membership, organizationNameAr: '' }).success).toBe(false)
    expect(inviteMembership.safeParse({ ...membership, role: '' }).success).toBe(false)
  })

  it('refuses any further fact about the organization', () => {
    for (const extra of ['slug', 'crNumber', 'vatNumber', 'plan', 'memberCount', 'id']) {
      expect(inviteMembership.safeParse({ ...membership, [extra]: 'x' }).success, extra).toBe(false)
    }
  })

  it('shapes the preview and the acceptance around the same membership', () => {
    const preview = invitePreview.parse({ name: 'New Hire', email: 'new@salisauto.sa', membership })
    expect(preview).toEqual({ name: 'New Hire', email: 'new@salisauto.sa', membership })

    const accepted = inviteAcceptance.parse({ message: 'Your password has been set. Sign in to continue.', membership })
    expect(accepted.membership.role).toBe('advisor')
    expect(inviteAcceptance.safeParse({ message: 'ok' }).success).toBe(false)
    expect(invitePreview.safeParse({ name: 'New Hire', email: 'new@salisauto.sa' }).success).toBe(false)
  })
})
