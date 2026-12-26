import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { inspectionFindingCreateBody, isPlainArrivalWalkaround } from '@contract'
import { arabic, renderWithProviders } from '../helpers/render'

/** BOARD-005 · what the check-in may claim.
 *
 *  Each case here was a wrong statement on screen or on the record: a tank
 *  nobody read stored as half full, a waiting list that stopped at the first
 *  hundred cards ever opened, an empty form over a check-in already done. */
const { record, entity, collection, transitionJob, createFinding, uploadMedia, recordWalkaround } = vi.hoisted(() => ({
  recordWalkaround: vi.fn(),
  record: vi.fn(),
  entity: vi.fn(),
  collection: vi.fn(),
  transitionJob: vi.fn(),
  createFinding: vi.fn(),
  uploadMedia: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, checkInPolicyApi: null }
})
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useRecord: record, useEntity: entity, useCollection: collection }
})
const media = vi.hoisted(() => ({ current: { src: 'blob:photo' as string | null, error: false } }))
vi.mock('@/data/useAuthenticatedMedia', () => ({ useAuthenticatedMediaUrl: () => media.current }))
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, transitionJob }
})
vi.mock('@/screens/workshop/inspection-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/inspection-api')>()
  return { ...actual, createInspectionFinding: createFinding, uploadInspectionMedia: uploadMedia }
})

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return { ...actual, opsApi: { recordWalkaround, bayBoard: vi.fn().mockResolvedValue({ bays: [], totals: {} }) } }
})

const { RepositoryError, repository } = await import('@/data/repository')
const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')

const JOB = {
  id: 'JC-26-05001',
  _id: '01JOBCARD000000000000000A',
  cust: 'Nasser Al-Qahtani',
  veh: 'Toyota Camry 2022',
  customerId: '01CUSTOMER000000000000000A',
  vehicleId: '01VEHICLE0000000000000000A',
  svc: 'maintenance',
  st: 'pending',
  pr: 'medium',
  stage: 'checkin',
  odometerKm: null as number | null,
  fuelEighths: null as number | null,
  belongings: [] as string[],
  addOnsAccepted: [] as string[],
  reportedIssues: null as string | null,
  complaint: null as string | null,
}
const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }

function render(
  job: Partial<typeof JOB> = {},
  { role = 'owner', language = 'en', bare = false }: { role?: 'owner' | 'frontdesk'; language?: 'en' | 'ar'; bare?: boolean } = {},
) {
  record.mockReturnValue({ ...idle, data: { ...JOB, ...job } })
  return renderWithProviders(<WorkshopCheckIn />, {
    role,
    language,
    route: bare ? '/workshop-check-in' : `/workshop-check-in?id=${JOB.id}`,
  })
}

const complete = () => userEvent.click(screen.getByRole('button', { name: /Complete Check-In/ }))
const lastIntake = () => transitionJob.mock.calls.at(-1)?.[3]

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  entity.mockReturnValue({ ...idle, data: undefined })
  collection.mockReturnValue({ ...idle, data: [] })
  transitionJob.mockResolvedValue({ ...JOB, stage: 'inspection' })
})

