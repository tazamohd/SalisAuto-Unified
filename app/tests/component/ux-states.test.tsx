import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ComponentType } from 'react'
import { renderScreen } from '../helpers/render'

/** The error and empty states added across existing data-backed screens
 *  (BLK-013 pack U).
 *
 *  Each screen here reads through `useCollection` / `usePagedCollection`. The
 *  mock below overrides only the collections a case names — every other read
 *  goes through to the real fixture repository — so a case reaches exactly one
 *  real condition: a read that failed (an alert whose Retry re-reads), or a
 *  read that answered with nothing (the empty state's title). A state that
 *  renders on no real condition would have nothing to assert here.
 */

type Override = {
  data?: unknown
  isLoading?: boolean
  isError?: boolean
  error?: { message: string; code?: string } | null
}

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  const fake = (o: Override, paged: boolean) => {
    const rows = (o.data ?? []) as unknown[]
    const failed = Boolean(o.isError)
    const loading = Boolean(o.isLoading)
    return {
      data: failed || loading ? undefined : paged ? { rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } } : rows,
      isLoading: loading,
      isPending: loading,
      isError: failed,
      error: failed ? (o.error ?? { message: 'The server could not be reached.', code: 'network' }) : null,
      refetch,
    }
  }
  return {
    ...actual,
    useCollection: (key: string, query?: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      return o ? fake(o, false) : (actual.useCollection as (...a: unknown[]) => unknown)(key, query, opts)
    },
    useWholeCollection: (key: string, query?: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      return o ? fake(o, false) : (actual.useWholeCollection as (...a: unknown[]) => unknown)(key, query, opts)
    },
    usePagedCollection: (key: string, query?: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      return o ? fake(o, true) : (actual.usePagedCollection as (...a: unknown[]) => unknown)(key, query, opts)
    },
  }
})

afterEach(() => {
  overrides.clear()
  refetch.mockClear()
})

const failing = (...keys: string[]) => {
  for (const key of keys) overrides.set(key, { isError: true, error: { message: `The ${key} read failed.`, code: 'internal' } })
}
const emptying = (...keys: string[]) => {
  for (const key of keys) overrides.set(key, { data: [] })
}

async function expectRetry(message: RegExp | string) {
  const alert = (await screen.findAllByRole('alert')).find((el) =>
    typeof message === 'string' ? el.textContent?.includes(message) : message.test(el.textContent ?? ''),
  )
  expect(alert, `an alert carrying ${String(message)}`).toBeDefined()
  fireEvent.click(within(alert!).getByRole('button', { name: /Retry/ }))
  await waitFor(() => expect(refetch).toHaveBeenCalled())
}

async function load<T>(path: string, name: string): Promise<ComponentType> {
  const mod = (await import(/* @vite-ignore */ path)) as Record<string, unknown>
  return mod[name] as ComponentType
}

