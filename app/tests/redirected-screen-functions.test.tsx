/** What the retired screens did that their canonical ones did not.
 *
 *  `/inventory-management` and `/user-settings` now open Inventory and Profile.
 *  Deciding technicians' part requests, and saving language and theme to the
 *  account, each lived on the old screen alone, so the destination carries them. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from './helpers/render'
import { Inventory } from '@/screens/feature/Inventory'
import { Profile } from '@/screens/admin/Profile'

const api = vi.hoisted(() => ({ list: vi.fn(), approve: vi.fn(), read: vi.fn(), update: vi.fn() }))

vi.mock('@/data/repository', async (original) => ({
  ...(await original<typeof import('@/data/repository')>()),
  partRequestsApi: { list: api.list, approve: api.approve },
  userPreferencesApi: { read: api.read, update: api.update },
}))

const REQUEST = {
  id: 'r1', code: 'JPR-AAAAAA', status: 'requested', jobCardId: 'j1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry 2022',
  technicianName: 'Saeed Al-Zahrani', requestedBy: 'u-tech', description: 'Brake pads — rear', partSku: 'BP-RR-220', qty: 2,
  reason: 'Worn below limit', decidedBy: null, decidedAt: null, decisionNote: null, issuedBy: null, issuedAt: null,
  issuedPartSku: null, createdAt: '2026-10-20T08:00:00.000Z',
}
const ACCOUNT = { name: 'Branch Manager', email: 'manager@salisauto.sa', language: null, theme: null }

beforeEach(() => {
  api.list.mockReset().mockResolvedValue({
    approval: { configured: true, canDecide: true, decision: 'D-096' }, canIssue: false, rows: [REQUEST],
  })
  api.approve.mockReset().mockResolvedValue({ ...REQUEST, status: 'approved' })
  api.read.mockReset().mockResolvedValue(ACCOUNT)
  api.update.mockReset().mockImplementation(async (patch: object) => ({ ...ACCOUNT, ...patch }))
})
afterEach(() => setViewportWidth(1280))

describe.each([['desktop', 1280], ['phone', 390]])('on %s', (_name, width) => {
  beforeEach(() => setViewportWidth(width))

  it('Inventory approves a technician part request', async () => {
    renderWithProviders(<Inventory />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: /Approve/ }))
    await waitFor(() => expect(api.approve).toHaveBeenCalledWith('r1'))
  })

  it('Profile saves language and theme to the account', async () => {
    renderWithProviders(<Profile />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: /Light/ }))
    await waitFor(() => expect(api.update).toHaveBeenCalledWith({ theme: 'light' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /العربية/ })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: /العربية/ }))
    await waitFor(() => expect(api.update).toHaveBeenCalledWith({ language: 'ar' }))
  })
})

it('Profile keeps the choices when the account read fails', async () => {
  api.read.mockRejectedValue(Object.assign(new Error('The server could not be reached.'), { status: 0 }))
  renderWithProviders(<Profile />, { role: 'manager' })
  expect(await screen.findByText('You are offline. Your language and theme stay as they are on this device.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Dark/ })).toBeEnabled()
})
