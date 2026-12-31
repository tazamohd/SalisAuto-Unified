/** `callProvider`'s opt-in retry, and the SMS adapters that use it.
 *
 *  A one-time code refused because the SMS provider answered one momentary
 *  503 leaves a person stuck on the sign-in screen. The retry covers exactly
 *  the failures that provably did not send anything (429, 503, a connection
 *  that never opened), and nothing that might have: a timeout, a 502/504 or a
 *  4xx is still one call, because a retried SMS is a second text.
 */
import { describe, expect, it } from 'vitest'
import { loadIntegrationConfig } from '../src/integrations/config'
import { ProviderFailure, callProvider, type RetryPolicy } from '../src/integrations/http'
import { twilioClient, unifonicClient } from '../src/integrations/messaging'

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
}

function sequence(...answers: (() => Response | Promise<Response>)[]) {
  let calls = 0
  const fetchImpl = (async () => {
    const answer = answers[Math.min(calls, answers.length - 1)]!
    calls += 1
    return answer()
  }) as unknown as typeof fetch
  return { fetchImpl, count: () => calls }
}

function policy(attempts = 2): RetryPolicy & { waits: number[] } {
  const waits: number[] = []
  return {
    attempts,
    baseDelayMs: 100,
    maxDelayMs: 2000,
    waits,
    sleep: async (ms) => {
      waits.push(ms)
    },
  }
}

const request = (retry?: RetryPolicy) => ({ method: 'POST' as const, url: 'https://provider.invalid/send', body: { a: 1 }, retry })

describe('callProvider retry', () => {
  it('makes exactly one call when no retry is asked for, as before', async () => {
    const fake = sequence(() => json({}, 503), () => json({ ok: true }))
    await expect(callProvider('P', request(), fake.fetchImpl)).rejects.toBeInstanceOf(ProviderFailure)
    expect(fake.count()).toBe(1)
  })

  it('retries a 503 once and returns the second answer', async () => {
    const fake = sequence(() => json({}, 503), () => json({ ok: true }))
    const retry = policy()
    const response = await callProvider('P', request(retry), fake.fetchImpl)
    expect(response.body).toEqual({ ok: true })
    expect(fake.count()).toBe(2)
    expect(retry.waits).toEqual([100])
  })

  it("honours a 429's Retry-After within the cap", async () => {
    const fake = sequence(() => json({}, 429, { 'retry-after': '1' }), () => json({ ok: true }))
    const retry = policy()
    await callProvider('P', request(retry), fake.fetchImpl)
    expect(retry.waits).toEqual([1000])
  })

  it('reads an HTTP-date Retry-After and refuses to wait past the cap', async () => {
    const later = new Date(Date.now() + 60_000).toUTCString()
    const fake = sequence(() => json({}, 503, { 'retry-after': later }), () => json({ ok: true }))
    await expect(callProvider('P', request(policy()), fake.fetchImpl)).rejects.toMatchObject({ upstreamStatus: 503 })
    expect(fake.count()).toBe(1)
  })

  it('does not wait out a Retry-After longer than the cap, and throws the provider failure', async () => {
    const fake = sequence(() => json({}, 429, { 'retry-after': '60' }), () => json({ ok: true }))
    const failure = await callProvider('P', request(policy()), fake.fetchImpl).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ProviderFailure)
    expect(failure).toMatchObject({ upstreamStatus: 429 })
    expect(fake.count()).toBe(1)
  })

  it('gives up after the last attempt with the last ProviderFailure', async () => {
    const fake = sequence(() => json({ why: 'busy' }, 503))
    const failure = await callProvider('P', request(policy(3)), fake.fetchImpl).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ProviderFailure)
    expect(failure).toMatchObject({ code: 'external_dependency_unavailable', upstreamStatus: 503 })
    expect(fake.count()).toBe(3)
  })

  it.each([400, 401, 500, 502, 504])('never retries HTTP %i, which may have been acted on or will not change', async (status) => {
    const fake = sequence(() => json({}, status), () => json({ ok: true }))
    await expect(callProvider('P', request(policy()), fake.fetchImpl)).rejects.toMatchObject({ upstreamStatus: status })
    expect(fake.count()).toBe(1)
  })

  it('retries a connection that never opened', async () => {
    const refused = Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) })
    const fake = sequence(
      () => Promise.reject(refused),
      () => json({ ok: true }),
    )
    const response = await callProvider('P', request(policy()), fake.fetchImpl)
    expect(response.body).toEqual({ ok: true })
    expect(fake.count()).toBe(2)
  })

  it('never retries a timeout, because the request may have reached the provider', async () => {
    const timeout = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })
    const fake = sequence(
      () => Promise.reject(timeout),
      () => json({ ok: true }),
    )
    await expect(callProvider('P', request(policy()), fake.fetchImpl)).rejects.toBeInstanceOf(ProviderFailure)
    expect(fake.count()).toBe(1)
  })

  it('says the outcome is not known after a timeout, and that nothing was sent only when no connection opened', async () => {
    const timeout = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })
    const late = sequence(() => Promise.reject(timeout))
    const afterTimeout = await callProvider('P', request(), late.fetchImpl).catch((error: unknown) => error)
    expect(afterTimeout).toBeInstanceOf(ProviderFailure)
    expect((afterTimeout as ProviderFailure).message).toMatch(/outcome of the request is not yet known/)
    expect((afterTimeout as ProviderFailure).message).not.toMatch(/Nothing was charged or sent/)

    const refused = Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) })
    const closed = sequence(() => Promise.reject(refused))
    const neverSent = await callProvider('P', request(), closed.fetchImpl).catch((error: unknown) => error)
    expect((neverSent as ProviderFailure).message).toMatch(/Nothing was charged or sent/)
  })
})

describe('SMS adapters retry a momentary provider 503', () => {
  it('Unifonic', async () => {
    const config = loadIntegrationConfig({
      MESSAGING_TRANSPORT: 'unifonic',
      MESSAGING_PROVIDER_URL: 'https://unifonic.invalid',
      MESSAGING_PROVIDER_TOKEN: 'app-sid',
      MESSAGING_SENDER_ID: 'SALIS',
      MESSAGING_WEBHOOK_SECRET: 'secret',
    })
    const fake = sequence(() => json({}, 503), () => json({ success: true, data: { MessageID: 42 } }))
    const sent = await unifonicClient(config, fake.fetchImpl).sendSms('966551234567', 'x')
    expect(sent).toEqual({ messageId: '42' })
    expect(fake.count()).toBe(2)
  })

  it('Twilio', async () => {
    const config = loadIntegrationConfig({
      MESSAGING_TRANSPORT: 'twilio',
      TWILIO_ACCOUNT_SID: 'AC0000000000000000000000000000test',
      TWILIO_AUTH_TOKEN: 't',
      TWILIO_FROM: '+15005550006',
      TWILIO_API_BASE: 'https://twilio.invalid',
    })
    const fake = sequence(() => json({ code: 20503, message: 'Service unavailable' }, 503), () => json({ sid: 'SM1' }, 201))
    const sent = await twilioClient(config, fake.fetchImpl).sendSms('966551234567', 'x')
    expect(sent).toEqual({ messageId: 'SM1' })
    expect(fake.count()).toBe(2)
  })
})
