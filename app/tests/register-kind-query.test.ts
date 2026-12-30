import { describe, expect, it } from 'vitest'
import { ORGANIZATION_KINDS } from '@contract'
import { kindFromQuery } from '@/screens/auth/Register'

/* The public site's per-industry registration pages (app/public/2030/
 * register-*.html) link to /register?kind=<kind>. The form must honour every
 * kind the contract defines and ignore anything else. */
describe('Register ?kind= preselection', () => {
  it('accepts every organization kind the contract defines', () => {
    for (const kind of ORGANIZATION_KINDS) expect(kindFromQuery(kind)).toBe(kind)
  })

  it('falls back to garage for a missing or unknown kind', () => {
    expect(kindFromQuery(null)).toBe('garage')
    expect(kindFromQuery('')).toBe('garage')
    expect(kindFromQuery('customer')).toBe('garage')
    expect(kindFromQuery('FLEET')).toBe('garage')
    expect(kindFromQuery('__proto__')).toBe('garage')
  })
})
