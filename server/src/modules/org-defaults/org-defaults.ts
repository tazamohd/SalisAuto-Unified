/** The starter service bays and message templates a new organization opens
 *  with (audit tasks 6.2.1 and 6.2.2).
 *
 *  Data only, so the sign-up seed, the backfill script and their tests read
 *  the same lists. The Arabic names use the app's own word for a bay,
 *  مسار الخدمة, the one every screen and dictionary entry already translates
 *  "Bay" with. Service bays cover the five kinds the workshop-ops contract
 *  and the `service_bays_kind_check` constraint allow; message templates cover
 *  SMS, WhatsApp and email in both Arabic and English, using only the
 *  placeholders each kind allows in `TEMPLATE_PLACEHOLDERS` (checked by
 *  `org-defaults.test.ts`). */

import type { PartRequestApproverRole } from '@salis/contract'

export type DefaultServiceBayKind = 'general' | 'lift' | 'alignment' | 'diagnostic' | 'wash'

export interface DefaultServiceBay {
  code: string
  name: string
  nameAr: string
  kind: DefaultServiceBayKind
}

export const DEFAULT_SERVICE_BAYS: readonly DefaultServiceBay[] = [
  { code: 'BAY-01', name: 'General Bay 1', nameAr: 'مسار الخدمة العام ١', kind: 'general' },
  { code: 'BAY-02', name: 'Lift Bay 1', nameAr: 'مسار الخدمة للرفع ١', kind: 'lift' },
  { code: 'BAY-03', name: 'Alignment Bay', nameAr: 'مسار الخدمة لضبط الزوايا', kind: 'alignment' },
  { code: 'BAY-04', name: 'Diagnostic Bay', nameAr: 'مسار الخدمة للفحص', kind: 'diagnostic' },
  { code: 'BAY-05', name: 'Wash Bay', nameAr: 'مسار الخدمة للغسيل', kind: 'wash' },
]

export type DefaultMessageKind = 'sms' | 'whatsapp' | 'email'
export type DefaultMessageLocale = 'ar' | 'en'

export interface DefaultMessageTemplate {
  name: string
  kind: DefaultMessageKind
  locale: DefaultMessageLocale
  subject?: string
  body: string
}

/** The message kinds the defaults cover; the backfill counts only these when
 *  deciding whether an organization already has message templates. */
export const DEFAULT_MESSAGE_KINDS: readonly DefaultMessageKind[] = ['sms', 'whatsapp', 'email']

export const DEFAULT_MESSAGE_TEMPLATES: readonly DefaultMessageTemplate[] = [
  {
    name: 'Appointment reminder',
    kind: 'sms',
    locale: 'en',
    body: 'Hello {{customer.name}}, this is a reminder of your appointment at {{org.name}} ({{branch.name}}) on {{appointment.date}} at {{appointment.time}} for vehicle {{vehicle.plate}}.',
  },
  {
    name: 'تذكير بالموعد',
    kind: 'sms',
    locale: 'ar',
    body: 'مرحبًا {{customer.name}}، نذكّرك بموعدك في {{org.name}} ({{branch.name}}) يوم {{appointment.date}} الساعة {{appointment.time}} للمركبة {{vehicle.plate}}.',
  },
  {
    name: 'Appointment confirmation',
    kind: 'whatsapp',
    locale: 'en',
    body: 'Hello {{customer.name}}, your appointment at {{org.name}} ({{branch.name}}) is confirmed for {{appointment.date}} at {{appointment.time}}, vehicle {{vehicle.plate}}. Reply here to reschedule.',
  },
  {
    name: 'تأكيد الموعد',
    kind: 'whatsapp',
    locale: 'ar',
    body: 'مرحبًا {{customer.name}}، تم تأكيد موعدك في {{org.name}} ({{branch.name}}) يوم {{appointment.date}} الساعة {{appointment.time}} للمركبة {{vehicle.plate}}. ردّ على هذه الرسالة لإعادة الجدولة.',
  },
  {
    name: 'Appointment confirmation email',
    kind: 'email',
    locale: 'en',
    subject: 'Your appointment at {{org.name}}',
    body: 'Hello {{customer.name}},\n\nYour appointment at {{org.name}} ({{branch.name}}) is confirmed.\nDate: {{appointment.date}}\nTime: {{appointment.time}}\nVehicle: {{vehicle.plate}}\n\nIf you need to reschedule, reply to this email.\n\n{{org.name}}',
  },
  {
    name: 'بريد تأكيد الموعد',
    kind: 'email',
    locale: 'ar',
    subject: 'موعدك في {{org.name}}',
    body: 'مرحبًا {{customer.name}}،\n\nتم تأكيد موعدك في {{org.name}} ({{branch.name}}).\nالتاريخ: {{appointment.date}}\nالوقت: {{appointment.time}}\nالمركبة: {{vehicle.plate}}\n\nإذا رغبت في إعادة الجدولة، ردّ على هذه الرسالة.\n\n{{org.name}}',
  },
]

/** Who may approve or decline a technician's request for more parts in a new
 *  workshop (D-096, owner's decision): the owner, the manager and the
 *  storekeeper (role id `parts`). The workshop can change the list, and
 *  whoever raised a request still never decides it. */
export const DEFAULT_PART_REQUEST_APPROVER_ROLES: readonly PartRequestApproverRole[] = ['owner', 'manager', 'parts']
