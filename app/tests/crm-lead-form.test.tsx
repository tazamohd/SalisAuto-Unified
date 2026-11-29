import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'

/** Audit H8 — the lead form captures how the lead is contacted.
 *
 *  The phone is required (a lead without one cannot be called), the email is
 *  offered, and both shapes are the contract's own (`leadCreate` via the
 *  form's pipe), so the client refuses exactly what the server would.
 */

const createMutate = vi.hoisted(() => vi.fn(async (args: unknown) => args))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCreate: () => ({ mutateAsync: createMutate, isPending: false }),
    useUpdate: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDelete: () => ({ mutateAsync: vi.fn(), isPending: false }),
  }
})

const { LeadFormModal } = await import('@/screens/crm/LeadFormModal')

afterEach(() => vi.clearAllMocks())

function openForm() {
  renderWithProviders(<LeadFormModal open onClose={() => undefined} />)
  return screen.getByRole('dialog')
}

describe('the new-lead form', () => {
  it('requires the phone: an empty one blocks the save with a worded message', async () => {
    openForm()
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Tariq Al-Dosari' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Lead' }))
    await waitFor(() =>
      expect(screen.getAllByText('Please enter a phone number.').length).toBeGreaterThan(0),
    )
    expect(createMutate).not.toHaveBeenCalled()
  })

  it('refuses a phone that is not one, with the contract’s own message', async () => {
    openForm()
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Tariq Al-Dosari' } })
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: 'call me maybe' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Lead' }))
    await waitFor(() =>
      expect(screen.getAllByText('Not a phone number').length).toBeGreaterThan(0),
    )
    expect(createMutate).not.toHaveBeenCalled()
  })

  it('saves a lead with its phone, and the optional email when given', async () => {
    openForm()
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Tariq Al-Dosari' } })
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: '+966 50 123 4567' } })
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'tariq@dosari.example' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Lead' }))
    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1))
    const { input } = createMutate.mock.calls[0]![0] as { input: Record<string, unknown> }
    expect(input.phone).toBe('+966 50 123 4567')
    expect(input.email).toBe('tariq@dosari.example')
    expect(input.name).toBe('Tariq Al-Dosari')
  })
})
