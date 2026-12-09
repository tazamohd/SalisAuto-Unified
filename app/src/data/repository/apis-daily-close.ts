/** Workshop Flow · finance — the branch's end-of-day cash-up client.
 *
 *  Live only, like `financeReports`: the expected totals are the server's sum
 *  of the day's payments (`GET /daily-close`), and a fixture that invented
 *  one would be the fabrication these seams refuse. `dailyCloseApi` is null
 *  without `VITE_API_URL`, and the screen names the gap instead.
 *
 *  Imported directly (`@/data/repository/apis-daily-close`) rather than
 *  through `repository.ts`, so the shared barrel is not touched. */
import type { DailyCloseBody, DailyCloseView } from '@contract'
import { request } from './http'
import { API_URL } from './active'

export type { DailyCloseBody, DailyCloseView, DailyCloseRow, DailyCloseExpected } from '@contract'

export interface DailyCloseApi {
  /** The day's live expected totals and the record, if any. Omit `date` for
   *  today in the organization's time zone. */
  get(date?: string): Promise<DailyCloseView>
  /** Saves a provisional count (`open`) or closes the day (`close`). The key
   *  is the caller's, minted once per attempt, so a retry is a replay. */
  save(body: DailyCloseBody, idempotencyKey: string): Promise<DailyCloseView>
}

export function createDailyCloseApi(base: string): DailyCloseApi {
  const root = `${base.replace(/\/$/, '')}/daily-close`
  return {
    async get(date) {
      return request<DailyCloseView>(date ? `${root}?date=${encodeURIComponent(date)}` : root)
    },
    async save(body, idempotencyKey) {
      return request<DailyCloseView>(root, { method: 'POST', body: JSON.stringify(body), idempotencyKey })
    },
  }
}

export const dailyCloseApi: DailyCloseApi | null = API_URL ? createDailyCloseApi(API_URL) : null

/** React Query key for one business day. */
export const dailyCloseKey = (date: string) => ['daily-close', date] as const

/** The prefix of every day's key. A write that adds a `payments` row (an
 *  invoice payment, a receipt) moves the day's per-tender totals, so it drops
 *  every cached day under this prefix: the Invoices screen's «Collected today»
 *  tile and the Daily Close screen both read from it. */
export const dailyCloseRoot = ['daily-close'] as const
