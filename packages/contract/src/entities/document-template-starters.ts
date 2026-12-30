/** Starter templates — ready-made wording for the three documents a workshop
 *  hands a customer (invoice, quotation, job order), in Arabic and English.
 *
 *  A new organization's template list is empty, and the branded document
 *  engine (`brand-profile.ts`) has nothing to print in its `body` block until
 *  someone writes one. These are that first draft: an organization adds one,
 *  then edits it into its own terms.
 *
 *  **What a starter is, and is not.**
 *
 *  - It is *wording only* — the text of the document's `body` block. The logo,
 *    colours, stamp, signature and footer come from the brand profile, and the
 *    seller's registered name, VAT number, the lines, the totals and the ZATCA
 *    QR are locked blocks no template can move. So a starter carries no
 *    identity of its own and suits every organization as written.
 *  - It is added as a `draft`, never `active`: the terms below are a shape to
 *    fill in, not a policy this product sets for anyone.
 *  - **Every figure an organization must decide is in square brackets** —
 *    `[30]` days, `[1,000]` km — so what to edit is visible at a glance and a
 *    bracket left in a printed document is an obvious omission, not a quiet
 *    promise nobody made. Square brackets are not placeholder syntax.
 *  - It states only what its placeholders mean. `invoice.total` is the
 *    invoice's whole total, not what is still owed after payments and
 *    credits, so the invoice starters call it the total and never the amount
 *    due — a part-paid invoice would otherwise ask for money already paid.
 *  - It uses only placeholders its kind allows (`TEMPLATE_PLACEHOLDERS`);
 *    `tests/` hold every starter to `templateCreate`, the schema the server
 *    validates a create with, so a starter can never be one the server refuses.
 */
import type { TemplateLocale } from './document-template'

/** The kinds that print as a document. Messages have no starter here. */
export type StarterTemplateKind = 'invoice' | 'estimate' | 'job-card'

export interface StarterTemplate {
  /** Stable id for a list key and a test: `invoice-en`. */
  key: string
  kind: StarterTemplateKind
  locale: TemplateLocale
  /** The name the template is stored under, in its own language. */
  name: string
  body: string
}

const INVOICE_EN = `Thank you, {{customer.name}}, for choosing {{org.name}}.

Payment
- Invoice {{invoice.number}} is due on {{invoice.dueDate}}.
- Invoice total: {{invoice.total}}, including VAT of {{invoice.vat}}.
- We accept [cash, card and bank transfer]. Bank: [bank name], IBAN: [SA00 0000 0000 0000 0000 0000].

Warranty
- Our workmanship is guaranteed for [30] days or [1,000] km, whichever comes first.
- New parts carry their manufacturer's warranty. Parts supplied by the customer are fitted without warranty.

Replaced parts
- Replaced parts are kept for [3] days and are then disposed of unless you ask for them.

Questions about this invoice: [phone number] · [email address]`

const INVOICE_AR = `شكرًا لك {{customer.name}} على اختيارك {{org.name}}.

السداد
- الفاتورة رقم {{invoice.number}} مستحقة بتاريخ {{invoice.dueDate}}.
- إجمالي الفاتورة: {{invoice.total}} شاملًا ضريبة القيمة المضافة وقدرها {{invoice.vat}}.
- نقبل السداد [نقدًا وبالبطاقة وبالتحويل البنكي]. البنك: [اسم البنك]، الآيبان: [SA00 0000 0000 0000 0000 0000].

الضمان
- نضمن أعمال الإصلاح لمدة [30] يومًا أو [1,000] كم، أيهما أسبق.
- القطع الجديدة مشمولة بضمان الشركة المصنّعة. القطع التي يوفّرها العميل تُركَّب دون ضمان.

القطع المستبدلة
- تُحفظ القطع المستبدلة لمدة [3] أيام ثم يُتخلّص منها ما لم تطلب استلامها.

للاستفسار عن هذه الفاتورة: [رقم الهاتف] · [البريد الإلكتروني]`

const ESTIMATE_EN = `Dear {{customer.name}},

Thank you for asking {{org.name}} to quote for your {{vehicle.makeModel}} ({{vehicle.plate}}).

About this quotation
- Quotation {{estimate.number}} totals {{estimate.total}}, including VAT.
- It is valid until {{estimate.validUntil}}. After that date prices and parts availability may change.
- The price covers only the work and parts listed above. Anything further found during the repair is quoted separately, and no extra work starts without your approval.

To go ahead
- Approve this quotation and we will book your vehicle in. An advance payment of [50]% is required for [special-order parts].
- Estimated time to complete the work: [2] working days from the day the vehicle and all parts are in the workshop.

Warranty
- Our workmanship is guaranteed for [30] days or [1,000] km, whichever comes first.

Questions about this quotation: [phone number] · [email address]`

