import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SigningSecurityCard } from '@/screens/portals/client/SigningSecurityCard'
import { renderWithProviders } from '../helpers/render'

/** The customer's profile controls for a PIN and passkeys. Setting or changing
 *  a PIN always needs a fresh code; the form refuses a PIN that is not 4 to 6
 *  digits before it asks the server anything. */
const api = vi.hoisted(() => ({
  pinStatus: vi.fn(),
  requestPinOtp: vi.fn(),
  setPin: vi.fn(),
  trustDevice: vi.fn(),
  removePin: vi.fn(),
  listPasskeys: vi.fn(),
  removePasskey: vi.fn(),
  listPinDevices: vi.fn(),
  revokePinDevice: vi.fn(),
  requestEnrolCode: vi.fn(),
}))

vi.mock('@/lib/customerSigning', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/customerSigning')>()
  return { ...actual, signingApi: api, passkeyConfigured: () => Promise.resolve(true) }
})
vi.mock('@/lib/passkeyEnrolment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/passkeyEnrolment')>()
  return { ...actual, passkeysSupported: () => true, enrolPasskey: vi.fn() }
})

const { readPinDevice, forgetPinDevice, rememberPinDevice } = await import('@/lib/customerSigning')

beforeEach(() => {
  forgetPinDevice()
  api.pinStatus.mockResolvedValue({ hasPin: false, lockedUntil: null, resetRequired: false, trustedDevices: 0 })
  api.listPasskeys.mockResolvedValue([])
  api.listPinDevices.mockResolvedValue([])
  api.requestPinOtp.mockResolvedValue({ challengeId: '01H', expiresAt: '2026-12-06T10:00:00.000Z', destination: '••• 201' })
})
afterEach(() => {
  forgetPinDevice()
  vi.clearAllMocks()
})

const mount = () => renderWithProviders(<SigningSecurityCard />, { role: 'customer' })

