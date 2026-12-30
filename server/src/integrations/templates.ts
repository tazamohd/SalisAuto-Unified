/** Outbound message copy, Arabic and English, in one place.
 *
 *  Arabic is the default (`MESSAGING_DEFAULT_LOCALE=ar`): the customers these
 *  messages reach are in Saudi Arabia, and a one-time code a customer cannot
 *  read is a code they will not type. Every template exists in both languages
 *  — `render` has no fallback path that silently sends English to a customer
 *  who asked for Arabic, because the type makes a missing translation a
 *  compile error.
 *
 *  Text messages are the exception: each one is a single text, Arabic first and
 *  then English, word for word as registered with the SMS provider (see
 *  `REGISTERED_SMS`). Emails carry both a text and an HTML part; the HTML sets
 *  `dir` and `lang` so an Arabic email renders right-to-left in every client
 *  rather than depending on the client guessing.
 */

import type { VehicleExpiryDocumentKind } from '@salis/contract'

export type Locale = 'ar' | 'en'

export type OtpPurpose =
  | 'login'
  | 'registration'
  | 'verification'
  | 'approval'
  | 'repair_consent'
  | 'repair_signoff'
  | 'sign_in_change'

const BRAND: Record<Locale, string> = { ar: 'سلس اوتو', en: 'SALIS AUTO' }

/* ---------------------------------------------------------- registered texts */

/** The texts registered with the SMS provider. Saudi rules refuse a message
 *  that differs from its registered template by a single character, so these
 *  are the registered wording exactly and only the words in {brackets} are
 *  replaced. A change of wording is made here, in
 *  `tests/registered-sms-texts.test.ts`, and in the registration itself.
 *
 *  Western digits inside the Arabic are deliberate: a code is typed on a
 *  keyboard that produces them. */
export const REGISTERED_SMS = {
  /** T01 */
  login: [
    'رمز الدخول إلى حسابك في سلس اوتو: {code}',
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.',
    'Your SALIS AUTO sign-in code: {code}',
    'Valid for 10 minutes. Never share it.',
  ].join('\n'),
  /** T02 */
  registration: [
    'رمز تفعيل حسابك في سلس اوتو: {code}',
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.',
    'Your SALIS AUTO account activation code: {code}',
    'Valid for 10 minutes. Never share it.',
  ].join('\n'),
  /** T03 */
  verification: [
    'رمز التحقق من رقم جوالك في سلس اوتو: {code}',
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.',
    'Your SALIS AUTO code to verify your mobile number: {code}',
    'Valid for 10 minutes. Never share it.',
  ].join('\n'),
  /** T04 */
  approval: [
    'رمز موافقتك على عرض سعر بمبلغ {amount} ر.س من {workshop} عبر سلس اوتو: {code}',
    'إدخال الرمز يعني موافقتك على الأعمال. صالح لمدة 10 دقائق.',
    'Your SALIS AUTO code to approve the SAR {amount} estimate from {workshop}: {code}',
    'Entering it approves the work. Valid for 10 minutes.',
  ].join('\n'),
  /** T05 */
  repair_consent: [
    'رمز موافقتك على ملف إصلاح مركبتك لدى شركة التأمين عبر سلس اوتو: {code}',
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.',
    'Your SALIS AUTO code to consent to your insurance repair case: {code}',
    'Valid for 10 minutes. Never share it.',
  ].join('\n'),
  /** T06 */
  repair_signoff: [
    'رمز تأكيدك على اكتمال إصلاح مركبتك عبر سلس اوتو: {code}',
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.',
    'Your SALIS AUTO code to confirm your vehicle repair is complete: {code}',
    'Valid for 10 minutes. Never share it.',
  ].join('\n'),
  /** T18 */
  sign_in_change: [
    'رمز تأكيد تغيير طريقة دخولك إلى سلس اوتو: {code}',
    'صالح لمدة 10 دقائق. لا تشاركه مع أحد.',
    'Your SALIS AUTO code to change how you sign in: {code}',
    'Valid for 10 minutes. Never share it.',
  ].join('\n'),
  /** T07 */
  estimate_ready: [
    'عرض السعر رقم {estimate} من سلس اوتو جاهز. راجعه ووقّعه من هنا: https://app.salisauto.app/estimate-approval?token={link code} قبل انتهاء صلاحيته.',
    'SALIS AUTO estimate {estimate} is ready. Review and sign it here: https://app.salisauto.app/estimate-approval?token={link code} before it expires.',
  ].join('\n'),
  /** T08 */
  estimate_reminder: [
    'عرض السعر من سلس اوتو ما زال بانتظار موافقتك. وقّعه من هنا: https://app.salisauto.app/estimate-approval?token={link code} خلال {hours} ساعة.',
    'Your SALIS AUTO estimate still awaits your approval. Sign it here: https://app.salisauto.app/estimate-approval?token={link code} within {hours} hours.',
  ].join('\n'),
} as const

