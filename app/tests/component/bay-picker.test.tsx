import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { z } from 'zod'
import { Form, SubmitButton, useZodForm } from '@/components/ui/Form'
import { BayPicker } from '@/components/appointments/BayPicker'
import { Appointments } from '@/screens/registry/Appointments'
import { repository, type CollectionKey } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { arabic, renderWithProviders } from '../helpers/render'

/** Audit task 6.1.4 — the bay picker lists the organization's active service
 *  bays with Arabic and English labels and writes both the bay name and its
 *  id into the appointment form. */

function seed(key: CollectionKey, row: Record<string, unknown>) {
  return seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )[0]!
}

function seedBays() {
  const lift = seed('serviceBays', {
    // Match the live collection: id is the display code, _id is the FK.
    id: 'BAY-01',
    code: 'BAY-01',
    name: 'Lift Bay',
    nameAr: 'خليّة الرفع',
    kind: 'lift',
    status: 'active',
    blockedReason: null,
    blockedSince: null,
    notes: null,
  })
  seed('serviceBays', {
    id: 'BAY-02',
    code: 'BAY-02',
    name: 'Oil Bay',
    nameAr: 'خليّة الزيت',
    kind: 'general',
    status: 'active',
    blockedReason: null,
    blockedSince: null,
    notes: null,
  })
  seed('serviceBays', {
    id: 'BAY-03',
    code: 'BAY-03',
    name: 'Blocked Bay',
    nameAr: 'خليّة متوقفة',
    kind: 'wash',
    status: 'blocked',
    blockedReason: 'Pump down',
    blockedSince: null,
    notes: null,
  })
  return lift
}

const schema = z.object({
  bay: z.string().trim().min(1, 'Pick a bay.'),
  bayId: z.string().optional(),
})

let submitted: { bay: string; bayId?: string } | null = null

function Harness() {
  const form = useZodForm({
    schema,
    initial: { bay: '', bayId: '' },
    onSubmit: async (values) => {
      submitted = values
    },
  })
  return (
    <Form form={form}>
      <BayPicker />
      <SubmitButton label="Save" />
    </Form>
  )
}

describe('BayPicker', () => {
  /* First in the file: the fixture collection is still empty here. */
  it('asks for the name to be typed with no bay, and shows the list as soon as one exists', async () => {
    const { unmount } = renderWithProviders(<Harness />, { role: 'advisor' })
    expect(await screen.findByText('No bays set up yet — type the bay name.')).toBeInTheDocument()
    unmount()

    seed('serviceBays', { id: 'BAY-09', code: 'BAY-09', name: 'Only Bay', nameAr: null, kind: 'general', status: 'active' })
    renderWithProviders(<Harness />, { role: 'advisor' })
    expect(await screen.findByRole('option', { name: /Only Bay/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/Bay/).tagName).toBe('SELECT')
    removeFixtureRows(repository.serviceBays, (row) => row.code === 'BAY-09')
  })

  it('lists active bays with Arabic and English labels, hides blocked ones, and submits name + id', async () => {
    const lift = seedBays()
    expect(lift._id).toBeTruthy()
    expect(lift._id).not.toBe(lift.id)
    submitted = null
    renderWithProviders(<Harness />, { role: 'advisor' })

    const select = await screen.findByLabelText(/Bay/)
    await waitFor(() => expect(select.querySelectorAll('option').length).toBeGreaterThan(1))
    const options = Array.from(select.querySelectorAll('option')).map((option) => option.textContent ?? '')
    expect(options.some((text) => text.includes('Lift Bay') && text.includes('خليّة الرفع'))).toBe(true)
    expect(options.some((text) => text.includes('Oil Bay') && text.includes('خليّة الزيت'))).toBe(true)
    expect(options.some((text) => text.includes('Blocked Bay'))).toBe(false)
    expect(screen.getByText('Each bay is shown with its Arabic and English names.')).toBeInTheDocument()

    fireEvent.change(select, { target: { value: lift._id } })
    fireEvent.click(screen.getByRole('button', { name: /Save/i }))
    await waitFor(() => expect(submitted).toEqual({ bay: 'Lift Bay', bayId: lift._id }))
  })

  it('keeps the bay that was picked when another bay has the same name', async () => {
    const twin = (code: string) =>
      seed('serviceBays', { id: code, code, name: 'Twin Bay', nameAr: null, kind: 'general', status: 'active' })
    const twins = [twin('BAY-08'), twin('BAY-09')]
    submitted = null
    renderWithProviders(<Harness />, { role: 'advisor' })

    const select = await screen.findByLabelText(/Bay/)
    await waitFor(() => expect(select.querySelectorAll('option').length).toBeGreaterThan(1))
    /* Each in turn: matched by name alone, one of them would show the other. */
    for (const bay of twins) {
      fireEvent.change(select, { target: { value: bay._id } })
      expect(select).toHaveValue(bay._id)
    }
    fireEvent.click(screen.getByRole('button', { name: /Save/i }))
    await waitFor(() => expect(submitted).toEqual({ bay: 'Twin Bay', bayId: twins[1]!._id }))
  })

  it('puts the Arabic name first when the session language is Arabic', async () => {
    seedBays()
    renderWithProviders(<Harness />, { role: 'advisor', language: 'ar' })

    const select = await screen.findByLabelText(new RegExp(arabic('Bay')))
    await waitFor(() => expect(select.querySelectorAll('option').length).toBeGreaterThan(1))
    const options = Array.from(select.querySelectorAll('option')).map((option) => option.textContent ?? '')
    const lift = options.find((text) => text.includes('Lift Bay'))
    expect(lift).toBeDefined()
    expect(lift!.indexOf('خليّة الرفع')).toBeLessThan(lift!.indexOf('Lift Bay'))
    expect(screen.getByText('يظهر كل مسار خدمة باسمه العربي والإنجليزي.')).toBeInTheDocument()
  })

  it('is the bay picker the Appointments screen shows on its booking form', async () => {
    seedBays()
    renderWithProviders(<Appointments />, { role: 'advisor' })
    await screen.findByText('Ahmed Al-Rashid')
    fireEvent.click(screen.getByText('New Appointment'))

    const select = await screen.findByLabelText(/Bay/)
    await waitFor(() => expect(select.querySelectorAll('option').length).toBeGreaterThan(1))
    expect(select.tagName).toBe('SELECT')
    const texts = Array.from(select.querySelectorAll('option')).map((option) => option.textContent ?? '')
    expect(texts.some((text) => text.includes('Lift Bay') && text.includes('خليّة الرفع'))).toBe(true)
  })
})
