/** Outbound message copy, Arabic and English, in one place.
 *
 *  Arabic is the default (`MESSAGING_DEFAULT_LOCALE=ar`): the customers these
 *  messages reach are in Saudi Arabia, and a one-time code a customer cannot
 *  read is a code they will not type. Every template exists in both languages
 *  — `render` has no fallback path that silently sends English to a customer
 *  who asked for Arabic, because the type makes a missing translation a
 *  compile error.
 *
 *  SMS bodies stay short: an Arabic SMS is UCS-2, 70 characters a segment, and
 *  every segment is billed. Emails carry both a text and an HTML part; the HTML
 *  sets `dir` and `lang` so an Arabic email renders right-to-left in every
 *  client rather than depending on the client guessing.
 */

export type Locale = 'ar' | 'en'

export type OtpPurpose = 'login' | 'registration' | 'approval' | 'verification'

const BRAND: Record<Locale, string> = { ar: 'سالس أوتو', en: 'SALIS AUTO' }

/** Western digits inside Arabic text are deliberate: a code is typed into a
 *  keyboard that produces them, and Arabic-Indic digits in an SMS would make a
 *  customer translate the code before typing it. */
const SMS: Record<OtpPurpose, Record<Locale, (v: { code: string; minutes: number }) => string>> = {
  login: {
    ar: (v) => `رمز الدخول إلى ${BRAND.ar}: ${v.code}\nصالح لمدة ${v.minutes} دقائق. لا تشاركه مع أحد.`,
    en: (v) => `Your ${BRAND.en} sign-in code: ${v.code}\nValid for ${v.minutes} minutes. Never share it.`,
  },
  registration: {
    ar: (v) => `رمز تفعيل حسابك في ${BRAND.ar}: ${v.code}\nصالح لمدة ${v.minutes} دقائق.`,
    en: (v) => `Your ${BRAND.en} activation code: ${v.code}\nValid for ${v.minutes} minutes.`,
  },
  approval: {
    ar: (v) => `رمز الموافقة على عرض السعر من ${BRAND.ar}: ${v.code}\nإدخال الرمز يعني موافقتك على الأعمال. صالح ${v.minutes} دقائق.`,
    en: (v) => `${BRAND.en} estimate approval code: ${v.code}\nEntering it approves the work. Valid ${v.minutes} min.`,
  },
  verification: {
    ar: (v) => `رمز التحقق من ${BRAND.ar}: ${v.code}\nصالح لمدة ${v.minutes} دقائق. لا تشاركه مع أحد.`,
    en: (v) => `Your ${BRAND.en} verification code: ${v.code}\nValid for ${v.minutes} minutes. Never share it.`,
  },
}

export function renderOtpSms(purpose: OtpPurpose, locale: Locale, code: string, minutes: number): string {
  return SMS[purpose][locale]({ code, minutes })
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

/** SAR from halalas, two decimals, grouped — no floating-point division. */
export function formatSar(halalas: number, locale: Locale): string {
  const negative = halalas < 0
  const abs = Math.abs(halalas)
  const whole = Math.floor(abs / 100).toLocaleString('en-US')
  const figure = `${negative ? '-' : ''}${whole}.${String(abs % 100).padStart(2, '0')}`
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
