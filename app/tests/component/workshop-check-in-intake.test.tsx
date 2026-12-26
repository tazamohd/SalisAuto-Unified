import { useEffect, useReducer } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Workshop Check-In · the card's customer and vehicle by link, and the intake
 *  as structured fields.
 *
 *  The screen used to find the customer and the vehicle by matching the card's
 *  display names against page one of each list, and to send the odometer, the
 *  fuel level and the belongings as one free-text `reason`. Two of a
 *  customer's cars with the same label were indistinguishable, and nothing
 *  downstream could read a fuel level back.
 *
 *  Now the card's own `customerId`/`vehicleId` decide which records are shown
 *  (`jobLinks.ts`), a name is consulted only for an older card that was never
 *  linked and only when exactly one record fits, and the intake goes to
 *  `POST /jobs/:id/transition` as `intake` — with no vehicle in it, because
 *  the server takes the reading against the vehicle the card is linked to. */
const { record, entity, collection, transitionJob } = vi.hoisted(() => ({
  record: vi.fn(),
  entity: vi.fn(),
  collection: vi.fn(),
  transitionJob: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, checkInPolicyApi: null }
})
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useRecord: record, useEntity: entity, useCollection: collection }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, transitionJob }
})

const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')

const JOB_ID = '01JOBCARD000000000000000A'
const LINKED_VEHICLE = '01VEHICLE0000000000000000A'
const TWIN_VEHICLE = '01VEHICLE0000000000000000B'
const LINKED_CUSTOMER = '01CUSTOMER000000000000000A'

/** A card linked to a customer and a vehicle record, as the server presents
 *  one (the ids are the links `drizzle/0138` put on the card). */
const LINKED_JOB = {
  id: 'JC-26-02041',
  _id: JOB_ID,
  cust: 'Nasser Al-Qahtani',
  veh: 'Toyota Camry 2022',
  customerId: LINKED_CUSTOMER,
  vehicleId: LINKED_VEHICLE,
  svc: 'maintenance',
  st: 'pending',
  pr: 'medium',
  stage: 'checkin',
  odometerKm: null,
  fuelEighths: null,
  belongings: [],
  addOnsAccepted: [],
  reportedIssues: null,
}

/** The same card opened from a name and a label alone — an older record. */
const UNLINKED_JOB = { ...LINKED_JOB, _id: '01JOBCARD000000000000000B', id: 'JC-26-02042', customerId: null, vehicleId: null }

const VEHICLE = (id: string, plate: string, mileageKm: number) => ({
  id,
  _id: id,
  make: 'Toyota Camry 2022',
  owner: 'Nasser Al-Qahtani',
  plate,
  vin: null,
  mileageKm,
  status: 'active',
})
const CUSTOMER = { id: LINKED_CUSTOMER, _id: LINKED_CUSTOMER, name: 'Nasser Al-Qahtani', phone: '+966501234567', email: 'nasser@example.sa', vehicles: 2 }

const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }

/** What the records seam answers: the job by `useRecord`, one record by
 *  `useEntity`, and a list by `useCollection`. */
function serve(job: Record<string, unknown>, options: { byId?: Record<string, unknown>; byName?: Record<string, unknown>[] } = {}) {
  record.mockReturnValue({ ...idle, data: job })
  entity.mockImplementation((_key: string, id: string | undefined) => ({
    ...idle,
    data: id === LINKED_VEHICLE ? (options.byId ?? VEHICLE(LINKED_VEHICLE, 'AAA 1111', 40_000)) : id === LINKED_CUSTOMER ? CUSTOMER : undefined,
  }))
  collection.mockReturnValue({ ...idle, data: options.byName ?? [] })
}

function render(
  job: Record<string, unknown>,
  role: 'owner' | 'frontdesk' | 'technician' = 'owner',
  language: 'en' | 'ar' = 'en',
  options: { byName?: Record<string, unknown>[] } = {},
) {
  serve(job, options)
  return renderWithProviders(<WorkshopCheckIn />, { role, route: `/workshop-check-in?id=${encodeURIComponent(job.id as string)}`, language })
}


async function completeCheckIn() {
  await userEvent.click(screen.getByRole('button', { name: /Complete Check-In/ }))
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  transitionJob.mockResolvedValue({ ...LINKED_JOB, stage: 'inspection' })
})

/** Renders the screen, then once more a beat later — the second render a
 *  settling fetch produces. A hook that is only reached on that render throws
 *  here, where a first-render-only test would never see it. */
