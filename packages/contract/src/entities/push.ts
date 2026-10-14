/** Push notifications (MB2) — the device-token registry, the per-user push
 *  preference, and the one system entry point that turns an event into an
 *  inbox row plus a push.
 *
 *  **Own-scope, all the way down.** A device token is an address for one
 *  person's phone. No role reads another user's tokens or preferences — not an
 *  owner, not the platform — so both tables carry an RLS predicate of
 *  `user_id = app_user()` and the routes that touch them never take a user id
 *  as input; it is always the caller's own (`server/drizzle/0029`).
 *
 *  **No personal data leaves in a payload.** A push travels through Google's
 *  and Apple's infrastructure and sits on a lock screen, so the payload carries
 *  a fixed, category-level sentence and an opaque notification id — never the
 *  event's own title or message, which can name a customer, a plate or an
 *  amount. The app opens the inbox row by id once the user is signed in.
 */
import { z } from 'zod'
import { notificationCategory, notificationCreate } from './notification'

export const devicePlatform = z.enum(['ios', 'android'])
export type DevicePlatform = z.infer<typeof devicePlatform>

/** The two languages the payload template catalogue carries. */
export const deviceLocale = z.enum(['ar', 'en'])
export type DeviceLocale = z.infer<typeof deviceLocale>

/** `POST /devices/push-token`. The provider is derived from the platform
 *  (Android → FCM, iOS → APNs) rather than accepted, so a client cannot route
 *  an iOS token at the FCM adapter. */
export const deviceTokenRegister = z.object({
  platform: devicePlatform,
  /** FCM registration tokens run to ~160 chars and APNs device tokens are 64
   *  hex chars; 4096 is a ceiling, not an expectation. */
  token: z.string().trim().min(8).max(4096),
  locale: deviceLocale.default('ar'),
})
export type DeviceTokenRegister = z.infer<typeof deviceTokenRegister>

/** `DELETE /devices/push-token` — by value, because the client knows its own
 *  token and never learns the row id. */
export const deviceTokenUnregister = z.object({
  token: z.string().trim().min(8).max(4096),
})
export type DeviceTokenUnregister = z.infer<typeof deviceTokenUnregister>

/** The row as the caller sees it. The token itself is never echoed back: the
 *  device already has it, and a response body is one more place for it to be
 *  logged. */
export const deviceTokenRow = z.object({
  id: z.string(),
  platform: devicePlatform,
  provider: z.enum(['fcm', 'apns']),
  locale: deviceLocale,
  lastSeenAt: z.string(),
})
export type DeviceTokenRow = z.infer<typeof deviceTokenRow>

/** `PUT /notification-preferences/:category`. A category with no row pushes —
 *  registering a device after the OS permission prompt is the opt-in. */
export const notificationPreferenceUpsert = z.object({
  push: z.boolean(),
})
export type NotificationPreferenceUpsert = z.infer<typeof notificationPreferenceUpsert>

export const notificationPreferenceRow = z.object({
  category: notificationCategory,
  push: z.boolean(),
})
export type NotificationPreferenceRow = z.infer<typeof notificationPreferenceRow>

/** `POST /notifications/events` — the system entry point. The same body as a
 *  notification plus an optional explicit recipient list; without one, the
 *  recipients are the staff who can see the row in the inbox. */
export const notificationEventCreate = notificationCreate.omit({ read: true }).extend({
  recipientUserIds: z.array(z.string().min(1).max(26)).max(500).optional(),
})
export type NotificationEventCreate = z.infer<typeof notificationEventCreate>
