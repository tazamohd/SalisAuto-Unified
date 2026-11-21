import { afterEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  repository,
  removeFixtureRows,
  seedFixtureRows,
  type Collection,
  type CollectionKey,
} from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Inspection templates — the authoring screen for the points a checklist
 *  walks (`project/workshop-flow/InspectionTemplates.dc.html`).
 *
 *  `checklistTemplates` is a real collection, so nothing here is mocked: the
 *  rows are seeded through the fixture side door and the screen reads them the
 *  way it reads the server's. What is asserted is what the board promises and
 *  what the port deliberately leaves out — the per-item blank rate the board
 *  draws («22%») is an analytics number nothing in the system computes, and a
 *  screen that printed it would be printing a guess. */

function collection(key: CollectionKey) {
  return (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key]
}

function seed(key: CollectionKey, rows: Record<string, unknown>[]) {
  seedFixtureRows(collection(key), rows)
}

/*  `seedFixtureRows` unshifts into a store that outlives the test, so without
 *  this each test would see every earlier test's templates as well. */
afterEach(() => {
  removeFixtureRows(collection('checklistTemplates'), () => true)
})

const INTAKE = {
  name: 'Intake 12-point',
  nameAr: 'فحص الاستقبال',
  items: [
    { key: 'brake_pads_rear', label: 'Rear brake pads', labelAr: 'فحمات خلفية', section: 'Brakes', sectionAr: 'الفرامل', photoRequired: true },
    { key: 'brake_fluid', label: 'Brake fluid', section: 'Brakes', sectionAr: 'الفرامل' },
    { key: 'tyre_tread_fl', label: 'Tread, front left', section: 'Tyres', sectionAr: 'الإطارات' },
  ],
  itemCount: 3,
  active: true,
}

describe('InspectionTemplates', () => {
  it('fixture build with no templates: says so, and still offers the first one', async () => {
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    renderWithProviders(<InspectionTemplates />, { role: 'advisor' })
    expect(await screen.findByText('No inspection templates yet')).toBeInTheDocument()
    //  The rail that normally carries «New template» is not drawn when there is
    //  nothing to select, so the empty state has to carry it or the first
    //  template could never be made.
    expect(screen.getByRole('button', { name: 'New template' })).toBeInTheDocument()
  })

  it('a role with no create grant sees the empty state without a create action', async () => {
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    renderWithProviders(<InspectionTemplates />, { role: 'qc' })
    expect(await screen.findByText('No inspection templates yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New template' })).not.toBeInTheDocument()
  })

  it('groups a template’s points into its sections, with the key under each label', async () => {
    seed('checklistTemplates', [INTAKE])
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    renderWithProviders(<InspectionTemplates />, { role: 'advisor' })

    //  Two sections, in the order the author's own items put them in.
    //  Anchored: the add-item card's heading reads «Add item to Brakes», so an
    //  unanchored /Brakes/ matches two headings.
    expect(await screen.findByRole('heading', { name: /^Brakes/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /^Tyres/ })).toBeInTheDocument()
    expect(screen.getByText('Rear brake pads')).toBeInTheDocument()
    //  The board's descriptor slot carries the stable key, not an invented kind.
    expect(screen.getByText('brake_pads_rear')).toBeInTheDocument()
    //  One switch per point, on where the template says a photo is required.
    expect(screen.getAllByRole('switch')).toHaveLength(3)
    expect(screen.getByRole('switch', { name: 'Photo required · Rear brake pads' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('switch', { name: 'Photo required · Brake fluid' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })

  it('nothing on the page states a per-item blank rate, which nothing computes', async () => {
    seed('checklistTemplates', [INTAKE])
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    const { container } = renderWithProviders(<InspectionTemplates />, { role: 'advisor' })
    await screen.findByText('Rear brake pads')
    expect(container.textContent).not.toMatch(/\d+%/)
  })

  it('save is dead until something changes, and a flipped switch wakes it', async () => {
    seed('checklistTemplates', [INTAKE])
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    renderWithProviders(<InspectionTemplates />, { role: 'advisor' })
    const save = await screen.findByRole('button', { name: 'Save template' })
    expect(save).toBeDisabled()
    await userEvent.click(screen.getByRole('switch', { name: 'Photo required · Brake fluid' }))
    expect(screen.getByRole('switch', { name: 'Photo required · Brake fluid' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Save template' })).toBeEnabled()
  })

  it('a typed point is keyed from its label and lands in the chosen section', async () => {
    seed('checklistTemplates', [INTAKE])
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    renderWithProviders(<InspectionTemplates />, { role: 'advisor' })
    await screen.findByText('Rear brake pads')
    await userEvent.type(screen.getByLabelText('Item name'), 'Handbrake travel')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByText('Handbrake travel')).toBeInTheDocument()
    expect(screen.getByText('handbrake-travel')).toBeInTheDocument()
    //  Four points now, so four switches — and the new one requires no photo.
    expect(screen.getAllByRole('switch')).toHaveLength(4)
    expect(screen.getByRole('switch', { name: 'Photo required · Handbrake travel' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })

  it('a role with view and audit only reads the points: no switch moves, no add form', async () => {
    seed('checklistTemplates', [INTAKE])
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    renderWithProviders(<InspectionTemplates />, { role: 'qc' })
    await screen.findByText('Rear brake pads')
    for (const control of screen.getAllByRole('switch')) expect(control).toBeDisabled()
    expect(screen.queryByLabelText('Item name')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save template' })).not.toBeInTheDocument()
  })

  it('in Arabic the author’s own Arabic labels are the ones drawn', async () => {
    seed('checklistTemplates', [INTAKE])
    const { InspectionTemplates } = await import('@/screens/workshop/InspectionTemplates')
    renderWithProviders(<InspectionTemplates />, { role: 'advisor', language: 'ar' })
    //  The template name, its section and its point, each as the author typed
    //  them in Arabic — these are not dictionary entries, so `t()` could never
    //  have produced them.
    expect(await screen.findByText('فحمات خلفية')).toBeInTheDocument()
    const rail = screen.getByRole('radiogroup')
    expect(within(rail).getByText('فحص الاستقبال')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /^الفرامل/ })).toBeInTheDocument()
    //  A point the author never translated keeps its one label rather than
    //  disappearing.
    expect(screen.getByText('Brake fluid')).toBeInTheDocument()
  })
})
