/** Shared vehicle service history (Brief 4) — the client half of
 *  `server/src/routes/public-vehicle-history.ts`.
 *
 *  Only the public read lives here: the page a buyer opens from the link an
 *  owner forwarded. The token in the URL is its whole credential, so the call
 *  is made `anonymous` — no bearer token and no cookies travel with it, even
 *  when a staff member happens to be signed in on the same browser.
 *
 *  There is no fixture fallback. Whether a token is live, expired or revoked,
 *  and what the owner chose to include, is known only to the server; a page
 *  that rendered a history from fixtures would be vouching for a car nobody
 *  serviced. Without an API the page says so. */
import type {
  VehicleHistoryGarage,
  VehicleHistoryPriceEntry,
  VehicleHistoryPublicView,
  VehicleHistoryRecord,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type { VehicleHistoryGarage, VehicleHistoryPriceEntry, VehicleHistoryPublicView, VehicleHistoryRecord }

export interface SharedVehicleHistoryApi {
  /** `GET /public/vehicle-history/:token`. Rejects with a `RepositoryError`
   *  whose `status` is 404 for an unknown, expired or revoked token (the server
   *  does not say which) and 429 when this address has read too often. */
  read(token: string): Promise<VehicleHistoryPublicView>
}

export function createSharedVehicleHistoryApi(baseUrl: string): SharedVehicleHistoryApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    read: (token) =>
      request<VehicleHistoryPublicView>(`${root}/public/vehicle-history/${encodeURIComponent(token)}`, {
        anonymous: true,
      }),
  }
}

export const sharedVehicleHistoryApi: SharedVehicleHistoryApi | null = API_URL
  ? /* @__PURE__ */ createSharedVehicleHistoryApi(API_URL)
  : null
