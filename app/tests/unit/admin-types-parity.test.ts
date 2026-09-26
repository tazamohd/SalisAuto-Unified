import { describe, expect, it } from 'vitest'
import * as contract from '../../../packages/contract/src/entities/admin-platform'
import * as mirror from '@/data/admin-types'

/** `app/src/data/admin-types.ts` is a hand copy of the contract's
 *  administration lifecycles and allowed lists (the app does not depend on
 *  `@salis/contract`). This is what keeps the copy honest: a screen offering a
 *  move or a placeholder the server refuses would be a button that always
 *  fails. */
describe('admin-types mirrors @salis/contract', () => {
  it('has the same subscription-request transitions', () => {
    expect(mirror.SUBSCRIPTION_REQUEST_TRANSITIONS).toEqual(contract.SUBSCRIPTION_REQUEST_TRANSITIONS)
  })

  it('has the same template transitions and placeholder lists', () => {
    expect(mirror.MESSAGE_TEMPLATE_TRANSITIONS).toEqual(contract.MESSAGE_TEMPLATE_TRANSITIONS)
    expect(mirror.TEMPLATE_PLACEHOLDERS).toEqual(contract.TEMPLATE_PLACEHOLDERS)
  })

  it('finds placeholders the same way', () => {
    const text = 'Hi {{ customer.name }}, {{invoice.number}} {{customer.name}} {{nope}}'
    expect(mirror.templatePlaceholders(text)).toEqual(contract.templatePlaceholders(text))
    expect(mirror.unknownPlaceholders('invoice', text)).toEqual(contract.unknownPlaceholders('invoice', text))
  })

  it('accepts the same document types and size', () => {
    expect([...mirror.DOCUMENT_MIME_TYPES]).toEqual([...contract.DOCUMENT_MIME_TYPES])
    expect(mirror.DOCUMENT_MAX_BYTES).toBe(contract.DOCUMENT_MAX_BYTES)
  })
})
