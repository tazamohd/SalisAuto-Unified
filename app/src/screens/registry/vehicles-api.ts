import { API_URL } from '@/data/repository'
import { request } from '@/data/repository/http'

/** The tenant-wide read of `GET /service-reminders` that the vehicle list
 *  needs: the count of reminders now due, and each reminder's vehicle, so a
 *  row can say what its next service is.
 *
 *  The delivery desk reads the same route for one vehicle
 *  (`screens/workshop/delivery-api.ts`); this is the same route without the
 *  `vehicleId`, which the server answers with every reminder up to its row
 *  limit, `due` ones first.
 *
 *  Reading the route is also when the server observes a passed date — it runs
 *  the date half of the reminder rule before it reads (there is no scheduler),
 *  so what it returns as due is due. That is the server's documented
 *  behaviour for any reader of the list, not something this screen adds.
 *
 *  Live-only, as `documentExpiryApi` is: the fixture build has no reminders
 *  route, so on a fixture build this is `null` and the screen draws neither
 *  the figure nor the column, rather than an invented "none due". */

/** One reminder, as much of it as the vehicle list reads. */
export interface VehicleReminderRow {
  vehicleId: string
  serviceType: string
  dueKm: number | null
  dueDate: string | null
  /** `pending`, `due`, `sent`, `done` or `dismissed`. */
  status: string
}

interface VehicleReminderList {
  summary: { total: number; pending: number; due: number; sent: number; done: number; dismissed: number }
  /** The server's row ceiling; `rows` holding this many may not be all of them. */
  limit: number
  rows: VehicleReminderRow[]
}

interface VehicleReminderApi {
  list(): Promise<VehicleReminderList>
}

function createVehicleReminderApi(baseUrl: string): VehicleReminderApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<VehicleReminderList>(`${root}/service-reminders`)
    },
  }
}

export const vehicleReminderApi: VehicleReminderApi | null = API_URL ? createVehicleReminderApi(API_URL) : null

/** The tenant-wide read of `GET /vehicle-presence`: how many of the vehicles
 *  are in the workshop now.
 *
 *  The count is the server's, taken from the open job cards rather than from
 *  the register's own status flag — a vehicle is in the workshop while one of
 *  its cards is open, and nothing in the job card's life maintains that flag.
 *
 *  Live-only, as the other reads here are: a fixture build has no such route,
 *  so the screen draws neither the figure nor the tile rather than an
 *  invented zero. */
export interface VehiclePresence {
  /** The moment the figures were taken. */
  asOf: string
  /** Every vehicle in the caller's scope. */
  totalVehicles: number
  /** The vehicles with an open job card. */
  inWorkshop: number
  vehicles: {
    vehicleId: string
    plate: string
    makeModel: string
    jobCode: string
    jobStatus: string
    customerName: string
  }[]
}

interface VehiclePresenceApi {
  read(): Promise<VehiclePresence>
}

function createVehiclePresenceApi(baseUrl: string): VehiclePresenceApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async read() {
      return request<VehiclePresence>(`${root}/vehicle-presence`)
    },
  }
}

export const vehiclePresenceApi: VehiclePresenceApi | null = API_URL ? createVehiclePresenceApi(API_URL) : null
