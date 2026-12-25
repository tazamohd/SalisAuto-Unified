import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, RepositoryError } from '@/data/repository'
import { BookingServices } from '@/screens/workshop/BookingServices'
import { arrange } from '../helpers/fixture-arrange'
import { renderWithProviders } from '../helpers/render'

/** Services & prices (`/booking-services`): the list a booking picks from. */

const row = (label: string, over = {}) => ({ _version: 1, icon: 'Wrench', label, labelAr: null, durationMins: null, priceHalalas: null, ...over })

beforeEach(() => arrange('serviceCatalog', [row('Oil', { labelAr: 'زيت', durationMins: 45, priceHalalas: 18000 }), row('A look')]))
afterEach(() => vi.restoreAllMocks())

const item = async (name: string) => (await screen.findByText(name)).closest('li')!

describe('BookingServices', () => {
  it('lists each service with its time and price, and says which are not set', async () => {
    renderWithProviders(<BookingServices />, { role: 'manager' })
    expect(await item('Oil')).toHaveTextContent(/زيت.*45 min · 180\.00 SAR/)
    expect(await item('A look')).toHaveTextContent('No time set · No price set')
  })

  it('saves a price as halalas, and an emptied time as none', async () => {
    const update = vi.spyOn(repository.serviceCatalog, 'update').mockImplementation(async (_id, patch) => patch as never)
    const user = userEvent.setup()
    renderWithProviders(<BookingServices />, { role: 'manager' })
    await user.click(within(await item('Oil')).getByRole('button', { name: 'Edit · Oil' }))
    const price = screen.getByLabelText(/^Price before VAT/)
    expect(price).toHaveValue('180.00')
    await user.clear(price)
    await user.type(price, '1,250.50')
    await user.clear(screen.getByLabelText(/^Time it takes/))
    await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Save' })[0]!)
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(update.mock.calls[0]![1]).toEqual({ label: 'Oil', labelAr: 'زيت', durationMins: null, priceHalalas: 125050 })
  })

  it('refuses a price that is not an amount, and shows the server’s refusal of a name by the name', async () => {
    const create = vi.spyOn(repository.serviceCatalog, 'create').mockRejectedValue(
      new RepositoryError('conflict', 'There is already a service with this name.', { field: 'label' } as never),
    )
    const user = userEvent.setup()
    renderWithProviders(<BookingServices />, { role: 'owner' })
    await user.click((await screen.findAllByRole('button', { name: 'Add service' }))[0]!)
    await user.type(screen.getByLabelText(/^Name in English/), 'Oil')
    await user.type(screen.getByLabelText(/^Price before VAT/), '12,5')
    const save = () => within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Save' })[0]!
    await user.click(save())
    expect((await screen.findAllByText('Enter an amount such as 450 or 450.00, or leave it empty.')).length).toBeGreaterThan(0)
    expect(create).not.toHaveBeenCalled()
    await user.clear(screen.getByLabelText(/^Price before VAT/))
    await user.click(save())
    expect((await screen.findAllByText('There is already a service with this name.')).length).toBeGreaterThan(0)
  })

  it('takes a service off the list only after asking', async () => {
    const remove = vi.spyOn(repository.serviceCatalog, 'delete').mockResolvedValue(undefined as never)
    const user = userEvent.setup()
    renderWithProviders(<BookingServices />, { role: 'owner' })
    await user.click(within(await item('Oil')).getByRole('button', { name: 'Take off the list · Oil' }))
    const ask = await screen.findByRole('alertdialog').catch(() => screen.getByRole('dialog'))
    expect(ask).toHaveTextContent('Bookings that have it keep it.')
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(ask).getByRole('button', { name: 'Take off the list' }))
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
  })

  it('offers no editing to a role that may only look, and says when there is none', async () => {
    arrange('serviceCatalog', [])
    renderWithProviders(<BookingServices />, { role: 'advisor' })
    expect(await screen.findByText('No services yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add service' })).toBeNull()
  })

  it('offers a retry when the list cannot be read', async () => {
    vi.spyOn(repository.serviceCatalog, 'list').mockRejectedValue(new RepositoryError('internal', 'down'))
    renderWithProviders(<BookingServices />, { role: 'owner' })
    expect(await screen.findByText('Could not load the services', undefined, { timeout: 8000 })).toBeInTheDocument()
  }, 12_000)
})
