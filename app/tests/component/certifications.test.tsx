import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { Certifications } from '@/screens/hr/Certifications'
import { MyTraining } from '@/screens/hr/MyTraining'
import { TechnicianCertificates } from '@/screens/hr/TechnicianCertificates'
import { TrainingSessions } from '@/screens/hr/TrainingSessions'
import { zonedToIso } from '@/screens/hr/session-time'
import { arabic, renderScreen, renderWithProviders } from '../helpers/render'

/** Staff certificates and training sessions on a live build. Only the network
 *  call and the generic collections are replaced; who may write what is the
 *  server's rule, proven in `server/tests/certifications.test.ts` and
 *  `training-sessions.test.ts`. */

const api = vi.hoisted(() => ({ reads: {} as Record<string, unknown>, writes: vi.fn() }))

vi.mock('@/data/api-call', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/api-call')>()),
  apiCall: async (method: string, path: string, options?: { body?: unknown }) => {
    if (method !== 'GET') return api.writes(method, path, options?.body)
    const answer = api.reads[path]
    if (answer instanceof Error) throw answer
    return answer ?? { linked: true, rows: [] }
  },
}))
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  isLive: true,
}))
vi.mock('@/data/useCollection', async (importOriginal) => {
  const rows: Record<string, unknown[]> = {
    /* Thirty people and thirty courses: more than the 25 rows one page holds. */
    employees: [
      { _id: 'emp-1', name: 'Omar' },
      { _id: 'emp-2', name: 'Sara' },
      ...Array.from({ length: 28 }, (_, i) => ({ _id: `emp-${i + 3}`, name: `Person ${i + 3}` })),
    ],
    trainingCourses: [
      { _id: 'c1', code: 'TRN-1', title: 'High voltage safety', status: 'active' },
      ...Array.from({ length: 29 }, (_, i) => ({ _id: `c${i + 2}`, code: `TRN-${i + 2}`, title: `Course ${i + 2}`, status: 'active' })),
    ],
  }
  return {
    ...(await importOriginal<typeof import('@/data/useCollection')>()),
    useCollection: (key: string) => ({ data: (rows[key] ?? []).slice(0, 25), isLoading: false, isError: false }),
    useWholeCollection: (key: string) => ({ data: rows[key] ?? [], isLoading: false, isError: false }),
  }
})

const certificate = (over: Record<string, unknown> = {}) => ({
  _id: 'cert-1',
  employeeId: 'emp-1',
  employeeName: 'Omar',
  certificateTypeId: 'type-1',
  typeName: 'Forklift licence',
  typeNameAr: 'رخصة رافعة',
  certificateNumber: 'FL-9',
  issuedOn: '2030-01-01',
  expiresOn: '2031-01-01',
  state: 'expiring',
  daysLeft: 5,
  source: 'manual',
  documentId: null,
  documentMissing: false,
  notes: null,
  revokedAt: null,
  revokeReason: null,
  ...over,
})

const session = (over: Record<string, unknown> = {}) => ({
  _id: 'ses-1',
  courseCode: 'TRN-1',
  courseTitle: 'High voltage safety',
  courseTitleAr: null,
  startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  endsAt: new Date(Date.now() + 7 * 86_400_000 + 3_600_000).toISOString(),
  location: 'Bay 2',
  trainerName: 'Huda',
  capacity: 1,
  status: 'scheduled',
  notes: null,
  hiddenAttendees: 0,
  attendees: [{ enrolmentId: 'enr-1', employeeId: 'emp-1', employeeName: 'Omar', status: 'enrolled', attendance: 'pending' }],
  ...over,
})

beforeEach(() => {
  api.reads = {}
  api.writes.mockReset().mockResolvedValue({ documentId: 'doc-1' })
})
afterEach(() => setViewportWidth(1280))

