import type { ComponentType } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import type { RoleId } from '@/data/types'
import { repository } from '@/data/repository'
import { arabic, renderWithProviders } from '../helpers/render'
import { CustomerPortal } from '@/screens/portals/CustomerPortal'
import { CustomerPortalBooking } from '@/screens/portals/CustomerPortalBooking'
import { CustomerPortalVehicles } from '@/screens/portals/CustomerPortalVehicles'
import { ClientPortalAppointments } from '@/screens/portals/client/ClientPortalAppointments'
import { ClientPortalApprovals } from '@/screens/portals/client/ClientPortalApprovals'
import { ClientPortalDashboard } from '@/screens/portals/client/ClientPortalDashboard'
import { ClientPortalInvoices } from '@/screens/portals/client/ClientPortalInvoices'
import { ClientPortalLiveTracking } from '@/screens/portals/client/ClientPortalLiveTracking'
import { ClientPortalServiceHistory } from '@/screens/portals/client/ClientPortalServiceHistory'
import { ClientPortalStatement } from '@/screens/portals/client/ClientPortalStatement'
import { ClientPortalVehicles } from '@/screens/portals/client/ClientPortalVehicles'
import { CustomerAppAppointments, CustomerAppHome } from '@/screens/customer-app/CustomerApp'
import { CustomerAppGarage } from '@/screens/customer-app/CustomerAppGarage'
import { CustomerAppOrders } from '@/screens/customer-app/CustomerAppOrders'
import { CustomerAppPayments } from '@/screens/customer-app/CustomerAppPayments'
import { CustomerAppServiceTracking } from '@/screens/customer-app/CustomerAppServiceTracking'
import { CustomerAppVehicles } from '@/screens/customer-app/CustomerAppVehicles'

/** RT4: staff hold the portal module, and their scope is a branch or the whole
 *  tenant, so the customer's screens showed them every customer's records
 *  under "My vehicles". They are told whose portal it is, and nothing is read. */

const SCREENS: Record<string, ComponentType> = {
  CustomerPortal,
  CustomerPortalBooking,
  CustomerPortalVehicles,
  ClientPortalAppointments,
  ClientPortalApprovals,
  ClientPortalDashboard,
  ClientPortalInvoices,
  ClientPortalLiveTracking,
  ClientPortalServiceHistory,
  ClientPortalStatement,
  ClientPortalVehicles,
  CustomerAppHome,
  CustomerAppAppointments,
  CustomerAppGarage,
  CustomerAppOrders,
  CustomerAppPayments,
  CustomerAppServiceTracking,
  CustomerAppVehicles,
}
const NOTICE = 'This is the customer’s own portal'

type Reads = { list?: (...args: never[]) => unknown; get?: (...args: never[]) => unknown }
let reads: string[] = []

beforeEach(() => {
  reads = []
  for (const [name, collection] of Object.entries(repository as unknown as Record<string, Reads>)) {
    for (const method of ['list', 'get'] as const) {
      const original = collection?.[method]
      if (typeof original !== 'function') continue
      vi.spyOn(collection as Required<Reads>, method).mockImplementation((...args: never[]) => {
        reads.push(`${name}.${method}`)
        return original.apply(collection, args)
      })
    }
  }
  vi.stubGlobal('fetch', (url: unknown) => {
    reads.push(`fetch ${String(url)}`)
    return Promise.reject(new Error('no network in this test'))
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the customer’s own portal', () => {
  it.each(Object.keys(SCREENS))('%s reads nothing for staff and says whose portal it is', async (name) => {
    const Screen = SCREENS[name]!
    for (const role of ['owner', 'advisor', 'callcenter'] satisfies RoleId[]) {
      renderWithProviders(<Screen />, { role })
      expect(await screen.findByText(NOTICE), role).toBeInTheDocument()
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(reads, role).toEqual([])
      cleanup()
    }
  })

  it.each(Object.keys(SCREENS))('%s still loads for the customer', async (name) => {
    const Screen = SCREENS[name]!
    renderWithProviders(<Screen />, { role: 'customer' })
    await waitFor(() => expect(reads.length).toBeGreaterThan(0))
    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('says it in Arabic', async () => {
    renderWithProviders(<CustomerPortal />, { role: 'owner', language: 'ar' })
    expect(arabic(NOTICE)).not.toBe(NOTICE)
    expect(await screen.findByText(arabic(NOTICE))).toBeInTheDocument()
  })
})
