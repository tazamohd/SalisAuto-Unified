import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** A vehicle's expiry dates (MM-02) — the Vehicle 360 panel.
 *
 *  The panel records the day each paper runs out and shows it. Three things
 *  are worth a test:
 *
 *  - a paper that has passed says **Expired**, and not a negative number of
 *    days;
 *  - a role that may not change vehicles sees the dates but **no way to
 *    record one**;
 *  - the panel says the date and the days, and **no rule** about what an
 *    expired document permits — this system has not been able to answer that
 *    question, so it must not appear to have.
 */

const live = vi.hoisted(() => ({
  api: null as unknown as {
    listVehicleDocuments: (vehicleId: string) => Promise<
      {
        _id: string
        _version: number
        _createdAt: string
        _updatedAt: string
        vehicleId: string
        kind: 'registration' | 'insurance' | 'periodic_inspection'
        referenceNumber: string | null
        issuedOn: string | null
        expiresOn: string
        notes: string | null
        daysLeft: number
        severity: string
        expired: boolean
        lastRemindedAt: string | null
        reminderText: string
      }[]
    >
    createVehicleDocument: (input: unknown) => Promise<unknown>
    remindOwner?: (id: string) => Promise<{ _id: string; mock: boolean; lastRemindedAt: string | null }>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get documentExpiryApi() {
      return live.api
    },
  }
})

function document(overrides: Record<string, unknown> = {}) {
  return {
    _id: '01VECDOC0000000000000000A',
    _version: 1,
    _createdAt: '2026-06-01T00:00:00.000Z',
    _updatedAt: '2026-06-01T00:00:00.000Z',
    vehicleId: '01JVEHICLE0000000000000001',
    kind: 'registration',
    referenceNumber: 'REG-1',
    issuedOn: null,
    expiresOn: '2099-01-01',
    notes: null,
    daysLeft: 45,
    severity: 'info',
    expired: false,
    lastRemindedAt: null,
    reminderText: 'Your insurance ends soon & needs renewing',
    ...overrides,
  }
}

beforeEach(() => {
  live.api = {
    listVehicleDocuments: async () => [document()],
    createVehicleDocument: async () => ({ _id: '01VECDOC0000000000000000B' }),
  }
})

describe('VehicleExpiryPanel', () => {
  it('shows the paper and the day it runs out', async () => {
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, { role: 'owner' })

    expect(await screen.findByText('Registration')).toBeInTheDocument()
    expect(screen.getByText('Jan 1, 2099')).toBeInTheDocument()
    expect(screen.getByText(/45 Days Left/)).toBeInTheDocument()
  })

  it('says a past date is expired, rather than showing a negative number of days', async () => {
    live.api = {
      listVehicleDocuments: async () => [document({ expiresOn: '2020-01-01', daysLeft: -5, expired: true })],
      createVehicleDocument: async () => ({ _id: '01VECDOC0000000000000000B' }),
    }
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    const { container } = renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, {
      role: 'owner',
    })

    expect(await screen.findByText('Expired')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/-\d+ Days Left/)
  })

  it('offers no way to record a document to a role that may not change vehicles', async () => {
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, { role: 'hr' })

    expect(await screen.findByText('Registration')).toBeInTheDocument()
    expect(screen.queryByText('Record a document')).not.toBeInTheDocument()
  })

  it('states the date and the days, and no rule about what an expiry permits', async () => {
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    const { container } = renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, {
      role: 'owner',
    })

    await screen.findByText('Registration')
    expect(container.textContent).toContain('Jan 1, 2099')
    expect(container.textContent).not.toMatch(/illegal|prohibited|must not|not allowed|licence suspended/i)
  })

  describe('telling the owner', () => {
    const VEHICLE = '01JVEHICLE0000000000000001'
    const show = async (props: Record<string, unknown> = {}, role: 'owner' | 'hr' = 'owner') => {
      const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
      renderWithProviders(
        <VehicleExpiryPanel vehicleId={VEHICLE} ownerId="01JCUSTOMER000000000000001" ownerPhone="+966 55 210 4471" {...props} />,
        { role },
      )
      await screen.findByText('Registration')
    }
    const text = () => screen.queryByRole('button', { name: 'Text customer: Registration' })
    const chat = () => screen.queryByRole('link', { name: 'WhatsApp: Registration' })

    it('texts the owner about a paper inside thirty days, once a day, and says when', async () => {
      let lastRemindedAt: string | null = null
      const asked: string[] = []
      live.api = {
        ...live.api!,
        listVehicleDocuments: async () => [document({ daysLeft: 20, lastRemindedAt })],
        remindOwner: async (id) => {
          asked.push(id)
          lastRemindedAt = new Date().toISOString()
          return { _id: id, mock: false, lastRemindedAt }
        },
      }
      await show()
      expect(chat()).toHaveAttribute(
        'href',
        'https://wa.me/966552104471?text=Your%20insurance%20ends%20soon%20%26%20needs%20renewing',
      )
      await userEvent.click(text()!)
      expect(await screen.findByText('Text sent to the customer')).toBeInTheDocument()
      expect(await screen.findByText(/^Customer texted/)).toBeInTheDocument()
      expect(asked).toEqual(['01VECDOC0000000000000000A'])
      await waitFor(() => expect(text()).toBeNull())
      expect(chat()).toBeInTheDocument()
    })

    it('does not call a simulated text sent', async () => {
      live.api = {
        ...live.api!,
        listVehicleDocuments: async () => [document({ daysLeft: -2, expired: true })],
        remindOwner: async (id) => ({ _id: id, mock: true, lastRemindedAt: null }),
      }
      await show()
      await userEvent.click(text()!)
      expect(await screen.findByText('Simulated only')).toBeInTheDocument()
      expect(screen.queryByText(/^Customer texted/)).toBeNull()
      expect(text()).toBeInTheDocument()
    })

    it('says why a text was refused', async () => {
      const { RepositoryError } = await import('@/data/repository')
      live.api = {
        ...live.api!,
        listVehicleDocuments: async () => [document({ daysLeft: 3 })],
        remindOwner: async () => {
          throw new RepositoryError('validation', 'x', { messages: { en: 'They turned texts off.', ar: 'أوقف الرسائل.' } })
        },
      }
      await show()
      await userEvent.click(text()!)
      expect(await screen.findByText('They turned texts off.')).toBeInTheDocument()
    })

    it('offers neither with time to spare', async () => {
      await show()
      expect(text()).toBeNull()
      expect(chat()).toBeNull()
    })
    it.each([
      ['no owner', { ownerId: '' }, 'owner' as const],
      ['read-only role', {}, 'hr' as const],
    ])('offers neither: %s', async (_name, props, role) => {
      live.api = { ...live.api!, listVehicleDocuments: async () => [document({ daysLeft: 3 })] }
      await show(props, role)
      expect(text()).toBeNull()
      expect(chat()).toBeNull()
    })

    it('offers the text alone when the number is hidden from this role', async () => {
      live.api = { ...live.api!, listVehicleDocuments: async () => [document({ daysLeft: 3 })] }
      await show({ ownerPhone: undefined })
      expect(text()).toBeInTheDocument()
      expect(chat()).toBeNull()
    })
  })
})