type RegisteredText = keyof typeof REGISTERED_SMS

/** The code lifetime the registered texts state. It is fixed wording, so a
 *  deployment with any other `OTP_TTL_MINUTES` may not send them. */
export const REGISTERED_CODE_MINUTES = 10

/** The longest value a registered template takes. */
export const REGISTERED_VALUE_MAX = 30

/** The approval page's address as it stands in the registered texts. */
export const REGISTERED_APPROVAL_BASE = 'https://app.salisauto.app/estimate-approval'

/** A text that cannot be sent as registered: a value is missing or too long.
 *  Nothing goes out; the message names the value and never repeats it. */
export class UnsendableText extends Error {
  constructor(text: RegisteredText, problem: string) {
    super(`The registered text '${text}' was not sent: ${problem}.`)
    this.name = 'UnsendableText'
  }
}

function fill(name: RegisteredText, wording: string, values: Record<string, string>): string {
  return wording.replace(/\{([^}]+)\}/g, (_placeholder, key: string) => {
    const value = values[key] ?? ''
    if (!value.trim()) throw new UnsendableText(name, `{${key}} has no value`)
    if (value.length > REGISTERED_VALUE_MAX) {
      throw new UnsendableText(name, `{${key}} is longer than ${REGISTERED_VALUE_MAX} characters`)
    }
    return value
  })
}

/** A workshop's name as a registered value: one line, at most 30 characters.
 *  Cut between whole letters, so a letter never loses its marks. */
export function workshopForSms(name: string): string {
  const line = name.replace(/[\s\p{Cc}]+/gu, ' ').trim()
  if (line.length <= REGISTERED_VALUE_MAX) return line
  let kept = ''
  for (const { segment } of new Intl.Segmenter('ar', { granularity: 'grapheme' }).segment(line)) {
    if (kept.length + segment.length > REGISTERED_VALUE_MAX) break
    kept += segment
  }
  return kept.trimEnd()
}

/** What the approval code's text names: the total being approved, VAT
 *  included, and the workshop asking. */
export interface ApprovalTextValues {
  totalHalalas: number
  workshop: string
}

export function renderOtpSms(purpose: OtpPurpose, code: string, approval?: ApprovalTextValues): string {
  return fill(purpose, REGISTERED_SMS[purpose], {
    code,
    ...(approval
      ? { amount: riyalFigure(approval.totalHalalas), workshop: workshopForSms(approval.workshop) }
      : {}),
  })
}

/** What a car's paper is called in a text to its owner. */
const PAPER: Record<VehicleExpiryDocumentKind, Record<Locale, string>> = {
  registration: { ar: 'رخصة السير (الاستمارة)', en: 'registration' },
  insurance: { ar: 'التأمين', en: 'insurance' },
  periodic_inspection: { ar: 'الفحص الدوري', en: 'periodic inspection' },
}

/** The text that tells an owner when a paper of their car runs out (BOARD-014).
 *  The same words serve one that already has. It is **not** one of
 *  `REGISTERED_SMS`: until this wording is registered with the SMS provider a
 *  Saudi network may refuse it. */
