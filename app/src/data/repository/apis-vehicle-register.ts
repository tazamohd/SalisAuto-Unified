/** BOARD-013: the staff vehicle list. Imported directly by the lazy screen that
 *  needs it, not through `repository.ts`, so it stays out of the entry chunk.
 *  Live only: the demo build has no visits, reminders or papers to read these
 *  facts from, and invents none. */
import type { VehicleRegisterFacts, VehicleRegisterFigures, VehicleRegisterView } from '@contract'
import { apiUrl, request } from './http'
import { API_URL } from './active'
import type { PageMeta } from './types'
import type { VehicleRow } from './rows'

/** A vehicle as the list shows it. `facts` is missing on a demo row. */
export type RegisterVehicle = VehicleRow & { facts?: VehicleRegisterFacts }

export interface VehicleRegisterApi {
  list(query: { page: number; pageSize: number; q?: string; view: VehicleRegisterView }): Promise<{
    rows: RegisterVehicle[]
    page: PageMeta
  }>
  figures(): Promise<VehicleRegisterFigures>
}

export function createVehicleRegisterApi(baseUrl: string): VehicleRegisterApi {
  const root = `${baseUrl.replace(/\/$/, '')}/vehicle-register`
  return {
    async list({ page, pageSize, q, view }) {
      const url = apiUrl(root)
      url.searchParams.set('page', String(page))
      url.searchParams.set('pageSize', String(pageSize))
      url.searchParams.set('view', view)
      if (q) url.searchParams.set('q', q)
      return request(url.toString())
    },
    async figures() {
      return request<VehicleRegisterFigures>(`${root}/figures`)
    },
  }
}

export const vehicleRegisterApi: VehicleRegisterApi | null = API_URL ? /* @__PURE__ */ createVehicleRegisterApi(API_URL) : null
