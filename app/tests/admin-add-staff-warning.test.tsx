import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'

/** The add-staff form shows the warning the server sent (T5).
 *
 *  The server answers a name the organization already uses with a warning
 *  and still creates the account. The form has to show both: the warning,
 *  so the administrator knows two people share a name before they relay the
 *  password, and the account - the one-time password and the confirmation
 *  that it was made.
 *
 *  The warning is the server's flag, not the form's own opinion, so the
 *  seam is mocked: what is under test is that the form shows what the
 *  answer carried. */
const createStaff = vi.hoisted(() => vi.fn())

vi.mock('@/screens/admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/admin/api')>()
  return { ...actual, createStaff }
})

const { AddStaffModal } = await import('@/screens/admin/AddStaffModal')

const USER = {
  id: '01STAFF001',
  email: 'new@fixture.test',
  name: 'Fixture New',
  role: 'technician',
  baseRole: 'technician',
  orgId: 'ORG-1',
  branchId: null,
  status: 'active',
}

const WARNING = {
  code: 'duplicate_name' as const,
  name: 'Fixture New',
  message: 'Another staff account in this organization already uses this name.',
}

beforeEach(() => {
  createStaff.mockReset()
})

function renderModal(language: 'en' | 'ar' = 'en') {
  return renderWithProviders(
    <AddStaffModal open onClose={() => {}} onCreated={() => {}} />,
    { role: 'owner', language },
  )
}

/** The screen's own label for a field, in the session's language.
 *
 *  A matcher rather than a string, because the field labels carry the
 *  required mark beside the words. */
function label(source: string, language: 'en' | 'ar'): RegExp {
  const text = language === 'ar' ? arabic(source) : source
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
}

async function addStaff(language: 'en' | 'ar' = 'en') {
  fireEvent.change(screen.getByLabelText(label('Full Name', language)), { target: { value: 'Fixture New' } })
  fireEvent.change(screen.getByLabelText(label('Email', language)), { target: { value: 'new@fixture.test' } })
  fireEvent.change(screen.getByLabelText(label('Role', language)), { target: { value: 'technician' } })
  fireEvent.click(screen.getByRole('button', { name: label('Add Staff', language) }))
}

describe('Add Staff - the warning the server sent', () => {
  it('shows the warning, and the account that was still created', async () => {
    createStaff.mockResolvedValue({
      mode: 'direct',
      user: USER,
      temporaryPassword: 'a-one-time-generated-password',
      warnings: [WARNING],
    })
    renderModal()

    await addStaff()
    await waitFor(() => expect(createStaff).toHaveBeenCalledTimes(1))

    expect(await screen.findByText(WARNING.message)).toBeInTheDocument()
    /* The account exists: the warning did not cost the administrator the
     *  password they have to relay. */
    expect(screen.getByText('a-one-time-generated-password')).toBeInTheDocument()
    expect(screen.getByText('Account created')).toBeInTheDocument()
  })

  it('says nothing when the server sent no warning', async () => {
    createStaff.mockResolvedValue({
      mode: 'direct',
      user: USER,
      temporaryPassword: 'a-one-time-generated-password',
    })
    renderModal()

    await addStaff()
    await waitFor(() => expect(createStaff).toHaveBeenCalledTimes(1))

    expect(await screen.findByText('a-one-time-generated-password')).toBeInTheDocument()
    expect(screen.queryByText('Warning')).not.toBeInTheDocument()
  })

  it('shows the warning in Arabic', async () => {
    createStaff.mockResolvedValue({
      mode: 'direct',
      user: USER,
      temporaryPassword: 'a-one-time-generated-password',
      warnings: [WARNING],
    })
    renderModal('ar')

    await addStaff('ar')
    await waitFor(() => expect(createStaff).toHaveBeenCalledTimes(1))

    expect(
      await screen.findByText(arabic('Another staff account in this organization already uses this name.')),
    ).toBeInTheDocument()
    expect(screen.getByText(arabic('Warning'))).toBeInTheDocument()
  })
})
