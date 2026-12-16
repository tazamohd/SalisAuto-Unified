/** The push payload — built from the category and the inbox row's id, and
 *  from nothing else.
 *
 *  A notification's own `title` and `message` can name a customer, a plate or
 *  an amount, and a push crosses Google's or Apple's infrastructure and then
 *  sits on a lock screen anyone can read. So the event text never enters the
 *  payload: `buildPushPayload` does not accept it, which makes "no personal
 *  data in the payload" a property of the function's signature rather than of
 *  whoever calls it. The app fetches the inbox row by id once the user is
 *  signed in, where RLS decides whether they may read it.
 */
import type { DeviceLocale, NotificationCategory } from '@salis/contract'

type Copy = { title: string; body: string }

export const PUSH_TEMPLATES: Record<NotificationCategory, Record<DeviceLocale, Copy>> = {
  job: {
    ar: { title: 'تحديث على أمر العمل', body: 'لديك تحديث جديد. افتح التطبيق لعرض التفاصيل.' },
    en: { title: 'Job card update', body: 'You have a new update. Open the app to see the details.' },
  },
  appointment: {
    ar: { title: 'تحديث على موعد', body: 'لديك تحديث جديد على موعد. افتح التطبيق لعرض التفاصيل.' },
    en: { title: 'Appointment update', body: 'You have an appointment update. Open the app to see the details.' },
  },
  invoice: {
    ar: { title: 'تحديث على فاتورة', body: 'لديك تحديث جديد على فاتورة. افتح التطبيق لعرض التفاصيل.' },
    en: { title: 'Invoice update', body: 'You have an invoice update. Open the app to see the details.' },
  },
  stock: {
    ar: { title: 'تنبيه مخزون', body: 'لديك تنبيه مخزون جديد. افتح التطبيق لعرض التفاصيل.' },
    en: { title: 'Stock alert', body: 'You have a new stock alert. Open the app to see the details.' },
  },
  system: {
    ar: { title: 'إشعار جديد', body: 'لديك إشعار جديد. افتح التطبيق لعرض التفاصيل.' },
    en: { title: 'New notification', body: 'You have a new notification. Open the app to see the details.' },
  },
}

export interface PushPayload {
  title: string
  body: string
  data: { notificationId: string; category: NotificationCategory }
}

/** The whole payload. Two opaque fields in `data`: the inbox row's ULID and
 *  its category — enough for the app to route the tap, nothing a lock screen
 *  or a provider log could identify anyone by. */
export function buildPushPayload(
  category: NotificationCategory,
  locale: DeviceLocale,
  notificationId: string,
): PushPayload {
  const copy = PUSH_TEMPLATES[category][locale]
  return { title: copy.title, body: copy.body, data: { notificationId, category } }
}
