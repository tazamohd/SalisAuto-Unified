/** Behaviour tests for the shared envelopes in `src/envelope.ts`.
 *
 *  Every endpoint's list query, paged result and error body are defined here,
 *  so a change to any of them is a change to the whole API surface. These
 *  tests pin the coercion and refusal behaviour the client parser and the
 *  server serialiser both depend on, plus one drift guard: the error-code
 *  enum and its HTTP status map must name exactly the same set, or a server
 *  response exists that the client cannot parse. */
import { expect, it, describe } from 'vitest'
import { z } from 'zod'
import {
  HTTP_STATUS_FOR_CODE,
  errorCode,
  errorEnvelope,
  listQuery,
  paged,
} from '../src/envelope'

describe('listQuery', () => {
  it('coerces the flat query-string form and applies the defaults', () => {
    expect(listQuery.parse({ page: '3', pageSize: '50' })).toEqual({ page: 3, pageSize: 50 })
    expect(listQuery.parse({})).toEqual({ page: 1, pageSize: 25 })
  })

  it('trims the free-text search', () => {
    expect(listQuery.parse({ q: '  audi  ' }).q).toBe('audi')
  })

  it('accepts field and field:asc|desc sort forms', () => {
    expect(listQuery.parse({ sort: 'created_at' }).sort).toBe('created_at')
    expect(listQuery.parse({ sort: 'created_at:desc' }).sort).toBe('created_at:desc')
  })

  it('refuses a page size over the 200 cap', () => {
    expect(() => listQuery.parse({ pageSize: '201' })).toThrow()
    expect(() => listQuery.parse({ pageSize: '0' })).toThrow()
  })

  it('refuses a malformed sort expression', () => {
    expect(() => listQuery.parse({ sort: 'created_at:desc:asc' })).toThrow()
    expect(() => listQuery.parse({ sort: '1field' })).toThrow()
    expect(() => listQuery.parse({ sort: 'has space' })).toThrow()
  })
})

describe('paged', () => {
  const row = z.object({ id: z.string() })
  const envelope = paged(row)

  it('validates the { rows, page } shape every list endpoint returns', () => {
    expect(
      envelope.parse({
        rows: [{ id: 'a' }],
        page: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
      }).rows,
    ).toEqual([{ id: 'a' }])
  })

  it('refuses page meta that no client renderer can draw', () => {
    const page = { page: 1, pageSize: 25, total: 1, totalPages: 1 }
    expect(() => envelope.parse({ rows: [], page: { ...page, total: -1 } })).toThrow()
    expect(() => envelope.parse({ rows: [], page: { ...page, page: 0 } })).toThrow()
    expect(() => envelope.parse({ rows: [], page: { ...page, pageSize: 25.5 } })).toThrow()
  })
})

describe('errorEnvelope', () => {
  it('parses the failure body shape every non-2xx shares', () => {
    expect(
      errorEnvelope.parse({
        error: { code: 'not_found', message: 'no such row', requestId: 'r-1' },
      }).error.code,
    ).toBe('not_found')
  })

  it('accepts the optional both-languages refusal', () => {
    expect(
      errorEnvelope.parse({
        error: {
          code: 'external_dependency_unavailable',
          message: 'not configured',
          messages: { en: 'not configured', ar: 'غير مهيأ' },
        },
      }).error.messages,
    ).toEqual({ en: 'not configured', ar: 'غير مهيأ' })
  })

  it('refuses a code outside the documented taxonomy', () => {
    expect(() => errorEnvelope.parse({ error: { code: 'totally_broken', message: 'x' } })).toThrow()
  })

  it('enum and HTTP status map name exactly the same set of codes', () => {
    // A code in the enum without a status has no wire representation; a map
    // entry without an enum value is unreachable. Either drift means the
    // server can send (or can never send) a body the client mis-classifies.
    expect([...errorCode.options].sort()).toEqual(Object.keys(HTTP_STATUS_FOR_CODE).sort())
  })
})
