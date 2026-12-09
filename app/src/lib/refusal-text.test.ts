import { describe, expect, it } from 'vitest'
import { RepositoryError } from '@/data/repository/types'
import { REFUSAL_FALLBACK, refusalText, refusalToastContent } from './refusal-text'

/** The code/status → message resolution behind the global error toast (H2,
 *  live-platform audit 22–23 Nov). The contract under test, in order:
 *  server-sent bilingual `messages` beat everything; the code's catalogue
 *  line beats the status's; the status decides for codes this client does
 *  not map; 5xx and unknown fall back; and the server's own sentence rides
 *  along as the description only where it names the refusing rule. */

/** A `t` that marks its output, so the tests can tell a translated catalogue
 *  line from a server sentence passed through untranslated. */
const t = (source: string) => `t:${source}`

describe('refusalToastContent', () => {
  it('uses the server-sent bilingual message over everything, in the reader’s language', () => {
    const error = new RepositoryError('rule_violated', 'Approval ceiling exceeded.', {
      status: 422,
      messages: { en: 'The estimate exceeds your ceiling.', ar: 'يتجاوز عرض السعر سقف موافقتك.' },
    })
    expect(refusalToastContent(error, t, false)).toEqual({
      title: 'The estimate exceeds your ceiling.',
    })
    expect(refusalToastContent(error, t, true)).toEqual({
      title: 'يتجاوز عرض السعر سقف موافقتك.',
    })
  })

  it('maps the common statuses when the code is one this client does not map', () => {
    const titleFor = (status: number) =>
      refusalToastContent(
        new RepositoryError('internal', `Request failed with status ${status}.`, { status }),
        t,
        false,
      ).title
    expect(titleFor(401)).toBe('t:Your session has ended. Sign in again.')
    expect(titleFor(403)).toBe('t:Your role cannot change this. Ask the workshop owner.')
    expect(titleFor(404)).toBe('t:This record could not be found. It may have been removed.')
    expect(titleFor(409)).toBe('t:This was changed somewhere else. Reload the page and try again.')
    expect(titleFor(422)).toBe('t:The server refused one of the values. Check them and try again.')
    expect(titleFor(429)).toBe('t:Too many attempts. Wait a minute and try again.')
  })

  it('says the server had a problem for a 5xx with no mapped code', () => {
    const error = new RepositoryError('internal', 'Request failed with status 503.', { status: 503 })
    expect(refusalToastContent(error, t, false)).toEqual({
      title: 't:The server hit a problem. Try again in a moment.',
    })
  })

  it('prefers the code’s line over the status’s and carries the server’s rule sentence', () => {
    const error = new RepositoryError(
      'rule_violated',
      'You performed the repair on this job card, so you may not also pass its quality check.',
      { status: 422 },
    )
    expect(refusalToastContent(error, t, false)).toEqual({
      title: 't:The server refused this because of a workshop rule.',
      description:
        'You performed the repair on this job card, so you may not also pass its quality check.',
    })
  })

  it('does not repeat the synthesised status line as a description', () => {
    const error = new RepositoryError('rule_violated', 'Request failed with status 422.', {
      status: 422,
    })
    expect(refusalToastContent(error, t, false).description).toBeUndefined()
  })

  it('keeps the network and session refusals to their one translated line', () => {
    const network = new RepositoryError('network', 'The server could not be reached.', { status: 0 })
    expect(refusalToastContent(network, t, false)).toEqual({
      title: 't:The server could not be reached.',
    })
    const session = new RepositoryError('unauthenticated', 'jwt expired', { status: 401 })
    expect(refusalToastContent(session, t, false)).toEqual({
      title: 't:Your session has ended. Sign in again.',
    })
  })

  it('falls back for a non-RepositoryError and for an error with no status', () => {
    expect(refusalToastContent(new TypeError('x is not a function'), t, false)).toEqual({
      title: `t:${REFUSAL_FALLBACK}`,
    })
    expect(refusalToastContent(new RepositoryError('internal', 'boom'), t, false)).toEqual({
      title: `t:${REFUSAL_FALLBACK}`,
    })
  })
})

describe('refusalText', () => {
  it('still answers with one sentence, server bilingual text first', () => {
    const error = new RepositoryError('forbidden', 'nope', {
      messages: { en: 'Not your tenant.', ar: 'ليست منشأتك.' },
    })
    expect(refusalText(error, t, true)).toBe('ليست منشأتك.')
    expect(refusalText(new RepositoryError('forbidden', 'nope'), t, false)).toBe(
      't:Your role cannot change this. Ask the workshop owner.',
    )
    expect(refusalText(new Error('x'), t, false)).toBe(`t:${REFUSAL_FALLBACK}`)
  })
})
