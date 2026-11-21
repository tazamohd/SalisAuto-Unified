/* The Fleet Partner portal's data seam. No server route serves the fleet
 * company's own surface yet, so live mode answers "not served" and the screens
 * say so in place; demo mode runs over the fixtures below, in one module-wide
 * store like the Control Room's, every write handing back its Undo. */
import { API_URL } from './active'
import { seedFleetPartner, type FltSeed } from './fixtures-fleet-partner'
import type {
  FltApprovals,
  FltBilling,
  FltHome,
  FltInviteDraft,
  FltRequestDraft,
  FltRequestOptions,
  FltTeam,
  FltUndoable,
  FltVehicleDraft,
  FltVehicleRow,
  FltVehicles,
} from './rows-fleet-partner'
import { RepositoryError } from './types'

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

/** A line id the user has acted on. Undo clears it. */
type Marks = Record<string, boolean>

interface Store {
  seed: FltSeed
  marks: Marks
  suggestionDone: boolean
  addedVehicles: FltVehicleRow[]
  sentRequests: number
}

let store: Store | null = null

function current(): Store {
  if (!store) store = { seed: seedFleetPartner(), marks: {}, suggestionDone: false, addedVehicles: [], sentRequests: 0 }
  return store
}

/** Test seam: a fresh store, so one test's acts never leak into the next. */
export function resetFleetPartnerDemo(): void {
  store = null
}

const notServed = (what: string) =>
  new RepositoryError('unsupported', `The server does not serve ${what} to the fleet portal yet.`, { status: 501 })

export interface FleetPartnerApi {
  readonly mode: 'demo' | 'live'
  home(): Promise<FltHome>
  vehicles(): Promise<FltVehicles>
  requestOptions(): Promise<FltRequestOptions>
  approvals(): Promise<FltApprovals>
  billing(): Promise<FltBilling>
  team(): Promise<FltTeam>
  /** The one action on a line; `id` is the line's own id. */
  act(id: string): Promise<FltUndoable>
  bookDueMaintenance(): Promise<FltUndoable>
  addVehicle(draft: FltVehicleDraft): Promise<FltUndoable>
  sendRequest(draft: FltRequestDraft): Promise<FltUndoable & { workshopId: string; vehicles: number }>
  invite(draft: FltInviteDraft): Promise<FltUndoable>
}

function undoMark(id: string): FltUndoable {
  return {
    async undo() {
      delete current().marks[id]
    },
  }
}

