/** An error, in the reader's language.
 *
 *  Two kinds of failure reach a form, and both arrive as English text: a zod
 *  issue from the shared contract, and a refusal the server wrote. Rendered
 *  as they arrive, an Arabic session reads an English sentence in the middle
 *  of an Arabic form — the one place a person is trying to find out what
 *  went wrong.
 *
 *  The copy therefore lives here, next to the rule that decides which
 *  sentence applies, rather than in the screen dictionary: the message is
 *  chosen by the *shape* of the failure (too short, wrong format, already in
 *  use), and a dictionary lookup by English sentence cannot choose it — a
 *  message that quotes a number, "at least 6 characters", is a different key
 *  for every bound.
 *
 *  English is reproduced from zod's own wording, so an English session reads
 *  exactly what it read before. Arabic is the same sentence, said in Arabic.
 */

/** The two languages the product ships. */
export type ErrorLanguage = 'en' | 'ar'

/** A zod issue, structurally typed.
 *
 *  Not zod's own type: the contract and the app must agree on the shape, and
 *  zod 4's generics tie an issue to the schema that produced it. Everything
 *  this module reads is here. */
export interface ZodIssue {
  code?: string
  message?: string
  path?: readonly PropertyKey[]
  origin?: string
  minimum?: number | bigint
  maximum?: number | bigint
  length?: number | bigint
  inclusive?: boolean
  exact?: boolean
  format?: string
  validation?: string
  pattern?: string
  expected?: string
  received?: string
}

/** One sentence, both ways. */
interface Copy {
  en: string
  ar: string
}

/** The contract's own English messages, said in Arabic.
 *
 *  The shared contract writes its refusals in English because the server
 *  answers an API caller in English. These are the ones a form can show. */
const CONTRACT_MESSAGES: Record<string, Copy> = {
  'not a phone number': { en: 'Not a phone number', ar: 'رقم الهاتف غير صحيح' },
  'not a VAT number': { en: 'Not a VAT number', ar: 'رقم ضريبة القيمة المضافة غير صحيح' },
  'not a VIN': { en: 'Not a VIN', ar: 'رقم الهيكل (VIN) غير صحيح' },
  'not a CR number': { en: 'Not a CR number', ar: 'رقم السجل التجاري غير صحيح' },
  'not a ULID': { en: 'Not a valid identifier', ar: 'المعرّف غير صحيح' },
  'expected YYYY-MM-DD': { en: 'Expected as YYYY-MM-DD', ar: 'يُتوقع التاريخ بصيغة YYYY-MM-DD' },
  'money must be an integer count of halalas': {
    en: 'The amount must be a whole number of halalas',
    ar: 'يجب أن يكون المبلغ عددًا صحيحًا بالهللات',
  },
  'money cannot be negative': { en: 'The amount cannot be negative', ar: 'لا يمكن أن يكون المبلغ سالبًا' },
  'a quantity has at most three decimal places': {
    en: 'A quantity has at most three decimal places',
    ar: 'الكمية لها ثلاث خانات عشرية كحد أقصى',
  },
  'a fill of no litres is not a fill': { en: 'A fill of no litres is not a fill', ar: 'تعبئة بلا لتر ليست تعبئة' },
  'litres have at most three decimal places': {
    en: 'Litres have at most three decimal places',
    ar: 'اللتر له ثلاث خانات عشرية كحد أقصى',
  },
  'The server rejected this submission.': {
    en: 'The server rejected this submission.',
    ar: 'رفض الخادم هذا الإرسال.',
  },
  'The request failed.': { en: 'The request failed.', ar: 'فشل الطلب.' },
  'Choose one of the payment terms this organization keeps.': {
    en: 'Choose one of the payment terms this organization keeps.',
    ar: 'اختر أحد شروط الدفع المسجّلة في هذه المنشأة.',
  },
  'The expected delivery date is before the order date.': {
    en: 'The expected delivery date is before the order date.',
    ar: 'تاريخ التسليم المتوقع يسبق تاريخ الطلب.',
  },
  'The expected delivery date has passed, so this order cannot be sent to the supplier. Choose today or a later date, then send the order.': {
    en: 'The expected delivery date has passed, so this order cannot be sent to the supplier. Choose today or a later date, then send the order.',
    ar: 'انقضى تاريخ التسليم المتوقع، لذا لا يمكن إرسال هذا الطلب إلى المورد. اختر تاريخ اليوم أو تاريخًا لاحقًا، ثم أرسل الطلب.',
  },
  'Only a draft purchase order can be edited.': {
    en: 'Only a draft purchase order can be edited.',
    ar: 'يمكن تعديل أمر الشراء وهو مسودة فقط.',
  },
  'That SKU is not a part this organization carries.': {
    en: 'That SKU is not a part this organization carries.',
    ar: 'رمز الصنف هذا ليس قطعة تحملها هذه المنشأة.',
  },
  "The part this request names is no longer in this organization's catalogue.": {
    en: "The part this request names is no longer in this organization's catalogue.",
    ar: 'القطعة التي يشير إليها هذا الطلب لم تعد ضمن كتالوج هذه المنشأة.',
  },
  'That part is not the one this request names.': {
    en: 'That part is not the one this request names.',
    ar: 'هذه القطعة ليست القطعة التي يشير إليها الطلب.',
  },
  'This request describes a different part from the SKU it carries, so it cannot be issued. Correct the request, or decline it and raise it again for the right part.': {
    en: 'This request describes a different part from the SKU it carries, so it cannot be issued. Correct the request, or decline it and raise it again for the right part.',
    ar: 'هذا الطلب يصف قطعة مختلفة عن رمز الصنف الذي يحمله، لذا لا يمكن صرفه. صحّح الطلب، أو ارفضه وأعد رفعه للقطعة الصحيحة.',
  },
}

