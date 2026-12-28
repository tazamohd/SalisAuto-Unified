/** The SMS texts registered with the provider, character by character.
 *
 *  Saudi rules refuse a message that differs from its registered template by
 *  one letter, so `REGISTERED` below is this suite's own copy of the wording —
 *  never imported from `templates.ts` — and one changed letter there fails
 *  here. Every text that can leave the server is rendered through the same
 *  functions the senders call and compared whole.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadAuthConfig } from '../src/auth/config'
import { TransportUnavailable, type OtpMessage } from '../src/auth/otp'
import { loadIntegrationConfig } from '../src/integrations/config'
import { createSmsSender, type MessageLedger, type SmsClient } from '../src/integrations/messaging'
import { assertRegisteredCodeLifetime, liveOtpTransport } from '../src/integrations/otp-delivery'
import {
  REGISTERED_SMS,
  renderEmail,
  renderEstimateReadySms,
  renderEstimateReadyWhatsapp,
  renderEstimateReminderSms,
  renderOtpSms,
  unregisteredApprovalBase,
  workshopForSms,
  type OtpPurpose,
} from '../src/integrations/templates'
import { APPROVAL_TOKEN_LENGTH, generateApprovalToken } from '../src/services/approval-link-service'

const REGISTERED = {
  /* T01 */
  login:
    'رمز الدخول إلى حسابك في سلس اوتو: {code}\n' +
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.\n' +
    'Your SALIS AUTO sign-in code: {code}\n' +
    'Valid for 10 minutes. Never share it.',
  /* T02 */
  registration:
    'رمز تفعيل حسابك في سلس اوتو: {code}\n' +
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.\n' +
    'Your SALIS AUTO account activation code: {code}\n' +
    'Valid for 10 minutes. Never share it.',
  /* T03 */
  verification:
    'رمز التحقق من رقم جوالك في سلس اوتو: {code}\n' +
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.\n' +
    'Your SALIS AUTO code to verify your mobile number: {code}\n' +
    'Valid for 10 minutes. Never share it.',
  /* T04 */
  approval:
    'رمز موافقتك على عرض سعر بمبلغ {amount} ر.س من {workshop} عبر سلس اوتو: {code}\n' +
    'إدخال الرمز يعني موافقتك على الأعمال. صالح لمدة 10 دقائق.\n' +
    'Your SALIS AUTO code to approve the SAR {amount} estimate from {workshop}: {code}\n' +
    'Entering it approves the work. Valid for 10 minutes.',
  /* T05 */
  repair_consent:
    'رمز موافقتك على ملف إصلاح مركبتك لدى شركة التأمين عبر سلس اوتو: {code}\n' +
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.\n' +
    'Your SALIS AUTO code to consent to your insurance repair case: {code}\n' +
    'Valid for 10 minutes. Never share it.',
  /* T06 */
  repair_signoff:
    'رمز تأكيدك على اكتمال إصلاح مركبتك عبر سلس اوتو: {code}\n' +
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.\n' +
    'Your SALIS AUTO code to confirm your vehicle repair is complete: {code}\n' +
    'Valid for 10 minutes. Never share it.',
  /* T18 */
  sign_in_change:
    'رمز تأكيد تغيير طريقة دخولك إلى سلس اوتو: {code}\n' +
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.\n' +
    'Your SALIS AUTO code to change how you sign in: {code}\n' +
    'Valid for 10 minutes. Never share it.',
  /* T07 */
  estimate_ready:
    'عرض السعر رقم {estimate} من سلس اوتو جاهز. راجعه ووقّعه من هنا: https://app.salisauto.app/estimate-approval?token={link code} قبل انتهاء صلاحيته.\n' +
    'SALIS AUTO estimate {estimate} is ready. Review and sign it here: https://app.salisauto.app/estimate-approval?token={link code} before it expires.',
  /* T08 */
  estimate_reminder:
    'عرض السعر من سلس اوتو ما زال بانتظار موافقتك. وقّعه من هنا: https://app.salisauto.app/estimate-approval?token={link code} خلال {hours} ساعة.\n' +
    'Your SALIS AUTO estimate still awaits your approval. Sign it here: https://app.salisauto.app/estimate-approval?token={link code} within {hours} hours.',
} as const

