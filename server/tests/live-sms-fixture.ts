/** The real server wiring with a fake SMS provider behind it.
 *
 *  `OTP_TRANSPORT=live` and `MESSAGING_TRANSPORT=msegat` select the same
 *  transports, message ledger and hourly budget a deployment runs; only the
 *  provider's HTTP endpoint is answered here. So `texts` holds what the
 *  provider would have been asked to send, character for character. */
import postgres from 'postgres'
import { loadIntegrationConfig } from '../src/integrations/config'
import { startHarness, type Harness } from './harness'

/** Reserved by RFC 2606, so a request that slipped past the fake goes nowhere. */
const PROVIDER = 'https://msegat.invalid/gw'

export const APPROVAL_BASE = 'https://app.salisauto.app/estimate-approval'

const ENV: Record<string, string> = {
  OTP_TRANSPORT: 'live',
  APPROVAL_LINK_URL_BASE: APPROVAL_BASE,
  LOGIN_RATE_LIMIT_PER_MINUTE: '10000',
  AUTH_RATE_LIMIT_PER_MINUTE: '10000',
}

export interface SentText {
  /** As the provider receives it: `9665…`, no plus. */
  to: string
  body: string
}

export interface LiveSms {
  harness: Harness
  texts: SentText[]
  /** The bodies sent to one number, oldest first. */
  to(phone: string): string[]
  /** The code in the last text to a number. */
  codeTo(phone: string): string
  /** Ages every code sent to a number past the resend cooldown. */
  coolDown(phone: string): Promise<void>
  close(): Promise<void>
}

/** `testRecipients`: the numbers a test texts. Outside production the server
 *  refuses every other one before the provider is called. */
export async function startLiveSms(testRecipients: readonly string[]): Promise<LiveSms> {
  const texts: SentText[] = []
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    if (!String(input).startsWith(PROVIDER)) return realFetch(input, init)
    const { numbers, msg } = JSON.parse(String(init?.body)) as { numbers: string; msg: string }
    texts.push({ to: numbers, body: msg })
    return new Response(JSON.stringify({ code: `1-${texts.length}`, message: 'Success' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch

  const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]))
  Object.assign(process.env, ENV)
  const restore = () => {
    globalThis.fetch = realFetch
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }

  let harness: Harness
  try {
    harness = await startHarness({
      integrationConfig: loadIntegrationConfig({
        MESSAGING_TRANSPORT: 'msegat',
        MSEGAT_USERNAME: 'workshop',
        MSEGAT_API_KEY: 'not-a-real-key',
        MSEGAT_SENDER: 'SALIS',
        MSEGAT_API_BASE: PROVIDER,
        MESSAGING_TEST_RECIPIENTS: testRecipients.join(','),
      }),
    })
  } catch (error) {
    restore()
    throw error
  }

  const to = (phone: string) => texts.filter((text) => text.to === phone.replace(/\D/g, '')).map((text) => text.body)
  return {
    harness,
    texts,
    to,
    codeTo(phone) {
      const code = /: (\d{6})(?:\n|$)/.exec(to(phone).at(-1) ?? '')?.[1]
      if (!code) throw new Error('the last text carries no code')
      return code
    },
    async coolDown(phone) {
      /* As the database owner: the application role cannot move a challenge. */
      const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
      try {
        const aged = await admin`
          update otp_challenges set created_at = created_at - interval '5 minutes'
           where regexp_replace(destination, '[^0-9]', '', 'g') = ${phone.replace(/\D/g, '')}`
        if (aged.count === 0) throw new Error('no code was sent to that number')
      } finally {
        await admin.end({ timeout: 5 })
      }
    },
    async close() {
      await harness.close()
      restore()
    },
  }
}
