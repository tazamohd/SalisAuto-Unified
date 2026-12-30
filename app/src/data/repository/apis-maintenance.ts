import { type EntityMeta } from './types'
import { request } from './http'
import { API_URL } from './active'

/** `GET /vehicles/:id/maintenance` and the actions on a schedule (MM-03). The
 *  next-due figures are computed by the server from the vehicle's last service
 *  and odometer (`maintenanceNextDue` in `@salis/contract`); the client never
 *  derives a due date of its own. */
export type MaintenanceStatus = 'unknown' | 'ok' | 'due_soon' | 'due' | 'overdue'

/** Mirrors `MaintenanceScheduleRow` in `@salis/contract`, transcribed because
 *  the app's repository layer does not import the contract. */
export interface MaintenanceScheduleRow extends EntityMeta {
  _id: string
  vehicleId: string
  templateId: string
  templateName: string
  intervalKm: number | null
  intervalDays: number | null
  lastServiceKm: number | null
  lastServiceAt: string | null
  snoozedUntil: string | null
  currentKm: number | null
  dueKm: number | null
  dueDate: string | null
  kmRemaining: number | null
  daysRemaining: number | null
  status: MaintenanceStatus
  basis: 'km' | 'date' | null
  snoozed: boolean
}

export interface VehicleMaintenance {
  vehicleId: string
  vehicleType: string | null
  today: string
  rows: MaintenanceScheduleRow[]
}

export interface MaintenanceApi {
  forVehicle(vehicleId: string): Promise<VehicleMaintenance>
  snooze(scheduleId: string, until: string): Promise<MaintenanceScheduleRow>
  unsnooze(scheduleId: string): Promise<MaintenanceScheduleRow>
}

export function createMaintenanceApi(baseUrl: string): MaintenanceApi {
  const root = baseUrl.replace(/\/$/, '')
  const post = <T>(path: string, body?: unknown) =>
    request<T>(`${root}${path}`, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
  return {
    forVehicle: (vehicleId) => request<VehicleMaintenance>(`${root}/vehicles/${encodeURIComponent(vehicleId)}/maintenance`),
    snooze: (scheduleId, until) => post(`/maintenance-schedules/${encodeURIComponent(scheduleId)}/snooze`, { until }),
    unsnooze: (scheduleId) => post(`/maintenance-schedules/${encodeURIComponent(scheduleId)}/unsnooze`),
  }
}

export const maintenanceApi: MaintenanceApi | null = API_URL ? /* @__PURE__ */ createMaintenanceApi(API_URL) : null