const BASE = 'https://app.salisauto.app/estimate-approval'
const PURPOSES: OtpPurpose[] = ['login', 'registration', 'verification', 'approval', 'repair_consent', 'repair_signoff', 'sign_in_change']
/** Thirty characters, the longest value a registered text takes. */
const LONGEST = 'X'.repeat(30)

/** The registered wording with its brackets filled, by plain replacement. */
function filled(name: keyof typeof REGISTERED, values: Record<string, string>): string {
  let text: string = REGISTERED[name]
  for (const [key, value] of Object.entries(values)) text = text.split(`{${key}}`).join(value)
  expect(text).not.toMatch(/[{}]/)
  return text
}

/** The live sender over a client that only records, so the text compared is
 *  the one handed to the provider. */
function liveSender(auth: Record<string, string> = {}) {
  const texts: string[] = []
  let reserved = 0
  const client: SmsClient = {
    provider: 'msegat',
    whatsapp: false,
    async sendSms(_to, body) {
      texts.push(body)
      return { messageId: 'test' }
    },
    async sendWhatsAppTemplate() {
      throw new Error('not used')
    },
  }
  const ledger: MessageLedger = {
    async reserve() {
      reserved += 1
      return 'row'
    },
    async markSent() {},
    async markFailed() {},
    async applyReport() {
      return false
    },
  }
  const integration = loadIntegrationConfig({
    MESSAGING_TRANSPORT: 'msegat',
    MSEGAT_USERNAME: 'workshop',
    MSEGAT_API_KEY: 'not-a-real-key',
    MSEGAT_SENDER: 'SALIS',
  })
  const authConfig = loadAuthConfig({ OTP_TRANSPORT: 'live', ...auth })
  const transport = liveOtpTransport({
    sms: createSmsSender(integration, client, ledger),
    email: null,
    integration,
    auth: authConfig,
  })
  const send = (message: Partial<OtpMessage>) =>
    transport.send({ channel: 'sms', destination: '+966500000001', code: '482913', ...message })
  return { send, texts, reservations: () => reserved, integration, authConfig }
}

describe('the registered wording', () => {
  it('is held in templates.ts exactly, letter for letter', () => {
    expect(REGISTERED_SMS).toEqual(REGISTERED)
  })

  it.each(PURPOSES)('sends the %s text exactly, whatever language is asked for', async (purpose) => {
    const { send, texts } = liveSender()
    const approval = { totalHalalas: 125_000, workshop: 'Al Noor Garage' }
    await send({ purpose, approval, locale: 'ar' })
    await send({ purpose, approval, locale: 'en' })
    const expected = filled(purpose, { code: '482913', amount: '1,250.00', workshop: 'Al Noor Garage' })
    expect(texts).toEqual([expected, expected])
  })

  it('sends the estimate link and its reminder exactly', () => {
    const token = generateApprovalToken()
    expect(renderEstimateReadySms({ estimate: 'EST-2026-0001', base: BASE, token })).toBe(
      filled('estimate_ready', { estimate: 'EST-2026-0001', 'link code': token }),
    )
    expect(renderEstimateReminderSms({ base: `${BASE}/`, token, hours: 15 })).toBe(
      filled('estimate_reminder', { 'link code': token, hours: '15' }),
    )
  })

  it.each(Object.keys(REGISTERED) as (keyof typeof REGISTERED)[])(
    'puts Arabic first and English after it in one %s message',
    (name) => {
      const lines = REGISTERED[name].split('\n')
      const arabic = lines.slice(0, lines.length / 2)
      const english = lines.slice(lines.length / 2)
      for (const line of arabic) expect(line).toMatch(/^[\u0600-\u06FF]/)
      for (const line of english) expect(line).not.toMatch(/[\u0600-\u06FF]/)
    },
  )
})