describe('error states — a failed read is an alert with a working Retry', () => {
  it('Welcome page: failed figures read "—" and retry', async () => {
    failing('jobs')
    renderScreen(await load('@/screens/dashboard/WelcomePage', 'WelcomePage'), { role: 'owner' })
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
    await expectRetry('The jobs read failed.')
  })

  it('Vehicle History', async () => {
    failing('invoices')
    renderScreen(await load('@/screens/workshop/VehicleHistory', 'VehicleHistory'), { role: 'manager' })
    await expectRetry('The invoices read failed.')
  })

  it('Technician App Home: a failed read shows "—", never 0', async () => {
    failing('jobs')
    renderScreen(await load('@/screens/portals/technician/TechnicianAppHome', 'TechnicianAppHome'), { role: 'technician' })
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
    await expectRetry('The jobs read failed.')
  })

  it('Client Portal Dashboard', async () => {
    failing('invoices')
    renderScreen(await load('@/screens/portals/client/ClientPortalDashboard', 'ClientPortalDashboard'), { role: 'customer' })
    await expectRetry('The invoices read failed.')
  })

  it('Dashboard Widgets: no widget list over a failed read', async () => {
    failing('dashboardWidgets')
    renderScreen(await load('@/screens/admin/DashboardWidgets', 'DashboardWidgets'), { role: 'owner' })
    expect(screen.queryAllByRole('switch')).toHaveLength(0)
    await expectRetry('The dashboardWidgets read failed.')
  })

  it('Global Search: a failed source is not "no results"', async () => {
    failing('customers')
    renderScreen(await load('@/screens/admin/GlobalSearch', 'GlobalSearch'), { role: 'owner' })
    fireEvent.change(screen.getByLabelText('Global search'), { target: { value: 'Ahmed' } })
    await expectRetry('The customers read failed.')
  })

  it('Global Search: a forbidden source is a permission fact, not an error', async () => {
    overrides.set('invoices', { isError: true, error: { message: 'forbidden', code: 'forbidden' } })
    renderScreen(await load('@/screens/admin/GlobalSearch', 'GlobalSearch'), { role: 'owner' })
    fireEvent.change(screen.getByLabelText('Global search'), { target: { value: 'zzzz-no-such-thing' } })
    expect(await screen.findByText('No results found')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('Invoice Create: the customer picker', async () => {
    failing('customers')
    renderScreen(await load('@/screens/finance/InvoiceCreate', 'InvoiceCreate'), { role: 'accountant' })
    await expectRetry('The customers read failed.')
  })

  it('Invoice Preview: the line items', async () => {
    failing('invoiceLines')
    renderScreen(await load('@/screens/finance/InvoicePreview', 'InvoicePreview'), { role: 'accountant' })
    await expectRetry('The invoiceLines read failed.')
  })

  it('Workshop Signature: the invoice', async () => {
    failing('invoices')
    renderScreen(await load('@/screens/workshop/WorkshopSignature', 'WorkshopSignature'), {
      role: 'advisor',
      route: '/workshop-signature?id=A3F8B2C1',
    })
    await expectRetry('The invoices read failed.')
  })

  it('Workshop Delivery: the signature', async () => {
    failing('deliverySignoffs')
    renderScreen(await load('@/screens/workshop/WorkshopDelivery', 'WorkshopDelivery'), {
      role: 'advisor',
      route: '/workshop-delivery?id=A3F8B2C1',
    })
    await expectRetry('The deliverySignoffs read failed.')
  })

  it('Workshop Reports: technicians and jobs', async () => {
    failing('technicians')
    renderScreen(await load('@/screens/workshop/WorkshopReports', 'WorkshopReports'), { role: 'manager' })
    await expectRetry('The technicians read failed.')
  })
})

describe('empty states — a read that answered with nothing says so', () => {
  it('Welcome page', async () => {
    emptying('appointments', 'jobs', 'invoices')
    renderScreen(await load('@/screens/dashboard/WelcomePage', 'WelcomePage'), { role: 'owner' })
    expect(await screen.findByText('Nothing on the books yet')).toBeInTheDocument()
  })

  it('Vehicle History', async () => {
    emptying('jobs')
    renderScreen(await load('@/screens/workshop/VehicleHistory', 'VehicleHistory'), { role: 'manager' })
    expect(await screen.findByText('No service records yet')).toBeInTheDocument()
  })

  it('Appointment Calendar', async () => {
    emptying('appointments')
    renderScreen(await load('@/screens/workshop/AppointmentCalendar', 'AppointmentCalendar'), { role: 'advisor' })
    expect(await screen.findByText('No appointments booked yet')).toBeInTheDocument()
  })

  it('Financial Reports', async () => {
    emptying('chartOfAccounts', 'expenses', 'invoices')
    renderScreen(await load('@/screens/accounting/Reports', 'FinancialReports'), { role: 'accountant' })
    expect(await screen.findByText('Nothing to report on yet')).toBeInTheDocument()
  })

  it('Operational Reports', async () => {
    emptying('jobs', 'appointments')
    renderScreen(await load('@/screens/accounting/Reports', 'OperationalReports'), { role: 'manager' })
    expect(await screen.findByText('Nothing to report on yet')).toBeInTheDocument()
  })

  it('Services & prices', async () => {
    emptying('serviceCatalog')
    renderScreen(await load('@/screens/workshop/BookingServices', 'BookingServices'), { role: 'manager' })
    expect(await screen.findByText('No services yet')).toBeInTheDocument()
  })

  it('Customer Portal booking: no bookable services', async () => {
    /* The booking screen asks its own API, which reads the catalogue directly. */
    const { repository } = await import('@/data/repository')
    vi.spyOn(repository.serviceCatalog, 'list').mockResolvedValueOnce({
      rows: [],
      page: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
    })
    renderScreen(await load('@/screens/portals/CustomerPortalBooking', 'CustomerPortalBooking'), { role: 'customer' })
    expect(await screen.findByText('No services to book')).toBeInTheDocument()
  })

  it('Workshop Reports: no technicians', async () => {
    emptying('technicians')
    renderScreen(await load('@/screens/workshop/WorkshopReports', 'WorkshopReports'), { role: 'manager' })
    expect(await screen.findByText('No technicians on the roster')).toBeInTheDocument()
  })

  it('Purchase-agent inventory', async () => {
    emptying('parts')
    renderScreen(await load('@/screens/portals/purchase/PurchaseAgentInventory', 'PurchaseAgentInventory'), { role: 'procurement' })
    expect(await screen.findByText('No parts in stock records')).toBeInTheDocument()
  })

  it('Technician parts lookup: a search with no match', async () => {
    renderScreen(await load('@/screens/portals/technician/TechnicianAppLookup', 'TechnicianAppLookup'), { role: 'technician' })
    fireEvent.change(await screen.findByLabelText('Search by part number or name...'), { target: { value: 'zzzz' } })
    expect(await screen.findByText('No parts match this search')).toBeInTheDocument()
  })

  it('Client service history', async () => {
    emptying('jobs')
    renderScreen(await load('@/screens/portals/client/ClientPortalServiceHistory', 'ClientPortalServiceHistory'), { role: 'customer' })
    expect(await screen.findByText('No completed service yet')).toBeInTheDocument()
  })

  it('Technician Management', async () => {
    emptying('technicians')
    renderScreen(await load('@/screens/hr/TechnicianManagement', 'TechnicianManagement'), { role: 'manager' })
    expect(await screen.findByText('No technicians yet')).toBeInTheDocument()
  })

  it('Task Management', async () => {
    emptying('crmTasks')
    renderScreen(await load('@/screens/tasks/TaskManagement', 'TaskManagement'), { role: 'manager' })
    expect(await screen.findByText('No tasks yet')).toBeInTheDocument()
  })

  it('Invoice Create: no customers yet', async () => {
    emptying('customers')
    renderScreen(await load('@/screens/finance/InvoiceCreate', 'InvoiceCreate'), { role: 'accountant' })
    expect(await screen.findByText('No customers yet')).toBeInTheDocument()
  })

  it('Invoice Preview: no line items', async () => {
    emptying('invoiceLines')
    renderScreen(await load('@/screens/finance/InvoicePreview', 'InvoicePreview'), { role: 'accountant' })
    expect(await screen.findByText('No line items')).toBeInTheDocument()
  })

  it('User Profile on a build with no account', async () => {
    renderScreen(await load('@/screens/settings/UserProfile', 'UserProfile'), { role: 'owner' })
    expect(await screen.findByText('No signed-in account on this deployment')).toBeInTheDocument()
  })

  it('Profile on a build with no account', async () => {
    renderScreen(await load('@/screens/admin/Profile', 'Profile'), { role: 'owner' })
    expect(await screen.findByText('No account on this deployment')).toBeInTheDocument()
  })
})