const ESTIMATE_AR = `عزيزي العميل {{customer.name}}،

نشكرك على طلب عرض سعر من {{org.name}} لمركبتك {{vehicle.makeModel}} ({{vehicle.plate}}).

عن عرض السعر
- إجمالي عرض السعر رقم {{estimate.number}} هو {{estimate.total}} شاملًا ضريبة القيمة المضافة.
- العرض ساري حتى {{estimate.validUntil}}. بعد هذا التاريخ قد تتغيّر الأسعار وتوفّر القطع.
- السعر يشمل الأعمال والقطع المذكورة أعلاه فقط. أي عمل إضافي يظهر أثناء الإصلاح يُسعَّر على حدة، ولا يبدأ أي عمل إضافي دون موافقتك.

للمتابعة
- عند موافقتك على العرض نحجز موعدًا لمركبتك. تُطلب دفعة مقدمة بنسبة [50]% في حالة [القطع التي تُطلب خصيصًا].
- المدة المتوقعة لإنجاز العمل: [2] يوم عمل من تاريخ وجود المركبة وجميع القطع في الورشة.

الضمان
- نضمن أعمال الإصلاح لمدة [30] يومًا أو [1,000] كم، أيهما أسبق.

للاستفسار عن عرض السعر: [رقم الهاتف] · [البريد الإلكتروني]`

const JOB_CARD_EN = `Job order {{job.code}} — {{vehicle.makeModel}} ({{vehicle.plate}}), odometer {{vehicle.mileage}}.
Assigned technician: {{technician.name}}.

Authorisation
I, {{customer.name}}, authorise {{org.name}} to carry out the work described in this job order and to road-test the vehicle as needed.

Terms
- No work beyond this job order starts without my approval.
- Please remove valuables from the vehicle. {{org.name}} is not responsible for personal items left inside.
- Replaced parts are kept for [3] days and are then disposed of unless I ask for them.
- A vehicle not collected within [7] days of the ready notice is charged storage of [amount] per day.

Customer signature: ____________________    Date: {{today}}`

const JOB_CARD_AR = `أمر العمل رقم {{job.code}} — {{vehicle.makeModel}} ({{vehicle.plate}})، قراءة العداد {{vehicle.mileage}}.
الفني المسؤول: {{technician.name}}.

التفويض
أنا {{customer.name}} أفوّض {{org.name}} بتنفيذ الأعمال الموضّحة في أمر العمل هذا وبتجربة المركبة على الطريق عند الحاجة.

الشروط
- لا يبدأ أي عمل خارج أمر العمل هذا دون موافقتي.
- يُرجى إخراج المقتنيات الثمينة من المركبة. {{org.name}} غير مسؤولة عن الأغراض الشخصية المتروكة داخلها.
- تُحفظ القطع المستبدلة لمدة [3] أيام ثم يُتخلّص منها ما لم أطلب استلامها.
- المركبة التي لا تُستلم خلال [7] أيام من إشعار الجاهزية تُحتسب عليها رسوم تخزين قدرها [المبلغ] عن كل يوم.

توقيع العميل: ____________________    التاريخ: {{today}}`

export const STARTER_TEMPLATES: readonly StarterTemplate[] = [
  { key: 'invoice-ar', kind: 'invoice', locale: 'ar', name: 'فاتورة — الشروط الأساسية', body: INVOICE_AR },
  { key: 'invoice-en', kind: 'invoice', locale: 'en', name: 'Invoice — standard terms', body: INVOICE_EN },
  { key: 'estimate-ar', kind: 'estimate', locale: 'ar', name: 'عرض سعر — الشروط الأساسية', body: ESTIMATE_AR },
  { key: 'estimate-en', kind: 'estimate', locale: 'en', name: 'Quotation — standard terms', body: ESTIMATE_EN },
  { key: 'job-card-ar', kind: 'job-card', locale: 'ar', name: 'أمر عمل — الشروط الأساسية', body: JOB_CARD_AR },
  { key: 'job-card-en', kind: 'job-card', locale: 'en', name: 'Job order — standard terms', body: JOB_CARD_EN },
]

/** The bracketed parts of a starter's text an organization still has to fill
 *  in: `['[30]', '[1,000]']`. Empty once every one has been replaced. */
export function starterBlanks(text: string): string[] {
  return [...new Set(text.match(/\[[^\[\]\n]+\]/g) ?? [])]
}
