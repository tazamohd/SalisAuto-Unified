import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'

/** The Vehicles board's live-only reads (workshop-flow port): the next service
 *  per row and the «Service due» figure from `GET /service-reminders`, and the
 *  papers-expiring figure and tag from `GET /document-expiries`.
 *
 *  Both APIs are stubbed at their seams with the server's own response shapes;
 *  the register itself is the mocked repository, as in `crm-vehicles`. What is
 *  under test is the screen's reading of them — which reminder counts as next,
 *  which alerts fall inside the 30-day window, and that a driver's alert is not
 *  a vehicle's. */

const DAY = 86_400_000
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10)

const h = vi.hoisted(() => ({
  vehicles: [] as Record<string, unknown>[],
  reminders: [] as Record<string, unknown>[],
  alerts: [] as Record<string, unknown>[],
  due: 0,
  inWorkshop: 0,
}))

vi.mock('@/screens/registry/vehicles-api', () => ({
  vehicleReminderApi: {
    async list() {
      return {
        summary: { total: h.reminders.length, pending: 0, due: h.due, sent: 0, done: 0, dismissed: 0 },
        limit: 200,
        rows: h.reminders,
      }
    },
  },
  vehiclePresenceApi: {
    async read() {
      return { asOf: new Date().toISOString(), totalVehicles: h.vehicles.length, inWorkshop: h.inWorkshop, vehicles: [] }
    },
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      let rows = key === 'vehicles' ? h.vehicles.slice() : []
      for (const [field, value] of Object.entries((query.filter ?? {}) as Record<string, unknown>)) {
        rows = rows.filter((r) => r[field] === value)
      }
      return { rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } }
    },
    async get() {
      throw new actual.RepositoryError('not_found', 'No record.')
    },
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    documentExpiryApi: {
      async listAlerts() {
        return { leadTimes: [60, 30, 7], rows: h.alerts, truncated: false, bySeverity: { info: 0, warning: 0, critical: 0 } }
      },
    },
  }
})

/* A static named import, not the dynamic form this used to use: the registry's
 * component-test detector credits only the named-import form, and vi.mock is
 * hoisted above it, so the repository seam above is in place before the screen
 * module is evaluated. */
import { Vehicles } from '@/screens/registry/Vehicles'

const vehicle = (n: number, plate: string, status = 'active') => ({
  _id: `V${n}`,
  _version: 1,
  plate,
  make: `Make ${n}`,
  owner: `Owner ${n}`,
  mileage: '10,000 km',
  mileageKm: 10000,
  last: '',
  status,
  customerId: null,
  vin: null,
})

const alert = (subjectId: string, subjectKind: 'vehicle' | 'driver', days: number) => ({
  _id: `A-${subjectId}-${days}`,
  _version: 1,
  subjectId,
  subjectKind,
  kind: subjectKind === 'vehicle' ? 'periodic_inspection' : 'driving_licence',
  subjectLabel: subjectId,
  documentId: `D-${subjectId}`,
  expiryDate: isoIn(days),
  thresholdDays: 30,
  daysLeftAtFire: days,
  severity: 'warning',
  notificationId: null,
  acknowledgedAt: null,
})

beforeEach(() => {
  h.vehicles = [vehicle(1, 'RUH 1001', 'service'), vehicle(2, 'RUH 1002'), vehicle(3, 'RUH 1003')]
  h.reminders = [
    // V1: a due reminder and a later pending one — the due one is next.
    { vehicleId: 'V1', serviceType: 'Oil change', dueKm: 55000, dueDate: null, status: 'due' },
    { vehicleId: 'V1', serviceType: 'Brake fluid', dueKm: 90000, dueDate: null, status: 'pending' },
    // V2: only a pending one, so it is next but not due.
    { vehicleId: 'V2', serviceType: 'Oil change', dueKm: 70000, dueDate: null, status: 'pending' },
    // V3: only a finished one, so there is no next service.
    { vehicleId: 'V3', serviceType: 'Oil change', dueKm: 20000, dueDate: null, status: 'done' },
  ]
  h.due = 7
  /* Deliberately not the one vehicle whose stored status says `service`: the
   * tile is the server's count of open job cards, not the register's flag. */
  h.inWorkshop = 2
  h.alerts = [
    alert('V1', 'vehicle', 12), // inside the window
    alert('V2', 'vehicle', 45), // outside it
    alert('V3', 'driver', 3), // a driver's paper, not the car's
  ]
})

function rowOf(plate: string) {
  const row = screen.getByText(plate).closest('tr')
  if (!row) throw new Error(`no row for ${plate}`)
  return within(row)
}

describe('Vehicles board — live signals', () => {
  it('shows the due reminder as next service and tags the row', async () => {
    renderWithProviders(<Vehicles />, { role: 'owner', route: '/vehicles' })
    await screen.findByText('55,000 km')

    expect(screen.getByRole('columnheader', { name: /Next service/ })).toBeInTheDocument()
    expect(rowOf('RUH 1001').getByText('Service due')).toBeInTheDocument()
    expect(rowOf('RUH 1001').queryByText('90,000 km')).toBeNull()

    // Pending: shown as next, but not tagged as due.
    expect(rowOf('RUH 1002').getByText('70,000 km')).toBeInTheDocument()
    expect(rowOf('RUH 1002').queryByText('Service due')).toBeNull()

    // Only a finished reminder: no next service.
    expect(rowOf('RUH 1003').queryByText('20,000 km')).toBeNull()
  })

  it('tags only the vehicle whose paper ends inside 30 days', async () => {
    renderWithProviders(<Vehicles />, { role: 'owner', route: '/vehicles' })
    await screen.findByText('Docs expiring')

    expect(rowOf('RUH 1001').getByText('Docs expiring')).toBeInTheDocument()
    expect(rowOf('RUH 1002').queryByText('Docs expiring')).toBeNull()
    expect(rowOf('RUH 1003').queryByText('Docs expiring')).toBeNull()
  })

  it('fills the figures from the server’s counts, not the page', async () => {
    renderWithProviders(<Vehicles />, { role: 'owner', route: '/vehicles' })

    const due = await screen.findByRole('group', { name: 'Service due' })
    expect(await within(due).findByText('7')).toBeInTheDocument()
    const docs = screen.getByRole('group', { name: 'Docs expiring within 30 days' })
    expect(await within(docs).findByText('1')).toBeInTheDocument()
    const inWorkshop = screen.getByRole('group', { name: 'In the workshop now' })
    expect(await within(inWorkshop).findByText('2')).toBeInTheDocument()
    /* The register's own status field says one vehicle is «service», while
     * the tile is the server's count of vehicles with an open job card — two
     * different numbers, so the tile is not called «In Service» and does not
     * read the chip's count. */
    expect(screen.queryByRole('group', { name: 'In Service' })).toBeNull()
    expect(within(inWorkshop).getByText('Vehicles with an open job card')).toBeInTheDocument()
    expect(await screen.findByRole('radio', { name: 'All (3)' })).toBeInTheDocument()
  })

  it('shows the same vehicles-in-the-workshop count on the phone', async () => {
    setViewportWidth(390)
    renderWithProviders(<Vehicles />, { role: 'owner', route: '/vehicles' })

    /* The phone board has no figure strip: the count rides under the total,
     * with the same figure the wide board's tile shows. */
    const row = (await screen.findByText('In the workshop now')).closest('div')
    expect(row).not.toBeNull()
    expect(await within(row as HTMLElement).findByText('2')).toBeInTheDocument()
  })
})
