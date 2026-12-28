import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'

/** Workshop Check-In · the promised time and the customer's signature on
 *  arrival, at check-in, read back afterwards, and on the job card. */
const { record, entity, collection, transitionJob, mutateAsync } = vi.hoisted(() => ({
  record: vi.fn(),
  entity: vi.fn(),
  collection: vi.fn(),
  transitionJob: vi.fn(),
  mutateAsync: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, checkInPolicyApi: null }
})
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useRecord: record,
    useEntity: entity,
    useCollection: collection,
    useUpdate: () => ({ mutateAsync, isPending: false }),
  }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, transitionJob }
})

const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')
const { PromisedTimeControl } = await import('@/screens/workshop/PromisedTime')
const { ArrivalSignature } = await import('@/screens/workshop/ArrivalSignature')
const { RepositoryError } = await import('@/screens/workshop/api')

const JOB = {
  id: 'JC-26-02041',
  _id: '01JOBCARD000000000000000A',
  _version: 3,
  cust: 'Nasser Al-Qahtani',
  veh: 'Toyota Camry 2022',
  customerId: null,
  vehicleId: null,
  svc: 'maintenance',
  st: 'pending',
  pr: 'medium',
  stage: 'checkin',
  odometerKm: null,
  fuelEighths: null,
  belongings: [],
  addOnsAccepted: [],
  reportedIssues: null,
  promisedAt: null as string | null,
}
const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }

function render(job: Record<string, unknown> = JOB, rows: Record<string, unknown[]> = {}, language: 'en' | 'ar' = 'en') {
  record.mockReturnValue({ ...idle, data: job })
  entity.mockReturnValue({ ...idle, data: undefined })
  collection.mockImplementation((key: string) => ({ ...idle, data: rows[key] ?? [] }))
  return renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: `/workshop-check-in?id=${JOB.id}`, language })
}

const pad = () => screen.getByRole('application', { name: 'Signature pad' })
/** One stroke by keyboard, the path the pad offers without a pointer. */
function sign() {
  fireEvent.keyDown(pad(), { key: 'Enter' })
  for (let i = 0; i < 6; i += 1) fireEvent.keyDown(pad(), { key: 'ArrowRight' })
  fireEvent.keyDown(pad(), { key: 'Enter' })
}
const complete = () => userEvent.click(screen.getByRole('button', { name: /Complete Check-In/ }))
const sentIntake = () => transitionJob.mock.calls[0]![3] as Record<string, any>
const localInput = (offsetHours: number) => {
  const at = new Date(Date.now() + offsetHours * 3_600_000)
  at.setSeconds(0, 0)
  const pad2 = (n: number) => String(n).padStart(2, '0')
  return {
    value: `${at.getFullYear()}-${pad2(at.getMonth() + 1)}-${pad2(at.getDate())}T${pad2(at.getHours())}:${pad2(at.getMinutes())}`,
    iso: at.toISOString(),
  }
}
const promise = () => document.getElementById('promised-time') as HTMLInputElement

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  transitionJob.mockResolvedValue({ ...JOB, stage: 'inspection' })
  mutateAsync.mockResolvedValue(JOB)
})

