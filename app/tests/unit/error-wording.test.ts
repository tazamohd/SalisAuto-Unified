/** The one place a refusal's language is chosen. Most screens print
 *  `error.message`, so it has to be the reader's sentence already. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { errorWording, request } from '@/data/repository/http'
import { RepositoryError } from '@/data/repository/types'

const REASON = { en: 'This is a workshop staff tool.', ar: 'هذه الأداة مخصصة لموظفي الورشة.' }

const refuse = (error: object) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error }), { status: 403 })))

const refusal = () => request('http://localhost/api/v1/anything').catch((cause: unknown) => cause as RepositoryError)

describe('the wording of a refused request', () => {
  beforeEach(() => {
    document.documentElement.lang = 'en'
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.lang = 'en'
  })

  it('is the Arabic half in an Arabic session, and keeps both', async () => {
    document.documentElement.lang = 'ar'
    refuse({ code: 'forbidden', message: REASON.en, messages: REASON })
    const error = await refusal()
    expect(error).toBeInstanceOf(RepositoryError)
    expect((error as RepositoryError).message).toBe(REASON.ar)
    expect((error as RepositoryError).messages).toEqual(REASON)
  })

  it('is the English half in an English session, not the API message', async () => {
    refuse({ code: 'forbidden', message: 'The customer role may not view jobcards.', messages: REASON })
    expect(((await refusal()) as RepositoryError).message).toBe(REASON.en)
  })

  it('is the server message when no Arabic was sent', async () => {
    document.documentElement.lang = 'ar'
    refuse({ code: 'conflict', message: 'Already closed.' })
    expect(((await refusal()) as RepositoryError).message).toBe('Already closed.')
  })

  it('falls back when the server said nothing', () => {
    expect(errorWording(undefined, 'Request failed.')).toBe('Request failed.')
  })
})
