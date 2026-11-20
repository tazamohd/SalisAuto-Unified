import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JobCards } from '@/screens/workshop/JobCards'
import { renderWithProviders } from '../helpers/render'

/** The vehicle in the New Job Card form, and what the reference catalogue
 *  says about it.
 *
 *  The vehicle is four fields — brand, series, model (the trim), year — never
 *  one "Vehicle" box (`workshop-job-cards.test.tsx` pins that). Once the brand,
 *  series and year name a car the catalogue holds, the form reads back its
 *  generation, the trims sold in the region, the badge twin and the factory
 *  manual. The series stays a combobox, so a car the catalogue does not know
 *  can still be typed; it then gets no reference rather than a guess. */
describe('JobCardForm — vehicle fields and the catalogue reference', () => {
  async function openForm() {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))
    const dialog = await screen.findByRole('dialog')
    return { user, dialog }
  }

  async function pick(
    user: ReturnType<typeof userEvent.setup>,
    dialog: HTMLElement,
    car: { brand: string; series: string; year: string },
  ) {
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), car.brand)
    await user.type(within(dialog).getByLabelText(/^Series/), car.series)
    await user.selectOptions(within(dialog).getByLabelText(/^Model Year/), car.year)
  }

  it('cascades brand → series → year into the generation and its regional trims', async () => {
    const { user, dialog } = await openForm()

    // The series belongs to a brand, so it waits for one.
    expect(within(dialog).getByLabelText(/^Series/)).toBeDisabled()
    expect(within(dialog).queryByRole('region', { name: 'From the catalogue' })).toBeNull()

    await pick(user, dialog, { brand: 'bmw', series: '7 Series', year: '2022' })
    const reference = within(dialog).getByRole('region', { name: 'From the catalogue' })
    expect(within(reference).getByText(/G11\/G12 · 2016–2022/)).toBeInTheDocument()
    // The trim the advisor types into Model is one of these.
    expect(within(reference).getByText(/740Li/)).toBeInTheDocument()
  })

  it('explains the generation, the badge twin and the factory manual', async () => {
    const { user, dialog } = await openForm()
    await pick(user, dialog, { brand: 'nissan', series: 'Patrol', year: '2019' })

    const reference = within(dialog).getByRole('region', { name: 'From the catalogue' })
    expect(within(reference).getByText(/Y62 · 2010–2024/)).toBeInTheDocument()
    expect(within(reference).getByText('Infiniti QX80')).toBeInTheDocument()
    expect(within(reference).getByText("2019 Nissan Patrol Owner's Manual (Y62)")).toBeInTheDocument()
    // Nissan has no portal on record, so no link is invented.
    expect(within(reference).queryByRole('link', { name: /Owner portal/ })).toBeNull()
  })

  it('links the maker’s owner portal when one is on record', async () => {
    const { user, dialog } = await openForm()
    await pick(user, dialog, { brand: 'toyota', series: 'Land Cruiser', year: '2020' })
    const reference = within(dialog).getByRole('region', { name: 'From the catalogue' })
    const link = within(reference).getByRole('link', { name: /Owner portal/ })
    expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/www\.toyota\.com\//))
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('describes no car before the catalogue’s first model year, 2000', async () => {
    const { user, dialog } = await openForm()
    // The contract still accepts an older car; the catalogue just has nothing
    // to say about it, and says nothing rather than reaching for the W210.
    await pick(user, dialog, { brand: 'mercedes-benz', series: 'E-Class', year: '1999' })
    expect(within(dialog).queryByRole('region', { name: 'From the catalogue' })).toBeNull()

    await user.selectOptions(within(dialog).getByLabelText(/^Model Year/), '2000')
    const reference = within(dialog).getByRole('region', { name: 'From the catalogue' })
    expect(within(reference).getByText(/W210 · 1996–2002/)).toBeInTheDocument()
  })

  it('keeps the series editable for a car the catalogue does not know', async () => {
    const { user, dialog } = await openForm()
    await pick(user, dialog, { brand: 'toyota', series: 'Camry', year: '2022' })
    expect(within(dialog).getByRole('region', { name: 'From the catalogue' })).toBeInTheDocument()

    const series = within(dialog).getByLabelText(/^Series/)
    await user.clear(series)
    await user.type(series, 'Camry Hybrid GCC')
    expect(series).toHaveValue('Camry Hybrid GCC')
    expect(within(dialog).queryByRole('region', { name: 'From the catalogue' })).toBeNull()
  })
})
