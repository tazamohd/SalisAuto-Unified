import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CustomerRegister } from '@/screens/auth/CustomerRegister'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The car owner's registration form (`D-CustomerRegister`).
 *
 *  The screen is two steps against two public routes: the details, then the
 *  one-time code. It reads the chosen garage from the query string and writes
 *  through `publicApi`, so the test drives it through that accessor and pins
 *  what it refuses — a form with nothing in it, and a registration the server
 *  rejects.
 */

const h = vi.hoisted(() => ({
  registered: [] as Record<string, unknown>[],
  rejectRegister: null as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    get publicApi() {
      return {
        async registerCustomer(input: Record<string, unknown>) {
          if (h.rejectRegister) throw h.rejectRegister
          h.registered.push(input)
          return { cooldownSeconds: 30 }
        },
        async verifyCustomer() {
          return { verified: true }
        },
        async resendCustomerCode() {
          return { cooldownSeconds: 30 }
        },
      }
    },
  } as unknown as typeof import('@/data/repository')
})

const ROUTE = '/customer-register?garage=garage-1'

beforeEach(() => {
  h.registered = []
  h.rejectRegister = null
})

async function fillDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Full Name/), 'Noura Al-Qahtani')
  await user.type(screen.getByLabelText(/Phone/), '+966 50 887 2201')
  await user.type(screen.getByLabelText(/Email/), 'noura@example.com')
  await user.type(screen.getByLabelText(/^Password/), 'Salam-Checks-99')
  await user.type(screen.getByLabelText(/Confirm Password/), 'Salam-Checks-99')
  await user.click(screen.getByRole('checkbox'))
}

describe('Customer registration', () => {
  it('asks for a garage before it offers a registration form', async () => {
    renderWithProviders(<CustomerRegister />, { route: '/customer-register' })

    expect(
      await screen.findByText('Pick the garage you want to register with first — your account lives with one workshop.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find a Garage' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Full Name/)).not.toBeInTheDocument()
  })

  it('shows the details form for the garage the visitor picked', async () => {
    renderWithProviders(<CustomerRegister />, { route: ROUTE })

    expect(await screen.findByRole('heading', { name: 'Register as a car owner' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Full Name/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Email/)).toBeInTheDocument()
    expect(screen.getByLabelText(/^Password/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Confirm Password/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send code' })).toBeInTheDocument()
  })

  it('refuses an empty registration and names the fields that caused it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CustomerRegister />, { route: ROUTE })

    await user.click(await screen.findByRole('button', { name: 'Send code' }))

    expect(await screen.findByText('Please enter your name.')).toBeInTheDocument()
    expect(screen.getByText('Please enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('You must agree to the Terms & Privacy Policy.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Full Name/)).toHaveAttribute('aria-invalid', 'true')
    expect(h.registered).toHaveLength(0)
  })

  it('puts the server refusal on the field the server blamed', async () => {
    const user = userEvent.setup()
    h.rejectRegister = new RepositoryError(
      'bad_request',
      'That phone is already registered.',
      { field: 'phone', status: 409 }
    )
    renderWithProviders(<CustomerRegister />, { route: ROUTE })

    await fillDetails(user)
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByText('That phone is already registered.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Phone/)).toHaveAttribute('aria-invalid', 'true')
    expect(h.registered).toHaveLength(0)
  })

  it('sends the registration and moves to the code step', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CustomerRegister />, { route: ROUTE })

    await fillDetails(user)
    await user.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByLabelText(/Verification code/)).toBeInTheDocument()
    expect(h.registered).toHaveLength(1)
    expect(h.registered[0]).toMatchObject({
      garageId: 'garage-1',
      name: 'Noura Al-Qahtani',
      phone: '+966 50 887 2201',
      email: 'noura@example.com',
    })
  })
})
