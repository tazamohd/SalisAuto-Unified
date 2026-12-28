/** The guard that keeps a test environment from texting a real customer
 *  (`integrations/test-recipients.ts`). Providers are faked at the fetch
 *  boundary: a refused number must produce no request at all, so every refusal
 *  here also asserts an empty call list. */
import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { assertCanDeliver, logTransport } from '../src/auth/otp'
import { APP_ENVS } from '../src/env'
import { ApiError } from '../src/http/errors'
import { loadIntegrationConfig } from '../src/integrations/config'
import { messagingStatus, messagingTransportFor, type MessageLedger } from '../src/integrations/messaging'
import { RecipientNotAllowed, recipientPolicyFor, smsClientFor, whatsappCodeClientFor } from '../src/integrations/test-recipients'

const TESTER = '+966500000001'
const CUSTOMER = '+966555123456'

/** A stand-in credential, made at run time so no secret-shaped text is committed. */
const madeUp = () => randomUUID()

const PROVIDERS: Record<string, Record<string, string>> = {
  unifonic: {
    MESSAGING_TRANSPORT: 'unifonic',
    MESSAGING_PROVIDER_URL: 'https://unifonic.invalid',
    MESSAGING_PROVIDER_TOKEN: madeUp(),
    MESSAGING_SENDER_ID: 'SALISAUTO',
    MESSAGING_WEBHOOK_SECRET: madeUp(),
    WHATSAPP_PROVIDER_URL: 'https://unifonic.invalid',
    WHATSAPP_PUBLIC_ID: 'public-id',
    WHATSAPP_SECRET: madeUp(),
  },
  twilio: {
    MESSAGING_TRANSPORT: 'twilio',
    TWILIO_ACCOUNT_SID: `AC${'0'.repeat(32)}`,
    TWILIO_AUTH_TOKEN: madeUp(),
    TWILIO_FROM: '+15005550006',
    TWILIO_API_BASE: 'https://twilio.invalid',
    TWILIO_VERIFY_SERVICE_SID: `VA${'0'.repeat(32)}`,
    TWILIO_VERIFY_API_BASE: 'https://verify.invalid',
  },
  msegat: {
    MESSAGING_TRANSPORT: 'msegat',
    MSEGAT_USERNAME: 'workshop',
    MSEGAT_API_KEY: madeUp(),
    MSEGAT_SENDER: 'SALIS',
    MSEGAT_API_BASE: 'https://msegat.invalid/gw',
  },
  smsgate: {
    MESSAGING_TRANSPORT: 'smsgate',
    SMSGATE_API_BASE: 'https://smsgate.invalid',
    SMSGATE_USERNAME: 'ABCDEF',
    SMSGATE_PASSWORD: madeUp(),
  },
}

function countingFetch() {
  const calls: string[] = []
  const fetchImpl = (async (url: string | URL | Request) => {
    calls.push(String(url))
    return new Response(JSON.stringify({ id: 'message-1', state: 'Pending' }), { status: 202 })
  }) as typeof fetch
  return { calls, fetchImpl }
}

/** The same, answering as Twilio does: with a message SID. */
function twilioFetch() {
  const calls: string[] = []
  const fetchImpl = (async (url: string | URL | Request) => {
    calls.push(String(url))
    return new Response(JSON.stringify({ sid: 'SM1' }), { status: 201 })
  }) as typeof fetch
  return { calls, fetchImpl }
}

const config = (env: Record<string, string>) => loadIntegrationConfig(env as NodeJS.ProcessEnv)

describe('who a live provider may message outside production', () => {
  for (const [provider, env] of Object.entries(PROVIDERS)) {
    it(`${provider}: refuses every number while the list is blank, without calling the provider`, async () => {
      const { calls, fetchImpl } = countingFetch()
      const loaded = config(env)
      const client = smsClientFor(loaded, recipientPolicyFor(loaded, 'stage'), fetchImpl)!
      await expect(client.sendSms(CUSTOMER, 'hello')).rejects.toBeInstanceOf(RecipientNotAllowed)
      await expect(client.sendWhatsAppTemplate(CUSTOMER, 'salis_otp', 'ar', ['1'])).rejects.toBeInstanceOf(RecipientNotAllowed)
      expect(calls).toEqual([])
    })
  }

  it('holds the Twilio Verify code path to the same list', async () => {
    const { calls, fetchImpl } = countingFetch()
    const loaded = config({ ...PROVIDERS.twilio!, MESSAGING_TEST_RECIPIENTS: TESTER })
    const client = smsClientFor(loaded, recipientPolicyFor(loaded, 'stage'), fetchImpl)!
    expect(client.verify).toBeDefined()
    await expect(client.verify!.send(CUSTOMER, '123456', 'ar')).rejects.toBeInstanceOf(RecipientNotAllowed)
    expect(calls).toEqual([])
  })

  it('sends to a listed number however it is written, and still to no other', async () => {
    const { calls, fetchImpl } = countingFetch()
    const loaded = config({ ...PROVIDERS.smsgate!, MESSAGING_TEST_RECIPIENTS: ` 0500000001 , +966 50 000 0002,` })
    const client = smsClientFor(loaded, recipientPolicyFor(loaded, 'stage'), fetchImpl)!
    await client.sendSms(TESTER, 'one')
    await client.sendSms('00966500000002', 'two')
    expect(calls).toHaveLength(2)
    await expect(client.sendSms(CUSTOMER, 'three')).rejects.toBeInstanceOf(RecipientNotAllowed)
    expect(calls).toHaveLength(2)
  })

  it('applies in every environment that is not production', async () => {
    const loaded = config(PROVIDERS.smsgate!)
    for (const appEnv of APP_ENVS.filter((env) => env !== 'production')) {
      const policy = recipientPolicyFor(loaded, appEnv)
      expect(policy, appEnv).not.toBeNull()
      expect(policy!.size, appEnv).toBe(0)
    }
  })

  it('says so in Arabic and English, names no number, and is a 503', () => {
    const error = new RecipientNotAllowed()
    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe('external_dependency_unavailable')
    expect(error.messages).toEqual({ en: expect.stringMatching(/test environment/), ar: expect.stringMatching(/بيئة اختبار/) })
  })

  it('refuses a list entry that is not a phone number, by position and without printing it', () => {
    const loaded = config({ MESSAGING_TEST_RECIPIENTS: `${TESTER},not-a-number` })
    expect(() => recipientPolicyFor(loaded, 'stage')).toThrow(/entry 2/)
    expect(() => recipientPolicyFor(loaded, 'stage')).not.toThrow(/not-a-number/)
  })

  it.each([
    ['', 'restricted to 0 listed numbers'],
    [TESTER, 'restricted to 1 listed number '],
    [`${TESTER},+966500000002`, 'restricted to 2 listed numbers'],
  ])('is stated on the messaging status, as is having no limit in production (%s)', (list, scope) => {
    const { fetchImpl } = countingFetch()
    const ledger = {} as MessageLedger
    const loaded = config({ ...PROVIDERS.smsgate!, MESSAGING_TEST_RECIPIENTS: list })
    const stage = messagingTransportFor(loaded, { client: smsClientFor(loaded, recipientPolicyFor(loaded, 'stage'), fetchImpl)!, ledger })
    expect(messagingStatus(loaded, stage).state).toContain(`recipients: ${scope}`)
    expect(messagingStatus(loaded, stage).state).not.toContain('unrestricted')

    const live = config(PROVIDERS.smsgate!)
    const production = messagingTransportFor(live, { client: smsClientFor(live, recipientPolicyFor(live, 'production'), fetchImpl)!, ledger })
    expect(messagingStatus(live, production).state).toContain('recipients: unrestricted (production)')
    expect(messagingStatus(live, production).state).not.toContain('MESSAGING_TEST_RECIPIENTS')
  })
})