export function renderPaperReminder(input: {
  workshop: string
  kind: VehicleExpiryDocumentKind
  plate: string
  /** `YYYY-MM-DD`. */
  expiresOn: string
}): string {
  const workshop = workshopForSms(input.workshop)
  return [
    `تذكير من ${workshop}: تاريخ انتهاء ${PAPER[input.kind].ar} لمركبتك ${input.plate} هو ${input.expiresOn}.`,
    `Reminder from ${workshop}: the ${PAPER[input.kind].en} of your vehicle ${input.plate} has the expiry date ${input.expiresOn}.`,
  ].join('\n')
}

/** The texts of the campaigns that send themselves (BOARD-030), in both
 *  languages like the registered ones. Not yet registered with the provider:
 *  see `docs/gov-access/REGISTER.md`. An offer says how to stop offers. */
export function renderCampaignText(
  input: { workshop: string } & (
    | { kind: 'service_due' | 'win_back' }
    | { kind: 'booking_reminder'; date: string; time: string }
  ),
): string {
  const workshop = workshopForSms(input.workshop)
  switch (input.kind) {
    case 'service_due':
      return [
        `من ${workshop}: حان موعد صيانة مركبتك. احجز من التطبيق أو اتصل بنا. لإيقاف العروض: إعدادات الإشعارات في التطبيق.`,
        `From ${workshop}: your vehicle is due for service. Book in the app or call us. To stop offers: notification settings in the app.`,
      ].join('\n')
    case 'win_back':
      return [
        `من ${workshop}: مضى أكثر من 6 أشهر على زيارتك الأخيرة. احجز من التطبيق أو اتصل بنا. لإيقاف العروض: إعدادات الإشعارات في التطبيق.`,
        `From ${workshop}: it is over 6 months since your last visit. Book in the app or call us. To stop offers: notification settings in the app.`,
      ].join('\n')
    case 'booking_reminder':
      return [
        `تذكير من ${workshop}: موعدك غداً ${input.date} الساعة ${input.time}.`,
        `Reminder from ${workshop}: your booking is tomorrow, ${input.date} at ${input.time}.`,
      ].join('\n')
  }
}

/** The link in a registered text is the deployment's own address, whatever
 *  the registered one says; `unregisteredApprovalBase` tells the caller when
 *  the two differ. */
function withBase(wording: string, base: string): string {
  return wording.split(REGISTERED_APPROVAL_BASE).join(base.replace(/\/$/, ''))
}

export function renderEstimateReadySms(input: { estimate: string; base: string; token: string }): string {
  return fill('estimate_ready', withBase(REGISTERED_SMS.estimate_ready, input.base), {
    estimate: input.estimate,
    'link code': input.token,
  })
}

export function renderEstimateReminderSms(input: { base: string; token: string; hours: number }): string {
  return fill('estimate_reminder', withBase(REGISTERED_SMS.estimate_reminder, input.base), {
    'link code': input.token,
    hours: input.hours >= 1 ? String(Math.floor(input.hours)) : '',
  })
}

/** The log line for a deployment whose approval address is not the registered
 *  one (staging), or null when they agree. */
export function unregisteredApprovalBase(base: string): string | null {
  if (base.replace(/\/$/, '') === REGISTERED_APPROVAL_BASE) return null
  return (
    `APPROVAL_LINK_URL_BASE is not the address in the registered SMS texts (${REGISTERED_APPROVAL_BASE}), ` +
    'so the SMS provider may refuse the approval link message.'
  )
}

/** The single variable of the WhatsApp template an approval link goes out in. */
export function renderEstimateReadyWhatsapp(input: { estimate: string; url: string }): string {
  return (
    `عرض السعر ${input.estimate} جاهز للمراجعة والتوقيع: ${input.url}\n` +
    `Your estimate ${input.estimate} is ready to review and sign: ${input.url}`
  )
}

/** WhatsApp template language codes as Meta names them. */
export function whatsappLanguage(locale: Locale): string {
  return locale === 'ar' ? 'ar' : 'en_US'
}