describe('the fuel level', () => {
  it('is not recorded until somebody reads it', async () => {
    render()
    const levels = within(screen.getByRole('radiogroup', { name: 'Fuel Level' })).getAllByRole('radio')
    expect(levels.map((level) => level.getAttribute('aria-checked'))).toEqual(Array(5).fill('false'))

    await complete()
    expect(transitionJob).toHaveBeenCalledTimes(1)
    expect(lastIntake()).not.toHaveProperty('fuelLevel')
  })

  it('goes back to not recorded when the same level is pressed again', async () => {
    render()
    await userEvent.click(screen.getByRole('radio', { name: 'Full' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Full' }))
    await complete()
    expect(lastIntake()).not.toHaveProperty('fuelLevel')
  })
})

describe('a reading lower than the last one', () => {
  const refusal = () =>
    new RepositoryError('rule_violated', 'This odometer reading (4821 km) is lower.', { field: 'odometerKm', status: 422 })

  it('asks for the supervisor’s reason, and sends it with that reading', async () => {
    transitionJob.mockRejectedValueOnce(refusal())
    render()
    expect(screen.queryByLabelText('Supervisor override reason')).toBeNull()

    await userEvent.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '4821')
    await complete()
    await userEvent.type(await screen.findByLabelText('Supervisor override reason'), 'Dash was replaced')
    await complete()

    expect(lastIntake()).toMatchObject({ odometerKm: 4821, odometerOverride: { reason: 'Dash was replaced' } })
  })

  it('sends the front desk to a supervisor instead of a field the server refuses', async () => {
    transitionJob.mockRejectedValueOnce(refusal())
    render({}, { role: 'frontdesk' })
    await userEvent.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '4821')
    await complete()
    expect(await screen.findByText(/ask a supervisor to complete this check-in/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Supervisor override reason')).toBeNull()
  })

  it('does not carry the reason over to a corrected reading', async () => {
    transitionJob.mockRejectedValueOnce(refusal())
    render()
    const odometer = screen.getByRole('textbox', { name: 'Odometer Reading' })
    await userEvent.type(odometer, '4821')
    await complete()
    await userEvent.type(await screen.findByLabelText('Supervisor override reason'), 'Dash was replaced')
    await userEvent.type(odometer, '0')

    expect(screen.queryByLabelText('Supervisor override reason')).toBeNull()
    await complete()
    expect(lastIntake()).toMatchObject({ odometerKm: 48210 })
    expect(lastIntake()).not.toHaveProperty('odometerOverride')
  })
})

describe('the cards waiting at check-in', () => {
  it('asks the server for that stage, not for the first page of every card', () => {
    render({}, { bare: true })
    expect(collection).toHaveBeenCalledWith('jobs', expect.objectContaining({ filter: { stage: 'checkin' } }))
  })

  it('says it could not load them, rather than that nobody is waiting', () => {
    collection.mockImplementation((key: string) =>
      key === 'jobs'
        ? { ...idle, data: undefined, isError: true, error: new Error('Server unavailable') }
        : { ...idle, data: [] },
    )
    render({}, { bare: true })
    expect(screen.getByText('Server unavailable')).toBeInTheDocument()
    expect(screen.queryByText(/are waiting at check-in/)).toBeNull()
  })
})

describe('a card already past check-in', () => {
  const done = {
    stage: 'estimate',
    odometerKm: 48210,
    fuelEighths: 0,
    belongings: ['documents'],
    reportedIssues: 'Brakes squeal',
  }

  it('reads back what was recorded and offers no second check-in', () => {
    render(done)
    const recorded = within(screen.getByTestId('recorded-intake'))
    for (const value of ['48,210 km', 'Empty', 'Documents', 'Brakes squeal']) {
      expect(recorded.getByText(value)).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: /Complete Check-In/ })).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Odometer Reading' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Open the estimate' })).toBeInTheDocument()
  })

  it('says a field nobody filled in was not recorded, never zero', () => {
    render({ stage: 'inspection' })
    expect(within(screen.getByTestId('recorded-intake')).getAllByText('Not recorded')).toHaveLength(4)
  })

  it('reads in Arabic', () => {
    render(done, { language: 'ar' })
    expect(screen.getByText(arabic('Check-in is complete. This is what was recorded.'))).toBeInTheDocument()
  })
})

describe('a linked record that has been deleted', () => {
  it('does not stop the check-in', () => {
    entity.mockReturnValue({ ...idle, isError: true, error: new RepositoryError('not_found', 'Not found', { status: 404 }), data: undefined })
    render()
    expect(screen.getByText('Customer not in the register')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete Check-In/ })).toBeEnabled()
  })

  it('still reports a register that could not be read', () => {
    entity.mockReturnValue({ ...idle, isError: true, error: new RepositoryError('unavailable', 'Server unavailable'), data: undefined })
    render()
    expect(screen.getByText('Server unavailable')).toBeInTheDocument()
  })
})

it('shows the complaint the card was opened with, so it is not asked twice', () => {
  render({ complaint: 'Noise from the front left' })
  expect(screen.getByText('Noise from the front left')).toBeInTheDocument()
})