/** A unique-constraint conflict, with the field named.
 *
 *  The server writes "That sku is already in use." — the field name is the
 *  API's own, in English, and quoting it in Arabic would put English on an
 *  Arabic page. The Arabic sentence therefore says what happened without the
 *  field: the form shows which control the error sits under. */
const ALREADY_IN_USE = /^That .+ is already in use\.?$/

/** The openings zod's own messages begin with. A message that does not begin
 *  with one of these was written by the schema that produced the issue. */
const ZOD_DEFAULT_MESSAGE = /^(Too small|Too big|Invalid email address|Invalid URL|Invalid UUID|Invalid ULID|Invalid input)/

function pick(copy: Copy, language: ErrorLanguage): string {
  return language === 'ar' ? copy.ar : copy.en
}

/** A refusal the server wrote, in the reader's language.
 *
 *  English text this module does not know is returned unchanged: the
 *  server's own words are better than a generic apology, and an unknown
 *  English sentence in an Arabic session is a gap to close at the source, not
 *  one to paper over here. */
export function apiMessage(message: string, language: ErrorLanguage): string {
  const raw = typeof message === 'string' ? message : ''
  const known = CONTRACT_MESSAGES[raw]
  if (known) return pick(known, language)
  if (ALREADY_IN_USE.test(raw)) {
    return pick({ en: 'That value is already in use.', ar: 'هذه القيمة مستخدمة بالفعل.' }, language)
  }
  return raw
}

/** An error message for a screen, in the reader's language.
 *
 *  The dictionary first: a message the product wrote is translated there.
 *  When the dictionary has nothing — a refusal the server wrote — the
 *  translator still knows the shapes the server writes, so the field it sits
 *  under reads in the session's language rather than in the API's. */
export function errorText(
  message: string,
  t: (source: string) => string,
  language: ErrorLanguage,
): string {
  const localized = t(message)
  if (localized !== message) return localized
  return apiMessage(message, language)
}

/** A zod issue, in the reader's language.
 *
 *  The shape of the issue decides the sentence: a bound the value missed, a
 *  format it did not match, a type it was not. zod's own message is kept for
 *  English, because that is the wording an English session has always read. */
