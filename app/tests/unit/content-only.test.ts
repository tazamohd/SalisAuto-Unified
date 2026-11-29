/** `scripts/lib/content-only.mjs` — the CONTENT_ONLY guard and ladder rule the
 *  registry builder applies. Each predicate is shown firing and not firing:
 *  a guard that cannot be shown to refuse is not a guard. */
import { describe, expect, it } from 'vitest'
import {
  callsData,
  contentOnlyLadder,
  contentOnlyLoadState,
  fetchesData,
  mayCarryContentOnly,
} from '../../scripts/lib/content-only.mjs'

describe('the guard: a data call forbids CONTENT_ONLY', () => {
  it.each([
    ['useList', "const q = useList('customers')"],
    ['useGet', "const q = useGet('invoices', id)"],
    ['useCreate', "const m = useCreate('vehicles')"],
    ['useCollection', "const q = useCollection('branches')"],
    ['Collection<T>', 'const rows: Collection<Vehicle> = data'],
    ['fetch', "const r = await fetch(`${API_URL}/auth/invite/${t}`)"],
  ])('%s is a data call', (_name, src) => {
    expect(callsData(src)).toBe(true)
    expect(mayCarryContentOnly({ contentSurface: true, fetches: fetchesData(src) })).toBe(false)
  })

  it('fixed copy, a session hook and words in prose are not data calls', () => {
    const src = `
      const { t } = usePreferences()
      const { signOut } = useSession()
      // we fetch nothing here; the list of providers is fixed
      return <p>{t('Collection points are listed on the Contact page')}</p>
    `
    expect(callsData(src)).toBe(false)
    expect(mayCarryContentOnly({ contentSurface: true, fetches: fetchesData(src) })).toBe(true)
  })

  it('follows a local helper the screen calls, transitively', () => {
    const helpers = new Map([
      ['postAuth', 'async function postAuth(path) { return send(path) }'],
      ['send', "const send = (path) => fetch(path, { method: 'POST' })"],
      ['unused', "function unused() { return fetch('/x') }"],
    ])
    expect(fetchesData('function ForgotPassword() { void postAuth("/forgot-password") }', helpers)).toBe(true)
    // A helper the screen never calls does not taint it.
    expect(fetchesData('function Maintenance() { return <main /> }', helpers)).toBe(false)
  })

  it('a non-content surface never carries the flag, fetch or not', () => {
    expect(mayCarryContentOnly({ contentSurface: false, fetches: false })).toBe(false)
  })
})

describe('the ladder rule: content-only auth pages skip the data rung', () => {
  const entry = (over: Record<string, unknown>) => ({ surface: 'auth', flags: ['CONTENT_ONLY'], ...over })

  it('applies to a CONTENT_ONLY auth entry', () => {
    expect(contentOnlyLadder(entry({}))).toBe(true)
  })

  it('does not apply without the flag, or off the auth surface', () => {
    expect(contentOnlyLadder(entry({ flags: [] }))).toBe(false)
    expect(contentOnlyLadder(entry({ flags: ['DIRECT_FETCH'] }))).toBe(false)
    expect(contentOnlyLadder(entry({ surface: 'public' }))).toBe(false)
    expect(contentOnlyLadder(entry({ surface: 'app' }))).toBe(false)
  })

  it('records an owed load state as N/A and keeps one the page renders', () => {
    expect(contentOnlyLoadState('MISSING')).toBe('N/A')
    expect(contentOnlyLoadState('DONE')).toBe('DONE')
    expect(contentOnlyLoadState('N/A')).toBe('N/A')
  })
})