describe('the walkaround photos', () => {
  const button = () => screen.getByRole('button', { name: 'Photograph the vehicle' })

  it('can be taken by the front desk, which records exactly the arrival walkaround', async () => {
    createFinding.mockResolvedValue({ _id: '01FINDING0000000000000000A' })
    uploadMedia.mockResolvedValue({})
    const { container } = render({}, { role: 'frontdesk' })
    expect(button()).toBeEnabled()
    const input = container.querySelector('[data-testid="walkaround-photos"] input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, new File(['x'], 'front.jpg', { type: 'image/jpeg' }))
    await waitFor(() => expect(uploadMedia).toHaveBeenCalled())

    /* The server takes this body from the front desk and no other. */
    const body = inspectionFindingCreateBody.parse(createFinding.mock.calls[0]![1])
    expect(isPlainArrivalWalkaround(body)).toBe(true)
  })

  it('let the front desk add more photos, not video, and look at one without marking it', async () => {
    const walkaround = { _id: 'F1', jobCardId: JOB._id, category: 'Walkaround', item: 'Exterior condition at check-in' }
    const photo = { _id: 'M1', findingId: 'F1', kind: 'photo', stage: 'before', url: 'x',
      annotations: [
        { type: 'box', x: 0.2, y: 0.2, color: 'orange' },
        { type: 'text', x: 0.5, y: 0.5, text: 'Scratch', color: 'blue' },
      ] }
    collection.mockImplementation((key: string) => ({
      ...idle,
      data: key === 'inspectionFindings' ? [walkaround] : key === 'inspectionMedia' ? [photo] : [],
    }))
    const { container } = render({}, { role: 'frontdesk' })
    expect(container.querySelector('input[type="file"]')?.getAttribute('accept')).not.toContain('video')
    expect(screen.getByRole('button', { name: 'Add a photo' })).toBeEnabled()

    await userEvent.click(screen.getByRole('button', { name: 'Photo — Before' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Photo — Before, 2 marks' })).toBeInTheDocument()
    expect(screen.getByText('Scratch').tagName).toBe('SPAN')
    expect(screen.queryByRole('button', { name: 'Remove mark' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save annotations' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Arrow' })).toBeNull()
  })

  it('say so when a photo cannot be loaded, instead of loading for ever', async () => {
    const walkaround = { _id: 'F1', jobCardId: JOB._id, category: 'Walkaround', item: 'Exterior condition at check-in' }
    const photo = { _id: 'M1', findingId: 'F1', kind: 'photo', stage: 'before', url: 'x', annotations: [] }
    collection.mockImplementation((key: string) => ({
      ...idle,
      data: key === 'inspectionFindings' ? [walkaround] : key === 'inspectionMedia' ? [photo] : [],
    }))
    media.current = { src: null, error: true }
    try {
      render({}, { role: 'frontdesk' })
      await userEvent.click(screen.getByRole('button', { name: 'Photo — Before' }))
      expect(await screen.findByText('Photo unavailable')).toBeInTheDocument()
    } finally {
      media.current = { src: 'blob:photo', error: false }
    }
  })

  it('wait until the card’s walkaround is known, so a second is never created', () => {
    collection.mockReturnValue({ ...idle, isLoading: true, data: undefined })
    render()
    expect(button()).toBeDisabled()
  })

  it('refresh the card after a failed upload, because the finding was already saved', async () => {
    createFinding.mockResolvedValue({ _id: '01FINDING0000000000000000A' })
    uploadMedia.mockRejectedValue(new Error('Connection lost'))
    const { container } = render()
    const invalidated = vi.spyOn((await import('@tanstack/react-query')).QueryClient.prototype, 'invalidateQueries')
    const input = container.querySelector('[data-testid="walkaround-photos"] input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, new File(['x'], 'front.jpg', { type: 'image/jpeg' }))
    await waitFor(() => expect(uploadMedia).toHaveBeenCalled())
    await waitFor(() => expect(invalidated).toHaveBeenCalled())
    invalidated.mockRestore()
  })
})

describe('what the lookups may say', () => {
  it('calls nobody a walk-in while the register is still being read', () => {
    entity.mockReturnValue({ ...idle, isLoading: true, data: undefined })
    render()
    expect(screen.queryByText('Walk-in')).toBeNull()
    expect(screen.queryByText('Vehicle not in the register')).toBeNull()
  })

  it('redacts a register this role may not read, instead of a retry that cannot succeed', () => {
    entity.mockReturnValue({ ...idle, isError: true, error: new RepositoryError('forbidden', 'Denied', { status: 403 }), data: undefined })
    render()
    expect(screen.queryByText('Denied')).toBeNull()
    expect(screen.queryByText('Customer not in the register')).toBeNull()
    expect(screen.getAllByTitle('Hidden for your role').length).toBeGreaterThan(0)
  })

  it('warns that a reading is below the last one, and leaves the decision to the server', async () => {
    entity.mockImplementation((key: string) => ({ ...idle, data: key === 'vehicles' ? { _id: JOB.vehicleId, mileageKm: 41_980 } : undefined }))
    render()
    await userEvent.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '4821')
    expect(screen.getByText('Lower than the last reading. Check the number.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete Check-In/ })).toBeEnabled()
  })
})

describe('visible damage', () => {
  const addMark = async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Add Mark' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Area' }), 'rear')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Damage' }), 'dent')
    await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'Right corner')
    await userEvent.click(screen.getByRole('button', { name: 'Add Mark' }))
  }

  it('is stored on the card before the card moves on', async () => {
    recordWalkaround.mockResolvedValue({})
    render()
    await addMark()
    expect(within(screen.getByTestId('visible-damage')).getByText('Dent — Rear')).toBeInTheDocument()
    await complete()

    expect(recordWalkaround).toHaveBeenCalledWith({
      jobCardId: JOB._id,
      kind: 'checkin',
      damage: [{ zone: 'rear', kind: 'dent', note: 'Right corner' }],
    })
    expect(transitionJob).toHaveBeenCalledTimes(1)
  })

  it('keeps the marks and does not move the card when they cannot be stored', async () => {
    recordWalkaround.mockRejectedValue(new Error('Connection lost'))
    render()
    await addMark()
    await complete()

    expect(await screen.findByText('Connection lost')).toBeInTheDocument()
    expect(transitionJob).not.toHaveBeenCalled()
    expect(screen.getByText('Dent — Rear')).toBeInTheDocument()
  })

  it('is not stored twice when the move is refused and tried again', async () => {
    recordWalkaround.mockResolvedValue({})
    transitionJob.mockRejectedValueOnce(new Error('Refused'))
    render()
    await addMark()
    await complete()
    await screen.findAllByText('Refused')
    await complete()

    expect(transitionJob).toHaveBeenCalledTimes(2)
    expect(recordWalkaround).toHaveBeenCalledTimes(1)
  })

  const draftOnDevice = () => JSON.parse(localStorage.getItem(`salis-draft:check-in:${JOB.id}`) ?? '{}')

  it('leaves this device’s draft the moment it is stored, not a beat later', async () => {
    recordWalkaround.mockResolvedValue({})
    transitionJob.mockImplementation(async () => {
      expect(draftOnDevice()).toMatchObject({ damage: [], damageSent: null })
      return JOB
    })
    render()
    await addMark()
    await complete()
    expect(transitionJob).toHaveBeenCalledTimes(1)
  })

  it('looks on the card before sending again when no answer came back', async () => {
    recordWalkaround.mockRejectedValueOnce(new RepositoryError('network', 'No answer', { status: 0 }))
    const list = vi.spyOn(repository.vehicleWalkarounds, 'list').mockResolvedValue({
      rows: [{ jobCardId: JOB._id, kind: 'checkin', damage: [{ note: 'Right corner', kind: 'dent', zone: 'rear' }] }],
    } as never)
    render()
    await addMark()
    await complete()
    await screen.findByText('Draft saved on this device')
    await complete()

    expect(list).toHaveBeenCalledTimes(1)
    expect(recordWalkaround).toHaveBeenCalledTimes(1)
    expect(transitionJob).toHaveBeenCalledTimes(1)
    list.mockRestore()
  })

  it('sends again when the card shows the first send was lost', async () => {
    recordWalkaround.mockRejectedValueOnce(new RepositoryError('network', 'No answer', { status: 0 })).mockResolvedValue({})
    const list = vi.spyOn(repository.vehicleWalkarounds, 'list').mockResolvedValue({ rows: [] } as never)
    render()
    await addMark()
    await complete()
    await complete()

    expect(recordWalkaround).toHaveBeenCalledTimes(2)
    expect(transitionJob).toHaveBeenCalledTimes(1)
    list.mockRestore()
  })

  it('does not complete over a mark left open', async () => {
    render()
    await userEvent.click(screen.getByRole('button', { name: 'Add Mark' }))
    expect(screen.getByRole('combobox', { name: 'Area' })).toHaveFocus()
    await complete()
    expect(transitionJob).not.toHaveBeenCalled()
    expect(screen.getByText('A damage mark is still open. Add it or cancel it.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Add Mark' })).toHaveFocus()
    await complete()
    expect(transitionJob).toHaveBeenCalledTimes(1)
  })

  it('never shows this device’s unsaved marks as part of a finished check-in', () => {
    localStorage.setItem(
      `salis-draft:check-in:${JOB.id}`,
      JSON.stringify({ damage: [{ zone: 'rear', kind: 'dent' }] }),
    )
    render({ stage: 'inspection' })
    expect(screen.queryByText('Dent — Rear')).toBeNull()
    expect(screen.getByText(/They were not saved from this draft/)).toBeInTheDocument()
  })

  it('takes a mark back before it is stored', async () => {
    render()
    await addMark()
    await userEvent.click(screen.getByRole('button', { name: 'Remove: Dent — Rear' }))
    await complete()
    expect(recordWalkaround).not.toHaveBeenCalled()
  })

  it('shows the marks already on the card', () => {
    collection.mockImplementation((key: string) => ({
      ...idle,
      data: key === 'vehicleWalkarounds'
        ? [{ _id: 'W1', jobCardId: JOB._id, kind: 'checkin', damage: [{ zone: 'front', kind: 'scratch' }] }]
        : [],
    }))
    render({ stage: 'inspection' })
    expect(screen.getByText('Scratch — Front')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add Mark' })).toBeNull()
  })
})

it('saves the draft on demand and says where', async () => {
  render()
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }))
  expect(screen.getAllByText('Draft saved on this device')).not.toHaveLength(0)
})

it('does not claim a draft this device refused to keep', async () => {
  render()
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError')
  })
  await userEvent.click(screen.getByRole('button', { name: 'Save Draft' }))
  expect(screen.getByText('This device could not keep the draft.')).toBeInTheDocument()
  expect(screen.queryByText('Draft saved on this device')).toBeNull()
  setItem.mockRestore()
})