function createDemoApi(): FleetPartnerApi {
  const marksOf = () => ({ ...current().marks })
  const vehicleRows = () => [...current().seed.vehicles, ...current().addedVehicles]

  const home = async (): Promise<FltHome> => {
    const { seed, marks, suggestionDone } = current()
    const open = (id: string) => !marks[id]
    const pending = seed.approvals.filter((a) => a.bucket === 'pending' && open(a.id)).length
    return clone({
      manager: seed.manager,
      company: seed.company,
      vehiclesTotal: seed.vehiclesTotal + current().addedVehicles.length,
      workshopsTotal: seed.workshopsTotal,
      counts: {
        inWorkshops: seed.vehicles.filter((v) => v.filter === 'ws').length,
        awaitingApproval: pending,
        maintenanceDue: seed.maintenanceDue,
        documentsExpiring: seed.documentsExpiring,
      },
      lines: seed.homeLines,
      vehicles: seed.vehicles.map((v) => ({ id: v.id, model: v.model, plate: v.plate })),
      workshops: seed.workshops,
      budget: seed.budget,
      suggestion: { vehicles: seed.suggestionVehicles, done: suggestionDone },
      outcomes: marksOf(),
    })
  }

  const vehicles = async (): Promise<FltVehicles> => {
    const { seed } = current()
    const rows = vehicleRows()
    return clone({
      rows,
      counts: {
        all: rows.length === seed.vehicles.length ? seed.vehiclesTotal : seed.vehiclesTotal + current().addedVehicles.length,
        inWorkshops: rows.filter((v) => v.filter === 'ws').length,
        documentsExpiring: seed.documentsExpiring,
      },
      stats: seed.stats,
      outcomes: marksOf(),
    })
  }

  const requestOptions = async (): Promise<FltRequestOptions> => {
    const { seed } = current()
    const byId = (id: string) => seed.vehicles.find((v) => v.id === id)
    const pick = (id: string, caption: 'camry_due' | 'yaris_inspection' | 'hilux_km') => {
      const v = byId(id)
      if (!v) throw new RepositoryError('not_found', `Vehicle ${id} was not found.`, { status: 404 })
      return { id: v.id, model: v.model, plate: v.plate, caption }
    }
    return clone({
      vehicles: [pick('v-camry', 'camry_due'), pick('v-yaris', 'yaris_inspection'), pick('v-hilux', 'hilux_km')],
      workshops: seed.workshops.filter((w) => w.id !== 'ws-nukhba'),
    })
  }

  const approvals = async (): Promise<FltApprovals> => {
    const { seed, marks } = current()
    const pending = seed.approvals.filter((a) => a.bucket === 'pending' && !marks[a.id]).length
    const decided = seed.approvals.filter((a) => a.bucket === 'pending' && marks[a.id]).length
    return clone({
      rows: seed.approvals,
      vehicles: seed.vehicles.map((v) => ({ id: v.id, model: v.model, plate: v.plate })),
      workshops: seed.workshops,
      counts: { pending, approvedThisMonth: seed.approvedThisMonth + decided },
      limits: seed.limits,
      outcomes: marksOf(),
    })
  }

  const billing = async (): Promise<FltBilling> => {
    const { seed } = current()
    return clone({
      statements: seed.statements,
      contracts: seed.contracts,
      costCenters: seed.costCenters,
      workshops: seed.workshops,
      month: seed.month,
      outcomes: marksOf(),
    })
  }

  const team = async (): Promise<FltTeam> => {
    const { seed } = current()
    return clone({ members: seed.team, drivers: seed.drivers, workshops: seed.linkedWorkshops, workshopNames: seed.workshops, outcomes: marksOf() })
  }

  const act = async (id: string): Promise<FltUndoable> => {
    const { marks } = current()
    if (marks[id]) throw new RepositoryError('conflict', 'This has already been done.', { status: 409 })
    marks[id] = true
    return undoMark(id)
  }

  const bookDueMaintenance = async (): Promise<FltUndoable> => {
    const state = current()
    if (state.suggestionDone) throw new RepositoryError('conflict', 'These vehicles are already booked.', { status: 409 })
    state.suggestionDone = true
    return {
      async undo() {
        current().suggestionDone = false
      },
    }
  }

  const addVehicle = async (draft: FltVehicleDraft): Promise<FltUndoable> => {
    const plate = draft.plate.trim()
    if (!plate) throw new RepositoryError('validation_failed', 'A vehicle needs a plate.', { field: 'plate', status: 422 })
    const km = Number.parseInt(draft.odometer.replace(/[^\d]/g, ''), 10)
    const row: FltVehicleRow = {
      id: `v-added-${current().addedVehicles.length + 1}`,
      model: 'camry',
      year: 2023,
      plate,
      odometerKm: Number.isFinite(km) ? km : 0,
      caption: 'added',
      chip: null,
      tone: 'neutral',
      filter: null,
      action: null,
      outcome: null,
      driver: draft.driver.trim() ? { name: draft.driver.trim(), nameAr: draft.driver.trim() } : null,
    }
    current().addedVehicles.push(row)
    return {
      async undo() {
        const list = current().addedVehicles
        const i = list.findIndex((v) => v.id === row.id)
        if (i >= 0) list.splice(i, 1)
      },
    }
  }

  const sendRequest = async (draft: FltRequestDraft) => {
    if (!draft.vehicleIds.length) throw new RepositoryError('validation_failed', 'Pick at least one vehicle.', { field: 'vehicles', status: 422 })
    current().sentRequests += 1
    return {
      workshopId: draft.workshopId,
      vehicles: draft.vehicleIds.length,
      async undo() {
        current().sentRequests -= 1
      },
    }
  }

  const invite = async (draft: FltInviteDraft): Promise<FltUndoable> => {
    if (!draft.mobile.trim()) throw new RepositoryError('validation_failed', 'A mobile number is needed.', { field: 'mobile', status: 422 })
    return { async undo() {} }
  }

  return { mode: 'demo', home, vehicles, requestOptions, approvals, billing, team, act, bookDueMaintenance, addVehicle, sendRequest, invite }
}

function createLiveApi(): FleetPartnerApi {
  const fail = async (what: string): Promise<never> => {
    throw notServed(what)
  }
  return {
    mode: 'live',
    home: () => fail('the fleet home'),
    vehicles: () => fail('vehicles and drivers'),
    requestOptions: () => fail('service requests'),
    approvals: () => fail('approvals'),
    billing: () => fail('invoices and contracts'),
    team: () => fail('the team and limits'),
    act: () => fail('fleet actions'),
    bookDueMaintenance: () => fail('bulk booking'),
    addVehicle: () => fail('vehicle creation'),
    sendRequest: () => fail('service requests'),
    invite: () => fail('invitations'),
  }
}

export const fleetPartnerApi: FleetPartnerApi = API_URL ? createLiveApi() : createDemoApi()