export function zodIssueMessage(issue: ZodIssue | undefined, language: ErrorLanguage): string {
  if (!issue) return ''
  const raw = typeof issue.message === 'string' ? issue.message : ''

  // A message the contract wrote by hand: it says the most about what is
  // wrong, so it is used before the generic shape is considered.
  const known = CONTRACT_MESSAGES[raw]
  if (known) return pick(known, language)

  const n = Number(issue.minimum ?? issue.maximum ?? issue.length ?? 0)

  /* A message the schema wrote itself beats the shape of the failure: a
   *  named field ("Enter the customer name.") says more than a length. It
   *  is recognised by not being one of zod's own sentences. */
  if (raw && !ZOD_DEFAULT_MESSAGE.test(raw)) return apiMessage(raw, language)

  switch (issue.code) {
    case 'too_small':
      if (issue.origin === 'string') {
        return issue.exact
          ? pick(
              { en: 'Too small: expected string to have exactly ' + n + ' characters', ar: 'يُتوقع ' + n + ' أحرف بالضبط' },
              language,
            )
          : pick(
              { en: 'Too small: expected string to have >=' + n + ' characters', ar: 'قصير جدًا: يُتوقع ' + n + ' أحرف على الأقل' },
              language,
            )
      }
      if (issue.origin === 'array') {
        return pick(
          { en: 'Too small: expected array to have >=' + n + ' items', ar: 'عدد العناصر قليل: أضف ' + n + ' عنصرًا على الأقل' },
          language,
        )
      }
      return pick(
        { en: 'Too small: expected number to be >=' + n, ar: 'قيمة صغيرة: يجب ألا تقل القيمة عن ' + n },
        language,
      )

    case 'too_big':
      if (issue.origin === 'string') {
        return pick(
          { en: 'Too big: expected string to have <=' + n + ' characters', ar: 'طويل جدًا: يُتوقع ' + n + ' أحرف كحد أقصى' },
          language,
        )
      }
      if (issue.origin === 'array') {
        return pick(
          { en: 'Too big: expected array to have <=' + n + ' items', ar: 'عدد العناصر كبير: احصرها في ' + n + ' عنصرًا كحد أقصى' },
          language,
        )
      }
      return pick(
        { en: 'Too big: expected number to be <=' + n, ar: 'قيمة كبيرة: يجب ألا تزيد القيمة عن ' + n },
        language,
      )

    case 'invalid_format':
      if (issue.format === 'email') {
        return pick({ en: 'Invalid email address', ar: 'أدخل بريدًا إلكترونيًا صحيحًا' }, language)
      }
      if (issue.format === 'url') {
        return pick({ en: 'Invalid URL', ar: 'أدخل عنوانًا صحيحًا' }, language)
      }
      if (issue.format === 'uuid' || issue.format === 'ulid') {
        return pick({ en: 'Invalid identifier', ar: 'المعرّف غير صحيح' }, language)
      }
      // A regex the contract wrote with its own words was handled above; a
      // regex it did not is a format, and the format is what is wrong.
      if (issue.format === 'regex') {
        return pick(
          { en: 'The value does not have the expected format', ar: 'القيمة لا بالصيغة المتوقعة' },
          language,
        )
      }
      return pick({ en: 'The value is not valid', ar: 'القيمة غير صحيحة' }, language)

    case 'invalid_type':
      return pick(
        {
          en:
            'Invalid input: expected ' +
            (issue.expected ?? 'a value') +
            ', received ' +
            (issue.received ?? 'something else'),
          ar: 'نوع القيمة غير صحيح',
        },
        language,
      )

    case 'invalid_value':
    case 'invalid_string':
      return pick({ en: 'The value is not valid', ar: 'القيمة غير صحيحة' }, language)

    default:
      return apiMessage(raw, language)
  }
}

/** Every field error of a failed parse, in the reader's language. */
export function zodErrorsByField(
  issues: readonly ZodIssue[],
  language: ErrorLanguage,
): { fields: Record<string, string>; form: string | null } {
  const fields: Record<string, string> = {}
  let form: string | null = null
  for (const issue of issues) {
    const name = issue.path && issue.path.length ? String(issue.path[0]) : ''
    const message = zodIssueMessage(issue, language)
    if (!name) form ??= message
    else fields[name] ??= message
  }
  return { fields, form }
}
