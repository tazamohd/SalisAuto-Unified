/** `featureForPath` — which switchable feature an API path belongs to.
 *
 *  Pure, so it needs no database. The gate itself (a stored `false` refuses, no
 *  row passes) reads `feature_flags` and is exercised against Postgres. */
import { describe, expect, it } from 'vitest'
import { featureForPath } from '../src/routes/feature-flags'

describe('featureForPath()', () => {
  it('maps each gated prefix and everything beneath it', () => {
    expect(featureForPath('/ai/assistant/threads')).toBe('aiChatbot')
    expect(featureForPath('/ai/assistant')).toBe('aiChatbot')
    expect(featureForPath('/parts-network/orders')).toBe('partsMarketplace')
    expect(featureForPath('/portal/customer/summary')).toBe('customerPortal')
  })

  it('does not match a longer sibling or an unrelated path', () => {
    expect(featureForPath('/parts-networking')).toBeNull()
    expect(featureForPath('/ai/assistants')).toBeNull()
    expect(featureForPath('/ai/templates')).toBeNull()
    expect(featureForPath('/portal/supplier/overview')).toBeNull()
    expect(featureForPath('/feature-flags')).toBeNull()
  })
})