/* -------------------------------------------------------------------- email */

export interface RenderedEmail {
  subject: string
  text: string
  html: string
}

export type EmailTemplate =
  | { kind: 'otp'; code: string; minutes: number }
  | { kind: 'reset'; link: string; minutes: number }
  | { kind: 'invite'; link: string; orgName: string | null; days: number }
  | {
      kind: 'new_device'
      name: string
      /** The user-agent family, e.g. `Chrome on Android`. Never the agent string. */
      deviceLabel: string
      ip: string | null
      /** Already formatted by the caller, which knows the deployment's zone. */
      at: string
    }
  | {
      kind: 'receipt'
      orgName: string
      receiptCode: string
      invoiceCode: string
      customerName: string
      amountHalalas: number
      method: string
      date: string
    }
  /** A branded document (V5-02), already drawn by the document engine. The
   *  body is the document's own HTML — built from escaped values and validated
   *  colours and images by `renderBrandedDocument` — so it is sent as it is. */
  | { kind: 'branded-document'; orgName: string; title: string; documentHtml: string }
  /** An operations page to the named on-call responder (MVP-26). Like
   *  `new_device`, no link and no button: a page that asks you to click is
   *  the phishing shape, and an on-call mailbox is a target. It names the
   *  alert, the severity and where the runbook lives; the responder opens
   *  the runbook themselves. */
  | {
      kind: 'ops_alert'
      alertId: string
      severity: string
      summary: string
      rung: 'primary' | 'secondary'
      runbook: string
      at: string
      drill: boolean
    }

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

/** `1,250.00` from halalas: two decimals, grouped, Latin digits, and no
 *  floating-point division. */
function riyalFigure(halalas: number): string {
  const abs = Math.abs(halalas)
  const whole = Math.floor(abs / 100).toLocaleString('en-US')
  return `${halalas < 0 ? '-' : ''}${whole}.${String(abs % 100).padStart(2, '0')}`
}

/** SAR from halalas, with the currency. */
export function formatSar(halalas: number, locale: Locale): string {
  const figure = riyalFigure(halalas)
  return locale === 'ar' ? `${figure} ر.س` : `${figure} SAR`
}

function layout(locale: Locale, title: string, bodyHtml: string): string {
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  const align = locale === 'ar' ? 'right' : 'left'
  return `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px;background:#f4f5f7;font-family:Tahoma,Arial,sans-serif;direction:${dir};text-align:${align}">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;padding:24px">
<tr><td style="font-size:18px;font-weight:bold;padding-bottom:16px">${BRAND[locale]}</td></tr>
<tr><td style="font-size:15px;line-height:1.7;color:#1f2933">${bodyHtml}</td></tr>
</table>
</body>
</html>`
}

function button(link: string, label: string): string {
  const safe = escapeHtml(link)
  return `<p><a href="${safe}" style="display:inline-block;padding:10px 18px;background:#0b5cad;color:#ffffff;text-decoration:none;border-radius:6px">${escapeHtml(label)}</a></p>
<p style="font-size:12px;color:#616e7c;word-break:break-all">${safe}</p>`
}