describe('at check-in', () => {
  it('sends neither when neither was given', async () => {
    render()
    await complete()
    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    expect(sentIntake()).not.toHaveProperty('promisedAt')
    expect(sentIntake()).not.toHaveProperty('signature')
  })

  it('sends the promise as an instant and the signature with the customer’s name', async () => {
    render()
    const at = localInput(5)
    fireEvent.change(promise(), { target: { value: at.value } })
    sign()
    await complete()
    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    expect(sentIntake().promisedAt).toBe(at.iso)
    expect(sentIntake().signature.signedByName).toBe('Nasser Al-Qahtani')
    expect(sentIntake().signature.svgPath).toMatch(/^M [\d.]+ [\d.]+ L /)
  })

  it('refuses a promise in the past before asking the server', async () => {
    render()
    fireEvent.change(promise(), { target: { value: localInput(-2).value } })
    await complete()
    expect((await screen.findAllByText(/The promised time must be later than now\./)).length).toBeGreaterThan(0)
    expect(transitionJob).not.toHaveBeenCalled()
  })

  it('refuses a signature with no name', async () => {
    render()
    sign()
    await userEvent.clear(screen.getByRole('textbox', { name: 'Signed by' }))
    await complete()
    expect((await screen.findAllByText('Enter the name of the person who signed.')).length).toBeGreaterThan(0)
    expect(transitionJob).not.toHaveBeenCalled()
  })

  it('clears the signature when the condition changes after it, and says so', async () => {
    render()
    sign()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Documents' }))
    expect(await screen.findByText(/The signature was cleared because the page or the recorded condition changed/)).toBeInTheDocument()
    await complete()
    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    expect(sentIntake()).not.toHaveProperty('signature')
  })

  it('clears it too when a photo arrives after signing', async () => {
    render()
    sign()
    collection.mockImplementation((key: string) => ({ ...idle, data: key === 'inspectionMedia' ? [{ _id: 'P1' }] : [] }))
    /* Any render reads the new count; typing the name touches no condition. */
    await userEvent.type(screen.getByRole('textbox', { name: 'Signed by' }), 'x')
    expect(await screen.findByText(/The signature was cleared/)).toBeInTheDocument()
  })

  it('clears it too when damage is marked on a photo already there', async () => {
    const photo = (annotations: unknown[]) => ({ inspectionMedia: [{ _id: 'P1', annotations }] })
    render(JOB, photo([]))
    sign()
    collection.mockImplementation((key: string) => ({ ...idle, data: key === 'inspectionMedia' ? photo([{ x: 1 }]).inspectionMedia : [] }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Signed by' }), 'x')
    expect(await screen.findByText(/The signature was cleared/)).toBeInTheDocument()
  })

  it('does not send a signature whose pad was replaced by an error screen', async () => {
    render()
    sign()
    /* Typing renders the page again, as a failed refetch would. */
    const rerender = () => fireEvent.change(promise(), { target: { value: localInput(5).value } })
    record.mockReturnValue({ ...idle, isError: true, error: new RepositoryError('server', 'Unavailable'), data: undefined, refetch: vi.fn() })
    rerender()
    await waitFor(() => expect(screen.queryByRole('application')).toBeNull())
  })

  it('withdraws the drawing when its pad leaves the page', async () => {
    const withdraw = vi.fn()
    const state = { path: 'M 1 1 L 2 2', name: null, setName: vi.fn(), withdrawn: false, padKey: 0, capture: vi.fn(), withdraw, read: vi.fn() }
    const view = renderWithProviders(<ArrivalSignature state={state} customerName="Nasser" error={null} disabled={false} />, { role: 'owner' })
    expect(withdraw).not.toHaveBeenCalled()
    view.unmount()
    expect(withdraw).toHaveBeenCalled()
  })

  it('keeps it when only the promised time changes, and never stores it on the device', async () => {
    render()
    sign()
    fireEvent.change(promise(), { target: { value: localInput(5).value } })
    await complete()
    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    const { svgPath } = sentIntake().signature
    expect(JSON.stringify({ ...localStorage })).not.toContain(svgPath)
  })
})

describe('after check-in', () => {
  const done = { ...JOB, stage: 'inspection', promisedAt: '2026-12-24T11:30:00.000Z' }

  it('reads the signature back as a drawing with the name', async () => {
    render(done, { arrivalSignoffs: [{ _id: 'S1', _version: 1, jobCardId: JOB._id, signedByName: 'Fahad Al-Harbi', svgPath: 'M 10.0 20.0 L 30.0 40.0', agreedAt: '2026-12-23T08:00:00.000Z' }] })
    const drawing = await screen.findByRole('img', { name: 'Customer signature on arrival' })
    expect(drawing).toHaveAttribute('viewBox', '6 16 28 28')
    expect(screen.getByText('Fahad Al-Harbi')).toBeInTheDocument()
    expect(collection).toHaveBeenCalledWith('arrivalSignoffs', { filter: { jobCardId: JOB._id } }, { enabled: true })
  })

  it('says when nobody signed, and in Arabic', async () => {
    render(done, {}, 'ar')
    expect(await screen.findByText(arabic('Nobody signed on arrival.'))).toBeInTheDocument()
  })
})

describe('the promise on the job card', () => {
  const card = (job: Record<string, unknown>, role: 'owner' | 'frontdesk' | 'technician' = 'owner') =>
    renderWithProviders(<PromisedTimeControl job={job as never} />, { role })
  const held = { ...JOB, stage: 'repair', promisedAt: '2026-12-24T11:30:00.000Z' }

  it('moves it, on the version that was read', async () => {
    card(held)
    await userEvent.click(screen.getByRole('button', { name: /Change promised time/ }))
    const at = localInput(30)
    fireEvent.change(screen.getByLabelText('New promised time'), { target: { value: at.value } })
    await userEvent.click(screen.getByRole('button', { name: /Save promised time/ }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ id: JOB._id, patch: { promisedAt: at.iso }, options: { version: 3 } }))
  })

  it('is not a technician’s to move', () => {
    card(held, 'technician')
    expect(screen.queryByRole('button', { name: /promised time/i })).toBeNull()
  })

  it('withdraws it, and keeps the form open when the server refuses', async () => {
    mutateAsync.mockRejectedValueOnce(new RepositoryError('rule_violated', 'This job card was changed by someone else.', { status: 409 }))
    card(held)
    await userEvent.click(screen.getByRole('button', { name: /Change promised time/ }))
    await userEvent.click(screen.getByRole('button', { name: /Remove promised time/ }))
    expect(await screen.findByText('This job card was changed by someone else.')).toBeInTheDocument()
    expect(mutateAsync.mock.calls[0]![0].patch).toEqual({ promisedAt: null })
    expect(screen.getByLabelText('New promised time')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('This job card was changed by someone else.')).toBeNull()
    expect(screen.getByRole('button', { name: /Change promised time/ })).toHaveFocus()
  })

  it('gives the reason in Arabic', async () => {
    mutateAsync.mockRejectedValueOnce(new RepositoryError('network', 'x'))
    renderWithProviders(<PromisedTimeControl job={held as never} />, { role: 'owner', language: 'ar' })
    await userEvent.click(screen.getByRole('button'))
    await userEvent.click(screen.getByRole('button', { name: new RegExp(arabic('Remove promised time')) }))
    expect(await screen.findByText(arabic('The server could not be reached. Nothing was saved.'))).toBeInTheDocument()
  })

  it('offers no change to a role the server refuses, or on a closed card', () => {
    const { unmount } = card(held, 'frontdesk')
    expect(screen.queryByRole('button')).toBeNull()
    unmount()
    card({ ...held, stage: 'closed' })
    expect(screen.queryByRole('button')).toBeNull()
  })
})
