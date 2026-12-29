/** Which registered text each code goes out in (RA6), through the live wiring.
 *
 *  `registered-sms-texts.test.ts` pins the wording; this pins that every route
 *  that sends a code asks for the right one, and that the text and the check
 *  agree: a code sent for one purpose is refused for another. The expected
 *  texts are this file's own copies. */
import { sql } from 'drizzle-orm'
import { DEFAULT_ORG_TIMEZONE } from '../src/db/org-timezone'
import { calendarDay } from '../src/modules/maintenance-schedules/maintenance-schedules.service'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { SEED } from './harness'
import { startLiveSms, type LiveSms } from './live-sms-fixture'
import { tokenFor } from './signing-fixtures'

let sms: LiveSms

beforeAll(async () => {
  sms = await startLiveSms(['+966500007002', '+966500007003', '+966500007005', '+966500007018'])
}, 120_000)

afterAll(async () => {
  await sms?.close()
})

function post(url: string, body: unknown, bearer?: string) {
  return sms.harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { 'content-type': 'application/json', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
    payload: JSON.stringify(body),
  })
}

async function ok<T = unknown>(response: ReturnType<typeof post>, status = 200): Promise<T> {
  const answer = await response
  expect(answer.statusCode, answer.body).toBe(status)
  return answer.json() as T
}

const run = <T>(query: ReturnType<typeof sql>) =>
  withTenant(sms.harness.handle.db, systemPrincipal(SEED.orgId, 'test'), async (tx) => (await tx.execute(query)) as unknown as T[])

const lastText = (phone: string) => sms.to(phone).at(-1)

describe('the customer’s own account', () => {
  it('verifies a number in the T03 words', async () => {
    const phone = '+966500007003'
    await ok(post('/auth/request-otp', { channel: 'sms', destination: phone }), 202)
    const code = sms.codeTo(phone)
    expect(lastText(phone)).toBe(
      `رمز التحقق من رقم جوالك في سلس اوتو: ${code}\nصالح لمدة 10 دقائق. لا تشاركه مع أحد.\n` +
        `Your SALIS AUTO code to verify your mobile number: ${code}\nValid for 10 minutes. Never share it.`,
    )
  })

  it('activates a new account in the T02 words, then signs in with the T01 words', async () => {
    const phone = '+966500007002'
    await ok(
      post('/public/customers/register', {
        garageId: SEED.orgId,
        name: 'Text customer',
        phone,
        email: 'text.customer@fixture.test',
        password: 'a-perfectly-fine-password',
      }),
      202,
    )
    const activation = sms.codeTo(phone)
    expect(lastText(phone)).toBe(
      `رمز تفعيل حسابك في سلس اوتو: ${activation}\nصالح لمدة 10 دقائق. لا تشاركه مع أحد.\n` +
        `Your SALIS AUTO account activation code: ${activation}\nValid for 10 minutes. Never share it.`,
    )
    await ok(post('/public/customers/verify-otp', { phone, code: activation }))
    await sms.coolDown(phone)
    await ok(post('/auth/request-otp', { channel: 'sms', destination: phone, purpose: 'login' }), 202)
    const code = sms.codeTo(phone)
    expect(lastText(phone)).toBe(
      `رمز الدخول إلى حسابك في سلس اوتو: ${code}\nصالح لمدة 10 دقائق. لا تشاركه مع أحد.\n` +
        `Your SALIS AUTO sign-in code: ${code}\nValid for 10 minutes. Never share it.`,
    )
  })

  it('changes how they sign in in the T18 words', async () => {
    const phone = '+966500007018'
    const [user] = await run<{ id: string; customer_id: string }>(
      sql`update users set phone = ${phone} where email = 'ahmed@example.sa' returning id, customer_id`,
    )
    const bearer = await tokenFor(sms.harness.env, 'customer', { sub: user!.id, customerId: user!.customer_id })
    await ok(post('/auth/customer/pin/request-otp', {}, bearer), 202)
    const code = sms.codeTo(phone)
    expect(lastText(phone)).toBe(
      `رمز تأكيد تغيير طريقة دخولك إلى سلس اوتو: ${code}\nصالح لمدة 10 دقائق. لا تشاركه مع أحد.\n` +
        `Your SALIS AUTO code to change how you sign in: ${code}\nValid for 10 minutes. Never share it.`,
    )
  })
})

describe('an insurance repair case', () => {
  it('asks consent in the T05 words and sign-off in the T06 words, and neither code does the other’s job', async () => {
    const phone = '+966500007005'
    const accountant = await sms.harness.token('accountant')
    const lossDate = calendarDay(DEFAULT_ORG_TIMEZONE, new Date(Date.now() - 2 * 86_400_000))
    const created = await ok<{ _id: string }>(
      post(
        '/repair-cases',
        {
          insurerName: 'Text Cooperative Insurance',
          insurerNameAr: 'تأمين الرسائل',
          policyNo: 'MTR-1047005',
          claimRef: 'CLM-2026-007005',
          najmRef: 'RD26107005',
          lossDate,
          vehicleMake: 'Toyota Camry',
          vehicleYear: 2023,
          vehiclePlate: 'RKB 7005',
          vehicleVin: '4T1B11HK5PU107005',
          policyVin: '4T1B11HK5PU107005',
          policyPlate: 'RKB 7005',
          holderName: 'Text Holder',
          holderIdLast4: '4471',
          holderPhone: phone,
          deductibleHalalas: 50_000,
        },
        accountant,
      ),
      201,
    )
    const url = `/repair-cases/${created._id}`
    await run(sql`update repair_cases set stage = 'verify' where id = ${created._id}`)

    const consent = await ok<{ challengeId: string }>(post(`${url}/consent-otp/request`, {}, accountant), 202)
    const consentCode = sms.codeTo(phone)
    expect(lastText(phone)).toBe(
      `رمز موافقتك على ملف إصلاح مركبتك لدى شركة التأمين عبر سلس اوتو: ${consentCode}\nصالح لمدة 10 دقائق. لا تشاركه مع أحد.\n` +
        `Your SALIS AUTO code to consent to your insurance repair case: ${consentCode}\nValid for 10 minutes. Never share it.`,
    )

    /* The consent code, still unused, cannot sign the finished repair off. */
    await run(sql`update repair_cases set stage = 'completion' where id = ${created._id}`)
    const crossed = await post(`${url}/signoff`, { challengeId: consent.challengeId, code: consentCode }, accountant)
    expect(crossed.statusCode, crossed.body).toBe(410)

    await sms.coolDown(phone)
    const signoff = await ok<{ challengeId: string }>(post(`${url}/signoff-otp/request`, {}, accountant), 202)
    const signoffCode = sms.codeTo(phone)
    expect(lastText(phone)).toBe(
      `رمز تأكيدك على اكتمال إصلاح مركبتك عبر سلس اوتو: ${signoffCode}\nصالح لمدة 10 دقائق. لا تشاركه مع أحد.\n` +
        `Your SALIS AUTO code to confirm your vehicle repair is complete: ${signoffCode}\nValid for 10 minutes. Never share it.`,
    )

    await run(sql`update repair_cases set stage = 'verify' where id = ${created._id}`)
    const back = await post(`${url}/consent-otp/verify`, { challengeId: signoff.challengeId, code: signoffCode }, accountant)
    expect(back.statusCode, back.body).toBe(410)
  })
})