export function renderEmail(template: EmailTemplate, locale: Locale): RenderedEmail {
  const ar = locale === 'ar'
  switch (template.kind) {
    case 'otp': {
      const subject = ar ? `رمز التحقق من ${BRAND.ar}` : `Your ${BRAND.en} verification code`
      const lines = ar
        ? [`رمز التحقق الخاص بك هو: ${template.code}`, `الرمز صالح لمدة ${template.minutes} دقائق. لا تشاركه مع أحد.`]
        : [`Your verification code is: ${template.code}`, `It is valid for ${template.minutes} minutes. Never share it.`]
      return {
        subject,
        text: lines.join('\n\n'),
        html: layout(
          locale,
          subject,
          `<p>${escapeHtml(lines[0] as string).replace(template.code, `<strong style="font-size:22px;letter-spacing:4px">${template.code}</strong>`)}</p><p>${escapeHtml(lines[1] as string)}</p>`,
        ),
      }
    }
    case 'reset': {
      const subject = ar ? `إعادة تعيين كلمة المرور في ${BRAND.ar}` : `Reset your ${BRAND.en} password`
      const intro = ar
        ? 'تلقّينا طلبًا لإعادة تعيين كلمة المرور لحسابك. إذا لم تطلب ذلك فتجاهل هذه الرسالة.'
        : 'We received a request to reset the password on your account. If it was not you, ignore this email.'
      const expiry = ar
        ? `الرابط صالح لمدة ${template.minutes} دقيقة ويُستخدم مرة واحدة فقط.`
        : `The link is valid for ${template.minutes} minutes and works once.`
      const label = ar ? 'إعادة تعيين كلمة المرور' : 'Reset password'
      return {
        subject,
        text: `${intro}\n\n${label}: ${template.link}\n\n${expiry}`,
        html: layout(locale, subject, `<p>${escapeHtml(intro)}</p>${button(template.link, label)}<p>${escapeHtml(expiry)}</p>`),
      }
    }
    case 'invite': {
      const org = template.orgName ?? BRAND[locale]
      const subject = ar ? `دعوة للانضمام إلى ${org}` : `You're invited to ${org} on ${BRAND.en}`
      const intro = ar
        ? `تمت دعوتك لإنشاء حسابك في ${org} على ${BRAND.ar}. اختر كلمة المرور لتفعيل الحساب.`
        : `You have been invited to set up your account at ${org} on ${BRAND.en}. Choose a password to activate it.`
      const expiry = ar ? `الدعوة صالحة لمدة ${template.days} أيام.` : `The invitation is valid for ${template.days} days.`
      const label = ar ? 'قبول الدعوة' : 'Accept invitation'
      return {
        subject,
        text: `${intro}\n\n${label}: ${template.link}\n\n${expiry}`,
        html: layout(locale, subject, `<p>${escapeHtml(intro)}</p>${button(template.link, label)}<p>${escapeHtml(expiry)}</p>`),
      }
    }
    case 'branded-document': {
      const subject = `${template.title} — ${template.orgName}`
      const text = ar
        ? `مرفق المستند: ${template.title} من ${template.orgName}.\nإن لم يظهر المستند كاملًا في بريدك فاطلب نسخة مطبوعة من المنشأة.`
        : `Document: ${template.title} from ${template.orgName}.\nIf it does not display fully in your mail app, ask the business for a printed copy.`
      return { subject, text, html: template.documentHtml }
    }
    case 'new_device': {
      /* No link and no button, deliberately: an unexpected sign-in alert that
       * asks you to click something is indistinguishable from the phishing
       * mail that follows a password leak, and teaching people to click one
       * trains them to click the other. It names what happened and tells them
       * where in the app to go. */
      const subject = ar ? `تسجيل دخول من جهاز جديد — ${BRAND.ar}` : `New device sign-in — ${BRAND.en}`
      const intro = ar
        ? `مرحبًا ${template.name}، تم تسجيل الدخول إلى حسابك من جهاز لم نره من قبل.`
        : `Hello ${template.name}, your account was signed in to from a device we have not seen before.`
      const rows: [string, string][] = ar
        ? [
            ['الجهاز', template.deviceLabel],
            ['الوقت', template.at],
            ...(template.ip ? ([['عنوان الشبكة', template.ip]] as [string, string][]) : []),
          ]
        : [
            ['Device', template.deviceLabel],
            ['Time', template.at],
            ...(template.ip ? ([['Network address', template.ip]] as [string, string][]) : []),
          ]
      const action = ar
        ? 'إن كان هذا أنت فلا حاجة لأي إجراء. وإن لم يكن، فغيّر كلمة المرور من إعدادات حسابك وأنهِ جلسات الأجهزة الأخرى.'
        : 'If this was you, there is nothing to do. If it was not, change your password in your account settings and sign your other devices out.'
      const table = rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:4px 0;color:#616e7c">${escapeHtml(k)}</td><td style="padding:4px 12px;font-weight:bold">${escapeHtml(v)}</td></tr>`,
        )
        .join('')
      return {
        subject,
        text: `${intro}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${action}`,
        html: layout(
          locale,
          subject,
          `<p>${escapeHtml(intro)}</p><table role="presentation">${table}</table><p>${escapeHtml(action)}</p>`,
        ),
      }
    }
    case 'receipt': {
      const amount = formatSar(template.amountHalalas, locale)
      const subject = ar
        ? `إيصال دفع ${template.receiptCode} — ${template.orgName}`
        : `Payment receipt ${template.receiptCode} — ${template.orgName}`
      const rows: [string, string][] = ar
        ? [
            ['رقم الإيصال', template.receiptCode],
            ['الفاتورة', template.invoiceCode],
            ['العميل', template.customerName],
            ['المبلغ', amount],
            ['طريقة الدفع', template.method],
            ['التاريخ', template.date],
          ]
        : [
            ['Receipt', template.receiptCode],
            ['Invoice', template.invoiceCode],
            ['Customer', template.customerName],
            ['Amount', amount],
            ['Method', template.method],
            ['Date', template.date],
          ]
      const intro = ar ? `شكرًا لك. استلمنا دفعتك لدى ${template.orgName}.` : `Thank you. ${template.orgName} has received your payment.`
      const table = rows
        .map(([k, v]) => `<tr><td style="padding:4px 0;color:#616e7c">${escapeHtml(k)}</td><td style="padding:4px 12px;font-weight:bold">${escapeHtml(v)}</td></tr>`)
        .join('')
      return {
        subject,
        text: `${intro}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}`,
        html: layout(locale, subject, `<p>${escapeHtml(intro)}</p><table role="presentation">${table}</table>`),
      }
    }
    case 'ops_alert': {
      /* The drill prefix travels in the subject: a test page must be
       * distinguishible from a real incident in a lock-screen preview, where
       * the body is not shown. */
      const prefix = template.drill ? '[DRILL] ' : ''
      const subject = ar
        ? `${prefix}[${template.severity}] ${template.alertId} — ${BRAND.ar}`
        : `${prefix}[${template.severity}] ${template.alertId} — ${BRAND.en}`
      const youAre = ar
        ? template.rung === 'primary'
          ? 'أنت المستجيب الأول المسمّى لهذا النوع من التنبيهات.'
          : 'أنت المستجيب الثاني المسمّى لهذا النوع من التنبيهات (تصعيد).'
        : template.rung === 'primary'
          ? 'You are the named first responder for this alert class.'
          : 'You are the named second responder for this alert class (escalation).'
      const drillNote = ar
        ? 'هذا تنبيه تدريبي من فحص المراقبة، ولا يوجد عطل فعلي.'
        : 'This page is a drill from the monitoring exercise; there is no live incident.'
      const rows: [string, string][] = ar
        ? [
            ['التنبيه', template.alertId],
            ['الخطورة', template.severity],
            ['الوقت', template.at],
            ['الدليل', template.runbook],
          ]
        : [
            ['Alert', template.alertId],
            ['Severity', template.severity],
            ['Time', template.at],
            ['Runbook', template.runbook],
          ]
      const table = rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:4px 0;color:#616e7c">${escapeHtml(k)}</td><td style="padding:4px 12px;font-weight:bold">${escapeHtml(v)}</td></tr>`,
        )
        .join('')
      const text = [template.summary, youAre, template.drill ? drillNote : '', rows.map(([k, v]) => `${k}: ${v}`).join('\n')]
        .filter(Boolean)
        .join('\n\n')
      return {
        subject,
        text,
        html: layout(
          locale,
          subject,
          `<p>${escapeHtml(template.summary)}</p><p>${escapeHtml(youAre)}</p>${template.drill ? `<p>${escapeHtml(drillNote)}</p>` : ''}<table role="presentation">${table}</table>`,
        ),
      }
    }
  }
}
