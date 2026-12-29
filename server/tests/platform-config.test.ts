/** The single configuration entry point (`src/platform/config`).
 *
 *  It adds no rules of its own: it runs the four existing loaders against one
 *  source and hands their results back together. These tests pin that — the
 *  groups are all present, they come from the source given, and a bad value in
 *  any one group stops the load.
 */
import { describe, expect, it } from 'vitest'
import { isDeployed, loadConfig } from '../src/platform/config'

const base = {
  DATABASE_URL: 'postgresql://example.invalid/salis',
  JWT_SECRET: 'unit-test-secret',
}

describe('loadConfig', () => {
  it('returns every configuration group from the one source', () => {
    const config = loadConfig({ ...base, PORT: '4123', AI_MODEL: 'a-model-name' })
    expect(config.env.PORT).toBe(4123)
    expect(config.env.APP_ENV).toBe('local')
    expect(config.ai.model).toBe('a-model-name')
    expect(config.ai.providerConfigured).toBe(false)
    expect(config.auth).toBeTypeOf('object')
    expect(config.integrations).toBeTypeOf('object')
  })

  it('stops on an invalid value in the base environment', () => {
    expect(() => loadConfig({ ...base, PORT: 'not-a-port' })).toThrow(/Invalid environment/)
  })

  it('refuses a code lifetime the registered SMS texts do not state', () => {
    const live = {
      ...base,
      OTP_TRANSPORT: 'live',
      MESSAGING_TRANSPORT: 'msegat',
      MSEGAT_USERNAME: 'workshop',
      MSEGAT_API_KEY: 'not-a-real-key',
      MSEGAT_SENDER: 'SALIS',
    }
    expect(loadConfig(live).auth.OTP_TTL_MINUTES).toBe(10)
    expect(() => loadConfig({ ...live, OTP_TTL_MINUTES: '5' })).toThrow(/OTP_TTL_MINUTES is 5, but it must be 10/)
  })
})

describe('isDeployed', () => {
  it('is true for stage, delivery and production only', () => {
    expect(['local', 'test', 'stage', 'delivery', 'production'].filter((e) => isDeployed(e as never))).toEqual([
      'stage',
      'delivery',
      'production',
    ])
  })
})
