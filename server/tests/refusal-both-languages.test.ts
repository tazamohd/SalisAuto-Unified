/** Every refusal reaches a screen in the reader's language. `forbidden` takes
 *  both halves, so one with no Arabic does not compile; this checks what the
 *  shared guards say, and that a half is not left in the other language. */
import { describe, expect, it } from 'vitest'
import type { Principal } from '../src/db/tenant'
import { ApiError } from '../src/http/errors'
import * as shared from '../src/http/refusals'
import { translateDbError } from '../src/platform/http/db-errors'
import { requireApproval, requirePermission } from '../src/security/permissions'
import { requirePlatformOperator } from '../src/security/platform'

const as = (role: string, scope = 'org') => ({ userId: 'user-1', role, scope }) as unknown as Principal

const ARABIC = /[\u0600-\u06FF]/
const LATIN = /[A-Za-z]/

function refusalOf(act: () => void): ApiError {
  try {
    act()
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError)
    return error as ApiError
  }
  throw new Error('was not refused')
}

describe('a refusal in both languages', () => {
  it.each(['v', 'c', 'e', 'd', 'a', 'x'] as const)('says what the role cannot do for "%s"', (action) => {
    const { status, message, messages } = refusalOf(() => requirePermission(as('nobody'), 'jobcards', action))
    expect(status).toBe(403)
    expect(message).toMatch(/^The nobody role may not .+ jobcards\.$/)
    expect(messages?.en).toMatch(/^Your role cannot /)
    expect(messages?.en).not.toMatch(/nobody|jobcards/)
    expect(messages?.ar).toMatch(ARABIC)
    expect(messages?.ar).not.toMatch(LATIN)
  })

  it('names the platform operator', () => {
    const { messages } = refusalOf(() => requirePlatformOperator(as('owner'), 'v'))
    expect(messages?.ar).toMatch(ARABIC)
    expect(messages?.ar).not.toMatch(LATIN)
  })

  it('tells an approver over their limit the amount and the limit', () => {
    const { code, message, messages } = refusalOf(() => requireApproval(as('manager'), 99_999_999_00))
    expect(code).toBe('approval_required')
    expect(message).toMatch(/above this role's ceiling/)
    expect(messages?.en).toMatch(/99,999,999/)
    expect(messages?.ar).toMatch(/99,999,999/)
    expect(messages?.ar).toMatch(/ر\.س/)
    expect(messages?.ar).not.toMatch(LATIN)
  })

  it('words a row the database refuses', () => {
    const reply = translateDbError(Object.assign(new Error('row-level security'), { code: '42501' }))
    expect(reply?.status).toBe(403)
    expect(reply?.error.messages?.ar).toMatch(ARABIC)
  })

  it.each(Object.entries(shared))('%s has both halves', (_name, { en, ar }) => {
    expect(en).toMatch(LATIN)
    expect(ar).toMatch(ARABIC)
    expect(ar).not.toMatch(LATIN)
  })
})