describe('a person’s own certificates and training', () => {
  it('shows their certificates with the state, recorded by HR', async () => {
    api.reads['certifications/mine'] = { linked: true, rows: [certificate()] }
    api.reads['training/mine'] = { linked: true, rows: [] }
    renderScreen(MyTraining, { role: 'technician' })

    expect(await screen.findByText('Forklift licence')).toBeTruthy()
    expect(screen.getByText('Expiring soon')).toBeTruthy()
    expect(screen.getByText('Recorded by HR')).toBeTruthy()
    expect(screen.getByText('No training recorded')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /revoke|save/i })).toBeNull()
  })

  it('says what will appear on an empty page, with no filter to blame', async () => {
    renderScreen(MyTraining, { role: 'technician' })
    expect(await screen.findByText('Certificates HR records for you appear here.')).toBeTruthy()
    expect(screen.getByText('Training sessions HR adds you to appear here.')).toBeTruthy()
    expect(screen.queryByText(/current filters/)).toBeNull()
  })

  it('says so when the login has no employee record', async () => {
    api.reads['certifications/mine'] = { linked: false, rows: [] }
    api.reads['training/mine'] = { linked: false, rows: [] }
    renderScreen(MyTraining, { role: 'advisor' })
    await waitFor(() => expect(screen.getAllByText(/not linked to an employee record/)).toHaveLength(2))
  })

  it('offers a retry when the read fails, and speaks Arabic', async () => {
    api.reads['certifications/mine'] = new Error('boom')
    renderScreen(MyTraining, { role: 'technician', language: 'ar' })
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText(arabic('My certificates'))).toBeTruthy()
    expect(arabic('My certificates')).not.toBe('My certificates')
  })
})

describe('a certificate still waiting for its scan', () => {
  it('says the document is missing', async () => {
    api.reads['certifications/mine'] = { linked: true, rows: [certificate({ documentMissing: true })] }
    renderScreen(MyTraining, { role: 'technician' })
    expect(await screen.findByText('Document missing')).toBeTruthy()
  })
})

describe('the certificates region of a technician profile', () => {
  it('lists the technician’s certificates for HR', async () => {
    api.reads['certifications/records?technicianId=tech-1'] = { linked: true, rows: [certificate({ state: 'expired' })] }
    renderWithProviders(<TechnicianCertificates technicianId="tech-1" />, { role: 'hr' })
    expect(await screen.findByText('Forklift licence')).toBeTruthy()
    expect(screen.getByText('Expired')).toBeTruthy()
  })

  it('gives the days left on one about to expire', async () => {
    api.reads['certifications/records?technicianId=tech-1'] = {
      linked: true,
      rows: [certificate({ state: 'expiring', daysLeft: 20 })],
    }
    renderWithProviders(<TechnicianCertificates technicianId="tech-1" />, { role: 'hr' })
    expect(await screen.findByText('Expires in 20 days')).toBeTruthy()
  })

  it('is absent for a role that does not hold staff records', () => {
    renderWithProviders(<TechnicianCertificates technicianId="tech-1" />, { role: 'technician' })
    expect(screen.queryByText('Certificates')).toBeNull()
  })
})

describe('HR’s certificate screen', () => {
  beforeEach(() => {
    api.reads['certifications/records'] = { linked: true, rows: [certificate(), certificate({ _id: 'cert-2', employeeName: 'Sara', state: 'valid' })] }
    api.reads['certifications/types'] = {
      rows: [{ _id: 'type-1', name: 'Forklift licence', nameAr: null, category: 'safety', validityMonths: 12, reminderDays: 30, requiresDocument: false, issuedByCourseCode: null, active: true }],
    }
  })

  it('narrows to what is expiring soon', async () => {
    renderScreen(Certifications, { role: 'hr' })
    expect(await screen.findByText('Sara')).toBeTruthy()
    fireEvent.change(screen.getByRole('combobox', { name: 'Show' }), { target: { value: 'expiring' } })
    expect(screen.queryByText('Sara')).toBeNull()
    expect(screen.getByText('Omar')).toBeTruthy()
  })

  it('records a certificate, leaving the expiry to the type', async () => {
    renderScreen(Certifications, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'Record certificate' }))
    const dialog = screen.getByRole('dialog')
    await within(dialog).findByRole('option', { name: 'Forklift licence' })
    fireEvent.change(within(dialog).getByLabelText('Employee'), { target: { value: 'emp-2' } })
    fireEvent.change(within(dialog).getByLabelText('Certificate type'), { target: { value: 'type-1' } })
    fireEvent.change(within(dialog).getByLabelText('Issue date'), { target: { value: '2030-03-01' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(api.writes).toHaveBeenCalledWith('POST', 'certifications/records', {
        employeeId: 'emp-2',
        certificateTypeId: 'type-1',
        issuedOn: '2030-03-01',
        certificateNumber: null,
        notes: null,
      }),
    )
  })

  it('offers every employee, not only the first page of them', async () => {
    renderScreen(Certifications, { role: 'hr' })
    fireEvent.click(await screen.findByRole('button', { name: 'Record certificate' }))
    const picker = within(screen.getByRole('dialog')).getByLabelText('Employee')
    expect(within(picker).getByRole('option', { name: 'Person 30' })).toBeTruthy()
  })

  it('will not revoke without a reason', async () => {
    renderScreen(Certifications, { role: 'hr' })
    fireEvent.click((await screen.findAllByRole('button', { name: 'Revoke' }))[0]!)
    const dialog = screen.getByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: 'Revoke' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Licence withdrawn' } })
    fireEvent.click(confirm)
    await waitFor(() =>
      expect(api.writes).toHaveBeenCalledWith('POST', 'certifications/records/cert-1/revoke', { reason: 'Licence withdrawn' }),
    )
  })

  it('gives a read-only role nothing to change', async () => {
    renderScreen(Certifications, { role: 'accountant' })
    expect(await screen.findByText('Sara')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Record certificate|Revoke|Add type|Edit/ })).toBeNull()
  })

  it('lays the records out as cards on a phone', async () => {
    setViewportWidth(375)
    renderScreen(Certifications, { role: 'hr' })
    expect(await screen.findByText('Sara')).toBeTruthy()
    expect(screen.queryByRole('table', { name: /Certificate records/ })).toBeNull()
  })
})