describe('the values', () => {
  it('takes every value at its longest', () => {
    const base = BASE
    expect(renderEstimateReadySms({ estimate: LONGEST, base, token: LONGEST })).toBe(
      filled('estimate_ready', { estimate: LONGEST, 'link code': LONGEST }),
    )
    expect(renderEstimateReminderSms({ base, token: LONGEST, hours: 24 })).toBe(
      filled('estimate_reminder', { 'link code': LONGEST, hours: '24' }),
    )
    /* The largest total PostgreSQL's integer money can be asked to print. */
    expect(renderOtpSms('approval', '000000', { totalHalalas: Number.MAX_SAFE_INTEGER, workshop: LONGEST })).toBe(
      filled('approval', { code: '000000', amount: '90,071,992,547,409.91', workshop: LONGEST }),
    )
    for (const purpose of PURPOSES.filter((p) => p !== 'approval')) {
      expect(renderOtpSms(purpose, '999999')).toBe(filled(purpose, { code: '999999' }))
    }
  })

  it('writes the amount in riyals, two decimals, Latin digits', () => {
    const amount = (totalHalalas: number) =>
      /SAR (\S+)/.exec(renderOtpSms('approval', '1', { totalHalalas, workshop: 'W' }))?.[1]
    expect([5, 1840, 125_000, 123_456_789].map(amount)).toEqual(['0.05', '18.40', '1,250.00', '1,234,567.89'])
  })

  it('cuts a workshop name to 30 characters without splitting a letter', () => {
    expect(workshopForSms('  Al Noor\n Garage ')).toBe('Al Noor Garage')
    expect(workshopForSms('A'.repeat(31))).toBe('A'.repeat(30))
    /* A letter with its two marks is one letter: it is kept whole or dropped. */
    const marked = 'م\u0651\u064E'
    expect(workshopForSms('ب'.repeat(28) + marked)).toBe('ب'.repeat(28))
    expect(workshopForSms('ب'.repeat(27) + marked)).toBe('ب'.repeat(27) + marked)
    /* Two UTF-16 halves of one character are never parted. */
    expect(workshopForSms('A'.repeat(29) + '𝐀')).toBe('A'.repeat(29))
  })

  it('refuses a missing or oversized value and says which', () => {
    const token = generateApprovalToken()
    expect(() => renderOtpSms('approval', '482913')).toThrow(/\{amount\} has no value/)
    expect(() => renderOtpSms('approval', '482913', { totalHalalas: 100, workshop: ' ' })).toThrow(/\{workshop\} has no value/)
    expect(() => renderOtpSms('login', '')).toThrow(/\{code\} has no value/)
    expect(() => renderEstimateReadySms({ estimate: '', base: BASE, token })).toThrow(/\{estimate\} has no value/)
    expect(() => renderEstimateReadySms({ estimate: 'E'.repeat(31), base: BASE, token })).toThrow(/longer than 30/)
    expect(() => renderEstimateReminderSms({ base: BASE, token, hours: 0 })).toThrow(/\{hours\} has no value/)
  })

  it('sends nothing, and spends none of the hourly messages, when a value is missing', async () => {
    const { send, texts, reservations } = liveSender()
    await expect(send({ purpose: 'approval' })).rejects.toThrow(TransportUnavailable)
    await expect(send({ purpose: 'approval' })).rejects.toMatchObject({ detail: expect.stringContaining('{amount} has no value') })
    expect(texts).toEqual([])
    expect(reservations()).toBe(0)
  })
})

