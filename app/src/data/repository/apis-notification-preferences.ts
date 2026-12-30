/** Notification preferences and push devices — the client half of
 *  `GET|PUT /notification-preferences` and `GET /devices/push-tokens`
 *  (`server/src/routes/push.ts`).
 *
 *  Live only. A fixture that listed devices or remembered a switch would be a
 *  claim about the user's phone that nothing backs, so with no API configured
 *  `notificationPreferencesApi` is null and the screen says so.
 *
 *  Imported directly by its screen rather than through `../repository`, which
 *  the entry chunk pulls in whole. */
import { API_URL } from './active'
import { request } from './http'

/** The app does not depend on `@salis/contract`; these mirror
 *  `entities/push.ts` and `entities/notification.ts`. */
export type NotificationCategory = 'job' | 'appointment' | 'invoice' | 'stock' | 'system'
export interface NotificationPreferenceRow {
  category: NotificationCategory
  push: boolean
}
export interface DeviceTokenRow {
  id: string
  platform: 'ios' | 'android'
  provider: 'fcm' | 'apns'
  locale: 'ar' | 'en'
  lastSeenAt: string
}

export interface NotificationPreferencesApi {
  /** Every category, with the default (push on) already filled in. */
  list(): Promise<{ rows: NotificationPreferenceRow[] }>
  setPush(category: NotificationCategory, push: boolean): Promise<void>
  devices(): Promise<{ rows: DeviceTokenRow[] }>
}

export function createNotificationPreferencesApi(baseUrl: string): NotificationPreferencesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    list: () => request<{ rows: NotificationPreferenceRow[] }>(`${root}/notification-preferences`),
    async setPush(category, push) {
      await request<unknown>(`${root}/notification-preferences/${encodeURIComponent(category)}`, {
        method: 'PUT',
        body: JSON.stringify({ push }),
      })
    },
    devices: () => request<{ rows: DeviceTokenRow[] }>(`${root}/devices/push-tokens`),
  }
}

export const notificationPreferencesApi: NotificationPreferencesApi | null = API_URL
  ? /* @__PURE__ */ createNotificationPreferencesApi(API_URL)
  : null