describe('training sessions', () => {
  it('offers no seat in a full session, and cannot mark a future one held', async () => {
    api.reads['training/sessions'] = { rows: [session()] }
    renderScreen(TrainingSessions, { role: 'hr' })
    expect(await screen.findByText('This session is full.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Book' })).toBeNull()
    expect((screen.getByRole('button', { name: 'Mark held' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('records attendance once a session was held', async () => {
    api.reads['training/sessions'] = { rows: [session({ status: 'held' })] }
    renderScreen(TrainingSessions, { role: 'hr' })
    fireEvent.change(await screen.findByRole('combobox', { name: 'Attendance Omar' }), { target: { value: 'attended' } })
    await waitFor(() =>
      expect(api.writes).toHaveBeenCalledWith('PATCH', 'training/sessions/ses-1/enrolments/enr-1', { attendance: 'attended' }),
    )
  })

  it('books a colleague who is not already on the session', async () => {
    api.reads['training/sessions'] = { rows: [session({ capacity: 5 })] }
    renderScreen(TrainingSessions, { role: 'hr' })
    const picker = await screen.findByLabelText('Employee')
    expect(within(picker).queryByRole('option', { name: 'Omar' })).toBeNull()
    fireEvent.change(picker, { target: { value: 'emp-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Book' }))
    await waitFor(() =>
      expect(api.writes).toHaveBeenCalledWith('POST', 'training/sessions/ses-1/enrolments', { employeeId: 'emp-2' }),
    )
  })

  it('offers every employee, not only the first page of them', async () => {
    api.reads['training/sessions'] = { rows: [session({ capacity: 5 })] }
    renderScreen(TrainingSessions, { role: 'hr' })
    const picker = await screen.findByLabelText('Employee')
    expect(within(picker).getByRole('option', { name: 'Person 30' })).toBeTruthy()
  })

  it('counts the seats taken in other branches, and says how many are not shown', async () => {
    api.reads['training/sessions'] = { rows: [session({ capacity: 3, hiddenAttendees: 2 })] }
    renderScreen(TrainingSessions, { role: 'hr' })
    expect(await screen.findByText('This session is full.')).toBeTruthy()
    expect(screen.getByText('3 / 3')).toBeTruthy()
    expect(screen.getByText('booked in other branches are not shown', { exact: false }).textContent).toBe(
      '2 booked in other branches are not shown',
    )
  })

  it('says when nothing is scheduled', async () => {
    api.reads['training/sessions'] = { rows: [] }
    renderScreen(TrainingSessions, { role: 'hr' })
    expect(await screen.findByText('No sessions scheduled')).toBeTruthy()
  })

  it.each([
    ['Asia/Riyadh', '2030-06-01T09:00', '2030-06-01T06:00:00.000Z'],
    ['Europe/London', '2030-06-01T09:00', '2030-06-01T08:00:00.000Z'],
    ['Europe/London', '2030-01-01T00:30', '2030-01-01T00:30:00.000Z'],
  ])('reads a typed time as wall time in %s', (zone, typed, instant) => {
    expect(zonedToIso(typed, zone)).toBe(instant)
  })
})
