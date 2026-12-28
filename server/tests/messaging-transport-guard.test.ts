/** Environment guards for test-only messaging and OTP transports.
 *
 *  They mirror `assertPaymentGatewayAllowed`: a transport that sends from a
 *  staff phone (`smsgate`), sends nothing (`mock`), writes codes to the log
 *  (`log`) or only keeps them in memory (`memory`) must not start under
 *  `APP_ENV=production` or `APP_ENV=delivery`.
 *
 *  Pure configuration checks — nothing here opens a connection or sends a
 *  message.
 */
import { describe, expect, it } from 'vitest'
import { assertOtpTransportAllowed } from '../src/auth/config'
import { assertMessagingTransportAllowed } from '../src/integrations/messaging'

describe('assertMessagingTransportAllowed', () => {
  for (const appEnv of ['production', 'delivery']) {
    for (const transport of ['mock', 'smsgate'] as const) {
      it(`refuses ${transport} with APP_ENV=${appEnv}`, () => {
        expect(() =>
          assertMessagingTransportAllowed({ MESSAGING_TRANSPORT: transport }, appEnv),
        ).toThrow(`MESSAGING_TRANSPORT=${transport} is a test-only transport and cannot run with APP_ENV=${appEnv}`)
      })
    }
  }

  it('allows a live provider and the unconfigured default in production and delivery', () => {
    for (const appEnv of ['production', 'delivery']) {
      for (const transport of ['unifonic', 'twilio', 'msegat', 'unconfigured'] as const) {
        expect(() =>
          assertMessagingTransportAllowed({ MESSAGING_TRANSPORT: transport }, appEnv),
        ).not.toThrow()
      }
    }
  })

  it('allows test transports in local, test and stage', () => {
    for (const appEnv of ['local', 'test', 'stage']) {
      for (const transport of ['mock', 'smsgate'] as const) {
        expect(() =>
          assertMessagingTransportAllowed({ MESSAGING_TRANSPORT: transport }, appEnv),
        ).not.toThrow()
      }
    }
  })
})

describe('assertOtpTransportAllowed', () => {
  for (const appEnv of ['production', 'delivery']) {
    for (const transport of ['log', 'memory']) {
      it(`refuses ${transport} with APP_ENV=${appEnv}`, () => {
        expect(() =>
          assertOtpTransportAllowed({ OTP_TRANSPORT: transport }, appEnv),
        ).toThrow(`OTP_TRANSPORT=${transport} is a development/test transport and cannot run with APP_ENV=${appEnv}`)
      })
    }
  }

  it('allows live and unconfigured in production and delivery', () => {
    for (const appEnv of ['production', 'delivery']) {
      for (const transport of ['live', 'unconfigured']) {
        expect(() =>
          assertOtpTransportAllowed({ OTP_TRANSPORT: transport }, appEnv),
        ).not.toThrow()
      }
    }
  })

  it('allows log and memory in local, test and stage', () => {
    for (const appEnv of ['local', 'test', 'stage']) {
      for (const transport of ['log', 'memory']) {
        expect(() =>
          assertOtpTransportAllowed({ OTP_TRANSPORT: transport }, appEnv),
        ).not.toThrow()
      }
    }
  })
})