describe('a development deployment with no provider', () => {
  it('is not held to the list: there is no live client to guard, and the log transport refuses no number', async () => {
    const loaded = config({})
    expect(smsClientFor(loaded, recipientPolicyFor(loaded, 'test'))).toBeNull()

    const lines: string[] = []
    const transport = logTransport((line) => lines.push(line))
    expect(() => assertCanDeliver(transport, 'sms', CUSTOMER)).not.toThrow()
    await transport.send({ channel: 'sms', destination: CUSTOMER, code: '123456' })
    expect(lines).toEqual([expect.stringContaining('sent nowhere else')])
  })
})

describe('production', () => {
  it('messages any number', async () => {
    const { calls, fetchImpl } = countingFetch()
    const loaded = config(PROVIDERS.smsgate!)
    await smsClientFor(loaded, recipientPolicyFor(loaded, 'production'), fetchImpl)!.sendSms(CUSTOMER, 'hello')
    expect(calls).toHaveLength(1)
  })

  it('refuses to boot with a test list, which would hold customers’ messages back', () => {
    const loaded = config({ MESSAGING_TEST_RECIPIENTS: TESTER })
    expect(() => recipientPolicyFor(loaded, 'production')).toThrow(/MESSAGING_TEST_RECIPIENTS must be empty/)
  })
})

describe('WhatsApp codes through Twilio, beside another SMS provider', () => {
  const env = {
    ...PROVIDERS.msegat!,
    WHATSAPP_CODES_TRANSPORT: 'twilio',
    TWILIO_ACCOUNT_SID: `AC${'0'.repeat(32)}`,
    TWILIO_AUTH_TOKEN: madeUp(),
    TWILIO_API_BASE: 'https://twilio.invalid',
    TWILIO_WHATSAPP_FROM: '+966500000000',
    TWILIO_WHATSAPP_OTP_CONTENT_SID_AR: `HX${'a'.repeat(32)}`,
    TWILIO_WHATSAPP_OTP_CONTENT_SID_EN: `HX${'b'.repeat(32)}`,
  }

  it.each(APP_ENVS.filter((appEnv) => appEnv !== 'production'))('%s: refuses every number while the list is blank', async (appEnv) => {
    const { calls, fetchImpl } = countingFetch()
    const loaded = config(env)
    const codes = whatsappCodeClientFor(loaded, recipientPolicyFor(loaded, appEnv), fetchImpl)!
    await expect(codes.sendCode(TESTER, '123456', 'ar')).rejects.toBeInstanceOf(RecipientNotAllowed)
    expect(calls).toEqual([])
  })

  it('sends to a listed number only, and to anyone in production', async () => {
    const { calls, fetchImpl } = twilioFetch()
    const stage = config({ ...env, MESSAGING_TEST_RECIPIENTS: TESTER })
    const guarded = whatsappCodeClientFor(stage, recipientPolicyFor(stage, 'stage'), fetchImpl)!
    await guarded.sendCode('966500000001', '123456', 'ar')
    await expect(guarded.sendCode(CUSTOMER, '123456', 'ar')).rejects.toBeInstanceOf(RecipientNotAllowed)
    expect(calls).toHaveLength(1)

    const live = config(env)
    await whatsappCodeClientFor(live, recipientPolicyFor(live, 'production'), fetchImpl)!.sendCode(CUSTOMER, '123456', 'ar')
    expect(calls).toHaveLength(2)
  })

  it('is absent when Twilio is not selected for codes', () => {
    const loaded = config(PROVIDERS.msegat!)
    expect(whatsappCodeClientFor(loaded, recipientPolicyFor(loaded, 'stage'))).toBeNull()
  })
})
