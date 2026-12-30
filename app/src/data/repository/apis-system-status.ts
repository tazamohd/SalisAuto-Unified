/** `GET /system/status` — the client half of `server/src/routes/system-status.ts`.
 *
 *  Live only: a status board that answered from a fixture would be the claim
 *  it exists to check. With no API configured `systemStatusApi` is null.
 *
 *  Imported directly by its screen rather than through `../repository`. */
import { API_URL } from './active'
import { request } from './http'

/** Mirrors `packages/contract/src/entities/system-status.ts`; the app does not
 *  depend on `@salis/contract`. */
export interface SystemStatus {
  checkedAt: string
  database: { ready: boolean }
  health: {
    sampledAt: string
    uptimePct: number | null
    queueDepth: number | null
    errorRatePct: number | null
    activeSessions: number | null
    notes: string | null
  } | null
  retention: {
    startedAt: string
    finishedAt: string | null
    trigger: string
    status: string
    classesFailed: number
  } | null
  backupDrill: { drilledAt: string; outcome: 'pass' | 'fail' } | null
  integrations: { total: number; healthy: number; failing: number; unchecked: number }
}

export interface SystemStatusApi {
  get(): Promise<SystemStatus>
}

export function createSystemStatusApi(baseUrl: string): SystemStatusApi {
  const root = baseUrl.replace(/\/$/, '')
  return { get: () => request<SystemStatus>(`${root}/system/status`) }
}

export const systemStatusApi: SystemStatusApi | null = API_URL ? /* @__PURE__ */ createSystemStatusApi(API_URL) : null
