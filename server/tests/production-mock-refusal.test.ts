/** Production refuses to boot on a transport that answers for a provider that
 *  never acted. Sprint 8 found that every `mock` switch (and OTP's `log` and
 *  `memory`) was accepted under `NODE_ENV=production`: the card gateway's mock
 *  settles an invoice into the books, the mail and push mocks report
 *  "delivered", and a logged one-time code signs a customer in. */
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config.js'
import { loadIntegrationConfig } from '../src/integrations/config.js'

const MOCK_SWITCHES = [
  'PAYMENT_GATEWAY',
  'PAYMENT_TOKENISER_TRANSPORT',
  'MESSAGING_TRANSPORT',
  'EMAIL_TRANSPORT',
  'PUSH_TRANSPORT',
  'OBD_TRANSPORT',
  'VIN_SERVICE_TRANSPORT',
  'TECDOC_TRANSPORT',
  'VISION_QC_TRANSPORT',
  'ZATCA_MODE',
] as const

describe('production refuses mock provider transports', () => {
  for (const name of MOCK_SWITCHES) {
    it(`refuses ${name}=mock in production and accepts it outside production`, () => {
      expect(() => loadIntegrationConfig({ NODE_ENV: 'production', [name]: 'mock' })).toThrow(
        new RegExp(`${name}=mock is refused in production`),
      )
      for (const env of ['development', 'test'] as const) {
        expect(() => loadIntegrationConfig({ NODE_ENV: env, [name]: 'mock' })).not.toThrow(/refused in production/)
      }
    })
  }

  it('names every mocked switch at once', () => {
    expect(() =>
      loadIntegrationConfig({ NODE_ENV: 'production', PAYMENT_GATEWAY: 'mock', EMAIL_TRANSPORT: 'mock' }),
    ).toThrow(/PAYMENT_GATEWAY=mock, EMAIL_TRANSPORT=mock are refused in production/)
  })

  it('boots in production with every switch left unconfigured', () => {
    const config = loadIntegrationConfig({ NODE_ENV: 'production' })
    expect(config.PAYMENT_GATEWAY).toBe('unconfigured')
    expect(config.ZATCA_MODE).toBe('off')
  })
})

describe('production refuses development OTP transports', () => {
  for (const transport of ['log', 'memory'] as const) {
    it(`refuses OTP_TRANSPORT=${transport} in production and accepts it in test`, () => {
      expect(() => loadAuthConfig({ NODE_ENV: 'production', OTP_TRANSPORT: transport })).toThrow(
        new RegExp(`OTP_TRANSPORT=${transport} is a development transport and is refused in production`),
      )
      expect(loadAuthConfig({ NODE_ENV: 'test', OTP_TRANSPORT: transport }).OTP_TRANSPORT).toBe(transport)
    })
  }

  it('accepts live and unconfigured in production', () => {
    expect(loadAuthConfig({ NODE_ENV: 'production', OTP_TRANSPORT: 'live' }).OTP_TRANSPORT).toBe('live')
    expect(loadAuthConfig({ NODE_ENV: 'production' }).OTP_TRANSPORT).toBe('unconfigured')
  })
})