describe('SigningSecurityCard — PIN', () => {
  it('asks for a fresh code before it shows the PIN form', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(await screen.findByRole('button', { name: 'Set a PIN' }))
    expect(await screen.findByText(/We sent a code to/)).toBeInTheDocument()
    expect(api.requestPinOtp).toHaveBeenCalledTimes(1)
    expect(api.setPin).not.toHaveBeenCalled()
  })

  it('keeps Save PIN disabled until the code is in and the PIN is 4 to 6 digits typed twice', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(await screen.findByRole('button', { name: 'Set a PIN' }))
    const save = await screen.findByRole('button', { name: 'Save PIN' })
    expect(save).toBeDisabled()

    await user.type(screen.getByLabelText('One-time code'), '482913')
    await user.type(screen.getByLabelText('New PIN'), '12')
    expect(screen.getByRole('alert')).toHaveTextContent('A PIN is 4 to 6 digits.')
    expect(save).toBeDisabled()

    await user.type(screen.getByLabelText('New PIN'), '3957')
    await user.type(screen.getByLabelText('Confirm PIN'), '123958')
    expect(screen.getByRole('alert')).toHaveTextContent('The two PINs do not match.')
    expect(save).toBeDisabled()

    await user.clear(screen.getByLabelText('Confirm PIN'))
    await user.type(screen.getByLabelText('Confirm PIN'), '123957')
    expect(save).toBeEnabled()
  })

  it('saves with the code and challenge, and keeps the trusted-device token', async () => {
    const user = userEvent.setup()
    api.setPin.mockResolvedValue({ deviceToken: 'x'.repeat(48), deviceExpiresAt: '2099-01-01T00:00:00.000Z' })
    mount()
    await user.click(await screen.findByRole('button', { name: 'Set a PIN' }))
    await user.type(await screen.findByLabelText('One-time code'), '482913')
    await user.type(screen.getByLabelText('New PIN'), '4826')
    await user.type(screen.getByLabelText('Confirm PIN'), '4826')
    await user.click(screen.getByRole('button', { name: 'Save PIN' }))
    await waitFor(() => expect(api.setPin).toHaveBeenCalledWith({ pin: '4826', challengeId: '01H', code: '482913' }))
    expect(await screen.findByText(/Your PIN is saved/)).toBeInTheDocument()
    expect(readPinDevice()?.deviceToken).toBe('x'.repeat(48))
  })

  it('shows the server’s refusal of a wrong code and keeps the form', async () => {
    const user = userEvent.setup()
    const { RepositoryError } = await import('@/data/repository')
    api.setPin.mockRejectedValue(new RepositoryError('unauthenticated' as never, 'bad code', { status: 401 }))
    mount()
    await user.click(await screen.findByRole('button', { name: 'Set a PIN' }))
    await user.type(await screen.findByLabelText('One-time code'), '000000')
    await user.type(screen.getByLabelText('New PIN'), '4826')
    await user.type(screen.getByLabelText('Confirm PIN'), '4826')
    await user.click(screen.getByRole('button', { name: 'Save PIN' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is not correct, or it has expired.')
    expect(screen.getByRole('button', { name: 'Save PIN' })).toBeInTheDocument()
  })

  it('lists each trusted device and revokes one after a confirmation', async () => {
    const user = userEvent.setup()
    api.pinStatus.mockResolvedValue({ hasPin: true, lockedUntil: null, resetRequired: false, trustedDevices: 2 })
    api.listPinDevices.mockResolvedValue([
      { id: 'd1', label: 'Safari on iOS', createdAt: '2026-11-01T08:00:00.000Z', lastUsedAt: null, expiresAt: '2027-02-01T08:00:00.000Z' },
      { id: 'd2', label: 'Chrome on Android', createdAt: '2026-11-02T08:00:00.000Z', lastUsedAt: '2026-12-01T08:00:00.000Z', expiresAt: '2027-02-02T08:00:00.000Z' },
    ])
    api.revokePinDevice.mockResolvedValue(undefined)
    mount()
    expect(await screen.findByText('Safari on iOS')).toBeInTheDocument()
    expect(screen.getByText('Chrome on Android')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove device Safari on iOS' }))
    await user.click(await screen.findByRole('button', { name: 'Remove device' }))
    await waitFor(() => expect(api.revokePinDevice).toHaveBeenCalledWith('d1'))
    expect(api.revokePinDevice).toHaveBeenCalledTimes(1)
  })

  it('points to a reset when the PIN was switched off', async () => {
    api.pinStatus.mockResolvedValue({ hasPin: true, lockedUntil: null, resetRequired: true, trustedDevices: 0 })
    mount()
    expect(await screen.findByText(/switched off after too many wrong tries/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change PIN' })).toBeInTheDocument()
  })

  it('offers to forget the device token held here, locally', async () => {
    const user = userEvent.setup()
    rememberPinDevice({ deviceToken: 'x'.repeat(48), deviceExpiresAt: '2099-01-01T00:00:00.000Z' })
    api.pinStatus.mockResolvedValue({ hasPin: true, lockedUntil: null, resetRequired: false, trustedDevices: 1 })
    mount()
    await user.click(await screen.findByRole('button', { name: 'Forget this device here' }))
    expect(readPinDevice()).toBeNull()
    expect(api.removePin).not.toHaveBeenCalled()
  })
})

describe('SigningSecurityCard — passkeys', () => {
  it('lists the saved passkeys and removes one after a confirmation', async () => {
    const user = userEvent.setup()
    api.listPasskeys.mockResolvedValue([{ id: 'p1', name: 'Pixel', createdAt: '2026-11-01T08:00:00.000Z' }])
    api.removePasskey.mockResolvedValue(undefined)
    mount()
    expect(await screen.findByText('Pixel')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove passkey Pixel' }))
    await user.click(await screen.findByRole('button', { name: 'Remove passkey' }))
    await waitFor(() => expect(api.removePasskey).toHaveBeenCalledWith('p1'))
  })

  it('says so when there are none', async () => {
    mount()
    expect(await screen.findByText('No passkeys saved yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a passkey' })).toBeInTheDocument()
  })

  it('asks for a fresh code before the device step', async () => {
    const user = userEvent.setup()
    api.requestEnrolCode.mockResolvedValue({ challengeId: '01H', expiresAt: '2026-12-06', destination: '••• 201' })
    mount()
    await user.click(await screen.findByRole('button', { name: 'Add a passkey' }))
    expect(await screen.findByLabelText('One-time code')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verify and add passkey' })).toBeDisabled()
  })
})