function SettlesLater() {
  const [, settle] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const timer = setTimeout(settle, 20)
    return () => clearTimeout(timer)
  }, [])
  return <WorkshopCheckIn />
}

describe('which customer and vehicle the screen shows', () => {
  it('renders through a live load — the loading state first, then the card — without changing its hooks', async () => {
    /* The sequence a real load produces: the card is still being fetched on
     * the first render, and is present on the next. A hook reached only on
     * the second render changes the hook count between renders, which React
     * refuses (#310) — the live lane hit exactly that once, and this is the
     * regression test for it. */
    serve(LINKED_JOB)
    record.mockReturnValueOnce({ ...idle, isLoading: true, data: undefined })
    renderWithProviders(<SettlesLater />, {
      role: 'owner',
      route: `/workshop-check-in?id=${encodeURIComponent(LINKED_JOB.id)}`,
    })

    expect(screen.getByText('Loading check-in...')).toBeInTheDocument()
    /* The fetch settles: the next render has the card. (A mock cannot trigger
     * that on its own, so the tree is asked to render once more.) */
    expect(await screen.findByText('AAA 1111')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Odometer Reading' })).toBeInTheDocument()
  })

  it('fetches the linked records by their ids and never searches by name', async () => {
    render(LINKED_JOB)

    expect(await screen.findByText('AAA 1111')).toBeInTheDocument()
    expect(entity).toHaveBeenCalledWith('vehicles', LINKED_VEHICLE)
    expect(entity).toHaveBeenCalledWith('customers', LINKED_CUSTOMER)

    /* The name search is the fallback for an unlinked card, so for a linked
     * one it is switched off before it can confuse two same-named cars. */
    const nameSearches = collection.mock.calls.filter(([key]: [string]) => key === 'vehicles' || key === 'customers')
    expect(nameSearches.length).toBeGreaterThan(0)
    for (const [, , options] of nameSearches as [string, unknown, { enabled: boolean }][]) {
      expect(options.enabled).toBe(false)
    }
    /* Nothing says the card is unlinked, because it is not. */
    expect(screen.queryByText(/not linked to a vehicle record/)).toBeNull()
  })

  it('matches an older unlinked card by name only when exactly one vehicle fits', async () => {
    render(UNLINKED_JOB, 'owner', 'en', { byName: [VEHICLE(LINKED_VEHICLE, 'AAA 1111', 40_000)] })

    expect(await screen.findByText('AAA 1111')).toBeInTheDocument()
    expect(screen.getByText(/not linked to a vehicle record/)).toBeInTheDocument()
    /* The fallback is the name search, at the page-size ceiling. */
    const search = collection.mock.calls.find(([key]: [string]) => key === 'vehicles') as [string, { q: string; pageSize: number }, { enabled: boolean }]
    expect(search[1]).toMatchObject({ q: 'Nasser Al-Qahtani' })
    expect(search[2].enabled).toBe(true)
  })

  it('shows neither of two same-named vehicles, and says why', async () => {
    render(UNLINKED_JOB, 'owner', 'en', {
      byName: [VEHICLE(LINKED_VEHICLE, 'AAA 1111', 40_000), VEHICLE(TWIN_VEHICLE, 'BBB 2222', 60_000)],
    })

    expect(
      await screen.findByText(/More than one vehicle record matches this job card’s name, so none is shown/),
    ).toBeInTheDocument()
    expect(screen.queryByText('AAA 1111')).toBeNull()
    expect(screen.queryByText('BBB 2222')).toBeNull()
  })

  it('says the same in Arabic', async () => {
    const { arabic } = await import('../helpers/render')
    render(UNLINKED_JOB, 'owner', 'ar', { byName: [VEHICLE(LINKED_VEHICLE, 'AAA 1111', 40_000)] })

    expect(await screen.findByText('AAA 1111')).toBeInTheDocument()
    expect(
      screen.getByText(
        arabic(
          'This job card is not linked to a vehicle record, so the odometer is kept on the job card and no vehicle’s mileage is updated. Link the vehicle on the job card to record the reading against it.',
        ),
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/not linked to a vehicle record/)).toBeNull()
  })
})

describe('the intake the screen sends', () => {
  it('sends every field as structure, with no vehicle and no free-text reason', async () => {
    const user = userEvent.setup()
    render(LINKED_JOB)
    await screen.findByText('AAA 1111')

    await user.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '41250')
    await user.click(screen.getByRole('radio', { name: 'Empty' }))
    await user.click(screen.getByRole('checkbox', { name: 'Documents' }))
    await user.click(screen.getByRole('checkbox', { name: 'Spare key' }))
    await user.type(screen.getByRole('textbox', { name: 'Reported Issues' }), 'Grinding from the front left when braking')
    await completeCheckIn()

    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    expect(transitionJob).toHaveBeenCalledWith(JOB_ID, 'inspection', undefined, {
      odometerKm: 41_250,
      fuelLevel: 'empty',
      belongings: ['documents', 'spare_key'],
      reportedIssues: 'Grinding from the front left when braking',
    })
    const intake = transitionJob.mock.calls[0]![3] as Record<string, unknown>
    expect(intake).not.toHaveProperty('vehicleId')
    expect(intake).not.toHaveProperty('reason')
    /* The stable keys are what is stored — the English labels are the
     * screen's to translate, not the record's to hold. */
    expect(intake.belongings).not.toContain('Documents')
  })

  it('tells a blank odometer from a typed zero', async () => {
    const user = userEvent.setup()
    render(LINKED_JOB)
    await screen.findByText('AAA 1111')

    /* Blank: the field is left as it opened. */
    await completeCheckIn()
    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    expect((transitionJob.mock.calls[0]![3] as Record<string, unknown>).odometerKm).toBeNull()
  })

  it('sends a typed zero as a real reading', async () => {
    const user = userEvent.setup()
    render(LINKED_JOB)
    await screen.findByText('AAA 1111')

    await user.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '0')
    await completeCheckIn()

    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    expect((transitionJob.mock.calls[0]![3] as Record<string, unknown>).odometerKm).toBe(0)
  })

  it('refuses a non-numeric odometer before asking the server', async () => {
    const user = userEvent.setup()
    render(LINKED_JOB)
    await screen.findByText('AAA 1111')

    await user.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '41,250')
    await completeCheckIn()

    expect(await screen.findByText('Enter the odometer as a whole number of kilometres, digits only.')).toBeInTheDocument()
    expect(transitionJob).not.toHaveBeenCalled()
  })

  it('keeps the form and what was typed when the server refuses the reading', async () => {
    const user = userEvent.setup()
    transitionJob.mockRejectedValue(
      new (await import('@/screens/workshop/api')).RepositoryError(
        'rule_violated',
        'This odometer reading (40000 km) is lower than the vehicle’s highest recorded reading (40000 km) and needs a supervisor override.',
        { field: 'odometerKm', status: 422 },
      ),
    )
    render(LINKED_JOB)
    await screen.findByText('AAA 1111')

    await user.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '40000')
    await completeCheckIn()

    expect(await screen.findByText(/needs a supervisor override/)).toBeInTheDocument()
    /* The reading is still in the field, the form is still the check-in form,
     * and nothing was cleared or navigated: a refusal is not a completion. */
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Odometer Reading' })).toHaveValue('40000'))
    expect(screen.getByRole('button', { name: /Complete Check-In/ })).toBeEnabled()
  })

  it('sends once however many times the button is pressed while it saves', async () => {
    const user = userEvent.setup()
    let release: (value: Record<string, unknown>) => void = () => {}
    transitionJob.mockImplementation(() => new Promise<Record<string, unknown>>((resolve) => { release = resolve }))
    render(LINKED_JOB)
    await screen.findByText('AAA 1111')

    await user.type(screen.getByRole('textbox', { name: 'Odometer Reading' }), '41250')
    const button = screen.getByRole('button', { name: /Complete Check-In/ })
    await user.dblClick(button)
    await waitFor(() => expect(transitionJob).toHaveBeenCalledTimes(1))
    /* While the request is in flight the button is busy: it keeps its name
     * for assistive technology and swallows the press. */
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    release({ ...LINKED_JOB, stage: 'inspection' })
  })
})

describe('who may complete the intake', () => {
  it('lets the front desk complete it, which is the one move their grant carries', async () => {
    render(LINKED_JOB, 'frontdesk')
    await screen.findByText('AAA 1111')
    expect(screen.getByRole('button', { name: /Complete Check-In/ })).toBeEnabled()
  })

  it('offers the move to a technician, who holds the edit grant', async () => {
    render(LINKED_JOB, 'technician')
    await screen.findByText('AAA 1111')
    expect(screen.getByRole('button', { name: /Complete Check-In/ })).toBeEnabled()
  })
})