describe('the 10 minutes the texts state', () => {
  it('stops the server starting on another lifetime while texts are live', () => {
    const { integration, authConfig } = liveSender({ OTP_TTL_MINUTES: '5' })
    expect(() => assertRegisteredCodeLifetime(authConfig, integration)).toThrow(/OTP_TTL_MINUTES is 5, but it must be 10/)
  })

  it('starts on 10, and on any lifetime when no text is sent', () => {
    const live = liveSender()
    expect(() => assertRegisteredCodeLifetime(live.authConfig, live.integration)).not.toThrow()
    const auth = loadAuthConfig({ OTP_TRANSPORT: 'memory', OTP_TTL_MINUTES: '5' })
    expect(() => assertRegisteredCodeLifetime(auth, live.integration)).not.toThrow()
    const off = loadIntegrationConfig({ MESSAGING_TRANSPORT: 'unconfigured' })
    expect(() => assertRegisteredCodeLifetime(liveSender({ OTP_TTL_MINUTES: '5' }).authConfig, off)).not.toThrow()
  })

  it('never sends a text that states the wrong time', async () => {
    const { send, texts } = liveSender({ OTP_TTL_MINUTES: '5' })
    await expect(send({ purpose: 'login' })).rejects.toMatchObject({ detail: expect.stringContaining('OTP_TTL_MINUTES is 5') })
    expect(texts).toEqual([])
  })
})

describe('the approval address', () => {
  it('sends the deployment’s own address and warns when it is not the registered one', () => {
    const staging = 'https://staging.example/estimate-approval'
    const token = generateApprovalToken()
    expect(renderEstimateReadySms({ estimate: 'EST-1', base: staging, token })).toBe(
      filled('estimate_ready', { estimate: 'EST-1', 'link code': token }).split(BASE).join(staging),
    )
    expect(unregisteredApprovalBase(staging)).toContain('may refuse')
    expect(unregisteredApprovalBase(BASE)).toBeNull()
    expect(unregisteredApprovalBase(`${BASE}/`)).toBeNull()
  })
})

describe('the approval link code', () => {
  it('is 22 letters and digits, drawn from all 62, and fits the registered value', () => {
    const codes = Array.from({ length: 2_000 }, generateApprovalToken)
    expect(APPROVAL_TOKEN_LENGTH).toBe(22)
    for (const code of codes) expect(code).toMatch(/^[A-Za-z0-9]{22}$/)
    expect(new Set(codes).size).toBe(codes.length)
    /* 44,000 draws, about 710 of each. A modulo of a random byte would give
     * the first eight letters a quarter more than the rest. */
    const counts = new Map<string, number>()
    for (const letter of codes.join('')) counts.set(letter, (counts.get(letter) ?? 0) + 1)
    expect(counts.size).toBe(62)
    expect(Math.min(...counts.values())).toBeGreaterThan(540)
    expect(Math.max(...counts.values())).toBeLessThan(890)
  })
})

describe('the brand', () => {
  /** The spelling the workshop stopped using. */
  const OLD = 'سالس'

  it('is the registered spelling in every text and email', () => {
    const messages = [
      ...Object.values(REGISTERED_SMS),
      renderEstimateReadyWhatsapp({ estimate: 'EST-1', url: BASE }),
      ...Object.values(renderEmail({ kind: 'otp', code: '482913', minutes: 10 }, 'ar')),
    ]
    expect(messages.join('\n')).not.toContain(OLD)
    expect(messages.join('\n')).toContain('سلس اوتو')
  })

  it('appears in its old spelling nowhere in the server’s message sources', () => {
    const files = ['integrations', 'notifications', 'jobs', 'auth', 'routes', 'services', 'modules'].flatMap((dir) =>
      readdirSync(join(import.meta.dirname, '../src', dir), { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.ts'))
        .map((file) => join(import.meta.dirname, '../src', dir, file)),
    )
    expect(files.length).toBeGreaterThan(100)
    expect(files.filter((file) => readFileSync(file, 'utf8').includes(OLD))).toEqual([])
  })
})
