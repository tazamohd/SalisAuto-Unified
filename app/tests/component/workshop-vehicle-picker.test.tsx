import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JobCards } from '@/screens/workshop/JobCards'
import { renderWithProviders } from '../helpers/render'

/** The catalogue picker inside the New Job Card form. The vehicle is four
 *  fields — Brand, Series, Model, Model Year (`VehicleFields`) — and the picker
 *  fills them from one catalogue pick and explains the car it picked; the
 *  fields stay editable, so a car the catalogue does not know can still be
 *  typed. The picker's own controls are asked for inside its fieldset, the
 *  form's fields by their own labels. */
describe('JobCardForm — vehicle picker', () => {
  async function openForm() {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Job Card/ }))
    const dialog = await screen.findByRole('dialog')
    const picker = within(dialog).getByRole('group', { name: 'Pick from the catalogue' })
    return { user, dialog, picker: within(picker) }
  }

  /** The four vehicle fields as the form holds them. */
  function vehicleFields(dialog: HTMLElement) {
    return {
      brand: within(dialog).getByLabelText(/^Brand/) as HTMLSelectElement,
      series: within(dialog).getByLabelText(/^Series/) as HTMLInputElement,
      model: within(dialog).getAllByLabelText(/^Model/).find((el) => !el.closest('fieldset')) as HTMLInputElement,
      year: within(dialog).getByLabelText(/^Model Year/) as HTMLSelectElement,
    }
  }

  it('cascades make → model → year → trim into the vehicle fields', async () => {
    const { user, dialog, picker } = await openForm()

    const model = picker.getByLabelText('Model')
    expect(model).toBeDisabled()

    await user.selectOptions(picker.getByLabelText('Make'), 'BMW')
    await user.selectOptions(model, '7 Series')
    let fields = vehicleFields(dialog)
    expect(fields.brand).toHaveValue('bmw')
    expect(fields.series).toHaveValue('7 Series')
    expect(fields.model).toHaveValue('')

    await user.selectOptions(picker.getByLabelText('Model year'), '2022')
    await user.selectOptions(picker.getByLabelText('Trim'), '740Li')
    fields = vehicleFields(dialog)
    expect(fields.brand).toHaveValue('bmw')
    expect(fields.series).toHaveValue('7 Series')
    expect(fields.model).toHaveValue('740Li')
    expect(fields.year).toHaveValue('2022')
  })

  it('explains the generation, the badge twin and the factory manual', async () => {
    const { user, picker } = await openForm()
    await user.selectOptions(picker.getByLabelText('Make'), 'Nissan')
    await user.selectOptions(picker.getByLabelText('Model'), 'Patrol')
    await user.selectOptions(picker.getByLabelText('Model year'), '2019')

    expect(picker.getByText(/Y62 · 2010–2024/)).toBeInTheDocument()
    expect(picker.getByText('Infiniti QX80')).toBeInTheDocument()
    expect(picker.getByText("2019 Nissan Patrol Owner's Manual (Y62)")).toBeInTheDocument()
    // Nissan has no portal on record, so no link is invented.
    expect(picker.queryByRole('link', { name: /Owner portal/ })).toBeNull()
  })

  it('links the maker’s owner portal when one is on record', async () => {
    const { user, picker } = await openForm()
    await user.selectOptions(picker.getByLabelText('Make'), 'Toyota')
    await user.selectOptions(picker.getByLabelText('Model'), 'Land Cruiser')
    await user.selectOptions(picker.getByLabelText('Model year'), '2020')
    const link = picker.getByRole('link', { name: /Owner portal/ })
    expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/www\.toyota\.com\//))
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('offers no model year before 2000', async () => {
    const { user, picker } = await openForm()
    await user.selectOptions(picker.getByLabelText('Make'), 'Mercedes-Benz')
    await user.selectOptions(picker.getByLabelText('Model'), 'E-Class')
    const years = within(picker.getByLabelText('Model year')).getAllByRole('option').map((option) => option.textContent)
    expect(years).toContain('2000')
    expect(years).not.toContain('1999')
  })

  it('leaves the vehicle fields editable after a pick', async () => {
    const { user, dialog, picker } = await openForm()
    await user.selectOptions(picker.getByLabelText('Make'), 'Toyota')
    await user.selectOptions(picker.getByLabelText('Model'), 'Camry')
    const { series, model } = vehicleFields(dialog)
    expect(series).toHaveValue('Camry')
    await user.clear(series)
    await user.type(series, 'Camry Hybrid')
    await user.type(model, 'GCC')
    expect(series).toHaveValue('Camry Hybrid')
    expect(model).toHaveValue('GCC')
  })
})
