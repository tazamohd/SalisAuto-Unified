import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianManagement } from '@/screens/hr/TechnicianManagement'
import { RepositoryError, repository, type CollectionKey, type Collection } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Technicians (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  because nothing served it; `technicians` is real and already carries
 *  `name`, `specialty`, `jobs` and `rating` — the same collection
 *  `/technicians` (`Registries.tsx`) lists and the same
 *  `TechnicianFormModal` that screen already creates, edits and deletes
 *  through. */
async function seed(patch: Partial<Record<string, unknown>>): Promise<void> {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).technicians, [patch])
}

describe('TechnicianManagement (fixture build)', () => {
  it('lists a real technician with its real specialty and job count', async () => {
    await seed({ name: 'Zafer Al-Ghamdi', specialty: 'Suspension & Brakes', jobs: 6, rating: '4.8' })
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })

    expect(await screen.findByText('Zafer Al-Ghamdi')).toBeInTheDocument()
    expect(screen.getByText('Suspension & Brakes')).toBeInTheDocument()
  })

  it('opens the real edit form on row click and sends the change to the collection', async () => {
    await seed({ name: 'Raed Al-Shehri', specialty: 'Electrical', jobs: 2, rating: '4.5' })
    /* The fixture collection refuses writes (D1), so the write is observed at
     * the repository boundary: what the form sends is what this asserts. */
    const update = vi
      .spyOn(repository.technicians, 'update')
      .mockImplementation(async (_id, patch) => patch as never)
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })

    const name = await screen.findByText('Raed Al-Shehri')
    await user.click(name)

    expect(await screen.findByText('Edit Technician')).toBeInTheDocument()
    const specialtyInput = screen.getByLabelText(/^Specialization/)
    await user.clear(specialtyInput)
    await user.type(specialtyInput, 'Transmission')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => {
      expect(screen.queryByText('Edit Technician')).not.toBeInTheDocument()
    })
    expect(update).toHaveBeenCalledTimes(1)
    expect(update.mock.calls[0]![1]).toMatchObject({ specialty: 'Transmission' })
    update.mockRestore()
  })

  it('sends an emptied specialization, and asks for nothing the list does not hold', async () => {
    await seed({ name: 'Clears It', specialty: 'Electrical', jobs: 0, rating: '' })
    const update = vi.spyOn(repository.technicians, 'update').mockImplementation(async (_id, patch) => patch as never)
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })
    await user.click(await screen.findByText('Clears It'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(2)
    await user.clear(within(dialog).getByLabelText(/^Specialization/))
    await user.click(within(dialog).getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update.mock.calls[0]![1]).toEqual({ name: 'Clears It', specialty: '' })
    update.mockRestore()
  })

  it('says in Arabic why a name or a removal is refused', async () => {
    await seed({ name: 'Refused Tech', specialty: 'Engine', jobs: 1, rating: '' })
    const messages = (ar: string) => ({ messages: { en: 'English reason', ar } })
    const update = vi
      .spyOn(repository.technicians, 'update')
      .mockRejectedValue(new RepositoryError('rule_violated', 'English reason', { field: 'name', ...messages('الاسم مستخدم') }))
    const remove = vi
      .spyOn(repository.technicians, 'delete')
      .mockRejectedValue(new RepositoryError('conflict', 'English reason', messages('لديه عمل قائم')))
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner', language: 'ar' })
    await user.click(await screen.findByText('Refused Tech'))
    const dialog = await screen.findByRole('dialog')
    const name = within(dialog).getByLabelText(/^اسم الفني/)
    await user.type(name, ' 2')
    await user.click(within(dialog).getByRole('button', { name: 'حفظ التغييرات' }))
    await waitFor(() => expect(name).toHaveAccessibleDescription(/الاسم مستخدم/))

    await user.click(within(dialog).getByRole('button', { name: 'حذف' }))
    const confirm = (await screen.findAllByRole('button', { name: 'حذف' })).at(-1)!
    await user.click(confirm)
    expect(await screen.findByText(/لديه عمل قائم/)).toBeInTheDocument()
    expect(screen.queryByText('English reason')).toBeNull()
    update.mockRestore()
    remove.mockRestore()
  })

  it('excludes an unrated technician from Avg Rating rather than scoring it zero', async () => {
    /* `present()` serves an unrated technician's `rating` as `''`, and
     * `Number('')` is 0 rather than NaN — so a NaN-only guard scores the
     * unrated one as a zero and drags the average down. Asserted as an
     * invariant rather than a fixed number, because the fixture already holds
     * rows from the cases above: adding a technician with no rating must not
     * move Avg Rating at all. The Rating column already treats `''` as
     * absent; the KPI has to agree with it. */
    const readAvg = () => {
      const tile = screen.getAllByText('Avg Rating')[0].closest('div')?.parentElement
      return (tile?.textContent ?? '').replace('Avg Rating', '').trim()
    }

    await seed({ name: 'Rated Only', specialty: 'Engine', jobs: 1, rating: '4.5' })
    const first = renderWithProviders(<TechnicianManagement />, { role: 'owner' })
    expect(await screen.findByText('Rated Only')).toBeInTheDocument()
    const before = readAvg()
    expect(before).not.toBe('')
    first.unmount()

    await seed({ name: 'Never Rated', specialty: 'Engine', jobs: 1, rating: '' })
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })
    expect(await screen.findByText('Never Rated')).toBeInTheDocument()

    expect(readAvg()).toBe(before)
  })

  it('creates a new technician for real through the Add Technician button', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })

    await user.click(screen.getByRole('button', { name: 'Add Technician' }))
    await user.type(screen.getByLabelText(/^Technician Name/), 'Nasser Al-Dosari')
    const addButtons = screen.getAllByRole('button', { name: 'Add Technician' })
    await user.click(addButtons[addButtons.length - 1])

    await waitFor(() => {
      expect(screen.getAllByText('Nasser Al-Dosari').length).toBeGreaterThan(0)
    })
  })

  it('opens a technician profile from the list, read from the record itself', async () => {
    await seed({ name: 'Profile Tech', specialty: 'Electrical', jobs: 3, rating: '4.7' })
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner', route: '/technician-management' })

    const row = (await screen.findByText('Profile Tech')).closest('tr') as HTMLElement
    await user.click(within(row).getByRole('link', { name: 'View profile' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Profile Tech' })).toBeInTheDocument()
    // The record's own figures, not invented ones: three active jobs, 4.7.
    expect(within(screen.getByRole('group', { name: 'Active Jobs' })).getByText('3')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Rating' })).getByText('4.7')).toBeInTheDocument()
    // The edit form is not opened by following the link.
    expect(screen.queryByText('Save Changes')).toBeNull()
  })

  it('profile: the board\'s suggestion card is a not-available region, and «His jobs» leads to the assigned job cards', async () => {
    await seed({ name: 'Suggest Tech', specialty: 'Electrical', jobs: 0, rating: '4.1' })
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner', route: '/technician-management' })
    const row = (await screen.findByText('Suggest Tech')).closest('tr') as HTMLElement
    await user.click(within(row).getByRole('link', { name: 'View profile' }))

    expect(await screen.findByRole('group', { name: 'Suggestions · Not available yet' })).toBeInTheDocument()
    // jsdom implements no scrolling; a browser does. Record the call instead.
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    try {
      await user.click(screen.getByRole('button', { name: 'Their jobs' }))
      const heading = screen.getByRole('heading', { name: /Assigned job cards/ })
      expect(heading).toHaveFocus()
      expect(scroll.mock.contexts[0]).toBe(heading)
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
    }
  })

  it('says a technician is not found instead of showing another one', async () => {
    renderWithProviders(<TechnicianManagement />, { role: 'owner', route: '/technician-management?tech=NOPE-0000' })
    expect(await screen.findByText('Technician not found')).toBeInTheDocument()
  })
})
